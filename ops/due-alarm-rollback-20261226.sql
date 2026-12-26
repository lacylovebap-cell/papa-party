-- 退回「每分鐘各看一次」：把鬧鐘（papa-due）拿掉，兩個舊定時器裝回來。一次跑完，不動任何通知、廣播、點歌資料。
begin;
select cron.unschedule(jobid) from cron.job where jobname in('papa-due','papa-due-sweep');
select cron.schedule('papa-notification-retry','* * * * *',$job$
   select public.papa_queue_prepare_due();
   select net.http_post(
    url:='https://zwhcgqwbtummydapuori.supabase.co/functions/v1/party-api',
    headers:='{"Content-Type":"application/json"}'::jsonb,
    body:=jsonb_build_object('op','pushWorker','secret',(select value->>'secret' from public.papa_notice_config where id='worker')),
    timeout_milliseconds:=10000
   ) where exists(select 1 from public.papa_push_jobs where status='pending' and available_at<=now());
  $job$);
select cron.schedule('papa-broadcast-release','* * * * *',$job$select public.papa_broadcast_release() where exists(select 1 from public.papa_broadcasts where status='scheduled' and send_at<=now())$job$);
drop trigger if exists papa_due_broadcast on papa_broadcasts;
drop trigger if exists papa_due_push on papa_push_jobs;
drop trigger if exists papa_due_queue on papa_v2_entities;
drop function if exists papa_due_watch(),papa_due_tick(),papa_due_rearm(timestamptz),papa_due_minute(timestamptz),papa_due_next();
drop table if exists papa_due_alarm;
commit;
