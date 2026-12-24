-- 12.24 主持看板的基礎資料表與函式。
-- 這些當初直接建在正式資料庫、repo 裡沒有建立它們的 migration，從 repo 重建資料庫會在 202612150001 之後失敗。
-- 內容照 2026-12-24 正式資料庫的定義抄下來；全部「沒有才建立／同名就覆蓋成同一份」，在正式資料庫上執行不會改變任何東西。
-- 推播密鑰在執行時才從 papa_notice_config 讀，這裡沒有任何密碼或金鑰。

create sequence if not exists public.papa_host_edits_id_seq;

create table if not exists public.papa_host_device_names (
 space_id text not null,
 device_id text not null,
 name text not null,
 first_day date not null,
 last_day date not null,
 days integer not null default 1,
 verified boolean not null default false,
 last_at timestamp with time zone not null default now(),
 constraint papa_host_device_names_pkey PRIMARY KEY (space_id, device_id, name)
);
alter table public.papa_host_device_names enable row level security;

create table if not exists public.papa_host_devices (
 space_id text not null,
 device_id text not null,
 label text not null default ''::text,
 papa boolean not null default false,
 first_at timestamp with time zone not null default now(),
 last_at timestamp with time zone not null default now(),
 last_name text,
 last_act text,
 last_subject text,
 last_act_at timestamp with time zone,
 constraint papa_host_devices_pkey PRIMARY KEY (space_id, device_id)
);
alter table public.papa_host_devices enable row level security;

