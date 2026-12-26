-- 退回 202612260005：共同曲庫核對改回每分鐘看一次。不動任何歌。
-- party-api 要一起退回 12.26-CAT.4（那一版不會叫 papa_catalog_check_begin／end）。
begin;
drop trigger if exists papa_catalog_check_call_t on papa_catalog_checks;
drop function if exists papa_catalog_check_call();
drop function if exists papa_catalog_check_end(boolean);
drop function if exists papa_catalog_check_begin();
drop function if exists papa_catalog_check_kick();
drop table if exists papa_catalog_check_run;
select cron.schedule('papa-catalog-check','* * * * *',$cron$
 select net.http_post(
  url:='https://zwhcgqwbtummydapuori.supabase.co/functions/v1/party-api',
  headers:='{"Content-Type":"application/json"}'::jsonb,
  body:=jsonb_build_object('op','catalogCheckWorker','secret',(select value->>'secret' from public.papa_notice_config where id='worker')),
  timeout_milliseconds:=120000
 ) where public.papa_catalog_check_due();
$cron$);
commit;
