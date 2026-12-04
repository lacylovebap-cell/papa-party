-- 12.05-BDAY.2 生日當天 00:00（台北）自動推播祝福：每位玩家一天一則（同一年只發一次）。
-- 房間選擇：優先用玩家已開推播的主播台，沒有就用 papa；通知由既有觸發器排推播。2/29 生日在平年於 2/28 祝賀。
create or replace function public.papa_birthday_greet() returns integer language plpgsql security definer set search_path to 'public' as $$
declare today date:=(now() at time zone 'Asia/Taipei')::date; md text; yr text; n int;
begin
 md:=to_char(today,'MM-DD'); yr:=to_char(today,'YYYY');
 with p as (
  select e.data->>'playerId' pid
  from public.papa_v2_entities e
  where e.kind='players' and coalesce(e.data->>'playerId','')<>''
   and e.data->>'test' is distinct from 'true' and e.data->>'archived' is distinct from 'true'
   and (e.data->>'birthday'=md or (md='02-28' and e.data->>'birthday'='02-29' and not (extract(year from today)::int%4=0 and (extract(year from today)::int%100<>0 or extract(year from today)::int%400=0))))
 ), ins as (
  insert into public.papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
  select coalesce(s.streamer_id,'papa'),'PA Party',p.pid,'system',2,'🎂 生日快樂！來聽首開心的歌慶祝吧 ♡','bday:'||yr
  from p left join lateral (select streamer_id from public.papa_push_subscriptions where recipient=p.pid order by created_at limit 1) s on true
  where not exists (select 1 from public.papa_notifications n where n.recipient=p.pid and n.entity_id='bday:'||yr)
  returning 1)
 select count(*) into n from ins;
 return n;
end $$;
revoke all on function public.papa_birthday_greet() from public, anon, authenticated;
grant execute on function public.papa_birthday_greet() to service_role;
