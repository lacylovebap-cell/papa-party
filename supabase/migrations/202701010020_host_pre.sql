-- 1.1-PRE.5 主持先記（+1）和歌手登記共用同一筆、對話、整點前提醒
-- 寫入只有這一個入口：先鎖住「這位歌手」，做完才輪到下一個，兩邊同一秒按也有先後。規則跟 src/host-pre.js 的 preAct 一模一樣（tests/host-pre-db.mjs 會對照）。
create table if not exists public.papa_host_pre (
  id text primary key, space_id text not null default 'space-001', sid text not null, kind text not null check (kind in ('live','pull')), hour bigint not null, at bigint not null,
  name text not null default '', song text not null default '', whom text not null default '',
  rec text, no text[] not null default '{}', deny boolean not null default false, gone boolean not null default false, quit boolean not null default false, told bigint, dec text, seq bigint generated always as identity
);
create index if not exists papa_host_pre_space_hour on public.papa_host_pre (space_id, hour);
create index if not exists papa_host_pre_sid_hour on public.papa_host_pre (sid, hour);
alter table public.papa_host_pre enable row level security;
revoke all on public.papa_host_pre from anon, authenticated;
grant select on public.papa_host_pre to service_role;

-- 主持和歌手的對話：ref＝問的是哪一筆先記的
create table if not exists public.papa_host_talk (
  id bigint generated always as identity primary key, space_id text not null, sid text not null, hour bigint not null, at bigint not null,
  side text not null check (side in ('host','singer')), name text not null default '', text text not null, ref text
);
create index if not exists papa_host_talk_space_hour on public.papa_host_talk (space_id, hour);
alter table public.papa_host_talk enable row level security;
revoke all on public.papa_host_talk from anon, authenticated;
grant select on public.papa_host_talk to service_role;

