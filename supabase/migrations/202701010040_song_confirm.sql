-- 歌本待確認（01.01-CONFIRM.1）：系統核對不出來的新歌，改由主播自己確認；確認完直接進共同曲庫，不用總裁一首一首看。
--
-- 以前：查不出來的（papa_catalog_checks 的 look）全部留給總裁。
-- 現在：
--   主播    在歌本的「待確認」看自己的，按「改成…」「我打的沒錯」「自己改」→ 直接進曲庫，歌本上的字也一起改好（同一個歌曲編號，存歌、待播、標籤都不變）
--   總裁    只有「兩位主播同一首寫的不一樣、主播又說自己才對」（found.kind＝clash）才需要決定；其他的看得到還剩幾首
-- 安全：主播只能動自己歌本的歌；放進曲庫走的是系統自己加的那條路（origin='auto'，有上鎖），動不到總裁和別的主播已經放好的歌。
-- 流量：沒有要確認的只回一個數字；同一批問過了就不再傳一次內容。沒有新的定時器。
-- 只新增函式、換掉三個函式的內容，不改表、不動任何歌。回滾：ops/song-confirm-rollback-20270101.sql

-- 等主播自己確認的：查不出來的新歌，扣掉已經請總裁決定的
create or replace function papa_song_confirm_open(room_id text) returns setof papa_catalog_checks language sql stable security definer set search_path=public as $$
 select k.* from papa_catalog_checks_open() k join papa_catalog_candidates c on c.id=k.candidate_id
 where c.streamer_id=room_id and coalesce(k.found->>'kind','')<>'clash';
$$;

-- 這位主播要確認的歌。known 是上次看到的記號，一樣就不再傳內容。
-- busy：這位主播還有歌正在查，等查完再一次提醒。
create or replace function papa_song_confirm_rows(room_id text,known text default '') returns jsonb language plpgsql stable security definer set search_path=public as $$
declare n int;newest timestamptz;mark text;busy boolean;rows_json jsonb;
begin
 select count(*),max(k.updated_at) into n,newest from papa_song_confirm_open(room_id) k;
 busy=exists(select 1 from papa_catalog_checks k join papa_catalog_candidates c on c.id=k.candidate_id where k.state='queued' and c.streamer_id=room_id);
 mark=n||'|'||coalesce(extract(epoch from newest)::text,'');
 if n=0 or mark=coalesce(known,'') then return jsonb_build_object('n',n,'mark',mark,'at',newest,'busy',busy,'same',n>0,'rows','[]'::jsonb);end if;
 select coalesce(jsonb_agg(x.j order by x.created_at,x.id),'[]') into rows_json from (
  select k.id,k.created_at,jsonb_strip_nulls(jsonb_build_object('id',k.id,'updatedAt',k.updated_at,'songId',c.song_id,'title',c.title,'artist',c.artist,'versionLabel',c.version_label,'language',c.language_text,'performerType',c.performer_type_text,
   'found',(k.found-'options')||jsonb_build_object('options',(select coalesce(jsonb_agg(case when v.id is null then o-'id' else o||jsonb_build_object('title',v.title,'artist',v.artist,'whoId',
      (select l.streamer_id from papa_catalog_song_links l join papa_v2_entities e on e.kind='songs' and e.id=l.song_id where l.variant_id=v.id and l.streamer_id<>room_id order by l.linked_at limit 1)) end order by i),'[]')
     from jsonb_array_elements(case when jsonb_typeof(k.found->'options')='array' then k.found->'options' else '[]' end) with ordinality q(o,i)
     left join papa_catalog_variants v on v.id::text=o->>'id' and v.active)))) j
  from papa_song_confirm_open(room_id) k join papa_catalog_candidates c on c.id=k.candidate_id order by k.created_at,k.id limit 500) x;
 return jsonb_build_object('n',n,'mark',mark,'at',newest,'busy',busy,'rows',rows_json);
end $$;

