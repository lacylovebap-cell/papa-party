-- 12.28-ALERT.1 主持看板系統提醒改由伺服器準時推：每小時 00／05／55 分（台灣時間 18 點到隔天 1 點）叫 host-push 一次，
-- 推給班表上那小時的主持（看板網頁開過推播的裝置＋PA Party 勾了主持的同名主播）。休息時間、沒匯班表的小時不叫。
-- 一晚最多約 24 次，很省。回滾：select cron.unschedule('papa-host-remind'); drop function public.papa_host_remind_tick();
create or replace function public.papa_host_remind_tick()
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
declare
  sec text; mi text := to_char(now() at time zone 'Asia/Taipei', 'MI');
  hs timestamptz := date_trunc('hour', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei';
begin
  if mi not in ('00', '05', '55') then return; end if;
  if not exists (select 1 from papa_host_schedule where hour = case when mi = '00' then hs - interval '1 hour' else hs end) then return; end if;
  select value #>> '{}' into sec from papa_notice_config where id = 'host_push_secret';
  if sec is null then return; end if;
  perform net.http_post(
    url := 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-push',
    body := jsonb_build_object('op', 'remind', 'at', mi),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-host-push', sec)
  );
exception when others then return;
end $function$;
revoke all on function public.papa_host_remind_tick() from public, anon, authenticated;

select cron.unschedule('papa-host-remind') where exists (select 1 from cron.job where jobname = 'papa-host-remind');
select cron.schedule('papa-host-remind', '0,5,55 10-17 * * *', $$select public.papa_host_remind_tick()$$);
