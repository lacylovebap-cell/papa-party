-- 玩雪：以前算進去的「壓的形狀、畫的雪」公斤扣掉，只留自己堆的雪球（怕怕 12/28 說扣）。
-- 數字是新規則上線那時站著的雪人秤出來的；個數（made）、雪人、被砸次數都不動。
-- 每個人只扣一次，原本的公斤留在 papa_snow_kg_fix。還原：ops/snow-old-kg-rollback-20261228.sql
create table if not exists public.papa_snow_kg_fix(
 person_id bigint primary key references public.papa_snow_people(id) on delete cascade,
 cut integer not null check(cut>0),
 kg_before integer not null,
 created_at timestamptz not null default now()
);
alter table public.papa_snow_kg_fix enable row level security;
revoke all on table public.papa_snow_kg_fix from public,anon,authenticated;

with want(id,cut) as (values(4::bigint,553),(947,5861),(639,265),(615,1850),(8,108),(636,96)),
 now_kg as (select p.id,p.kg,w.cut from public.papa_snow_people p join want w on w.id=p.id order by p.id for no key update of p),
 noted as (insert into public.papa_snow_kg_fix(person_id,cut,kg_before) select id,least(cut,kg),kg from now_kg where kg>0 on conflict(person_id) do nothing returning person_id,cut)
update public.papa_snow_people p set kg=p.kg-n.cut from noted n where p.id=n.person_id;
