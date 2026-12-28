-- 12.28-HOST.26 怕怕：通知設定一個帳號一份，不分房間。
-- 玩家第一次進新的主播房間：直接帶他原本的整份設定（以前只帶「推播開關」）；
-- 在任何一個房間改設定：整份同步到他所有房間（以前只同步「推播開關」）。主播、總裁本來就各一份。
create or replace function public.papa_notice_push_sync()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare v jsonb;
begin
  if tg_op<>'INSERT' or new.recipient like '\_\_%' then return new; end if;
  select p.preferences into v from papa_notice_preferences p
    where p.recipient=new.recipient and p.streamer_id<>new.streamer_id and p.preferences is not null and p.preferences<>'{}'::jsonb
    order by length(p.preferences::text) desc limit 1;
  if v is not null then new.preferences := v || coalesce(new.preferences,'{}'::jsonb); end if;
  return new;
end $function$;

create or replace function public.papa_notice_push_sync_after()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.recipient like '\_\_%' or new.preferences is null or new.preferences is not distinct from old.preferences then return null; end if;
  update papa_notice_preferences set preferences=new.preferences
    where recipient=new.recipient and streamer_id<>new.streamer_id and preferences is distinct from new.preferences;
  return null;
end $function$;
