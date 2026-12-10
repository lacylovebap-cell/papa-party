-- 12.11-ABI.1 AI 小阿碧：今日推薦快取、用量上限、學習筆記與怕怕教的答案。不存整段對話。只有 service_role 能用。
create table public.papa_abi_cache(key text not null,day date not null,value jsonb not null,primary key(day,key));
create table public.papa_abi_usage(day date not null,who text not null,used integer not null default 0 check(used>=0),primary key(day,who));
alter table public.papa_abi_cache enable row level security;
alter table public.papa_abi_usage enable row level security;
revoke all on public.papa_abi_cache,public.papa_abi_usage from public,anon,authenticated;
grant select,insert,update,delete on public.papa_abi_cache,public.papa_abi_usage to service_role;
-- 跨主播找歌：一次問完多位主播的歌本，回傳 {主播編號:結果}。
create function public.papa_abi_match_rooms(requested_space text,rooms text[],want jsonb,page_limit integer default 2,exclude_ids text[] default '{}',random_choice boolean default false) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
 if rooms is null or cardinality(rooms) not between 1 and 20 or array_position(rooms,null) is not null then raise exception 'ABI_ROOMS_INVALID';end if;
 return (select coalesce(jsonb_object_agg(r,papa_song_mood_match(requested_space,r,want,page_limit,exclude_ids,random_choice)),'{}') from (select distinct unnest(rooms) r) t);
end $$;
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
-- 先占用一次額度（pool：ai＝Gemini 次數）：個人或全站到上限回 -1，否則回「個人今天還剩幾次」，不會超用。
create function public.papa_abi_take(p_day date,p_pool text,p_who text,p_mine integer,p_all integer) returns integer language plpgsql security definer set search_path to 'public' as $$
declare everyone text=p_pool||':*';me text=p_pool||':'||p_who;mine integer;
begin
 if p_pool<>'ai' or coalesce(p_who,'') in ('','*') or length(p_who)>80 then raise exception 'ABI_USAGE_INVALID';end if;
 delete from papa_abi_usage where day<p_day-14;
 insert into papa_abi_usage(day,who,used) values(p_day,everyone,0),(p_day,me,0) on conflict do nothing;
 perform 1 from papa_abi_usage where day=p_day and who=everyone for update;
 select used into mine from papa_abi_usage where day=p_day and who=me;
 if mine>=p_mine or (select used from papa_abi_usage where day=p_day and who=everyone)>=p_all then return -1;end if;
 update papa_abi_usage set used=used+1 where day=p_day and who in (everyone,me);
 return p_mine-mine-1;
end $$;
-- 學習筆記：聽不懂的問題（unknown）與找不到的歌（missing），記是誰問的，只有總裁看得到；90 天自動清。畫面上有告知使用者。
create table public.papa_abi_notes(kind text not null check(kind in ('unknown','missing')),body text not null check(length(body) between 1 and 60),who text not null default '' check(length(who)<=80),times integer not null default 1,last_day date not null,primary key(kind,body,who));
-- 怕怕教的答案：match_key 是整理過的問題，answers 可以有好幾種說法。
create table public.papa_abi_lessons(match_key text primary key check(length(match_key) between 2 and 60),question text not null,answers text[] not null check(cardinality(answers) between 1 and 6),updated_at timestamptz not null default now());
alter table public.papa_abi_notes enable row level security;
alter table public.papa_abi_lessons enable row level security;
revoke all on public.papa_abi_notes,public.papa_abi_lessons from public,anon,authenticated;
grant select,insert,update,delete on public.papa_abi_notes,public.papa_abi_lessons to service_role;
create function public.papa_abi_note(p_day date,p_kind text,p_body text,p_who text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
 delete from papa_abi_notes where last_day<p_day-90;
 if (select count(*) from papa_abi_notes where last_day=p_day)>=300 and not exists(select 1 from papa_abi_notes where kind=p_kind and body=p_body and who=p_who) then return;end if;
 insert into papa_abi_notes(kind,body,who,last_day) values(p_kind,p_body,p_who,p_day) on conflict(kind,body,who) do update set times=papa_abi_notes.times+1,last_day=excluded.last_day;
end $$;
create function public.papa_abi_report() returns jsonb language sql stable security definer set search_path to 'public' as $$
 with named as (select n.*,coalesce((select nullif(e.data->>'name','') from papa_v2_entities e where e.kind='players' and e.data->>'playerId'=n.who limit 1),nullif(n.who,''),'不明') name from papa_abi_notes n),
 grouped as (select kind,body,sum(times) times,max(last_day) last_day,(array_agg(name order by times desc,name))[1:3] names,count(*) people from named group by kind,body),
 ranked as (select *,row_number() over(partition by kind order by times desc,last_day desc,body) place from grouped)
 select jsonb_build_object('unknown',coalesce(jsonb_agg(jsonb_build_object('body',body,'times',times,'names',names,'people',people) order by place) filter(where kind='unknown' and place<=15),'[]'),
  'missing',coalesce(jsonb_agg(jsonb_build_object('body',body,'times',times,'names',names,'people',people) order by place) filter(where kind='missing' and place<=15),'[]'),
  'lessons',(select count(*) from papa_abi_lessons),'ai',(select coalesce(sum(used),0) from papa_abi_usage where who='ai:*' and day>(now() at time zone 'Asia/Taipei')::date-7)) from ranked;
$$;
create function public.papa_abi_teach(p_key text,p_question text,p_answers text[]) returns void language plpgsql security definer set search_path to 'public' as $$
begin
 if p_answers is null then delete from papa_abi_lessons where match_key=p_key;return;end if;
 if (select count(*) from papa_abi_lessons)>=300 and not exists(select 1 from papa_abi_lessons where match_key=p_key) then raise exception 'ABI_LESSONS_FULL';end if;
 insert into papa_abi_lessons(match_key,question,answers) values(p_key,left(p_question,60),p_answers) on conflict(match_key) do update set question=excluded.question,answers=excluded.answers,updated_at=now();
 delete from papa_abi_notes where kind='unknown' and strpos(body,left(p_question,60))>0;
end $$;
create function public.papa_abi_learned(p_key text) returns text[] language sql stable security definer set search_path to 'public' as $$
 select answers from papa_abi_lessons where strpos(p_key,match_key)>0 and length(match_key)*2>=length(p_key) order by length(match_key) desc limit 1;
$$;
revoke all on function public.papa_abi_note(date,text,text,text),public.papa_abi_report(),public.papa_abi_teach(text,text,text[]),public.papa_abi_learned(text) from public,anon,authenticated;
grant execute on function public.papa_abi_note(date,text,text,text),public.papa_abi_report(),public.papa_abi_teach(text,text,text[]),public.papa_abi_learned(text) to service_role;
revoke all on function public.papa_abi_cache_get(text,date),public.papa_abi_cache_put(text,date,jsonb),public.papa_abi_take(date,text,text,integer,integer),public.papa_abi_match_rooms(text,text[],jsonb,integer,text[],boolean) from public,anon,authenticated;
grant execute on function public.papa_abi_cache_get(text,date),public.papa_abi_cache_put(text,date,jsonb),public.papa_abi_take(date,text,text,integer,integer),public.papa_abi_match_rooms(text,text[],jsonb,integer,text[],boolean) to service_role;
