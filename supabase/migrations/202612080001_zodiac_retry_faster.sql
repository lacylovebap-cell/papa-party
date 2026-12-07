-- Google 忙線（503）時，失敗的星座 1 分鐘後就能再試（原本 5 分鐘），每天每星座最多 6 次。
create or replace function public.papa_zodiac_claim(p_day date, p_sign text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r public.papa_zodiac_daily;
begin
 delete from public.papa_zodiac_daily where day<p_day-14;
 insert into public.papa_zodiac_daily(day,sign) values(p_day,p_sign) on conflict do nothing;
 if found then return jsonb_build_object('action','generate');end if;
 select * into r from public.papa_zodiac_daily where day=p_day and sign=p_sign for update;
 if r.status='ready' then return jsonb_build_object('action','ready','fortune',r.fortune);end if;
 if r.status='generating' and r.locked_at>now()-interval '90 seconds' then return jsonb_build_object('action','wait');end if;
 if r.attempts<6 and r.updated_at<now()-interval '1 minute' then
  update public.papa_zodiac_daily set status='generating',attempts=attempts+1,locked_at=now(),updated_at=now() where day=p_day and sign=p_sign;
  return jsonb_build_object('action','generate');
 end if;
 return jsonb_build_object('action','failed');
end $function$;

alter table public.papa_zodiac_daily drop constraint papa_zodiac_daily_attempts_check;
alter table public.papa_zodiac_daily add constraint papa_zodiac_daily_attempts_check check (attempts between 1 and 6);
