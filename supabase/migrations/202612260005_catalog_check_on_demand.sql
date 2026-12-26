-- 共同曲庫核對（12.26-CAT.6）：不再每分鐘看一次，改成有新歌要查才叫伺服器。
-- 以前的定時器每分鐘跑一次，沒有新歌也會留下紀錄，一個月約 53 MB（Log Ingestion 的 5%）。
-- 現在：
--   有新歌排隊 → 存檔的那一刻就叫伺服器（一次存好幾首只叫一次）
--   伺服器一次最多忙 45 秒，還有沒查完的，自己接著叫
--   每 30 分鐘再看一次，補查之前連不上的；沒有要查的就什麼都不做
-- 同一時間只會有一個在查（papa_catalog_check_run 記著），不會一起去敲 Apple。
-- 不動任何歌。回滾：ops/catalog-check-on-demand-rollback-20261226.sql（改回每分鐘看一次）

create table if not exists papa_catalog_check_run(id boolean primary key default true check(id),until timestamptz not null default '-infinity');
insert into papa_catalog_check_run(id) values(true) on conflict do nothing;
alter table papa_catalog_check_run enable row level security;
revoke all on papa_catalog_check_run from public,anon,authenticated;
grant select,insert,update,delete on papa_catalog_check_run to service_role;

-- 有要查的才叫伺服器
create or replace function papa_catalog_check_kick() returns boolean language plpgsql security definer set search_path=public as $$
begin
 if not papa_catalog_check_due() then return false;end if;
 perform net.http_post(
  url:='https://zwhcgqwbtummydapuori.supabase.co/functions/v1/party-api',
  headers:='{"Content-Type":"application/json"}'::jsonb,
  body:=jsonb_build_object('op','catalogCheckWorker','secret',(select value->>'secret' from papa_notice_config where id='worker')),
  timeout_milliseconds:=120000);
 return true;
end $$;
-- 伺服器開始查：已經有一個在查就回 false。最多占 150 秒，中途斷掉也會自己放開。
create or replace function papa_catalog_check_begin() returns boolean language plpgsql security definer set search_path=public as $$
begin
 update papa_catalog_check_run set until=clock_timestamp()+interval '150 seconds' where id and until<clock_timestamp();
 return found;
end $$;
-- 伺服器查完：放開；again＝正常結束，還有要查的就接著叫。Apple 連不上的時候不接著叫，等下一次定時再試，不一直敲。
create or replace function papa_catalog_check_end(again boolean default true) returns boolean language plpgsql security definer set search_path=public as $$
begin
 update papa_catalog_check_run set until='-infinity' where id;
 if not coalesce(again,true) then return false;end if;
 return papa_catalog_check_kick();
end $$;
-- 新歌一排隊就叫。這裡出錯也不會影響主播存歌，半小時內的定時器會補上。
create or replace function papa_catalog_check_call() returns trigger language plpgsql security definer set search_path=public as $$
begin
 begin
  if new.not_before<=now() and coalesce(current_setting('papa.catalog_called',true),'')='' then
   perform set_config('papa.catalog_called','1',true);
   perform papa_catalog_check_kick();
  end if;
 exception when others then null;
 end;
 return null;
end $$;
create or replace trigger papa_catalog_check_call_t after insert or update of state,not_before on papa_catalog_checks for each row when (new.state='queued' and new.candidate_id is not null) execute function papa_catalog_check_call();

revoke all on function papa_catalog_check_kick(),papa_catalog_check_begin(),papa_catalog_check_end(boolean),papa_catalog_check_call() from public,anon,authenticated;
grant execute on function papa_catalog_check_kick(),papa_catalog_check_begin(),papa_catalog_check_end(boolean) to service_role;

-- 同一個名字的定時器直接換成新的：每 30 分鐘一次
select cron.schedule('papa-catalog-check','*/30 * * * *','select public.papa_catalog_check_kick()');
