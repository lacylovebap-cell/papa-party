-- 回滾 202612280004_snow.sql：拿掉玩雪的函式和三張表（大家堆的作品、讚、被砸次數會一起刪掉）。
drop function if exists public.papa_snow_take_down(text,jsonb,bigint);
drop function if exists public.papa_snow_hit(text,jsonb,bigint,integer);
drop function if exists public.papa_snow_like(text,jsonb,bigint,boolean);
drop function if exists public.papa_snow_save(text,jsonb,uuid,jsonb,text,integer,integer);
drop function if exists public.papa_snow_hitters(text,jsonb,bigint,integer);
drop function if exists public.papa_snow_rank(text,jsonb,text,integer);
drop function if exists public.papa_snow_all(text,jsonb,integer,bigint);
drop function if exists public.papa_snow_home(text,jsonb,text);
drop function if exists public.papa_snow_card(bigint,bigint,text,text);
drop function if exists public.papa_snow_own_name(bigint);
drop function if exists public.papa_snow_names(text);
drop function if exists public.papa_snow_seen(text,jsonb);
drop function if exists public.papa_snow_person(text,jsonb);
drop function if exists public.papa_snow_key(text,jsonb);
drop table if exists public.papa_snow_hits,public.papa_snow_likes,public.papa_snow_people;
