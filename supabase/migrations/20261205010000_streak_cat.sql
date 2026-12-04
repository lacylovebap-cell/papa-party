-- 12.05-STREAK.1 連續來聽天數＋小貓隱藏勳章（H08 小貓知己）。每位玩家一列，每天最多更新一次。
create table if not exists public.papa_player_streaks(
 subject text primary key check (char_length(subject) between 1 and 220),  -- 有帳號用 account_id，否則 space:player
 last_day date not null,
 streak integer not null check (streak>=1),
 best integer not null check (best>=1),
 cat_days integer not null default 0 check (cat_days>=0),
 cat_last_day date,
 updated_at timestamptz not null default now()
);
alter table public.papa_player_streaks enable row level security;
revoke all on public.papa_player_streaks from anon, authenticated;

insert into public.papa_achievement_catalog(code,name,condition_text,lifetime,default_visibility,badge_id,emoji,category,badge_scope,retired)
values ('cat_friend','小貓知己','在 3 個不同的日子點到路過的線條小貓。','permanent','condition_hidden','H08','🐾','隱藏','global',false)
on conflict (code) do nothing;

create or replace function public.papa_streak_subject(p_space text, p_player text) returns text language sql stable security definer set search_path to 'public' as $$
 select coalesce(public.papa_badge_account(p_space,p_player)::text, p_space||':'||p_player);
$$;

-- 進站：同一天重複呼叫不會再寫入；昨天有來就 +1，否則重新從 1 開始。
create or replace function public.papa_visit_touch(p_space text, p_player text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare k text:=public.papa_streak_subject(p_space,p_player); today date:=(now() at time zone 'Asia/Taipei')::date; r public.papa_player_streaks;
begin
 select * into r from public.papa_player_streaks where subject=k for update;
 if not found then
  insert into public.papa_player_streaks(subject,last_day,streak,best) values (k,today,1,1) returning * into r;
  return jsonb_build_object('streak',1,'best',1,'counted',true);
 end if;
 if r.last_day>=today then return jsonb_build_object('streak',r.streak,'best',r.best,'counted',false); end if;
 update public.papa_player_streaks set streak=case when r.last_day=today-1 then r.streak+1 else 1 end,
  best=greatest(r.best,case when r.last_day=today-1 then r.streak+1 else 1 end), last_day=today, updated_at=now()
  where subject=k returning * into r;
 return jsonb_build_object('streak',r.streak,'best',r.best,'counted',true);
end $$;

-- 點到小貓：一天只算一次；第 3 個不同日子頒發全站隱藏勳章（要有帳號）。
create or replace function public.papa_cat_found(p_space text, p_player text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare acct uuid:=public.papa_badge_account(p_space,p_player); k text:=public.papa_streak_subject(p_space,p_player); today date:=(now() at time zone 'Asia/Taipei')::date; r public.papa_player_streaks; awarded boolean:=false;
begin
 insert into public.papa_player_streaks(subject,last_day,streak,best) values (k,today,1,1) on conflict (subject) do nothing;
 select * into r from public.papa_player_streaks where subject=k for update;
 if r.cat_last_day is distinct from today then
  update public.papa_player_streaks set cat_days=r.cat_days+1, cat_last_day=today, updated_at=now() where subject=k returning * into r;
 end if;
 if r.cat_days>=3 and acct is not null then
  insert into public.papa_global_badge_awards(account_id,code,active,acquired_at,changed_at,manual_verified)
  values (acct,'cat_friend',true,now(),now(),false) on conflict (account_id,code) do nothing;
  awarded:=found;
 end if;
 return jsonb_build_object('awarded',awarded);
end $$;
revoke all on function public.papa_streak_subject(text,text), public.papa_visit_touch(text,text), public.papa_cat_found(text,text) from public, anon, authenticated;
grant execute on function public.papa_visit_touch(text,text), public.papa_cat_found(text,text) to service_role;
