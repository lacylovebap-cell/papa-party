-- 退回 202701010040_song_confirm.sql：查不出來的新歌又全部回到總裁那一頁。先退前端和 party-api，再跑這個。
-- 主播已經確認好、放進曲庫的歌都留著；請總裁決定到一半的（clash），也會回到總裁那一頁，用原本的方式看。
begin;
update papa_catalog_checks set found=(found-'other'-'was')||jsonb_build_object('kind',coalesce(nullif(found->>'was',''),'others'),'options',jsonb_build_array(jsonb_build_object('id',found->'other'->>'variantId','title',found->'other'->>'title','artist',found->'other'->>'artist'))),updated_at=clock_timestamp() where state='look' and found->>'kind'='clash';
drop function if exists papa_song_confirm_answer(text,jsonb,text);
drop function if exists papa_song_confirm_text(text,text,text,text,text,text,uuid);
drop function if exists papa_song_confirm_rows(text,text);
drop function if exists papa_song_confirm_open(text);
drop function if exists papa_song_clash_decide(uuid,timestamptz,text,text);
drop function if exists papa_catalog_check_page(int,int,boolean,boolean);
create or replace function papa_catalog_auto_summary() returns jsonb language sql stable security definer set search_path=public as $$
 select x.j||jsonb_build_object('look',(select count(*) from papa_catalog_checks_open() where candidate_id is not null),'old',(select count(*) from papa_catalog_checks_open() where variant_id is not null),
  'queued',(select count(*) from papa_catalog_checks where state='queued' and candidate_id is not null),'oldQueued',(select count(*) from papa_catalog_checks where state='queued' and variant_id is not null),
  'issues',(select count(*) from papa_catalog_issue_reports where status='pending'))
 from (select jsonb_build_object('total',count(*) filter(where r not in ('same','exact')),'same',count(*) filter(where r in ('same','exact'))) j
 from (select substr(reviewed_by,6) r from papa_catalog_candidates where reviewed_by like 'auto:%' and reviewed_by<>'auto:gone' and reviewed_at>now()-interval '30 days') y) x;
$$;
create or replace function papa_catalog_check_page(page_limit int default 10,page_offset int default 0,only_library boolean default false) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare rows_json jsonb;n int;
begin
 if page_limit is null or page_offset is null or page_limit<1 or page_limit>50 or page_offset<0 or page_offset>10000 then raise exception 'CATALOG_PAGE_LIMIT';end if;
 select count(*) into n from papa_catalog_checks_open() where (variant_id is not null)=coalesce(only_library,false);
 select coalesce(jsonb_agg(row_json order by created_at desc,id),'[]') into rows_json from (
  select k.id,k.created_at,jsonb_strip_nulls(jsonb_build_object('id',k.id,'kind',case when k.variant_id is null then 'song' else 'library' end,'updatedAt',k.updated_at,'at',k.created_at,
   'title',coalesce(c.title,v.title),'artist',coalesce(c.artist,v.artist),'versionLabel',coalesce(c.version_label,v.version_label),'language',coalesce(c.language_text,v.language_text),'performerType',coalesce(c.performer_type_text,v.performer_type_text),
   'streamerId',c.streamer_id,'streamerCount',case when v.id is not null then (select count(distinct l.streamer_id) from papa_catalog_song_links l where l.variant_id=v.id) end,'found',k.found)) row_json
  from papa_catalog_checks_open() k left join papa_catalog_candidates c on c.id=k.candidate_id left join papa_catalog_variants v on v.id=k.variant_id
  where (k.variant_id is not null)=coalesce(only_library,false) order by k.created_at desc,k.id limit page_limit offset page_offset) q;
 -- stuck：伺服器查過但連不上的，她打開頁面時可以用手機代查
 return jsonb_build_object('rows',rows_json,'total',n,'hasMore',page_offset+page_limit<n,'summary',papa_catalog_auto_summary(),
  'stuck',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'artist',x.artist) order by x.created_at),'[]') from (select k.id,c.title,papa_catalog_artist_canonical(c.artist) artist,k.created_at from papa_catalog_checks k join papa_catalog_candidates c on c.id=k.candidate_id where k.state='queued' and k.tries>0 and k.not_before>now() and k.updated_at<now()-interval '90 seconds' order by k.created_at limit 5) x));
end $$;
create or replace function papa_catalog_look_notice() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare n int;msg text;hit uuid;
begin
 begin
  if new.state<>'look' or new.candidate_id is null or tg_op='UPDATE' and old.state='look' then return null;end if;
  select count(*) into n from papa_catalog_checks_open() where candidate_id is not null;
  msg='共同曲庫有 '||n||' 首新歌要妳看一下';
  select id into hit from papa_notifications where recipient='__super__' and entity_id='catalog-review' and read_at is null order by created_at desc limit 1;
  if hit is not null then update papa_notifications set body=msg where id=hit;
  else insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id,space_id) values('papa','共同曲庫','__super__','system',2,msg,'catalog-review','space-001');end if;
 exception when others then null;
 end;
 return null;
end $$;
drop trigger if exists papa_catalog_look_notice_t on papa_catalog_checks;
create trigger papa_catalog_look_notice_t after insert or update of state on papa_catalog_checks for each row execute function papa_catalog_look_notice();
revoke all on function papa_catalog_check_page(int,int,boolean),papa_catalog_auto_summary(),papa_catalog_look_notice() from public,anon,authenticated;
grant execute on function papa_catalog_check_page(int,int,boolean),papa_catalog_auto_summary() to service_role;
commit;
