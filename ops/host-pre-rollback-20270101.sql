-- 1.1-PRE 退回：先記的資料留著（表不刪），只把會動到別人的地方改回原樣
drop trigger if exists papa_host_live_wake_trg on public.papa_events;
drop function if exists public.papa_host_live_wake();
select cron.unschedule('papa-pre-remind');
drop function if exists public.papa_host_bump(text);
create function public.papa_host_bump(p_space text) returns void language sql set search_path to 'public' as $$
  update papa_host_share set rev = rev + 1 where space_id = p_space and revoked_at is null;
$$;
revoke all on function public.papa_host_bump(text) from public, anon, authenticated;
grant execute on function public.papa_host_bump(text) to service_role;
do $$ declare d text := pg_get_functiondef('public.papa_notice_wakeup'::regproc); begin
  execute replace(d, $k$ and (NEW.streamer_id='papa' or coalesce(NEW.entity_id,'') not like 'pre:%')$k$, ''); end $$;
