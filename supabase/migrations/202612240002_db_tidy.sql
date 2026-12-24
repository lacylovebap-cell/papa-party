-- 12.24 資料庫小整理（Supabase 安全建議）。全部可逆，不動任何資料。
--
-- 1. 這四個是觸發器／事件觸發器函式，只該由資料庫自己觸發；收回「沒登入、一般登入者也能直接呼叫」的權限。
--    觸發器照常運作（觸發時不檢查呼叫權限）。
do $$
declare f text;
begin
 foreach f in array array['public.papa_host_web_notify()','public.papa_wechat_cancel_notify()','public.papa_wechat_carry_notify()','public.rls_auto_enable()'] loop
  if to_regprocedure(f) is not null then execute 'revoke execute on function '||f||' from public,anon,authenticated'; end if;
 end loop;
 -- 2. 固定 search_path，避免函式被同名物件影響（這四個只用內建函式）。
 foreach f in array array['public.papa_achievement_protect_manual()','public.papa_badge_expiry(text,timestamp with time zone,text)','public.papa_accounting_time(text)','public.papa_practice_photo_json(public.papa_practice_photos)'] loop
  if to_regprocedure(f) is not null then execute 'alter function '||f||' set search_path = public'; end if;
 end loop;
end$$;

-- 3. 三張沒有任何程式在用的舊暫存／備份表，移到 archive 區（資料保留，不再出現在 API 底下）。
--    要拿回來：alter table archive.<表名> set schema public;
create schema if not exists archive;
revoke all on schema archive from public,anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['zz_tag_load','papa_push_subscriptions_cleanup_20261117','papa_push_jobs_cleanup_20261117'] loop
  if to_regclass('public.'||t) is not null and to_regclass('archive.'||t) is null then
   execute format('alter table public.%I set schema archive',t);
   execute format('revoke all on archive.%I from public,anon,authenticated',t);
  end if;
 end loop;
end$$;
