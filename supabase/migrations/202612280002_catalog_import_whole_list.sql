-- 批量匯入歌本（12.28-IMP.1）：主播把整份歌單貼上來，一次加好幾百首。
-- 以前是整包交給伺服器一首一首算，歌一多就算不完；現在分批、直接在資料庫裡加。
--   papa_catalog_import_index  比對用的答案本：曲庫每一首的歌名、歌手、版本、語言、歌手類型、幾位主播在用，加上歌手別名。只讀。
--   papa_catalog_import_add    一批最多 100 首，回傳加了哪些、哪些本來就有（had：[第幾首, 那首的編號]）、哪些曲庫剛好沒了（gone）。曲庫有的直接接上（帶語言、歌手類型、標籤、共同歌詞）；沒有的照主播寫的加，
--                              跟以前一樣排隊核對，不會直接進曲庫。同一首送兩次只會有一首，所以斷線可以放心重送。
-- 不改任何已經有的歌。回滾：ops/catalog-import-whole-list-rollback-20261228.sql
begin;

create or replace function public.papa_catalog_import_index() returns jsonb
 language sql stable security definer set search_path=public as $$
 select jsonb_build_object(
  'v',coalesce((select jsonb_agg(jsonb_build_array(v.id,v.title,v.artist,coalesce(v.version_label,''),coalesce(l.name,v.language_text,''),coalesce(p.name,v.performer_type_text,''),coalesce(u.n,0)) order by v.id)
   from papa_catalog_variants v
   join papa_catalog_families f on f.id=v.family_id and f.active
   left join papa_catalog_languages l on l.id=v.language_id
   left join papa_catalog_performer_types p on p.id=v.performer_type_id
   left join (select variant_id,count(*)::int n from papa_catalog_song_links group by variant_id) u on u.variant_id=v.id
   where v.active),'[]'::jsonb),
  'a',coalesce((select jsonb_object_agg(alias,canonical) from papa_catalog_artist_aliases),'{}'::jsonb))
$$;

-- items：[{k:第幾首, v:曲庫編號}] 或 [{k, title, artist, lang, type, version}]，兩種都可以多帶 tags、isNew（新練）、murmur（碎碎念）
-- 曲庫有的歌：有帶 tags（空的也算）就照她的；沒帶就用曲庫建議的標籤
create or replace function public.papa_catalog_import_add(room_id text,items jsonb,actor_id text) returns jsonb
 language plpgsql security definer set search_path=public as $$
declare item jsonb;v record;song_key text;song_data jsonb;stamp text;order_pos int;current_revision bigint;room_exists boolean;
 known jsonb;mark text;row_tags text[];typed text[]='{}';old_tags jsonb;more_tags text[];
 song_title text;song_artist text;label text;ids jsonb='[]'::jsonb;had jsonb='[]'::jsonb;gone jsonb='[]'::jsonb;added int=0;linked int=0;
