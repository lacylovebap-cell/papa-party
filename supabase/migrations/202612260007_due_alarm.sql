-- 有東西到時間才響的「鬧鐘」（怕怕決定，12/26）。
-- 以前兩個定時器（papa-notification-retry、papa-broadcast-release）每分鐘各看一次，30 天跑 86,400 次，
-- 真的有事做的大約 600 次；光是留下的執行紀錄一個月就約 137 MB。
-- 現在合成一個 papa-due，只排在「最近一件要做的事」的那一分鐘：
--   準備時間到     → 標成已準備好、提醒玩家（papa_queue_prepare_due，沒有改）
--   排定的廣播到時間 → 發出去（papa_broadcast_release，沒有改）
--   推播還沒送出去   → 叫伺服器送（跟以前同一個 pushWorker）
-- 有新的一件進來就重排，做完再排下一件，沒事就停在一年後。準時程度跟以前一樣：到時間後的第一個整分。
-- 保險：papa-due-sweep 每小時看一次；鬧鐘萬一沒響也補得回來。
-- 上線前用真的 pg_cron 1.6.4 試過：同時 24 人存、4,122 件到時間的事，沒漏、沒重複、都在整分後 0.1 秒內；要響的那一刻斷電，下一分鐘補做。
-- 回滾：ops/due-alarm-rollback-20261226.sql（改回每分鐘各看一次）

create table if not exists papa_due_alarm(id boolean primary key default true check(id),ring_at timestamptz);
insert into papa_due_alarm(id) values(true) on conflict do nothing;
alter table papa_due_alarm enable row level security;
revoke all on papa_due_alarm from public,anon,authenticated;
grant select,insert,update,delete on papa_due_alarm to service_role;

-- 最近一件要做的事是什麼時候，沒有就是 null。
-- 條件要跟真的去做的那三支一模一樣：多算了會每分鐘空響，少算了會漏掉。
create or replace function papa_due_next() returns timestamptz language sql volatile security definer set search_path=public,pg_temp as $$
 select least(
  (select min(send_at) from papa_broadcasts where status='scheduled'),
  (select min(available_at) from papa_push_jobs where status='pending'),
  (select min(data->>'preparationEndsAt') from papa_v2_entities where kind='queue' and data->>'status'='waiting' and data->>'preparationEndsAt' is not null
    and coalesce(data->>'readyAt','')='' and coalesce(data->>'archived_at','')='' and coalesce(data->>'voided_at','')=''
    and coalesce(data->>'awaitingAcknowledgment','false')<>'true' and coalesce(data->>'awaitingPreparation','false')<>'true')::timestamptz)
$$;

-- 排程只認整分：取到時間之後的第一個整分；已經過了或太近的，留 3 秒讓排程讀得到。
create or replace function papa_due_minute(t timestamptz) returns timestamptz language sql volatile set search_path=public,pg_temp as $$
 select date_trunc('minute',greatest(t,clock_timestamp()+interval '3 seconds')+interval '59.999999 seconds')
$$;

-- 重排鬧鐘。先鎖住再看資料：同時好幾件進來、或鬧鐘正在響，都不會漏掉誰。
-- wanted 有給＝有新的一件進來；沒給＝鬧鐘剛做完一輪。
create or replace function papa_due_rearm(wanted timestamptz default null) returns timestamptz language plpgsql security definer set search_path=public,pg_temp set lock_timeout='800ms' as $$
declare armed timestamptz;next_at timestamptz;u timestamp;
begin
 select ring_at into armed from papa_due_alarm where id for update;
 -- 新的一件，前面已經有一個快響或正要響的：不用動，那一輪做完會再看一次。超過 90 秒還沒響就當作漏掉，往下重排。
 if wanted is not null and armed>clock_timestamp()-interval '90 seconds' and armed<=papa_due_minute(wanted) then return armed;end if;
 next_at:=papa_due_next();
 if next_at is not null then next_at:=papa_due_minute(next_at);end if;
 -- 還沒響、又排得比較早的留著，只有響過的才往後調
 if armed>clock_timestamp() and (next_at is null or next_at>=armed) then return armed;end if;
 if next_at is not distinct from armed then return armed;end if;
 update papa_due_alarm set ring_at=next_at where id;
 u:=next_at at time zone 'UTC';
 -- 從那一分鐘排到那個小時結束：萬一那一分鐘沒跑到，下一分鐘會再試。沒事就停在 1 月 1 日。
 -- 不能用「停用」：排程在自己跑的時候被停用，那一次會被記成失敗。
 perform cron.schedule('papa-due',case when u is null then '0 0 1 1 *' else
  extract(minute from u)::int||case when extract(minute from u)<59 then '-59' else '' end||' '||extract(hour from u)::int||' '||extract(day from u)::int||' '||extract(month from u)::int||' *' end,
  'select public.papa_due_tick()');
 return next_at;