create or replace function public.papa_pre_act(b jsonb, p_now bigint default null) returns jsonb language plpgsql set search_path to 'public' as $$
declare a text := b->>'act'; s text := b->>'sid'; m papa_host_pre; i int; n int; v boolean; late jsonb; nm text := coalesce(b->>'name',''); x_id text; v_now bigint; same boolean := (b->>'same')::boolean; dst text := b->>'to';
begin
  perform pg_advisory_xact_lock(hashtextextended('papa_pre:' || s, 0)); -- 同一位歌手排隊；鎖到之後才看時間、看現在有什麼
  v_now := coalesce(p_now, (extract(epoch from clock_timestamp()) * 1000)::bigint);
  if a = 'pre' then
    if exists (select 1 from papa_host_pre where id = (b->>'rid') || ':0') then return '{"again":true}'; end if;
    n := greatest(1, least(50, coalesce((b->>'n')::int, 1)));
    for i in 0..n-1 loop
      insert into papa_host_pre (id, space_id, sid, kind, hour, at, name) values ((b->>'rid') || ':' || i, coalesce(b->>'space', 'space-001'), s, b->>'kind', (b->>'hour')::bigint, v_now, nm);
    end loop;
    return '{}';
  end if;
  if a = 'tell' then -- 整點前 10 分鐘提醒歌手：每筆只會有一個人拿到，不會重複發
    with t as (update papa_host_pre set told = v_now where sid = s and id in (select jsonb_array_elements_text(b->'ids')) and rec is null and told is null and not deny and not gone returning id)
    select coalesce(jsonb_agg(id order by id collate "C"), '[]') into late from t; return jsonb_build_object('told', late);
  end if;
  select * into m from papa_host_pre where id = coalesce(b->>'id', b->'ids'->>0) and sid = s and not gone;
  if m.id is null then return '{"miss":true}'; end if;
  if a in ('answer','redo') then
    for x_id in select jsonb_array_elements_text(b->'ids') loop
      select * into m from papa_host_pre where id = x_id and sid = s and not gone; continue when m.id is null;
      if a = 'answer' then
        v := case when m.rec = dst then true when dst = any(m.no) then false end;
        if v is not null then if v <> same then late := jsonb_build_object('same', v, 'name', coalesce(m.dec, '')); end if; continue; end if;
      end if;
      update papa_host_pre set rec = case when same then dst end, quit = not same and (m.quit or coalesce((b->>'late')::boolean, false)), dec = nm, no = case when same then array_remove(no, dst) when dst = any(no) then no else no || dst end where id = x_id;
    end loop;
    return case when late is null then '{}'::jsonb else jsonb_build_object('late', late) end;
  end if;
  if a in ('del','fill','deny') and m.rec is not null then return '{"busy":true}'; end if;
  if a = 'del' then update papa_host_pre set gone = true where id = m.id;
  elsif a = 'fill' then
    if b->>'whom' is not null and m.whom <> '' and m.whom <> coalesce(b#>>'{was,whom}', '') and m.whom <> b->>'whom' then return jsonb_build_object('changed', m.whom); end if;
    if b->>'song' is not null and m.song <> '' and m.song <> coalesce(b#>>'{was,song}', '') and m.song <> b->>'song' then return jsonb_build_object('changed', m.song); end if;
    update papa_host_pre set song = left(coalesce(b->>'song', song), 40), whom = left(coalesce(b->>'whom', whom), 20) where id = m.id;
  elsif a = 'deny' then update papa_host_pre set deny = true, dec = nm where id = m.id;
  elsif a = 'keep' then update papa_host_pre set deny = false where id = m.id;
  elsif a = 'bind' then
    if m.rec is not null or m.deny then return '{"alone":true}'; end if;
    update papa_host_pre set rec = b->>'rec', dec = nm where id = m.id;
  else return '{"miss":true}'; end if;
  return '{}';
end $$;
revoke all on function public.papa_pre_act(jsonb, bigint) from public, anon, authenticated;
grant execute on function public.papa_pre_act(jsonb, bigint) to service_role;

-- 歌手登記的、玩家點的（一筆一列），給 src/host-pre.js 對先記的用。哪些算、算幾首，跟 papa_host_board 一樣；只查有先記的那幾位
create or replace function public.papa_pre_recs(p_sids text[], p_from timestamptz) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with ev as (
    select e.*, first_value(e.created_at) over w first_at, first_value(e.action) over w first_action,
      row_number() over (partition by e.entity_id order by e.created_at desc, e.id desc) rn,
      coalesce(e.target_player_name_snapshot, first_value(e.target_player_name_snapshot) over w, e.actor_display_name_snapshot) who
    from papa_events e where e.entity_kind = 'queue' and e.action <> 'request_failed' and e.streamer_id = any(p_sids) and e.created_at > p_from - interval '8 hours'
    window w as (partition by e.entity_id order by e.created_at, e.id)
  ),
  cur as (
    select entity_id id, streamer_id sid, action, who, after_data a, first_at, first_action,
      coalesce((after_data->>'quota_effective_at')::timestamptz, (after_data->>'at')::timestamptz, first_at) t,
      case when after_data ? 'linked_receipt_id' then 'live' when after_data->>'kind' = 'saved' then 'pull' else 'live' end k
    from ev where rn = 1 and coalesce(after_data->>'test', 'false') <> 'true'
  ),
  linked as (select distinct a->>'linked_receipt_id' rid from cur where a ? 'linked_receipt_id'),
  stores as (
    select 'store:' || (e.after_data->>'id') id, e.after_data->>'id' rid, e.streamer_id sid, e.target_player_name_snapshot who, (e.after_data->>'amount')::numeric amt, e.created_at first_at,
      coalesce((e.after_data->>'effective_at')::timestamptz, e.created_at) t
    from papa_events e where e.entity_kind = 'ledger' and e.action = 'ledger' and e.streamer_id = any(p_sids) and e.created_at > p_from - interval '2 hours'
      and e.after_data->>'accounting_kind' = 'receipt' and coalesce((e.after_data->>'amount')::numeric, 0) > 0
      and coalesce(e.after_data->>'test', 'false') <> 'true' and coalesce(e.after_data->>'openingBalance', 'false') <> 'true' and coalesce(e.after_data->>'excludeStats', 'false') <> 'true'
      and e.after_data->>'id' not in (select rid from linked where rid is not null)
      and not exists (select 1 from papa_events r where r.entity_kind = 'ledger' and r.streamer_id = e.streamer_id and r.created_at >= e.created_at and r.after_data ? 'reversal_of' and r.after_data->>'reversal_of' = e.after_data->>'id')
  ),
  -- 「提1／提滿」口頭占位，還沒補輸入的首數（算法跟 papa_host_board 一樣）
  hold as (
    select s.key sid, (s.value->'quotaHold'->>'at')::timestamptz at, (s.value->'quotaHold'->>'units')::numeric units
    from papa_v2_entities m, jsonb_each(m.data->'streamerSettings') s
    where m.kind = 'meta' and s.key = any(p_sids) and jsonb_typeof(s.value->'quotaHold') = 'object' and (s.value->'quotaHold'->>'at')::timestamptz >= p_from
  ),
  hold_left as (
    select h.sid, h.at, greatest(0, h.units - coalesce((select sum(coalesce((c.a->>'creditCost')::numeric, 1)) from cur c
      where c.sid = h.sid and c.k = 'pull' and c.a ? 'recordedAt' and (c.a->>'created_at')::timestamptz >= h.at
        and coalesce(c.a->>'status', '') not in ('cancelled','canceled','void','voided','removed','deleted','rejected','stored') and c.action not in ('queue:void','cancelOwn','allocate')
        and date_trunc('hour', c.t) = date_trunc('hour', h.at)), 0)) units from hold h
  ),
  rows as (
    select c.id, c.sid, c.k kind, c.t, c.first_at i, coalesce(c.who, '有人') who,
      (select string_agg('《' || left(coalesce(x->>'title', ''), 20) || '》', '') from jsonb_array_elements(case when jsonb_typeof(c.a->'items') = 'array' and jsonb_array_length(c.a->'items') > 0 then c.a->'items' else jsonb_build_array(jsonb_build_object('title', c.a->>'title')) end) x) songs,
      (select coalesce(sum(coalesce((x->>'creditCost')::numeric, 1)), 1) from jsonb_array_elements(case when jsonb_typeof(c.a->'items') = 'array' and jsonb_array_length(c.a->'items') > 0 then c.a->'items' else jsonb_build_array(jsonb_build_object('creditCost', c.a->'creditCost')) end) x) units,
      1::numeric amt, (c.action = 'allocate' or c.a->>'status' = 'stored') stored,
      (coalesce(c.a->>'status', '') in ('cancelled','canceled','void','voided','removed','deleted','rejected') or c.action in ('queue:void','cancelOwn')) gone,
      c.first_action in ('request','requestBatch') by_player
    from cur c where c.t >= p_from and not (c.k = 'live' and exists (select 1 from stores s where s.sid = c.sid and s.rid = c.a->>'source_transaction_id'))
    union all select id, sid, 'live', t, first_at, coalesce(who, '有人'), '（存 ' || amt || ' 首）', amt, amt, true, false, false from stores where t >= p_from
    union all select 'hold:' || sid || ':' || (extract(epoch from at) * 1000)::bigint, sid, 'pull', at, at, '口頭', '（歌名待補）', units, 1, false, false, false from hold_left where units > 0
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'sid', sid, 'kind', kind, 't', floor(extract(epoch from t) * 1000)::bigint, 'in', floor(extract(epoch from i) * 1000)::bigint,
    'hour', (extract(epoch from date_trunc('hour', t at time zone 'Asia/Taipei') at time zone 'Asia/Taipei') * 1000)::bigint,
    'who', left(who, 12), 'songs', songs, 'units', units, 'amt', amt, 'stored', stored, 'gone', gone, 'byPlayer', by_player) order by i), '[]') from rows;
