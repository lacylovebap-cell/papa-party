-- 12.05-ZODIAC.1 每日星座運勢 × 音樂指南快取。
-- 只有「有人點開」才會生成：每個（日期，星座）最多一列、一天最多嘗試 3 次，不做排程、不輪詢。
-- 只有 service_role（Edge Function）能讀寫；瀏覽器不能直接存取資料表。
create table if not exists public.papa_zodiac_daily(
 day date not null,
 sign text not null check(sign in ('牡羊座','金牛座','雙子座','巨蟹座','獅子座','處女座','天秤座','天蠍座','射手座','摩羯座','水瓶座','雙魚座')),
 status text not null default 'generating' check(status in ('generating','ready','failed')),
 fortune jsonb,
 attempts integer not null default 1 check(attempts between 1 and 3),
 locked_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(day,sign)
);
alter table public.papa_zodiac_daily enable row level security;
revoke all on public.papa_zodiac_daily from public,anon,authenticated;
grant all on public.papa_zodiac_daily to service_role;

-- 搶到生成權的人才會呼叫 Gemini；同一天同一星座不會同時生成兩次。
create or replace function public.papa_zodiac_claim(p_day date,p_sign text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r public.papa_zodiac_daily;
begin
 delete from public.papa_zodiac_daily where day<p_day-14;
 insert into public.papa_zodiac_daily(day,sign) values(p_day,p_sign) on conflict do nothing;
 if found then return jsonb_build_object('action','generate');end if;
 select * into r from public.papa_zodiac_daily where day=p_day and sign=p_sign for update;
 if r.status='ready' then return jsonb_build_object('action','ready','fortune',r.fortune);end if;
 if r.status='generating' and r.locked_at>now()-interval '90 seconds' then return jsonb_build_object('action','wait');end if;
 if r.attempts<3 and r.updated_at<now()-interval '5 minutes' then
  update public.papa_zodiac_daily set status='generating',attempts=attempts+1,locked_at=now(),updated_at=now() where day=p_day and sign=p_sign;
  return jsonb_build_object('action','generate');
 end if;
 return jsonb_build_object('action','failed');
end $$;

create or replace function public.papa_zodiac_finish(p_day date,p_sign text,p_fortune jsonb) returns void
language sql security definer set search_path to 'public' as $$
 update public.papa_zodiac_daily set status='ready',fortune=p_fortune,updated_at=now() where day=p_day and sign=p_sign and status='generating';
$$;

create or replace function public.papa_zodiac_fail(p_day date,p_sign text) returns void
language sql security definer set search_path to 'public' as $$
 update public.papa_zodiac_daily set status='failed',updated_at=now() where day=p_day and sign=p_sign and status='generating';
$$;

-- 主播總覽只需要知道哪些星座今天已經有結果（不含內容）。
create or replace function public.papa_zodiac_ready_signs(p_day date) returns text[]
language sql stable security definer set search_path to 'public' as $$
 select coalesce(array_agg(sign order by sign),'{}') from public.papa_zodiac_daily where day=p_day and status='ready';
$$;

-- 現有歌曲標籤（全平台、依使用次數），只在生成時讀一次；不含任何歌曲、玩家資料。
create or replace function public.papa_zodiac_tag_vocabulary(p_limit integer default 60) returns text[]
language sql stable security definer set search_path to 'public' as $$
 select coalesce(array_agg(tag order by n desc,tag),'{}') from (
  select value#>>'{}' tag,count(*) n
  from public.papa_v2_entities e,jsonb_array_elements(case when jsonb_typeof(e.data->'tags')='array' then e.data->'tags' else '[]'::jsonb end) value
  where e.kind='songs' and not coalesce((e.data->>'hidden')::boolean,false) and not coalesce((e.data->>'deleted')::boolean,false)
   and jsonb_typeof(value)='string' and length(value#>>'{}') between 1 and 20
  group by 1 order by n desc,tag limit least(greatest(p_limit,1),100)
 ) t;
$$;

revoke all on function public.papa_zodiac_claim(date,text),public.papa_zodiac_finish(date,text,jsonb),public.papa_zodiac_fail(date,text),public.papa_zodiac_ready_signs(date),public.papa_zodiac_tag_vocabulary(integer) from public,anon,authenticated;
grant execute on function public.papa_zodiac_claim(date,text),public.papa_zodiac_finish(date,text,jsonb),public.papa_zodiac_fail(date,text),public.papa_zodiac_ready_signs(date),public.papa_zodiac_tag_vocabulary(integer) to service_role;