end $$;

-- 鬧鐘響的時候做的事。三件各做各的，一件出錯不拖累另外兩件；沒做成的還留在原地，下一分鐘再試。
create or replace function papa_due_tick() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare casts int:=0;ready int:=0;called boolean:=false;next_at timestamptz;
begin
 begin
  if exists(select 1 from papa_broadcasts where status='scheduled' and send_at<=now()) then casts:=papa_broadcast_release();end if;
 exception when others then raise warning 'papa_due broadcast: %',sqlerrm;end;
 begin
  ready:=papa_queue_prepare_due();
 exception when others then raise warning 'papa_due ready: %',sqlerrm;end;
 begin
  if exists(select 1 from papa_push_jobs where status='pending' and available_at<=now()) then
   perform net.http_post(
    url:='https://zwhcgqwbtummydapuori.supabase.co/functions/v1/party-api',
    headers:='{"Content-Type":"application/json"}'::jsonb,
    body:=jsonb_build_object('op','pushWorker','secret',(select value->>'secret' from papa_notice_config where id='worker')),
    timeout_milliseconds:=10000);
   called:=true;
  end if;
 exception when others then raise warning 'papa_due push: %',sqlerrm;end;
 begin
  next_at:=papa_due_rearm();
 exception when others then raise warning 'papa_due rearm: %',sqlerrm;end;
 return jsonb_build_object('casts',casts,'ready',ready,'push',called,'next',next_at);
end $$;

-- 有新的一件進來：存檔的最後一刻才調鬧鐘，不拖住點歌。鬧鐘沒調成也絕不擋住存檔，每小時那次會補。
create or replace function papa_due_watch() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare wanted timestamptz;armed timestamptz;
begin
 begin
  if TG_TABLE_NAME='papa_broadcasts' then wanted:=NEW.send_at;
  elsif TG_TABLE_NAME='papa_push_jobs' then wanted:=NEW.available_at;
  else wanted:=(NEW.data->>'preparationEndsAt')::timestamptz;end if;
  select ring_at into armed from papa_due_alarm where id;
  if armed is null or armed<=clock_timestamp()+interval '3 seconds' or armed>papa_due_minute(wanted) then perform papa_due_rearm(wanted);end if;
 exception when others then raise warning 'papa_due watch: %',sqlerrm;end;
 return null;
end $$;

do $outer$ begin
 if not exists(select 1 from pg_trigger where tgname='papa_due_broadcast') then
  create constraint trigger papa_due_broadcast after insert or update of status,send_at on papa_broadcasts deferrable initially deferred
   for each row when (new.status='scheduled') execute function papa_due_watch();
 end if;
 if not exists(select 1 from pg_trigger where tgname='papa_due_push') then
  create constraint trigger papa_due_push after insert or update of status,available_at on papa_push_jobs deferrable initially deferred
   for each row when (new.status='pending') execute function papa_due_watch();
 end if;
 if not exists(select 1 from pg_trigger where tgname='papa_due_queue') then
  create constraint trigger papa_due_queue after insert or update of data on papa_v2_entities deferrable initially deferred
   for each row when (new.kind='queue' and new.data->>'status'='waiting' and new.data->>'preparationEndsAt' is not null and coalesce(new.data->>'readyAt','')='') execute function papa_due_watch();
 end if;
end $outer$;

revoke all on function papa_due_next(),papa_due_minute(timestamptz),papa_due_rearm(timestamptz),papa_due_tick(),papa_due_watch() from public,anon,authenticated;
grant execute on function papa_due_next(),papa_due_minute(timestamptz),papa_due_rearm(timestamptz),papa_due_tick() to service_role;

-- 換班：新的排好、舊的兩個拿掉，同一筆交易裡完成，中間沒有空檔。
do $outer$ begin
 if exists(select 1 from pg_namespace where nspname='cron') then
  perform cron.schedule('papa-due','0 0 1 1 *','select public.papa_due_tick()');
  perform cron.schedule('papa-due-sweep','11 * * * *','select public.papa_due_tick()');
  if to_regclass('cron.job') is not null then
   perform cron.unschedule(jobid) from cron.job where jobname in('papa-notification-retry','papa-broadcast-release');
  end if;
  perform papa_due_rearm();
 end if;
end $outer$;