$$;
revoke all on function public.papa_pre_recs(text[], timestamptz) from public, anon, authenticated;
grant execute on function public.papa_pre_recs(text[], timestamptz) to service_role;

-- 叫醒歌手的 PA Party（只說「先記的有變」，內容由她自己登入後來拿）
create or replace function public.papa_pre_wake(p_sid text) returns void language plpgsql security definer set search_path to 'public' as $$
declare ch text;
begin
  for ch in select distinct topic from papa_notice_preferences where topic is not null and ((streamer_id = p_sid and recipient = '__admin__') or (p_sid = 'papa' and streamer_id = '__global__' and recipient = '__super__')) loop
    begin perform realtime.send('{}'::jsonb, 'pre', 'papa-notice:' || ch, false); exception when others then null; end;
  end loop;
end $$;
revoke all on function public.papa_pre_wake(text) from public, anon, authenticated;
grant execute on function public.papa_pre_wake(text) to service_role;

-- 通知歌手一則（整點前提醒、主持傳話）：進她的通知，沒開 PA Party 的手機會收到推播
create or replace function public.papa_pre_notice(p_sid text, p_body text, p_entity text) returns uuid language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare made uuid; nm text;
begin
  select coalesce(nullif(d->>'display_name', ''), d->>'slug') into nm from jsonb_array_elements(papa_streamer_directory()) d where d->>'id' = p_sid;
  insert into papa_notifications(streamer_id, streamer_name, recipient, type, level, body, entity_id) values (p_sid, coalesce(nm, '主播'), '__admin__', 'system', 2, left(p_body, 200), left(p_entity, 200)) returning id into made;
  begin
    perform net.http_post(url := 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/party-api', headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('op', 'pushWorker', 'secret', (select value->>'secret' from papa_notice_config where id = 'worker')), timeout_milliseconds := 10000);
  exception when others then raise warning 'papa_pre_notice push: %', sqlerrm; end;
  return made;
end $$;
revoke all on function public.papa_pre_notice(text, text, text) from public, anon, authenticated;
grant execute on function public.papa_pre_notice(text, text, text) to service_role;

-- 傳一句話（ref＝問的是哪一筆，要是同一位歌手的才留）
create or replace function public.papa_pre_say(b jsonb) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare made bigint; t bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  insert into papa_host_talk(space_id, sid, hour, at, side, name, text, ref)
  values (b->>'space', b->>'sid', (b->>'hour')::bigint, t, b->>'side', left(coalesce(b->>'name', ''), 20), left(b->>'text', 60),
    (select id from papa_host_pre where id = b->>'ref' and sid = b->>'sid')) returning id into made;
  return made;
end $$;
revoke all on function public.papa_pre_say(jsonb) from public, anon, authenticated;
grant execute on function public.papa_pre_say(jsonb) to service_role;

-- 看板收「有變」用的頻道名：猜不到，只有看得到看板的人才拿得到
create or replace function public.papa_host_topic(p_space text) returns text language sql stable security definer set search_path to 'public' as $$
  select 'papa-host:' || md5(p_space || ':' || (value #>> '{}')) from papa_notice_config where id = 'host_push_secret';
$$;
revoke all on function public.papa_host_topic(text) from public, anon, authenticated;
grant execute on function public.papa_host_topic(text) to service_role;

-- 看板馬上看到：主持按了東西（bump）、有人登記或改狀態，就廣播一聲「有變」，看板收到才來抓
create or replace function public.papa_host_bump(p_space text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  update papa_host_share set rev = rev + 1 where space_id = p_space and revoked_at is null;
  begin perform realtime.send('{}'::jsonb, 'act', papa_host_topic(p_space), false); exception when others then null; end;
end $$;
create or replace function public.papa_host_live_wake() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare lt time := (now() at time zone 'Asia/Taipei')::time; s text;
begin
  -- 有先記還沒對上的歌手：不管是她登記、玩家點的、哪一台裝置，都叫她的 PA Party 重新看一次（一次存檔只叫一次）
  if coalesce(current_setting('papa.pre_woke', true), '') <> txid_current()::text then
    for s in select distinct n.streamer_id from new_rows n where n.entity_kind in ('queue','ledger') and n.action <> 'request_failed'
        and exists (select 1 from papa_host_pre p where p.sid = n.streamer_id and p.rec is null and not p.gone and not p.deny and p.hour > (extract(epoch from now()) * 1000)::bigint - 25200000) loop
      perform set_config('papa.pre_woke', txid_current()::text, true); perform papa_pre_wake(s);
    end loop;
  end if;
  -- 只有看板開著的時間才廣播；一次存檔寫好幾筆也只廣播一聲
  if current_setting('papa.host_woke', true) = txid_current()::text then return null; end if;
  if exists (select 1 from new_rows n join papa_host_share s on s.space_id = n.space_id and s.revoked_at is null
      where n.entity_kind in ('queue','ledger','meta') and n.action <> 'request_failed'
        and (coalesce(s.extend_until > now(), false) or case when s.open_from <= s.open_to then lt >= s.open_from and lt < s.open_to else lt >= s.open_from or lt < s.open_to end)) then
    perform set_config('papa.host_woke', txid_current()::text, true);
    perform realtime.send('{}'::jsonb, 'song', papa_host_topic((select n.space_id from new_rows n where n.space_id is not null limit 1)), false);
  end if;
  return null;
exception when others then return null;
end $$;
revoke all on function public.papa_host_live_wake() from public, anon, authenticated;
drop trigger if exists papa_host_live_wake_trg on public.papa_events;
create trigger papa_host_live_wake_trg after insert on public.papa_events referencing new table as new_rows for each statement execute function public.papa_host_live_wake();

-- 整點前提醒：每小時 50、57 分看一眼，這小時有先記、還沒人登記、還沒提醒過的，才叫後台去對、去提醒
create or replace function public.papa_pre_remind_tick() returns void language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare sec text; hs bigint := (extract(epoch from date_trunc('hour', now())) * 1000)::bigint;
begin
  if not exists (select 1 from papa_host_pre where hour = hs and rec is null and told is null and not deny and not gone) then return; end if;
  select value #>> '{}' into sec from papa_notice_config where id = 'host_push_secret';
  if sec is null then return; end if;
  perform net.http_post(url := 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board', body := jsonb_build_object('op', 'preRemind'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-host-push', sec));
exception when others then return;
end $$;
revoke all on function public.papa_pre_remind_tick() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then perform cron.schedule('papa-pre-remind', '50,57 10-22 * * *', 'select public.papa_pre_remind_tick()'); end if;
end $$;

-- 先記的提醒、主持傳話（entity_id 開頭 pre:）是給那位主播自己的，不另外複製一份給總裁（怕怕自己的廳例外，她平常用總裁登入）。
-- 只在現有的函式裡多加一個條件，其他一個字都不動：別的更新改過這支也不會被蓋掉
do $$
declare d text := pg_get_functiondef('public.papa_notice_wakeup'::regproc); k text := $k$coalesce(NEW.entity_id,'') not like 'host:%'$k$;
begin
  if position($k$'pre:%'$k$ in d) > 0 then return; end if;
  if position(k in d) = 0 then raise exception 'papa_notice_wakeup 跟預期的不一樣'; end if;
  execute replace(d, k, k || $k$ and (NEW.streamer_id='papa' or coalesce(NEW.entity_id,'') not like 'pre:%')$k$);
end $$;
