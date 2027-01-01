-- 1.3-WRITE.1 第二步：點歌、存歌的時候，整間的資料改跟 Cloudflare 那份拿，資料庫只確認「那份跟現在一模一樣」
-- 1) papa_room_mark：這一間現在的指紋（筆數＋每一筆的版本號加總＋主播名單）。只要有任何一筆變過就不一樣；別的主播那邊有動作不影響。
-- 2) papa_room_write_head：只給服務端。送出前問一次：號碼、指紋、加開額度（這個一定用最新的），還有 Cloudflare 那份的網址和鑰匙。沒開那一間就回 copy=null，照走原本的路。
-- 3) papa_room_pull：多回指紋；存檔用的那份多留「有沒有設密碼」（只有一個 *，密碼本身照樣不給）。
-- 不改任何現有資料；真正存檔照舊由 papa_room_operational_commit_receipted 對號碼，對不上就不存。
-- 還原：ops/room-write-rollback-20270102.sql
begin;
set local lock_timeout='3s';
-- 第二步的開關：哪幾間用省的送法。'{}' 全部照舊（馬上生效）、'{papa}' 只有怕怕、'{*}' 全部。看的共用那份（第一步）不受影響。
alter table public.papa_room_copy_gate add column if not exists write_rooms text[] not null default '{}';
create or replace function public.papa_room_mark(room_id text,allowed_space text)
returns text language sql stable security definer set search_path to 'public' as $function$
 select (select count(*)||'.'||coalesce(sum(e.xmin::text::bigint),0) from papa_v2_entities e where e.kind in ('meta','settings','players')
   or e.space_id=allowed_space and e.kind in ('songs','ledger','queue','crowns','cards','wishes') and e.data->>'streamer_id'=room_id)
  ||'.'||md5(papa_streamer_directory_in_space(allowed_space)::text);
$function$;
revoke all on function public.papa_room_mark(text,text) from public,anon,authenticated;
grant execute on function public.papa_room_mark(text,text) to service_role;

create or replace function public.papa_room_pull(requested_room text,allowed_space text,want jsonb)
returns json language plpgsql stable security definer set search_path to 'public' set statement_timeout to '30s' as $function$
declare base jsonb;room_id text;recent text;w jsonb;maps jsonb='{}';cur jsonb;ref jsonb;known jsonb;out text='';part text;gone text;
 extra text;trim_history boolean;viewer_player text;summary text;pricing text;cat jsonb;rev text;
begin
 base=papa_scoped_snapshot_before_extra_quota(requested_room,allowed_space);rev=base->>'revision';
 select r->>'id' into room_id from jsonb_array_elements(papa_streamer_directory_in_space(allowed_space)) with ordinality entry(r,n)
  where r->>'id'=requested_room or r->>'slug'=requested_room order by n limit 1;
 if room_id is null then raise exception 'UNKNOWN_STREAMER_SPACE';end if;
 recent=to_char(now() at time zone 'UTC'-interval '3 days','YYYY-MM-DD');
 summary=(papa_accounting_summary(allowed_space,room_id,null)-'revision')::text;
 select p.value::text into pricing from papa_space_policies p where p.space_id=allowed_space and p.policy_key='pricing' limit 1;
 cat=papa_catalog_song_metadata_in_space(room_id);
 for w in select value from jsonb_array_elements(want) loop
  trim_history=(w->>'trim')::boolean;viewer_player=w->>'viewer';known=coalesce(w->'known','{}');ref=case when w ? 'base' then maps->(w->>'base') else '{}'::jsonb end;
  extra=(papa_extra_quota_snapshot_metadata(base,requested_room,allowed_space,w->>'quota')-array['rows','revision'])::text;
  with sent as materialized(select e.id,e.kind,'{"kind":'||to_jsonb(e.kind)::text||',"data":'||(case
    when e.kind='meta' and (w->>'full')::boolean then e.data
    when e.kind='meta' then jsonb_set(e.data,'{streamerSettings}',case when e.data->'streamerSettings' ? room_id
      then jsonb_build_object(room_id,e.data->'streamerSettings'->room_id) else '{}'::jsonb end)
    when not trim_history then case when e.kind='players' then (e.data-array['password'])||case when (w->>'full')::boolean and coalesce(e.data->>'password','')<>'' then '{"password":"*"}'::jsonb else '{}'::jsonb end else e.data end -- 存檔用的那份多留「有沒有設密碼」
    when e.data->>'playerId'=viewer_player then case when e.kind='players' and coalesce(e.data->>'password','')<>'' then e.data||'{"password":"*"}' else e.data end -- 只留「有沒有設密碼」
    when e.kind='players' then e.data-array['ids','names','certification','note','password','birthday','welcomeAt','settings']
    when e.kind='ledger' then e.data-array['id','note','at','effective_at','created_at','updated_at','performance_id','settlement_id','source_transaction_id','allocation_id','reversal_id','correction_of','accounting_kind','queueId','learn','venue']
    when e.kind='queue' and e.data->>'status' in ('completed','cancelled','stored') and coalesce(e.data->>'updated_at',e.data->>'at','')<recent
      and greatest(e.data->>'at',e.data->>'acceptedAt',e.data->>'completedAt',e.data->>'effective_at',e.data->>'quota_effective_at',e.data->>'created_at')<recent
      and least(e.data->>'at',e.data->>'acceptedAt',e.data->>'completedAt',e.data->>'effective_at',e.data->>'quota_effective_at',e.data->>'created_at')>='2020'
     then (e.data-array['id','fees','completion_created_at','effective_at','acceptedAt','preparationStartedAt','preparationEndsAt','readyAt','created_at','updated_at','completedAt','at','achievement_tags','acknowledgedAt','performance_id','settlement_id','createdAt','quota_effective_at','quota_original_at','quota_decided_at','cancelledAt','cancel_settlement','preparationMinutes','loginId','title','artist','note','requestNote','source_transaction_id','allocation_id','consumed_storage_pool','crownId','price','venue','source','stage','awaitingAcknowledgment','awaitingPreparation','recordedAt','items'])
      ||case when jsonb_typeof(e.data->'items')='array' then jsonb_build_object('items',(select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('songId',i->'songId','performances',i->'performances')) order by k),'[]'::jsonb) from jsonb_array_elements(e.data->'items') with ordinality item(i,k)))
         when e.data ? 'items' then jsonb_build_object('items',e.data->'items') else '{}'::jsonb end
    else e.data end)::text||'}' t
   from (select x->>'kind' kind,x->>'id' id,x->'data' data from jsonb_array_elements(base->'rows') x) e),
  cats as materialized(select m->>'songId' id,'cat' kind,(case when trim_history then m-array['catalogStatus','catalogFamilyId','otherStreamerCount'] else m end)::text t from jsonb_array_elements(cat) m),
  both_ as(select * from sent union all select id,kind,t from cats),
  size as(select kind,(power(2,ceil(log(2,greatest(1,count(*)/8.0))))::int-1) mask from both_ group by kind),
  chunks as materialized(select b.kind||':'||(('x'||substr(md5(b.id),1,4))::bit(16)::int & s.mask) k,string_agg(b.t,',' order by b.id) t from both_ b join size s using(kind) group by 1
   union all select 'extra',extra union all select 'summary',summary union all select 'pricing',coalesce(pricing,'null')),
  hashed as materialized(select k,t,substr(encode(sha256(convert_to(t,'UTF8')),'hex'),1,16) h from chunks)
  select (select jsonb_object_agg(k,h) from hashed),
   (select string_agg(to_json(k)::text||':{"h":"'||h||'","v":['||t||']}',',' order by k) from hashed where h is distinct from ref->>k and h is distinct from known->>k),
   (select json_agg(j.k order by j.k)::text from jsonb_object_keys(known) j(k) left join hashed n on n.k=j.k where n.k is null or n.h is not distinct from ref->>j.k)
   into cur,part,gone;
  maps=maps||jsonb_build_object(w->>'c',cur);
  out=out||case when out='' then '' else ',' end||'{"c":'||to_json(w->>'c')::text||',"set":{'||coalesce(part,'')||'},"gone":'||coalesce(gone,'[]')||'}';
 end loop;
 return ('{"version":1,"revision":'||rev||',"mark":'||to_json(papa_room_mark(room_id,allowed_space))::text||',"parts":['||out||']}')::json;
