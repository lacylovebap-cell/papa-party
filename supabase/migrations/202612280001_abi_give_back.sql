-- 12.28-ABI.7 阿碧沒回答到的那一次，不算在這個人今天的次數裡（全站上限照算，那是保護 Google 免費額度用的）。
create or replace function public.papa_abi_give_back(p_day date,p_pool text,p_who text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
 if p_pool<>'ai' or coalesce(p_who,'') in ('','*') or length(p_who)>80 then raise exception 'ABI_USAGE_INVALID';end if;
 update papa_abi_usage set used=used-1 where day=p_day and who=p_pool||':'||p_who and used>0;
end $$;
revoke all on function public.papa_abi_give_back(date,text,text) from public,anon,authenticated;
grant execute on function public.papa_abi_give_back(date,text,text) to service_role;