-- 主播歌本上的字跟著改好（同一個歌曲編號，只換歌名、歌手；版本原本寫在歌名裡的，搬到版本欄才不會不見）
create or replace function papa_song_confirm_text(room text,song text,title_text text,artist_text text,label text,actor_id text,variant uuid) returns text language plpgsql security definer set search_path=public as $$
declare data_now jsonb;rev bigint;room_space text;
begin
 select data into data_now from papa_v2_entities where kind='songs' and id=song and data->>'streamer_id'=room;
 if data_now is null or trim(coalesce(title_text,''))='' or trim(coalesce(artist_text,''))='' or data_now->>'title'=title_text and data_now->>'artist'=artist_text then return '';end if;
 -- 歌本裡已經有同名同歌手、同版本的：不改，免得變成兩首一樣的
 if exists(select 1 from papa_v2_entities o where o.kind='songs' and o.id<>song and o.data->>'streamer_id'=room and papa_catalog_normalize(o.data->>'title')=papa_catalog_normalize(title_text) and papa_catalog_normalize(o.data->>'artist')=papa_catalog_normalize(artist_text)
  and papa_catalog_version_key(o.data->>'version')=papa_catalog_version_key(coalesce(nullif(data_now->>'version',''),label))) then return 'dup';end if;
 select space_id into room_space from papa_space_streamers where streamer_id=room;
 select revision into rev from papa_v2_revision where id=1;
 perform papa_room_admin_commit(rev,jsonb_build_array(jsonb_build_object('kind','songs','id',song,'data',jsonb_build_object('songId',song,'streamer_id',room,'title',title_text,'artist',artist_text)
   ||case when trim(coalesce(data_now->>'version',''))='' and trim(coalesce(label,''))<>'' then jsonb_build_object('version',label) else '{}'::jsonb end)),'[]'::jsonb,
  jsonb_build_object('role','super_admin','action','catalog_master_sync','streamer_id',room,'space_id',room_space,'catalog_actor',actor_id,'variant_id',variant),'[]'::jsonb,room);
 return 'done';
end $$;

