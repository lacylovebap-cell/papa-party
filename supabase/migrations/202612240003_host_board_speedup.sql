-- 12.24 主持看板加速（host-board v34 一起上）
-- 1) papa_host_board：找退款不再整張 papa_events 掃一遍（4.4 萬筆收款紀錄），只看同一個時間窗
--    （退款一定在收款之後；比照 12/21 papa_host_live_by_hour 的修法）。冷的時候 4.5–5.5 秒 → 毫秒級，算法不變。
--    上線前已用 13 個小時（含有退款的小時）比對新舊結果，完全一樣。
-- 2) papa_host_lineup_freq：近 30 天每位主播排進麥序幾小時（選主播排序用），在資料庫算好只回幾十個數字，
--    不再每次把 30 天的麥序整批讀出來。
-- 3) papa_host_fp：看板「有沒有變」的指紋（點歌事件數、主持操作版本 rev、加班時間、主持名單），
--    沒變就直接回「沒變」，不用跑整套查詢。papa_host_bump：主持手動操作寫完後 rev + 1。

alter table public.papa_host_share add column if not exists rev bigint not null default 0;

CREATE OR REPLACE FUNCTION public.papa_host_board(p_space text, p_hour timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  tz constant text := 'Asia/Taipei';
  hs timestamptz := date_trunc('hour', coalesce(p_hour, now()) at time zone tz) at time zone tz;
  he timestamptz := hs + interval '1 hour';
  result jsonb;
begin
  with dir as (
    select d->>'id' id, coalesce(nullif(d->>'display_name',''), d->>'slug') name, (d->>'active')::boolean active
    from jsonb_array_elements(papa_streamer_directory()) d where d->>'spaceId' = p_space
  ),
  st as (select s.key id, s.value->>'status' status from papa_v2_entities m, jsonb_each(m.data->'streamerSettings') s where m.kind='meta'),
  ev as (
    select e.*, first_value(e.created_at) over (partition by e.entity_id order by e.created_at) first_at,
           first_value(e.action) over (partition by e.entity_id order by e.created_at) first_action,
           row_number() over (partition by e.entity_id order by e.created_at desc) rn,
           coalesce(e.target_player_name_snapshot, first_value(e.target_player_name_snapshot) over (partition by e.entity_id order by e.created_at), e.actor_display_name_snapshot) who
    from papa_events e
    where e.entity_kind='queue' and e.action<>'request_failed' and e.created_at > hs - interval '8 hours' and e.streamer_id in (select id from dir)
  ),
  cur as (
    select ev.streamer_id sid, ev.action, ev.who, ev.after_data a, ev.first_at, ev.first_action,
      coalesce((ev.after_data->>'quota_effective_at')::timestamptz,(ev.after_data->>'at')::timestamptz,ev.first_at) t,
      case when ev.after_data ? 'linked_receipt_id' then 'live' when ev.after_data->>'kind'='saved' then 'saved' else 'live' end k
    from ev where rn=1 and coalesce(ev.after_data->>'test','false')<>'true'
  ),
  linked as (select distinct a->>'linked_receipt_id' rid from cur where a ? 'linked_receipt_id'),
  hour_rows as (
    select cur.*,
      (coalesce(a->>'status','') in ('cancelled','canceled','void','voided','removed','deleted','rejected') or action in ('queue:void','cancelOwn')) gone,
      (action='allocate' or a->>'status'='stored') stored,
      (select coalesce(sum(coalesce((i->>'creditCost')::numeric,1)),1) from jsonb_array_elements(case when jsonb_typeof(a->'items')='array' and jsonb_array_length(a->'items')>0 then a->'items' else jsonb_build_array(jsonb_build_object('creditCost',a->'creditCost')) end) i) units,
      (select string_agg('《'||left(coalesce(i->>'title',''),20)||'》','') from jsonb_array_elements(case when jsonb_typeof(a->'items')='array' and jsonb_array_length(a->'items')>0 then a->'items' else jsonb_build_array(jsonb_build_object('title',a->>'title')) end) i) songs,
      (t < hs or coalesce(a->>'quota_carried','false')='true' and (a->>'quota_original_at')::timestamptz >= hs - interval '1 hour' and (a->>'quota_original_at')::timestamptz < hs) carried
    from cur where (t >= hs and t < he)
      or (t >= hs - interval '1 hour' and t < hs
          and hs = date_trunc('hour', now() at time zone tz) at time zone tz
          and coalesce(a->>'status','') not in ('completed','cancelled','canceled','void','voided','removed','deleted','rejected','stored')
          and action not in ('queue:void','cancelOwn','allocate'))
  ),
  stores as (
    select e.streamer_id sid, e.after_data->>'id' rid, e.target_player_name_snapshot who, (e.after_data->>'amount')::numeric amt,
      coalesce((e.after_data->>'effective_at')::timestamptz, e.created_at) t
    from papa_events e
    where e.entity_kind='ledger' and e.action='ledger' and e.after_data->>'accounting_kind'='receipt'
      and coalesce((e.after_data->>'amount')::numeric,0) > 0
      and coalesce(e.after_data->>'test','false')<>'true' and coalesce(e.after_data->>'openingBalance','false')<>'true'
      and coalesce(e.after_data->>'excludeStats','false')<>'true'
      and e.created_at > hs - interval '2 hours' and e.streamer_id in (select id from dir)
      and e.after_data->>'id' not in (select rid from linked where rid is not null)
      -- 12.24：退款一定在收款之後，只看同一個時間窗（比照 12/21 papa_host_live_by_hour），不再整張 papa_events 掃一遍
      and not exists (select 1 from papa_events r where r.entity_kind='ledger' and r.created_at > hs - interval '2 hours'
        and r.after_data ? 'reversal_of' and r.after_data->>'reversal_of' = e.after_data->>'id')
  ),
  store_rows as (select * from stores where t >= hs and t < he),
  per as (
    select d.id, d.name, coalesce(st.status,'') status,
      coalesce((select sum(h.units) from hour_rows h where h.sid=d.id and h.k='saved' and not h.gone and not h.stored),0) pulled,
      coalesce((select count(*) from hour_rows h where h.sid=d.id and h.k='live' and not h.gone and not exists (select 1 from store_rows s2 where s2.sid=d.id and s2.rid = h.a->>'source_transaction_id')),0)
        + coalesce((select sum(amt) from store_rows s where s.sid=d.id),0) live,
      coalesce((select count(*) from hour_rows h where h.sid=d.id and h.carried and not h.gone),0) carried,
      coalesce((select jsonb_agg(x order by x->>'ts') from (
        select jsonb_build_object('t', to_char(h.t at time zone tz,'HH24:MI'), 'ts', h.t, 'who', left(coalesce(h.who,'有人'),12),
          'kind', h.k, 'songs', h.songs, 'units', h.units,
          'gone', h.gone, 'stored', h.stored, 'done', h.a->>'status'='completed', 'carried', h.carried,
          'orig', to_char((h.a->>'quota_original_at')::timestamptz at time zone tz,'HH24:MI')) x
        from hour_rows h where h.sid=d.id
        union all
        select jsonb_build_object('t', to_char(s.t at time zone tz,'HH24:MI'), 'ts', s.t, 'who', left(coalesce(s.who,'有人'),12),
          'kind', 'live', 'songs', '存歌 '||s.amt||' 首', 'units', s.amt, 'gone', false, 'stored', true, 'done', false, 'carried', false, 'orig', null)
        from store_rows s where s.sid=d.id) q),'[]'::jsonb) rows
    from dir d left join st on st.id=d.id
    where d.active
  ),
  -- 通知：每首歌一行，顯示最後的樣子；時間用第一次點的時間
  feed as (
    select c.first_at created_at, c.sid streamer_id, c.action, c.a, c.who, c.k,
      (coalesce(c.a->>'status','') in ('cancelled','canceled','void','voided','removed','deleted','rejected') or c.action in ('queue:void','cancelOwn')) gone,
      (c.a->>'status'='completed' and coalesce(c.a->>'quota_carried','false')='true') carry
    from cur c
    where c.first_at > now() - interval '3 hours' and c.first_action in ('request','onBehalf','requestBatch')
    order by c.first_at desc limit 120
  )
  select jsonb_build_object(
    'hour', to_char(hs at time zone tz,'HH24:00')||'–'||to_char(hs at time zone tz,'HH24:59'),
    'hourStart', hs, 'now', now(),
    'streamers', coalesce((select jsonb_agg(to_jsonb(per) order by (per.pulled+per.live) desc, per.name) from per),'[]'::jsonb),
    'feed', coalesce((select jsonb_agg(jsonb_build_object('at', f.created_at, 't', to_char(f.created_at at time zone tz,'HH24:MI'),
        'streamer', (select name from dir where dir.id=f.streamer_id), 'streamerId', f.streamer_id, 'who', left(coalesce(f.who,'有人'),12),
        'verb', case when f.gone then 'cancel' when f.carry then 'carry' when f.k='saved' then 'pull' else 'live' end,
        'kind', f.k, 'waiting', (not f.gone and coalesce(f.a->>'status','') <> 'completed'),
        'songs', (select string_agg('《'||left(coalesce(i->>'title',''),20)||'》','') from jsonb_array_elements(case when jsonb_typeof(f.a->'items')='array' and jsonb_array_length(f.a->'items')>0 then f.a->'items' else jsonb_build_array(jsonb_build_object('title',f.a->>'title')) end) i),
        'orig', to_char((f.a->>'quota_original_at')::timestamptz at time zone tz,'HH24:MI')) order by f.created_at desc) from feed f),'[]'::jsonb)
  ) into result;
  return result;
end $function$;

create or replace function public.papa_host_lineup_freq(p_space text, p_days integer default 30)
returns jsonb
language sql stable
set search_path to 'public'
as $function$
  select coalesce(jsonb_object_agg(id, n), '{}'::jsonb) from (
    select id, count(*) n
    from papa_host_shift s cross join lateral unnest(s.lineup) id
    where s.space_id = p_space and s.hour >= now() - make_interval(days => p_days)
    group by id
  ) x;
$function$;

create or replace function public.papa_host_fp(p_space text, p_hour timestamp with time zone)
returns text
language sql stable
set search_path to 'public'
as $function$
  select concat_ws('|',
    -- 點歌、存歌收款、主播狀態都會寫進 papa_events（數量＋最大 id，兩筆同時寫入也分得出來）
    (select count(*) || '.' || coalesce(max(id), 0) from papa_events
      where entity_kind in ('queue', 'ledger', 'meta') and created_at > p_hour - interval '9 hours'),
    -- 主持手動操作版本、加班、營業時間
    (select string_agg(rev || ':' || coalesce(extend_until::text, '') || ':' || open_from::text || ':' || open_to::text, ',' order by created_at)
      from papa_host_share where space_id = p_space and revoked_at is null),
    -- 主持名單
    (select count(*) || '.' || coalesce(max(created_at)::text, '') from papa_host_people where space_id = p_space)
  );
$function$;

create or replace function public.papa_host_bump(p_space text)
returns void
language sql volatile
set search_path to 'public'
as $function$
  update papa_host_share set rev = rev + 1 where space_id = p_space and revoked_at is null;
$function$;

revoke all on function public.papa_host_lineup_freq(text, integer) from public, anon, authenticated;
revoke all on function public.papa_host_fp(text, timestamp with time zone) from public, anon, authenticated;
revoke all on function public.papa_host_bump(text) from public, anon, authenticated;
grant execute on function public.papa_host_lineup_freq(text, integer) to service_role;
grant execute on function public.papa_host_fp(text, timestamp with time zone) to service_role;
grant execute on function public.papa_host_bump(text) to service_role;