end $function$;
revoke all on function public.papa_room_pull(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.papa_room_pull(text,text,jsonb) to service_role;

create or replace function public.papa_room_write_head(requested_room text,allowed_space text,quota_player text default null)
returns json language plpgsql stable security definer set search_path to 'public' set statement_timeout to '5s' as $function$
declare gate papa_room_copy_gate;dir jsonb;room text;mini jsonb;quota jsonb;
begin
 select * into gate from papa_room_copy_gate where id;
 dir=papa_streamer_directory_in_space(allowed_space);
 select r->>'id' into room from jsonb_array_elements(dir) with ordinality entry(r,n) where r->>'id'=requested_room or r->>'slug'=requested_room order by n limit 1;
 if gate.ping_url is null or gate.pass_hash is null or room is null or allowed_space<>'space-001'
  or not (room=any(gate.write_rooms) or '*'=any(gate.write_rooms))
  or not exists(select 1 from papa_room_copy_rooms c where c.room_id=room) then return json_build_object('version',1,'copy',null);end if;
 -- 加開額度：規則跟整間一起拿的時候一樣，只是只帶「有加開過的人」那幾筆去算
 with asked as materialized(select q.player_id from papa_player_extra_quotas q where q.space_id=allowed_space and q.streamer_id=room union select quota_player where quota_player is not null)
 select jsonb_build_object('rows',jsonb_build_array(jsonb_build_object('kind','meta','id','1','data',jsonb_build_object('streamers',dir)))
   ||coalesce((select jsonb_agg(jsonb_build_object('kind','players','id',e.id,'data','{}'::jsonb)) from papa_v2_entities e join asked a on a.player_id=e.id where e.kind='players'),'[]'::jsonb)
   ||coalesce((select jsonb_agg(jsonb_build_object('kind','queue','id',e.id,'data',e.data)) from papa_v2_entities e where e.kind='queue' and e.space_id=allowed_space and e.data->>'streamer_id'=room
      and e.data->>'status' in ('pending','waiting','completed') and e.data->>'playerId' in (select q.player_id from papa_player_extra_quotas q where q.space_id=allowed_space and q.streamer_id=room)),'[]'::jsonb)) into mini;
 quota=papa_extra_quota_snapshot_metadata(mini,requested_room,allowed_space,quota_player);
 return json_build_object('version',1,'room',room,'revision',(select revision from papa_v2_revision where id=1),'mark',papa_room_mark(room,allowed_space),
  'extraQuotas',quota->'extraQuotas','extraQuotaRights',quota->'extraQuotaRights',
  'copy',json_build_object('url',gate.ping_url,'key',encode(sha256(convert_to(gate.pass_hash||':source','UTF8')),'hex')));
end $function$;
revoke all on function public.papa_room_write_head(text,text,text) from public,anon,authenticated;
grant execute on function public.papa_room_write_head(text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