begin
 if coalesce(room_id,'')='' or coalesce(actor_id,'')='' or jsonb_typeof(items) is distinct from 'array'
  or jsonb_array_length(items) not between 1 and 100 then raise exception 'CATALOG_IMPORT_LIMIT';end if;
 -- 還沒開放的主播頁也可以先把歌本放進來
 select exists(select 1 from papa_v2_entities m cross join lateral jsonb_array_elements(coalesce(m.data->'streamers','[]'::jsonb)) room
  where m.kind='meta' and m.id='1' and room->>'id'=room_id) into room_exists;
 if not room_exists then raise exception 'CATALOG_ROOM_MISSING';end if;
 select revision into current_revision from papa_v2_revision where id=1 for update;
 select coalesce(max(case when data->>'_order'~'^[0-9]+$' then (data->>'_order')::int else 0 end),-1) into order_pos from papa_v2_entities where kind='songs';
 -- 歌本裡已經有的（歌名|歌手|版本 → 那首的編號）：接在曲庫上的，用曲庫的歌名、歌手、版本來比
 select coalesce(jsonb_object_agg(s.mark,s.id),'{}'::jsonb)||coalesce(jsonb_object_agg(s.variant_id::text,s.id) filter(where s.variant_id is not null),'{}'::jsonb) into known from (
  select papa_catalog_normalize(coalesce(cv.title,e.data->>'title',''))||'|'||papa_catalog_normalize(coalesce(cv.artist,e.data->>'artist',''))||'|'||
   regexp_replace(papa_catalog_normalize(coalesce(cv.version_label,e.data->>'version','')),'^(原版|原唱|原唱版)$','') mark,cv.id variant_id,e.id
  from papa_v2_entities e left join papa_catalog_song_links l on l.streamer_id=room_id and l.song_id=e.id left join papa_catalog_variants cv on cv.id=l.variant_id
  where e.kind='songs' and e.data->>'streamer_id'=room_id) s;

 for item in select value from jsonb_array_elements(items) loop
  row_tags=coalesce((select array_agg(distinct left(trim(t),50)) from jsonb_array_elements_text(case when jsonb_typeof(item->'tags')='array' then item->'tags' else '[]'::jsonb end) t where trim(t)<>'' and trim(t)<>'新練'),'{}');
  row_tags=row_tags[1:20];
  stamp=to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');song_key=gen_random_uuid()::text;
  if coalesce(item->>'v','')<>'' then
   select cv.id,cv.title,cv.artist,cv.version_label,cv.suggested_tags,coalesce(l.name,nullif(cv.language_text,''),'華語') lang,coalesce(p.name,nullif(cv.performer_type_text,''),'其他') kind into v
    from papa_catalog_variants cv join papa_catalog_families f on f.id=cv.family_id and f.active
    left join papa_catalog_languages l on l.id=cv.language_id left join papa_catalog_performer_types p on p.id=cv.performer_type_id
    where cv.id=(item->>'v')::uuid and cv.active;
   if not found then gone=gone||jsonb_build_array(item->'k');continue;end if;
   mark=papa_catalog_normalize(v.title)||'|'||papa_catalog_normalize(v.artist)||'|'||regexp_replace(papa_catalog_normalize(coalesce(v.version_label,'')),'^(原版|原唱|原唱版)$','');
   if known ? v.id::text or known ? mark then had=had||jsonb_build_array(jsonb_build_array(item->'k',coalesce(known->v.id::text,known->mark)));continue;end if;
   song_title=v.title;song_artist=v.artist;if not item ? 'tags' then row_tags=coalesce(v.suggested_tags,'{}'::text[]);end if;
   song_data=jsonb_build_object('cat',v.lang,'artistType',v.kind,'tags',to_jsonb(row_tags));
  else
   song_title=left(trim(coalesce(item->>'title','')),200);song_artist=left(trim(coalesce(item->>'artist','')),200);label=left(trim(coalesce(item->>'version','')),120);
   if song_title='' or song_artist='' or papa_catalog_normalize(song_title)='' then raise exception 'CATALOG_IMPORT_INCOMPLETE';end if;
   mark=papa_catalog_normalize(song_title)||'|'||papa_catalog_normalize(song_artist)||'|'||regexp_replace(papa_catalog_normalize(label),'^(原版|原唱|原唱版)$','');
   if known ? mark then had=had||jsonb_build_array(jsonb_build_array(item->'k',known->mark));continue;end if;
   song_data=jsonb_build_object('cat',coalesce(nullif(replace(left(trim(coalesce(item->>'lang','')),20),'國語','華語'),''),'華語'),'artistType',coalesce(nullif(left(trim(coalesce(item->>'type','')),20),''),'其他'),
    'tags',to_jsonb(row_tags))||case when label<>'' then jsonb_build_object('version',label) else '{}'::jsonb end;
  end if;
  typed=typed||row_tags;order_pos=order_pos+1;
  if (item->>'isNew')='true' then song_data=song_data||jsonb_build_object('new',true,'newPracticeAt',stamp,'tags',(song_data->'tags')||'["新練"]'::jsonb);else song_data=song_data||jsonb_build_object('new',false);end if;
  song_data=song_data||jsonb_build_object('songId',song_key,'streamer_id',room_id,'title',song_title,'artist',song_artist,'hidden',false,'murmur',left(trim(coalesce(item->>'murmur','')),40),'lyrics','',
   'playAdjustment',0,'creditCost',1,'shortMode','repeat','pairSongIds','[]'::jsonb,'_order',order_pos,'created_at',stamp,'createdAt',stamp);
  -- 曲庫有的這裡就接好，不用再判斷；沒有的讓系統照平常的規則核對
  perform set_config('papa.actor_context',jsonb_build_object('role','catalog-service','streamer_id',room_id,'action',case when coalesce(item->>'v','')<>'' then 'catalog_batch_add' else 'import' end,'actor_id',actor_id)::text,true);
  insert into papa_v2_entities(kind,id,data) values('songs',song_key,song_data);
  if coalesce(item->>'v','')<>'' then
   insert into papa_catalog_song_links(streamer_id,song_id,variant_id,source_hash) values(room_id,song_key,v.id,papa_catalog_source_hash(song_data))
    on conflict on constraint papa_catalog_song_links_pkey do update set variant_id=excluded.variant_id,source_hash=excluded.source_hash,linked_at=now();
   insert into papa_catalog_lyric_selections(streamer_id,song_id,variant_id,mode,body) values(room_id,song_key,v.id,'shared',null)
    on conflict on constraint papa_catalog_lyric_selections_pkey do update set variant_id=excluded.variant_id,mode=excluded.mode,body=excluded.body;
   update papa_catalog_candidates c set status='approved',reviewed_by=papa_catalog_import_add.actor_id,reviewed_at=now(),updated_at=now() where c.streamer_id=room_id and c.song_id=song_key;
   known=known||jsonb_build_object(v.id::text,song_key);linked=linked+1;
  end if;
  known=known||jsonb_build_object(mark,song_key);added=added+1;ids=ids||to_jsonb(song_key);
 end loop;

 if added>0 then
  -- 用到的標籤（自己寫的、曲庫建議的）收進這位主播的標籤清單，跟從共同曲庫加歌時一樣
  select m.data->'streamerSettings'->room_id->'tags' into old_tags from papa_v2_entities m where m.kind='meta' and m.id='1' and m.data->'streamerSettings' ? room_id;
  if found then
   select array_agg(distinct t) into more_tags from unnest(typed) t where not coalesce(old_tags,'[]'::jsonb) ? t;
   if cardinality(more_tags)>0 then
    perform set_config('papa.actor_context',jsonb_build_object('role','catalog-service','streamer_id',room_id,'action','import','actor_id',actor_id)::text,true);
    update papa_v2_entities set data=jsonb_set(data,array['streamerSettings',room_id,'tags'],coalesce(old_tags,'[]'::jsonb)||to_jsonb(more_tags)) where kind='meta' and id='1';
    if room_id='papa' then update papa_v2_entities set data=jsonb_set(data,'{tags}',coalesce(data->'tags','[]'::jsonb)||(select coalesce(jsonb_agg(t),'[]'::jsonb) from unnest(more_tags) t where not coalesce(data->'tags','[]'::jsonb) ? t)) where kind='settings' and id='1';end if;
   end if;
  end if;
  update papa_v2_revision set revision=current_revision+1 where id=1;current_revision=current_revision+1;
  insert into papa_catalog_audit(actor_id,action,details) values(actor_id,'import_add',jsonb_build_object('streamerId',room_id,'songIds',ids,'count',added,'linked',linked));
 end if;
 return jsonb_build_object('added',added,'linked',linked,'had',had,'gone',gone,'songIds',ids,'revision',current_revision);
end $$;

revoke all on function public.papa_catalog_import_index(),public.papa_catalog_import_add(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.papa_catalog_import_index(),public.papa_catalog_import_add(text,jsonb,text) to service_role;

-- 主播帳號寫入資料庫要經過權限檢查，名單上多這一支。只加名字，其他一個字都不動；跟預期的不一樣就停下來。
do $$
declare def text;name constant text='''papa_catalog_batch_add''';
begin
 select pg_get_functiondef('public.papa_management_guarded_rpc(text,jsonb,jsonb)'::regprocedure) into def;
 if position('papa_catalog_import_add' in def)=0 then
  if (length(def)-length(replace(def,name,'')))/length(name)<>1 then raise exception 'GUARDED_RPC_LIST_CHANGED';end if;
  execute replace(def,name,name||',''papa_catalog_import_add''');
 end if;
end $$;

notify pgrst,'reload schema';
commit;
