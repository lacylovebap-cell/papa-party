-- 12.11-ABI.1 AI 小阿碧：今日推薦快取與 AI 用量上限。不存任何對話內容。只有 service_role 能用。
create table public.papa_abi_cache(key text not null,day date not null,value jsonb not null,primary key(day,key));
create table public.papa_abi_usage(day date not null,who text not null,used integer not null default 0 check(used>=0),primary key(day,who));
alter table public.papa_abi_cache enable row level security;
alter table public.papa_abi_usage enable row level security;
revoke all on public.papa_abi_cache,public.papa_abi_usage from public,anon,authenticated;
grant select,insert,update,delete on public.papa_abi_cache,public.papa_abi_usage to service_role;
create function public.papa_abi_cache_get(p_key text,p_day date) returns jsonb language sql stable security definer set search_path to 'public' as $$
 select value from papa_abi_cache where day=p_day and key=p_key;
$$;
create function public.papa_abi_cache_put(p_key text,p_day date,p_value jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
 if length(p_key)>200 or length(p_value::text)>60000 then raise exception 'ABI_CACHE_INVALID';end if;
 delete from papa_abi_cache where day<p_day-2;
 insert into papa_abi_cache(key,day,value) values(p_key,p_day,p_value) on conflict do nothing;
 return (select value from papa_abi_cache where day=p_day and key=p_key);
end $$;
-- 先占用一次 AI 額度：個人或全站（who='*'）到上限就回 false，不會超用。
create function public.papa_abi_take(p_day date,p_who text,p_mine integer,p_all integer) returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
 if coalesce(p_who,'') in ('','*') or length(p_who)>80 then raise exception 'ABI_USAGE_INVALID';end if;
 delete from papa_abi_usage where day<p_day-14;
 insert into papa_abi_usage(day,who,used) values(p_day,'*',0),(p_day,p_who,0) on conflict do nothing;
 perform 1 from papa_abi_usage where day=p_day and who='*' for update;
 if (select used from papa_abi_usage where day=p_day and who='*')>=p_all or (select used from papa_abi_usage where day=p_day and who=p_who)>=p_mine then return false;end if;
 update papa_abi_usage set used=used+1 where day=p_day and who in ('*',p_who);
 return true;
end $$;
revoke all on function public.papa_abi_cache_get(text,date),public.papa_abi_cache_put(text,date,jsonb),public.papa_abi_take(date,text,integer,integer) from public,anon,authenticated;
grant execute on function public.papa_abi_cache_get(text,date),public.papa_abi_cache_put(text,date,jsonb),public.papa_abi_take(date,text,integer,integer) to service_role;
