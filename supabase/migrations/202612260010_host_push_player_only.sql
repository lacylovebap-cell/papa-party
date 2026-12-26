-- 12.26-SHARE.86 主持看板系統推播：玩家自己點歌／提歌才推；主播自己登記（onBehalf）的不推
create or replace function public.papa_host_push_notify()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
declare sec text;
begin
  if new.entity_kind <> 'queue' or new.action not in ('request','requestBatch') or coalesce(new.actor_role,'') <> 'player' then return new; end if;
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