-- 主播的答案，一次最多 40 首。每一首各自處理：有一首不行，別首照樣存好。
--   how：keep 我打的沒錯｜use 改成 fields 裡的字｜mine 同一首，但我寫的才對（跟別的主播不一樣，請總裁決定）
create or replace function papa_song_confirm_answer(room_id text,answers jsonb,actor_id text) returns jsonb language plpgsql security definer set search_path=public as $$
declare a jsonb;k papa_catalog_checks;c papa_catalog_candidates;v papa_catalog_variants;plan jsonb;meta jsonb;fields jsonb;target uuid;text_state text;how text;out_rows jsonb='[]';
begin
 if coalesce(actor_id,'')='' or coalesce(room_id,'')='' or jsonb_typeof(answers) is distinct from 'array' or jsonb_array_length(answers) not between 1 and 40 then raise exception 'CATALOG_METADATA_INVALID';end if;
 perform 1 from papa_v2_revision where id=1 for update;
 perform pg_advisory_xact_lock(hashtext('papa_catalog_judge'));
 for a in select * from jsonb_array_elements(answers) loop
  begin
   how=a->>'how';fields=coalesce(a->'fields','{}');target=null;text_state='';v=null;
   if how not in ('keep','use','mine') or jsonb_typeof(fields)<>'object' or exists(select 1 from jsonb_each(fields) kv where kv.key not in ('title','artist','performerType') or jsonb_typeof(kv.value)<>'string' or length(kv.value #>> '{}')>300)
    or fields ? 'title' and trim(fields->>'title')='' or fields ? 'artist' and trim(fields->>'artist')='' or how='use' and not fields ?| array['title','artist'] then raise exception 'CATALOG_METADATA_INVALID';end if;
   select * into k from papa_catalog_checks where id=(a->>'id')::uuid for update;
   if found then select * into c from papa_catalog_candidates where id=k.candidate_id for update;end if;
   -- 不是自己歌本的、剛剛改過的、別台已經按過的：不動
   if k.id is null or c.id is null or c.streamer_id<>room_id or k.state<>'look' or k.found->>'kind'='clash' or k.updated_at is distinct from (a->>'updatedAt')::timestamptz or c.status<>'pending' or c.source_hash<>k.source_hash then
    out_rows=out_rows||jsonb_build_array(jsonb_build_object('id',a->>'id','stale',true));continue;
   end if;

   if how='mine' then
    -- 對方是曲庫裡的哪一首：核對的時候就找到的那一首
    select x.* into v from jsonb_array_elements(case when jsonb_typeof(k.found->'options')='array' then k.found->'options' else '[]' end) with ordinality q(o,i) join papa_catalog_variants x on x.id::text=o->>'id' and x.active order by (o->>'id'=a->>'other') desc nulls last,i limit 1;
    if found then
     update papa_catalog_checks set found=(k.found-'options')||jsonb_build_object('kind','clash','was',k.found->>'kind','other',jsonb_strip_nulls(jsonb_build_object('variantId',v.id,'title',v.title,'artist',v.artist,'whoId',
       (select l.streamer_id from papa_catalog_song_links l join papa_v2_entities e on e.kind='songs' and e.id=l.song_id where l.variant_id=v.id and l.streamer_id<>room_id order by l.linked_at limit 1)))),decided_by=actor_id,updated_at=clock_timestamp() where id=k.id;
     out_rows=out_rows||jsonb_build_array(jsonb_build_object('id',k.id,'songId',c.song_id,'asked',true));continue;
    end if;
    how='keep';fields='{}'; -- 對方那首已經不在曲庫了，就照主播寫的放
   end if;

   -- 主播貼簡體字的：放進曲庫的都是繁體（found.use 是核對時查到的正式寫法）；他自己改的字優先
   meta=case when jsonb_typeof(k.found->'use')='object' then k.found->'use' else '{}'::jsonb end||fields;
   if not meta ? 'title' then meta=meta-'versionLabel';end if;
   c.edited_metadata=coalesce(c.edited_metadata,'{}')||meta;
   plan=papa_catalog_auto_plan(c);
   if plan is null or (plan->>'gone')::boolean then out_rows=out_rows||jsonb_build_array(jsonb_build_object('id',k.id,'stale',true));continue;end if;
   if plan->>'rule'='skip' then raise exception 'CATALOG_METADATA_INVALID';end if;
   update papa_catalog_candidates set edited_metadata=c.edited_metadata where id=c.id;
   -- 跟系統自己核對過的走同一條路：上鎖，只能動這一首和系統自己加的歌。總裁從曲庫拿掉過的（off）不會被放回去，主播歌本照樣能用
   perform set_config('papa.catalog_auto',c.streamer_id||'|'||c.song_id,true);
   target=papa_catalog_auto_apply(c,plan,'system');
   perform set_config('papa.catalog_auto','',true);
   select * into v from papa_catalog_variants where id=target;
   update papa_catalog_checks set state='done',outcome=case when meta ?| array['title','artist'] then 'self-fixed' else 'self-kept' end,decided_by=actor_id,updated_at=clock_timestamp() where id=k.id;
   if meta ?| array['title','artist'] then
    text_state=papa_song_confirm_text(c.streamer_id,c.song_id,coalesce(v.title,plan->>'title',c.edited_metadata->>'title',c.title),coalesce(v.artist,plan->>'artist',c.edited_metadata->>'artist',c.artist),coalesce(nullif(v.version_label,''),plan->>'label',''),actor_id,target);
    if text_state='done' then
     -- 字改了，核對用的記號跟著換；接到哪一首不變
     update papa_catalog_candidates p set status=case when target is null then 'removed' else 'approved' end,reviewed_by='auto:'||(plan->>'rule'),reviewed_at=now(),review_group=null,updated_at=clock_timestamp() where p.id=c.id returning * into c;
     update papa_catalog_song_links l set source_hash=c.source_hash where l.streamer_id=c.streamer_id and l.song_id=c.song_id and l.variant_id=target;
    end if;
   end if;
   out_rows=out_rows||jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id',k.id,'songId',c.song_id,'title',v.title,'artist',v.artist,'version',v.version_label,'catalogStatus',case when target is null then 'unlinked' else 'linked' end,'catalogVariantId',target,'dup',case when text_state='dup' then true end,'fixed',case when text_state='done' then true end)));
  exception when others then
   out_rows=out_rows||jsonb_build_array(jsonb_build_object('id',a->>'id','failed',true,'why',left(sqlerrm,80)));
  end;
 end loop;
 return out_rows;
end $$;

-- 兩位主播寫的不一樣，總裁決定：theirs 用曲庫那位的｜mine 用這位主播的（曲庫那首和用它的歌本一起改）｜apart 不是同一首，分開放
create or replace function papa_song_clash_decide(check_id uuid,expected_updated timestamptz,action text,actor_id text) returns jsonb language plpgsql security definer set search_path=public as $$
declare k papa_catalog_checks;c papa_catalog_candidates;o papa_catalog_variants;
begin
 if coalesce(actor_id,'')='' or action not in ('theirs','mine','apart') then raise exception 'CATALOG_METADATA_INVALID';end if;
 perform 1 from papa_v2_revision where id=1 for update;
 perform pg_advisory_xact_lock(hashtext('papa_catalog_judge'));
 select * into k from papa_catalog_checks where id=check_id for update;
 if not found or k.state<>'look' or k.updated_at is distinct from expected_updated or k.found->>'kind' is distinct from 'clash' then raise exception 'CATALOG_SELECTION_STALE';end if;
 if action='apart' then return papa_catalog_check_decide(check_id,expected_updated,'save','{}',actor_id);end if;
 select * into c from papa_catalog_candidates where id=k.candidate_id;
 select * into o from papa_catalog_variants where id=(k.found->'other'->>'variantId')::uuid and active;
 if c.id is null or o.id is null then raise exception 'CATALOG_SELECTION_STALE';end if;
 if action='theirs' then return papa_catalog_check_decide(check_id,expected_updated,'save',case when papa_catalog_normalize(c.title)=papa_catalog_normalize(o.title) then '{}'::jsonb else jsonb_build_object('title',o.title) end||case when papa_catalog_artist_set(c.artist)=papa_catalog_artist_set(o.artist) then '{}'::jsonb else jsonb_build_object('artist',o.artist) end,actor_id);end if;
 perform papa_catalog_update_variant_synced(o.id,jsonb_build_object('title',case when papa_catalog_normalize(c.title)=papa_catalog_normalize(o.title) then o.title else trim(c.title) end,'artist',case when papa_catalog_artist_set(c.artist)=papa_catalog_artist_set(o.artist) then o.artist else trim(c.artist) end,'versionLabel',o.version_label),null,o.updated_at,actor_id);
 return papa_catalog_check_decide(check_id,expected_updated,'save','{}',actor_id);
end $$;

-- ── 總裁那一頁 ──
-- look＝要她決定的（兩位主播寫的不一樣）；waiting＝等主播自己確認的，每位還剩幾首、這 30 天好了幾首
create or replace function papa_catalog_auto_summary() returns jsonb language sql stable security definer set search_path=public as $$
 select x.j||jsonb_build_object('look',(select count(*) from papa_catalog_checks_open() where candidate_id is not null and found->>'kind'='clash'),'old',(select count(*) from papa_catalog_checks_open() where variant_id is not null),
  'queued',(select count(*) from papa_catalog_checks where state='queued' and candidate_id is not null),'oldQueued',(select count(*) from papa_catalog_checks where state='queued' and variant_id is not null),
  'issues',(select count(*) from papa_catalog_issue_reports where status='pending'),
  'waiting',(select coalesce(jsonb_agg(jsonb_build_object('streamerId',w.streamer_id,'left',w.n,'done',(select count(*) from papa_catalog_checks d join papa_catalog_candidates p on p.id=d.candidate_id where p.streamer_id=w.streamer_id and d.outcome like 'self-%' and d.updated_at>now()-interval '30 days')) order by w.n desc,w.streamer_id),'[]')
   from (select c.streamer_id,count(*) n from papa_catalog_checks_open() k join papa_catalog_candidates c on c.id=k.candidate_id where coalesce(k.found->>'kind','')<>'clash' group by c.streamer_id) w))
 from (select jsonb_build_object('total',count(*) filter(where r not in ('same','exact')),'same',count(*) filter(where r in ('same','exact'))) j
 from (select substr(reviewed_by,6) r from papa_catalog_candidates where reviewed_by like 'auto:%' and reviewed_by<>'auto:gone' and reviewed_at>now()-interval '30 days') y) x;
$$;
-- 多一種可以看：only_waiting＝等主播自己確認的。舊的伺服器程式不給這個參數，照樣能用
drop function if exists papa_catalog_check_page(int,int,boolean);
create or replace function papa_catalog_check_page(page_limit int default 10,page_offset int default 0,only_library boolean default false,only_waiting boolean default false) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare rows_json jsonb;n int;
begin
 if page_limit is null or page_offset is null or page_limit<1 or page_limit>50 or page_offset<0 or page_offset>10000 then raise exception 'CATALOG_PAGE_LIMIT';end if;
 select count(*) into n from papa_catalog_checks_open() k where (k.variant_id is not null)=coalesce(only_library,false) and (coalesce(only_library,false) or (coalesce(k.found->>'kind','')='clash')<>coalesce(only_waiting,false));
 select coalesce(jsonb_agg(row_json order by created_at desc,id),'[]') into rows_json from (
  select k.id,k.created_at,jsonb_strip_nulls(jsonb_build_object('id',k.id,'kind',case when k.variant_id is null then 'song' else 'library' end,'updatedAt',k.updated_at,'at',k.created_at,
   'title',coalesce(c.title,v.title),'artist',coalesce(c.artist,v.artist),'versionLabel',coalesce(c.version_label,v.version_label),'language',coalesce(c.language_text,v.language_text),'performerType',coalesce(c.performer_type_text,v.performer_type_text),
   'streamerId',c.streamer_id,'streamerCount',case when v.id is not null then (select count(distinct l.streamer_id) from papa_catalog_song_links l where l.variant_id=v.id) end,'found',k.found)) row_json
  from papa_catalog_checks_open() k left join papa_catalog_candidates c on c.id=k.candidate_id left join papa_catalog_variants v on v.id=k.variant_id
  where (k.variant_id is not null)=coalesce(only_library,false) and (coalesce(only_library,false) or (coalesce(k.found->>'kind','')='clash')<>coalesce(only_waiting,false)) order by k.created_at desc,k.id limit page_limit offset page_offset) q;
 -- stuck：伺服器查過但連不上的，她打開頁面時可以用手機代查
 return jsonb_build_object('rows',rows_json,'total',n,'hasMore',page_offset+page_limit<n,'summary',papa_catalog_auto_summary(),
  'stuck',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'artist',x.artist) order by x.created_at),'[]') from (select k.id,c.title,papa_catalog_artist_canonical(c.artist) artist,k.created_at from papa_catalog_checks k join papa_catalog_candidates c on c.id=k.candidate_id where k.state='queued' and k.tries>0 and k.not_before>now() and k.updated_at<now()-interval '90 seconds' order by k.created_at limit 5) x));
