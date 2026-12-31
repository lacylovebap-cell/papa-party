-- 退回 01.01-SPEED.1：放回 2027-01-01 04:29 線上那一版的今日帳，拿掉 papa_room_read。
-- 不動任何資料。party-api 找不到 papa_room_read 會自動用舊方式讀，所以先後順序錯了也不會壞。
begin;
CREATE OR REPLACE FUNCTION public.papa_accounting_summary(requested_space text, requested_room text, requested_day date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
 SET "TimeZone" TO 'Asia/Taipei'
 SET statement_timeout TO '30s'
AS $function$
declare result jsonb;start_at timestamptz;end_at timestamptz;rollover smallint;
begin
 if not exists(select 1 from papa_space_streamers where space_id=requested_space and streamer_id=requested_room) then raise exception 'ACCOUNTING_SCOPE_INVALID';end if;
 select accounting_rollover_hour into rollover from papa_spaces where id=requested_space;
 requested_day:=coalesce(requested_day,((now() at time zone 'Asia/Taipei')-make_interval(hours=>rollover))::date);
 start_at=(requested_day::timestamp+make_interval(hours=>rollover)) at time zone 'Asia/Taipei';end_at=start_at+interval '1 day';
 with receipt_audit as materialized(select entity_kind,entity_id,action,created_at,before_data,after_data from papa_events where entity_kind in ('ledger','queue') and streamer_id=requested_room and created_at>=start_at and created_at<end_at),
 withdrawn_receipts as(select distinct entity_id from receipt_audit d where d.entity_kind='ledger' and d.after_data is null and d.before_data is not null and d.before_data->>'queueId' is null and coalesce(d.before_data->'conversion','false')<>'true'::jsonb),
 withdrawn_groups as(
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
 rows as materialized(select e.kind,e.id,e.data from papa_v2_entities e where e.space_id=requested_space and e.kind in ('ledger','queue') and e.data->>'streamer_id'=requested_room and not (e.kind='ledger' and exists(select 1 from papa_v2_entities v where v.kind='queue' and v.space_id=requested_space and v.id=e.data->>'queueId' and nullif(v.data->>'voided_at','') is not null))
  and coalesce(e.data->'test','false')<>'true'::jsonb and not exists(select 1 from papa_v2_entities p where p.kind='players' and p.space_id=requested_space and p.id=e.data->>'playerId' and p.data->'test'='true'::jsonb)),
 receipts as materialized(select id,data from rows where kind='ledger' and (data->>'amount')::numeric>0 and nullif(data->>'voided_at','') is null
  and coalesce(data->'excludeStats','false')<>'true'::jsonb and coalesce(data->'openingBalance','false')<>'true'::jsonb and coalesce(data->>'note','')<>'初始存歌'
  and coalesce(data->'conversion','false')<>'true'::jsonb and coalesce(data->'accounting_adjustment','false')<>'true'::jsonb
  and papa_accounting_time(data->>'at')>=start_at and papa_accounting_time(data->>'at')<end_at),
 queues as materialized(select id,data,exists(select 1 from rows l where l.kind='ledger' and l.data->>'playerId'=q.data->>'playerId' and (l.id=q.data->>'source_transaction_id' or q.data->>'allocation_id' is not null and l.data->>'allocation_id'=q.data->>'allocation_id') and l.data->>'queueId' is null and coalesce(l.data->'conversion','false')<>'true'::jsonb) known_source,coalesce(q.data->>'allocation_id' in(select allocation_id from withdrawn_groups where allocation_id is not null),false) withdrawn_source,exists(select 1 from rows l where l.kind='ledger' and l.data->>'playerId'=q.data->>'playerId'
  and (l.id=q.data->>'source_transaction_id' or q.data->>'allocation_id' is not null and l.data->>'allocation_id'=q.data->>'allocation_id')
  and nullif(l.data->>'voided_at','') is null and l.data->>'queueId' is null and coalesce(l.data->'conversion','false')<>'true'::jsonb) valid_source from rows q where kind='queue' and nullif(q.data->>'voided_at','') is null),
 movements as (
  select data->>'playerId' player,coalesce(data->>'storage_pool','shengma') pool,(data->>'amount')::numeric amount from receipts
  union all select l.data->>'playerId',coalesce(l.data->>'storage_pool','shengma'),(l.data->>'amount')::numeric from rows l join queues q on q.id=l.data->>'queueId'
   where l.kind='ledger' and (l.data->>'amount')::numeric>0 and l.data->'conversion'='true'::jsonb and nullif(l.data->>'voided_at','') is null
    and nullif(q.data->>'receipt_voided_at','') is null and (q.valid_source or not q.known_source and not q.withdrawn_source or q.data->>'allocation_id' is null and q.data->>'kind'='live')
    and papa_accounting_time(q.data->>'acceptedAt')>=start_at and papa_accounting_time(q.data->>'acceptedAt')<end_at
  union all select q.data->>'playerId',coalesce(q.data->>'allocation_storage_pool','shengma'),-coalesce((q.data->>'creditCost')::numeric,1) from queues q
   where q.data->>'allocation_model'='reservation-v1' and q.data->>'source_transaction_id' in(select id from receipts)
    and q.data->>'status' in ('pending','waiting','completed') and nullif(q.data->>'receipt_voided_at','') is null
  union all select q.data->>'playerId',coalesce(q.data->>'consumed_storage_pool','shengma'),-coalesce((q.data->>'creditCost')::numeric,1) from queues q
   where q.data->>'kind'='saved' and q.data->>'status' in ('pending','waiting') and papa_accounting_time(q.data->>'at')>=start_at
  union all select l.data->>'playerId',coalesce(l.data->>'storage_pool','shengma'),(l.data->>'amount')::numeric from rows l
   where l.kind='ledger' and (l.data->>'amount')::numeric<0 and nullif(l.data->>'voided_at','') is null and l.data->>'reversal_of' is null
    and coalesce(l.data->'conversion','false')<>'true'::jsonb and not exists(select 1 from receipts r where r.id=l.data->>'source_transaction_id') and papa_accounting_time(l.data->>'at')>=start_at),
 totals as(select coalesce(sum((data->>'amount')::numeric) filter(where kind='ledger'),0) saved from rows),
 performance as(select coalesce(sum(case when jsonb_typeof(data->'items')='array' and jsonb_array_length(data->'items')>0 then jsonb_array_length(data->'items') else 1 end) filter(where data->>'status'='completed' and data->>'kind'<>'self' and nullif(data->>'performance_duplicate_of','') is null and papa_accounting_time(data->>'completedAt')>=start_at and papa_accounting_time(data->>'completedAt')<end_at),0) sung,
  coalesce(sum(coalesce((data->>'creditCost')::numeric,1)) filter(where data->>'status' in ('pending','waiting') and (data->>'kind'='saved' or data->>'allocation_model'='reservation-v1')),0) reserved from queues)
 select jsonb_build_object('day',requested_day,'timezone','Asia/Taipei','rolloverHour',rollover,'scope',jsonb_build_object('spaceId',requested_space,'roomId',requested_room),
 'received',(select coalesce(sum(coalesce((data->>'receipt_quantity')::numeric,(data->>'amount')::numeric)),0) from receipts)+(select coalesce(sum(coalesce((data->>'receivedCreditCost')::numeric,(data->>'creditCost')::numeric,1)),0) from queues where data->>'kind'='live' and coalesce(data->>'allocation_model','')<>'reservation-v1' and nullif(data->>'receipt_voided_at','') is null and coalesce(data->'openingBalance','false')<>'true'::jsonb and (data->>'allocation_id' is null or valid_source or not known_source and not withdrawn_source) and papa_accounting_time(data->>'acceptedAt')>=start_at and papa_accounting_time(data->>'acceptedAt')<end_at),
 'stored',(select coalesce(sum(greatest(amount,0)),0) from(select sum(amount) amount from movements group by player,pool) credits),
 'sung',performance.sung,'saved',totals.saved,'reserved',performance.reserved,'available',totals.saved-performance.reserved,'revision',(select revision from papa_v2_revision where id=1)) into result from totals,performance;
 return result;
end $function$;
drop function if exists public.papa_room_read(text,text,text,text,boolean,text);
notify pgrst,'reload schema';
commit;
