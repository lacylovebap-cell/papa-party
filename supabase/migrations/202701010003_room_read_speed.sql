-- 01.01-SPEED.1 開主播頁更快、少用流量（不改資料、不改畫面）
-- 1) papa_accounting_summary：今日帳改成先整理好再對，不再每一筆都把整份紀錄重掃一遍。算法、欄位、結果都一樣。
-- 2) papa_room_read：整頁讀取一次給齊；內容跟上次一樣只回「沒變」。只讀，不寫任何資料。
-- 退回：ops/room-read-speed-rollback-20270101.sql（先退 party-api 再跑；party-api 找不到 papa_room_read 時會自動用舊方式讀）
begin;
create or replace function public.papa_accounting_summary(requested_space text, requested_room text, requested_day date)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
 set "TimeZone" to 'Asia/Taipei'
 set statement_timeout to '30s'
as $function$
-- 2027-01-01 加速：算出來的數字和舊版完全一樣，只是「每首待播去找它的存歌來源」
-- 從逐筆比對（歌越多越慢，平方成長）改成先整理一次來源、再一次比對完。
declare result jsonb;start_at timestamptz;end_at timestamptz;rollover smallint;
begin
 if not exists(select 1 from papa_space_streamers where space_id=requested_space and streamer_id=requested_room) then raise exception 'ACCOUNTING_SCOPE_INVALID';end if;
 select accounting_rollover_hour into rollover from papa_spaces where id=requested_space;
 requested_day:=coalesce(requested_day,((now() at time zone 'Asia/Taipei')-make_interval(hours=>rollover))::date);
 start_at=(requested_day::timestamp+make_interval(hours=>rollover)) at time zone 'Asia/Taipei';end_at=start_at+interval '1 day';
 with receipt_audit as materialized(select entity_kind,entity_id,action,created_at,before_data,after_data from papa_events where entity_kind in ('ledger','queue') and streamer_id=requested_room and created_at>=start_at and created_at<end_at),
 withdrawn_receipts as(select distinct entity_id from receipt_audit d where d.entity_kind='ledger' and d.after_data is null and d.before_data is not null and d.before_data->>'queueId' is null and coalesce(d.before_data->'conversion','false')<>'true'::jsonb),
 withdrawn_groups as materialized(
  select distinct g.allocation_id from receipt_audit h join withdrawn_receipts d using(entity_id)
   cross join lateral(values(h.before_data->>'allocation_id'),(h.after_data->>'allocation_id')) g(allocation_id) where h.entity_kind='ledger' and g.allocation_id is not null
  union
  -- Older allocate reduced the receipt in place without storing its group on
  -- the parent. Link only an unambiguous, same-transaction Audit allocation;
  -- missing source IDs alone never invalidate legacy receipts.
  select distinct a.after_data->>'allocation_id' from receipt_audit h join withdrawn_receipts d using(entity_id)
   join receipt_audit a on a.entity_kind='queue' and a.action='allocate' and a.created_at=h.created_at
    and a.after_data->>'playerId'=coalesce(h.after_data->>'playerId',h.before_data->>'playerId')
    and coalesce(a.after_data->>'allocation_storage_pool','shengma')=coalesce(h.after_data->>'storage_pool',h.before_data->>'storage_pool','shengma')
   where h.entity_kind='ledger' and h.action='allocate' and coalesce(h.after_data->>'queueId',h.before_data->>'queueId') is null
    and coalesce(h.after_data->'conversion',h.before_data->'conversion','false')<>'true'::jsonb and a.after_data->>'allocation_id' is not null
    and not exists(select 1 from receipt_audit other where other.entity_kind='ledger' and other.action='allocate' and other.created_at=h.created_at and other.entity_id<>h.entity_id
     and coalesce(other.after_data->>'playerId',other.before_data->>'playerId')=coalesce(h.after_data->>'playerId',h.before_data->>'playerId')
     and coalesce(other.after_data->>'storage_pool',other.before_data->>'storage_pool','shengma')=coalesce(h.after_data->>'storage_pool',h.before_data->>'storage_pool','shengma')
     and coalesce(other.after_data->>'queueId',other.before_data->>'queueId') is null and coalesce(other.after_data->'conversion',other.before_data->'conversion','false')<>'true'::jsonb)),
 test_players as materialized(select p.id from papa_v2_entities p where p.kind='players' and p.space_id=requested_space and p.data->'test'='true'::jsonb),
 raw_rows as materialized(select e.kind,e.id,e.data,e.data->>'playerId' player,nullif(e.data->>'voided_at','') is not null voided
  from papa_v2_entities e where e.space_id=requested_space and e.kind in ('ledger','queue') and e.data->>'streamer_id'=requested_room),
 rows as materialized(select e.kind,e.id,e.data,e.player,e.voided,e.data->>'queueId' queue_id,e.data->>'allocation_id' allocation_id,coalesce(e.data->'conversion','false')='true'::jsonb conversion
  from raw_rows e where not (e.kind='ledger' and exists(select 1 from papa_v2_entities v where v.kind='queue' and v.space_id=requested_space and v.id=e.data->>'queueId' and nullif(v.data->>'voided_at','') is not null))
  and coalesce(e.data->'test','false')<>'true'::jsonb and not exists(select 1 from test_players p where p.id=e.player)),
 receipts as materialized(select id,data from rows where kind='ledger' and (data->>'amount')::numeric>0 and not voided
  and coalesce(data->'excludeStats','false')<>'true'::jsonb and coalesce(data->'openingBalance','false')<>'true'::jsonb and coalesce(data->>'note','')<>'初始存歌'
  and not conversion and coalesce(data->'accounting_adjustment','false')<>'true'::jsonb
  and papa_accounting_time(data->>'at')>=start_at and papa_accounting_time(data->>'at')<end_at),
 -- 存歌來源只整理一次：同一位玩家的「來源編號」和「分配編號」，各記有沒有還有效的
 source_ids as materialized(select player,id key,bool_or(not voided) live from rows where kind='ledger' and queue_id is null and not conversion and player is not null and id is not null group by 1,2),
 source_groups as materialized(select player,allocation_id key,bool_or(not voided) live from rows where kind='ledger' and queue_id is null and not conversion and player is not null and allocation_id is not null group by 1,2),
 queues as materialized(select q.id,q.data,s.key is not null or g.key is not null known_source,
   coalesce(q.allocation_id in(select allocation_id from withdrawn_groups where allocation_id is not null),false) withdrawn_source,
   coalesce(s.live,false) or coalesce(g.live,false) valid_source
  from rows q left join source_ids s on s.player=q.player and s.key=q.data->>'source_transaction_id'
   left join source_groups g on g.player=q.player and g.key=q.allocation_id
  where q.kind='queue' and not q.voided),
 movements as (
  select data->>'playerId' player,coalesce(data->>'storage_pool','shengma') pool,(data->>'amount')::numeric amount from receipts
  union all select l.player,coalesce(l.data->>'storage_pool','shengma'),(l.data->>'amount')::numeric from rows l join queues q on q.id=l.queue_id
   where l.kind='ledger' and (l.data->>'amount')::numeric>0 and l.conversion and not l.voided
    and nullif(q.data->>'receipt_voided_at','') is null and (q.valid_source or not q.known_source and not q.withdrawn_source or q.data->>'allocation_id' is null and q.data->>'kind'='live')
    and papa_accounting_time(q.data->>'acceptedAt')>=start_at and papa_accounting_time(q.data->>'acceptedAt')<end_at
  union all select q.data->>'playerId',coalesce(q.data->>'allocation_storage_pool','shengma'),-coalesce((q.data->>'creditCost')::numeric,1) from queues q
   where q.data->>'allocation_model'='reservation-v1' and q.data->>'source_transaction_id' in(select id from receipts)
    and q.data->>'status' in ('pending','waiting','completed') and nullif(q.data->>'receipt_voided_at','') is null
  union all select q.data->>'playerId',coalesce(q.data->>'consumed_storage_pool','shengma'),-coalesce((q.data->>'creditCost')::numeric,1) from queues q
   where q.data->>'kind'='saved' and q.data->>'status' in ('pending','waiting') and papa_accounting_time(q.data->>'at')>=start_at
  union all select l.player,coalesce(l.data->>'storage_pool','shengma'),(l.data->>'amount')::numeric from rows l
   where l.kind='ledger' and (l.data->>'amount')::numeric<0 and not l.voided and l.data->>'reversal_of' is null
    and not l.conversion and not exists(select 1 from receipts r where r.id=l.data->>'source_transaction_id') and papa_accounting_time(l.data->>'at')>=start_at),
 totals as(select coalesce(sum((data->>'amount')::numeric) filter(where kind='ledger'),0) saved from rows),
 performance as(select coalesce(sum(case when jsonb_typeof(data->'items')='array' and jsonb_array_length(data->'items')>0 then jsonb_array_length(data->'items') else 1 end) filter(where data->>'status'='completed' and data->>'kind'<>'self' and nullif(data->>'performance_duplicate_of','') is null and papa_accounting_time(data->>'completedAt')>=start_at and papa_accounting_time(data->>'completedAt')<end_at),0) sung,
  coalesce(sum(coalesce((data->>'creditCost')::numeric,1)) filter(where data->>'status' in ('pending','waiting') and (data->>'kind'='saved' or data->>'allocation_model'='reservation-v1')),0) reserved from queues)
 select jsonb_build_object('day',requested_day,'timezone','Asia/Taipei','rolloverHour',rollover,'scope',jsonb_build_object('spaceId',requested_space,'roomId',requested_room),
 'received',(select coalesce(sum(coalesce((data->>'receipt_quantity')::numeric,(data->>'amount')::numeric)),0) from receipts)+(select coalesce(sum(coalesce((data->>'receivedCreditCost')::numeric,(data->>'creditCost')::numeric,1)),0) from queues where data->>'kind'='live' and coalesce(data->>'allocation_model','')<>'reservation-v1' and nullif(data->>'receipt_voided_at','') is null and coalesce(data->'openingBalance','false')<>'true'::jsonb and (data->>'allocation_id' is null or valid_source or not known_source and not withdrawn_source) and papa_accounting_time(data->>'acceptedAt')>=start_at and papa_accounting_time(data->>'acceptedAt')<end_at),
 'stored',(select coalesce(sum(greatest(amount,0)),0) from(select sum(amount) amount from movements group by player,pool) credits),
 'sung',performance.sung,'saved',totals.saved,'reserved',performance.reserved,'available',totals.saved-performance.reserved,'revision',(select revision from papa_v2_revision where id=1)) into result from totals,performance;
 return result;