end $$;
-- 通知總裁：只有兩位主播寫的不一樣、要她決定的時候才講；查不出來的由主播自己確認，不再吵她
create or replace function papa_catalog_look_notice() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare n int;msg text;hit uuid;
begin
 begin
  if new.state<>'look' or new.candidate_id is null or new.found->>'kind' is distinct from 'clash' or tg_op='UPDATE' and old.state='look' and old.found->>'kind'='clash' then return null;end if;
  select count(*) into n from papa_catalog_checks_open() k where k.candidate_id is not null and k.found->>'kind'='clash';
  msg='共同曲庫有 '||n||' 首，兩位主播寫的不一樣，請妳決定';
  select id into hit from papa_notifications where recipient='__super__' and entity_id='catalog-review' and read_at is null order by created_at desc limit 1;
  if hit is not null then update papa_notifications set body=msg where id=hit;
  else insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id,space_id) values('papa','共同曲庫','__super__','system',2,msg,'catalog-review','space-001');end if;
 exception when others then null;
 end;
 return null;
end $$;
drop trigger if exists papa_catalog_look_notice_t on papa_catalog_checks;
create trigger papa_catalog_look_notice_t after insert or update of state,found on papa_catalog_checks for each row execute function papa_catalog_look_notice();

revoke all on function papa_song_confirm_open(text),papa_song_confirm_rows(text,text),papa_song_confirm_text(text,text,text,text,text,text,uuid),papa_song_confirm_answer(text,jsonb,text),papa_song_clash_decide(uuid,timestamptz,text,text),papa_catalog_check_page(int,int,boolean,boolean),papa_catalog_auto_summary(),papa_catalog_look_notice() from public,anon,authenticated;
grant execute on function papa_song_confirm_rows(text,text),papa_song_confirm_answer(text,jsonb,text),papa_song_clash_decide(uuid,timestamptz,text,text),papa_catalog_check_page(int,int,boolean,boolean),papa_catalog_auto_summary() to service_role;
