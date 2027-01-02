-- 1.3-WRITE.2 點歌、存歌要用的那份跟著畫面一起更新，隔一陣子第一下才不用等。這裡把它算得輕一點：
-- 1) 存檔用的那份（full）跟主播看的那份只差玩家名單和主播設定，其他歌單、存歌、待播一模一樣，不再重算一遍。
-- 2) 同一次裡，同一位玩家的加開額度只算一次。
-- 3) 每次喊「有變」多帶一個編號（哪一次存檔），拿整間的時候也說「看到哪一次為止」。共用那份就知道剛剛已經拿到了，不用同一件事拿兩次。
-- 其他回的內容跟 202701020005 一樣；不改任何現有資料，點歌、存歌的規則和存檔都沒動。還原：ops/room-pull-rollback-20270102.sql
begin;
set local lock_timeout='3s';
create or replace function public.papa_room_pull(requested_room text,allowed_space text,want jsonb)
returns json language plpgsql stable security definer set search_path to 'public' set statement_timeout to '30s' as $function$
declare base jsonb;room_id text;recent text;w jsonb;maps jsonb='{}';cur jsonb;ref jsonb;known jsonb;out text='';part text;gone text;
 extra text;trim_history boolean;viewer_player text;summary text;pricing text;cat jsonb;rev text;quota text='-';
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
  -- 同一位玩家的加開額度這次算過就不再算
  if extra is null or quota is distinct from w->>'quota' then quota=w->>'quota';extra=(papa_extra_quota_snapshot_metadata(base,requested_room,allowed_space,quota)-array['rows','revision'])::text;end if;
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
   from (select x->>'kind' kind,x->>'id' id,x->'data' data from jsonb_array_elements(base->'rows') x
    where (w->>'full')::boolean is not true or coalesce(ref,'{}')='{}' or x->>'kind' in ('meta','players')) e), -- 存檔用的那份跟主播看的只差名單和主播設定，其他的不用再算一遍
  cats as materialized(select m->>'songId' id,'cat' kind,(case when trim_history then m-array['catalogStatus','catalogFamilyId','otherStreamerCount'] else m end)::text t from jsonb_array_elements(cat) m where (w->>'full')::boolean is not true or coalesce(ref,'{}')='{}'),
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
 return ('{"version":1,"revision":'||rev||',"mark":'||to_json(papa_room_mark(room_id,allowed_space))::text||',"seen":'||to_json(pg_current_snapshot()::text)::text||',"parts":['||out||']}')::json;
end $function$;
revoke all on function public.papa_room_pull(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.papa_room_pull(text,text,jsonb) to service_role;

create or replace function public.papa_room_copy_say(rooms text[],signed_out boolean default false)
returns void language plpgsql volatile security definer set search_path to 'public' as $function$
declare gate papa_room_copy_gate;said text=coalesce(current_setting('papa.room_copy_said',true),'');fresh text[];
begin
 select * into gate from papa_room_copy_gate where id;
 if gate.ping_url is null or gate.pass_hash is null then return;end if;
 if '*'=any(rooms) then fresh=array['*'];
 else select array_agg(distinct r) into fresh from unnest(rooms) r join papa_room_copy_rooms c on c.room_id=r;end if;
 if fresh is null or not exists(select 1 from papa_room_copy_rooms) then return;end if;
 if not signed_out then
  select array_agg(r) into fresh from unnest(fresh) r where position('|*|' in said)=0 and position('|'||r||'|' in said)=0;
  if fresh is null then return;end if;
  perform set_config('papa.room_copy_said',said||'|'||array_to_string(fresh,'|')||'|',true);
 end if;
 perform net.http_post(url:=gate.ping_url||'/changed',body:=jsonb_build_object('rooms',fresh,'signedOut',signed_out,'tx',pg_current_xact_id()::text),
  headers:=jsonb_build_object('Content-Type','application/json','x-key',gate.pass_hash),timeout_milliseconds:=3000);
exception when others then null; -- 喊不出去就算了，那邊每分鐘會自己對一次
end $function$;
revoke all on function public.papa_room_copy_say(text[],boolean) from public,anon,authenticated;
commit;