end $function$;

create or replace function public.papa_room_read(
 requested_room text,allowed_space text,quota_player text default null,
 viewer_player text default null,trim_history boolean default false,known_source text default null)
returns json language plpgsql stable security definer set search_path to 'public' set statement_timeout to '30s' as $function$
declare snap jsonb;room_id text;rows_text text;extra text;metadata text;summary jsonb;pricing text;source text;recent text;
begin
 snap=case when quota_player is null then papa_v2_scoped_read_snapshot_in_space(requested_room,allowed_space)
  else papa_v2_scoped_read_snapshot_with_quota(requested_room,allowed_space,quota_player) end;
 select r->>'id' into room_id from jsonb_array_elements(papa_streamer_directory_in_space(allowed_space)) with ordinality entry(r,n)
  where r->>'id'=requested_room or r->>'slug'=requested_room order by n limit 1;
 if room_id is null then raise exception 'UNKNOWN_STREAMER_SPACE';end if;
 recent=to_char(now() at time zone 'UTC'-interval '3 days','YYYY-MM-DD');
 select '['||coalesce(string_agg('{"kind":'||to_jsonb(e.kind)::text||',"data":'||(case
   when e.kind='meta' then jsonb_set(e.data,'{streamerSettings}',case when e.data->'streamerSettings' ? room_id
     then jsonb_build_object(room_id,e.data->'streamerSettings'->room_id) else '{}'::jsonb end)
   when not trim_history or e.data->>'playerId'=viewer_player then e.data
   when e.kind='players' then e.data-array['ids','names','certification','note','password','birthday','welcomeAt','settings']
   when e.kind='ledger' then e.data-array['id','note','at','effective_at','created_at','updated_at','performance_id','settlement_id','source_transaction_id','allocation_id','reversal_id','correction_of','accounting_kind','queueId','learn','venue']
   when e.kind='queue' and e.data->>'status' in ('completed','cancelled','stored') and coalesce(e.data->>'updated_at',e.data->>'at','')<recent
     and greatest(e.data->>'at',e.data->>'acceptedAt',e.data->>'completedAt',e.data->>'effective_at',e.data->>'quota_effective_at',e.data->>'created_at')<recent
     and least(e.data->>'at',e.data->>'acceptedAt',e.data->>'completedAt',e.data->>'effective_at',e.data->>'quota_effective_at',e.data->>'created_at')>='2020'
    then (e.data-array['id','fees','completion_created_at','effective_at','acceptedAt','preparationStartedAt','preparationEndsAt','readyAt','created_at','updated_at','completedAt','at','achievement_tags','acknowledgedAt','performance_id','settlement_id','createdAt','quota_effective_at','quota_original_at','quota_decided_at','cancelledAt','cancel_settlement','preparationMinutes','loginId','title','artist','note','requestNote','source_transaction_id','allocation_id','consumed_storage_pool','crownId','price','venue','source','stage','awaitingAcknowledgment','awaitingPreparation','recordedAt','items'])
     ||case when jsonb_typeof(e.data->'items')='array' then jsonb_build_object('items',(select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('songId',i->'songId','performances',i->'performances')) order by k),'[]'::jsonb) from jsonb_array_elements(e.data->'items') with ordinality item(i,k)))
        when e.data ? 'items' then jsonb_build_object('items',e.data->'items') else '{}'::jsonb end
   else e.data end)::text||'}',',' order by e.n),'')||']' into rows_text
  from (select x->>'kind' kind,x->'data' data,n from jsonb_array_elements(snap->'rows') with ordinality entry(x,n)) e;
 extra=(snap-array['rows','revision'])::text;
 if trim_history then
  select coalesce(jsonb_agg(m-array['catalogStatus','catalogFamilyId','otherStreamerCount'] order by n),'[]'::jsonb)::text into metadata
   from jsonb_array_elements(papa_catalog_song_metadata_in_space(room_id)) with ordinality entry(m,n);
 else metadata=papa_catalog_song_metadata_in_space(room_id)::text;end if;
 summary=papa_accounting_summary(allowed_space,room_id,null);
 select p.value::text into pricing from papa_space_policies p where p.space_id=allowed_space and p.policy_key='pricing' limit 1;
 source=encode(sha256(convert_to(concat_ws(E'\n',rows_text,extra,metadata,(summary-'revision')::text,coalesce(pricing,'')),'UTF8')),'hex');
 if known_source=source then
  return json_build_object('version',1,'revision',snap->'revision','source',source,'unchanged',true);
 end if;
 return ('{"version":1,"revision":'||(snap->'revision')::text||',"source":"'||source||'","unchanged":false,"snapshot":{"rows":'||rows_text
  ||',"extra":'||extra||'},"metadata":'||metadata||',"summary":'||summary::text||'}')::json;
end $function$;
revoke all on function public.papa_room_read(text,text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.papa_room_read(text,text,text,text,boolean,text) to service_role;
notify pgrst,'reload schema';
commit;