create table if not exists public.papa_host_edits (
 id bigint not null default nextval('papa_host_edits_id_seq'::regclass),
 space_id text not null,
 at timestamp with time zone not null default now(),
 first_at timestamp with time zone not null default now(),
 n integer not null default 1,
 hour timestamp with time zone,
 host text not null default ''::text,
 by_name text not null default ''::text,
 device_id text,
 label text not null default ''::text,
 tag text not null default ''::text,
 act text not null,
 subject text not null default ''::text,
 constraint papa_host_edits_pkey PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS papa_host_edits_space_at ON public.papa_host_edits USING btree (space_id, at DESC);
alter table public.papa_host_edits enable row level security;

create table if not exists public.papa_host_ext (
 id text not null default ('ext:'::text || replace((gen_random_uuid())::text, '-'::text, ''::text)),
 space_id text not null,
 name text not null,
 created_at timestamp with time zone not null default now(),
 deleted_at timestamp with time zone,
 constraint papa_host_ext_pkey PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS papa_host_ext_name ON public.papa_host_ext USING btree (space_id, name) WHERE (deleted_at IS NULL);
alter table public.papa_host_ext enable row level security;

create table if not exists public.papa_host_hourly (
 space_id text not null,
 hour timestamp with time zone not null,
 subject text not null,
 pulls integer not null default 0,
 live integer not null default 0,
 gold integer not null default 0,
 busy boolean not null default false,
 note text not null default ''::text,
 gold_asked integer not null default 0,
 updated_at timestamp with time zone not null default now(),
 constraint papa_host_hourly_pkey PRIMARY KEY (space_id, hour, subject)
);
alter table public.papa_host_hourly enable row level security;

create table if not exists public.papa_host_pad (
 space_id text not null,
 host text not null,
 pad text not null default ''::text,
 history jsonb not null default '[]'::jsonb,
 shortcuts jsonb not null default '["🎤 麥序：", "換檔囉～"]'::jsonb,
 tasks jsonb not null default '{}'::jsonb,
 checkin_override text,
 updated_at timestamp with time zone not null default now(),
 template text not null default ''::text,
 edited_by text,
 edited_tag text,
 constraint papa_host_pad_pkey PRIMARY KEY (space_id, host)
);
alter table public.papa_host_pad enable row level security;

create table if not exists public.papa_host_people (
 space_id text not null,
 name text not null,
 created_at timestamp with time zone not null default now(),
 constraint papa_host_people_pkey PRIMARY KEY (space_id, name)
);
alter table public.papa_host_people enable row level security;

create table if not exists public.papa_host_push (
 endpoint text not null,
 space_id text not null,
 host text not null,
 subscription jsonb not null,
 created_at timestamp with time zone not null default now(),
 updated_at timestamp with time zone not null default now(),
 constraint papa_host_push_pkey PRIMARY KEY (endpoint)
);
CREATE INDEX IF NOT EXISTS papa_host_push_space_host ON public.papa_host_push USING btree (space_id, host);
alter table public.papa_host_push enable row level security;

create table if not exists public.papa_host_schedule (
 space_id text not null,
 hour timestamp with time zone not null,
 host text not null default ''::text,
 lineup text[] not null default '{}'::text[],
 imported_by text,
 imported_at timestamp with time zone not null default now(),
 constraint papa_host_schedule_pkey PRIMARY KEY (space_id, hour)
);
alter table public.papa_host_schedule enable row level security;

create table if not exists public.papa_host_share (
 token text not null,
 space_id text not null,
 created_at timestamp with time zone not null default now(),
 revoked_at timestamp with time zone,
 open_from time without time zone not null default '18:50:00'::time without time zone,
 open_to time without time zone not null default '01:10:00'::time without time zone,
 extend_until timestamp with time zone,
 constraint papa_host_share_pkey PRIMARY KEY (token)
);
alter table public.papa_host_share enable row level security;

create table if not exists public.papa_host_shift (
 space_id text not null,
 host text not null,
 hour timestamp with time zone not null,
 lineup text[] not null default '{}'::text[],
 unassigned text[] not null default '{}'::text[],
 revenue text not null default ''::text,
 seen_at timestamp with time zone not null default now(),
 full_mic integer not null default 0,
 constraint papa_host_shift_pkey PRIMARY KEY (space_id, host, hour)
);
alter table public.papa_host_shift enable row level security;

create table if not exists public.papa_host_web (
 streamer_id text not null,
 space_id text not null,
 started_at timestamp with time zone not null default now(),
 ends_at timestamp with time zone not null,
 watch text[],
 watch_hour timestamp with time zone,
 constraint papa_host_web_pkey PRIMARY KEY (streamer_id)
);
alter table public.papa_host_web enable row level security;

alter sequence public.papa_host_edits_id_seq owned by public.papa_host_edits.id;
revoke all on public.papa_host_push,public.papa_host_schedule from anon,authenticated;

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
      and not exists (select 1 from papa_events r where r.entity_kind='ledger' and r.after_data->>'reversal_of' = e.after_data->>'id')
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

revoke all on function public.papa_host_board(text,timestamp with time zone) from public,anon,authenticated;
grant execute on function public.papa_host_board(text,timestamp with time zone) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_hourly_act(p_space text, p_hour timestamp with time zone, p_subject text, p_act text, p_value text, p_delta integer, p_level integer, p_yes boolean)
 RETURNS papa_host_hourly
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r papa_host_hourly; auto boolean := p_subject not like 'ext:%' and p_subject not like 'host:%'; d int := greatest(-1, least(1, coalesce(p_delta,0)));
begin
  insert into papa_host_hourly(space_id,hour,subject) values (p_space,p_hour,p_subject) on conflict do nothing;
  if p_act='pull' then
    update papa_host_hourly set pulls=greatest(0,least(2,coalesce(p_value::int,0))), updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='live' then
    update papa_host_hourly set live=case when auto then live else greatest(0, live+d) end, updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='gold' then
    update papa_host_hourly set
      gold=greatest(0, gold+d),
      gold_asked=case when d<0 and gold<=0 then gold_asked else greatest(0, gold_asked+d) end,
      live=case when auto or (d<0 and gold<=0) then live else greatest(0, live+10*d) end,
      updated_at=now()
    where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='goldAnswer' then
    update papa_host_hourly set
      gold=gold+case when p_level>gold_asked and p_yes then 1 else 0 end,
      gold_asked=greatest(gold_asked, least(50, coalesce(p_level,0))), updated_at=now()
    where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='busy' then
    update papa_host_hourly set busy=coalesce(p_value::boolean,false), updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='note' then
    update papa_host_hourly set note=left(coalesce(p_value,''),120), updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  end if;
  return r;
end $function$;

revoke all on function public.papa_host_hourly_act(text,timestamp with time zone,text,text,text,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.papa_host_hourly_act(text,timestamp with time zone,text,text,text,integer,integer,boolean) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_live_by_hour(p_space text, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS TABLE(streamer_id text, hour timestamp with time zone, live integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with dir as (select d->>'id' id from jsonb_array_elements(papa_streamer_directory()) d where d->>'spaceId'=p_space),
  ev as (
    select e.*, first_value(e.created_at) over (partition by e.entity_id order by e.created_at) first_at,
           row_number() over (partition by e.entity_id order by e.created_at desc) rn
    from papa_events e
    where e.entity_kind='queue' and e.action<>'request_failed' and e.created_at > p_from - interval '8 hours' and e.created_at < p_to + interval '8 hours'
      and e.streamer_id in (select id from dir)
  ),
  cur as (
    select streamer_id sid, action, after_data a,
      coalesce((after_data->>'quota_effective_at')::timestamptz,(after_data->>'at')::timestamptz,first_at) t
    from ev where rn=1 and coalesce(after_data->>'test','false')<>'true'
  ),
  led as (
    select e.streamer_id sid, e.after_data a, coalesce((e.after_data->>'effective_at')::timestamptz, e.created_at) t
    from papa_events e
    where e.entity_kind='ledger' and e.action='ledger'
      and e.created_at > p_from - interval '2 hours' and e.created_at < p_to + interval '2 hours'
  ),
  rev as (select distinct e.after_data->>'reversal_of' rid from papa_events e where e.entity_kind='ledger' and e.created_at > p_from - interval '2 hours' and e.after_data ? 'reversal_of'),
  rcpt as (
    select l.sid, l.t, (l.a->>'amount')::numeric amt, l.a->>'id' rid from led l
    where l.a->>'accounting_kind'='receipt' and coalesce((l.a->>'amount')::numeric,0) > 0
      and coalesce(l.a->>'test','false')<>'true' and coalesce(l.a->>'openingBalance','false')<>'true'
      and coalesce(l.a->>'excludeStats','false')<>'true'
      and l.sid in (select id from dir) and l.t >= p_from and l.t < p_to
      and l.a->>'id' not in (select rid from rev where rid is not null)
  ),
  linked as (select distinct a->>'linked_receipt_id' rid from cur where a ? 'linked_receipt_id'),
  q as (
    select c.sid, c.t, 1::numeric n from cur c
    where c.t >= p_from and c.t < p_to and (coalesce(c.a->>'kind','')<>'saved' or c.a ? 'linked_receipt_id')
      and coalesce(c.a->>'status','') not in ('cancelled','canceled','void','voided','removed','deleted','rejected')
      and c.action not in ('queue:void','cancelOwn')
      and not exists (select 1 from rcpt r where r.rid = c.a->>'source_transaction_id')
    union all
    select r.sid, r.t, r.amt from rcpt r where r.rid not in (select rid from linked where rid is not null)
  )
  select sid, date_trunc('hour', t at time zone 'Asia/Taipei') at time zone 'Asia/Taipei', sum(n)::int from q group by 1,2;
$function$;

revoke all on function public.papa_host_live_by_hour(text,timestamp with time zone,timestamp with time zone) from public,anon,authenticated;
grant execute on function public.papa_host_live_by_hour(text,timestamp with time zone,timestamp with time zone) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_push_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare sec text;
begin
  if new.entity_kind <> 'queue' or new.action not in ('request','onBehalf','requestBatch') then return new; end if;
  if coalesce(new.after_data->>'test','false') = 'true' then return new; end if;
  -- 沒匯班表的小時不推，省得白叫函式
  if not exists (select 1 from papa_host_schedule where space_id = new.space_id and hour = date_trunc('hour', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei') then return new; end if;
  select value #>> '{}' into sec from papa_notice_config where id = 'host_push_secret';
  perform net.http_post(
    url := 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-push',
    body := jsonb_build_object('id', new.id),
    headers := jsonb_build_object('Content-Type','application/json','x-host-push', sec)
  );
  return new;
exception when others then return new;
end $function$;

revoke all on function public.papa_host_push_notify() from public,anon,authenticated;
grant execute on function public.papa_host_push_notify() to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_seen(p_space text, p_dev text, p_label text, p_by text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into papa_host_devices(space_id, device_id, label, last_name) values (p_space, left(p_dev,64), left(coalesce(p_label,''),60), nullif(left(coalesce(p_by,''),20),''))
  on conflict (space_id, device_id) do update set last_at = now(),
    label = case when excluded.label <> '' then excluded.label else papa_host_devices.label end,
    last_name = coalesce(excluded.last_name, papa_host_devices.last_name);
$function$;

revoke all on function public.papa_host_seen(text,text,text,text) from public,anon,authenticated;
grant execute on function public.papa_host_seen(text,text,text,text) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_share_closing(p_token text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; lt timestamp := now() at time zone 'Asia/Taipei'; closing timestamptz;
begin
  select * into s from papa_host_share where token=p_token;
  if not found then return null; end if;
  closing := ((lt::date + s.open_to) at time zone 'Asia/Taipei');
  if s.open_from > s.open_to and lt::time >= s.open_from then closing := closing + interval '1 day'; end if;
  if closing < now() - interval '12 hours' then closing := closing + interval '1 day'; end if;
  return closing;
end $function$;

revoke all on function public.papa_host_share_closing(text) from public,anon,authenticated;
grant execute on function public.papa_host_share_closing(text) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_share_extend(p_space text, p_hours integer)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t text;
begin
  select token into t from papa_host_share where space_id=p_space and revoked_at is null order by created_at desc limit 1;
  if t is null then return null; end if;
  return papa_host_share_overtime(t, false);
end $function$;

revoke all on function public.papa_host_share_extend(text,integer) from public,anon,authenticated;
grant execute on function public.papa_host_share_extend(text,integer) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_share_open(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; lt time := (now() at time zone 'Asia/Taipei')::time; in_window boolean; nxt timestamptz; today date := (now() at time zone 'Asia/Taipei')::date;
begin
  select * into s from papa_host_share where token=p_token and revoked_at is null;
  if not found then return null; end if;
  in_window := case when s.open_from <= s.open_to then lt >= s.open_from and lt < s.open_to else lt >= s.open_from or lt < s.open_to end;
  nxt := ((today + s.open_from) at time zone 'Asia/Taipei');
  if nxt <= now() then nxt := nxt + interval '1 day'; end if;
  return jsonb_build_object('space', s.space_id,
    'open', in_window or coalesce(s.extend_until > now(), false),
    'inWindow', in_window, 'opensAt', nxt,
    'extendUntil', case when s.extend_until > now() then s.extend_until end,
    'closesAt', papa_host_share_closing(s.token),
    'hours', to_char(s.open_from,'HH24:MI')||'–'||to_char(s.open_to,'HH24:MI'));
end $function$;

revoke all on function public.papa_host_share_open(text) from public,anon,authenticated;
grant execute on function public.papa_host_share_open(text) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_share_overtime(p_token text, p_cancel boolean DEFAULT false)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; closing timestamptz; base timestamptz; res timestamptz;
begin
  select * into s from papa_host_share where token=p_token and revoked_at is null;
  if not found then raise exception 'NO_SHARE'; end if;
  if p_cancel then update papa_host_share set extend_until=null where token=p_token; return null; end if;
  closing := papa_host_share_closing(p_token);
  if closing > now() + interval '12 hours' then closing := now(); end if;
  base := greatest(now(), closing, coalesce(s.extend_until, now()));
  res := base + interval '1 hour';
  if res > now() + interval '8 hours' then raise exception 'TOO_LONG'; end if;
  update papa_host_share set extend_until=res where token=p_token;
  return res;
end $function$;

revoke all on function public.papa_host_share_overtime(text,boolean) from public,anon,authenticated;
grant execute on function public.papa_host_share_overtime(text,boolean) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_track(p_space text, p_dev text, p_label text, p_by text, p_host text, p_verified boolean, p_verified_papa boolean, p_act text, p_subject text, p_hour timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  today date := (now() at time zone 'Asia/Taipei')::date;
  dev text := nullif(left(coalesce(p_dev,''),64),'');
  nm record; is_papa boolean := false; t text; last_id bigint;
begin
  if dev is not null then
    insert into papa_host_devices(space_id, device_id, label, papa) values (p_space, dev, left(coalesce(p_label,''),60), coalesce(p_verified_papa,false))
      on conflict (space_id, device_id) do update set label = case when excluded.label <> '' then excluded.label else papa_host_devices.label end,
        papa = papa_host_devices.papa or excluded.papa, last_at = now()
      returning papa into is_papa;
    select * into nm from papa_host_device_names where space_id=p_space and device_id=dev and name=p_by;
    update papa_host_devices set last_name = coalesce(nullif(p_by,''), last_name),
      last_act = case when p_act is not null and p_act <> 'open' then p_act else last_act end,
      last_subject = case when p_act is not null and p_act <> 'open' then left(coalesce(p_subject,''),80) else last_subject end,
      last_act_at = case when p_act is not null and p_act <> 'open' then now() else last_act_at end
      where space_id = p_space and device_id = dev;
  end if;
  if coalesce(p_by,'') = '' then t := 'unknown';
  elsif p_by = '怕怕' and coalesce(p_host,'') not in ('', '怕怕', '#交接') then t := 'papa';
  elsif is_papa and p_by <> '怕怕' then t := 'papa_as';
  elsif p_verified then t := 'login';
  elsif dev is null then t := 'unknown';
  elsif nm.name is not null and (nm.first_day < today or nm.verified) then t := 'usual';
  else t := 'new';
  end if;
  if dev is not null and coalesce(p_by,'') <> '' then
    insert into papa_host_device_names(space_id, device_id, name, first_day, last_day, verified) values (p_space, dev, left(p_by,20), today, today, coalesce(p_verified,false))
      on conflict (space_id, device_id, name) do update set
        days = papa_host_device_names.days + case when papa_host_device_names.last_day < today then 1 else 0 end,
        last_day = today, verified = papa_host_device_names.verified or excluded.verified, last_at = now();
  end if;
  if p_act is not null then
    if p_act = 'open' then
      if not exists (select 1 from papa_host_edits where space_id=p_space and act='open' and hour=p_hour and by_name=coalesce(p_by,'') and device_id is not distinct from dev) then
        insert into papa_host_edits(space_id, hour, host, by_name, device_id, label, tag, act, subject)
          values (p_space, p_hour, coalesce(p_host,''), coalesce(p_by,''), dev, left(coalesce(p_label,''),60), t, 'open', '');
      end if;
    else
      select id into last_id from papa_host_edits where space_id=p_space and act=p_act and subject=coalesce(p_subject,'') and host=coalesce(p_host,'')
        and by_name=coalesce(p_by,'') and device_id is not distinct from dev and at > now() - interval '2 minutes' order by at desc limit 1;
      if last_id is not null then
        update papa_host_edits set at = now(), n = n + 1, tag = t where id = last_id;
      else
        insert into papa_host_edits(space_id, hour, host, by_name, device_id, label, tag, act, subject)
          values (p_space, p_hour, coalesce(p_host,''), coalesce(p_by,''), dev, left(coalesce(p_label,''),60), t, p_act, left(coalesce(p_subject,''),80));
      end if;
    end if;
    if random() < 0.02 then delete from papa_host_edits where at < now() - interval '30 days'; end if;
  end if;
  return t;
end $function$;

revoke all on function public.papa_host_track(text,text,text,text,text,boolean,boolean,text,text,timestamp with time zone) from public,anon,authenticated;
grant execute on function public.papa_host_track(text,text,text,text,text,boolean,boolean,text,text,timestamp with time zone) to service_role;

CREATE OR REPLACE FUNCTION public.papa_host_web_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  sp text; sname text; who text; songs text; verb text; h record;
  a jsonb := new.after_data;
  hs timestamptz := date_trunc('hour', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei';
begin
  if coalesce(a->>'test','false')='true' or new.entity_kind<>'queue' then return null; end if;
  if new.action in ('request','onBehalf','requestBatch') then verb := case when a->>'kind'='saved' then '提了' else '點了' end;
  elsif new.action='cancelOwn' then verb := '取消了';
  elsif new.action='queue:complete' and coalesce(a->>'quota_carried','false')='true' then verb := '跨檔唱完';
  else return null; end if;

  select space_id into sp from papa_space_streamers where streamer_id=new.streamer_id and deleted_at is null limit 1;
  if sp is null then return null; end if;
  if not exists (select 1 from papa_host_web where space_id=sp and ends_at>now() and streamer_id<>new.streamer_id) then return null; end if;

  select coalesce(nullif(d->>'display_name',''),d->>'slug') into sname from jsonb_array_elements(papa_streamer_directory()) d where d->>'id'=new.streamer_id;
  who := left(coalesce(new.target_player_name_snapshot,new.actor_display_name_snapshot,'有人'),12);
  select string_agg('《'||left(coalesce(i->>'title',''),20)||'》','') into songs
    from jsonb_array_elements(case when jsonb_typeof(a->'items')='array' and jsonb_array_length(a->'items')>0 then a->'items' else jsonb_build_array(jsonb_build_object('title',a->>'title')) end) i;

  for h in select streamer_id from papa_host_web
    where space_id=sp and ends_at>now() and streamer_id<>new.streamer_id
      and (watch is null or watch_hour is distinct from hs or new.streamer_id = any(watch)) loop
    insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
    values (h.streamer_id, coalesce(sname,'主播'), '__admin__', 'host', 1,
      '🎙️ '||who||' '||verb||' '||coalesce(sname,'主播')||coalesce(songs,''), 'host:'||new.id);
  end loop;
  return null;
exception when others then
  raise warning 'papa_host_web_notify failed: %', sqlerrm;
  return null;
end $function$;

revoke all on function public.papa_host_web_notify() from public,anon,authenticated;
grant execute on function public.papa_host_web_notify() to service_role;

drop trigger if exists papa_host_push_notify on public.papa_events;
CREATE TRIGGER papa_host_push_notify AFTER INSERT ON public.papa_events FOR EACH ROW EXECUTE FUNCTION papa_host_push_notify();
drop trigger if exists papa_host_web_notify_trg on public.papa_events;
CREATE TRIGGER papa_host_web_notify_trg AFTER INSERT ON public.papa_events FOR EACH ROW WHEN (((new.entity_kind = 'queue'::text) AND (new.action = ANY (ARRAY['request'::text, 'onBehalf'::text, 'requestBatch'::text, 'cancelOwn'::text, 'queue:complete'::text])))) EXECUTE FUNCTION papa_host_web_notify();
