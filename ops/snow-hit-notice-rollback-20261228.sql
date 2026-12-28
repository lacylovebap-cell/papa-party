-- 退回 12.28-SNOW.9 雪人被砸通知（supabase/migrations/202612280016_snow_hit_notice.sql）。已經發出去的通知不會收回；雪人、公斤、次數都不動。
do $mig$
declare d text;a text;
begin
 d=pg_get_functiondef('public.papa_due_tick()'::regprocedure);
 a=' begin'||chr(10)||'  if exists(select 1 from papa_snow_people where tell_at<=now()) then perform papa_snow_tell_due();end if;'||chr(10)||' exception when others then raise warning ''papa_due snow: %'',sqlerrm;end;'||chr(10);
 if position(a in d)>0 then execute replace(d,a,'');end if;
 d=pg_get_functiondef('public.papa_notice_wakeup()'::regprocedure);
 a=' and (NEW.streamer_id=''papa'' or coalesce(NEW.entity_id,'''') not like ''snow:%'')';
 if position(a in d)>0 then execute replace(d,a,'');end if;
end $mig$;
create or replace function public.papa_due_next() returns timestamptz language sql volatile security definer set search_path=public,pg_temp as $$
 select least(
  (select min(send_at) from papa_broadcasts where status='scheduled'),
  (select min(available_at) from papa_push_jobs where status='pending'),
  (select min(data->>'preparationEndsAt') from papa_v2_entities where kind='queue' and data->>'status'='waiting' and data->>'preparationEndsAt' is not null
    and coalesce(data->>'readyAt','')='' and coalesce(data->>'archived_at','')='' and coalesce(data->>'voided_at','')=''
    and coalesce(data->>'awaitingAcknowledgment','false')<>'true' and coalesce(data->>'awaitingPreparation','false')<>'true')::timestamptz)
$$;
drop trigger if exists papa_snow_tell_seen_t on public.papa_snow_people;
drop trigger if exists papa_snow_tell_watch_t on public.papa_snow_people;
create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;lost integer:=0;chipped jsonb;nxt jsonb;old jsonb;gone integer:=0;fell integer:=0;all_n integer;all_kg integer;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg into total,old,all_n,all_kg;
 -- 被砸的總次數每滿 500 下掉一塊（兩顆以上掉最高那顆；只剩一顆就變小，太小就不見），公斤一起扣。
 lost=floor(total/500.0)::int-floor((total-times)/500.0)::int;
 if lost>0 and old is not null and old->>'h'='1' then
  -- 用到「幫我堆一個」的雪人：一被砸掉就整個不見，公斤全部扣掉。
  chipped=null;fell=1;gone=round(papa_snow_ball_kg(old))::int;
  update papa_snow_people p set work=null,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+1,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;
 elsif lost>0 and old is not null then chipped=old;
  for i in 1..lost loop nxt=papa_snow_chip(chipped,1);exit when nxt is not distinct from chipped;chipped=nxt;fell=fell+1;exit when chipped is null;end loop;
  if fell>0 then gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
   update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;end if;end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'w',case when fell>0 then chipped end,'gone',fell>0 and chipped is null);
end $$;
drop function if exists public.papa_snow_tell_due();
drop function if exists public.papa_snow_tell(bigint);
drop function if exists public.papa_snow_tell_seen();
drop function if exists public.papa_snow_tell_watch();
drop index if exists public.papa_snow_tell_idx;
alter table public.papa_snow_people drop column if exists tell_n,drop column if exists tell_small,drop column if exists tell_kg,drop column if exists tell_gone,drop column if exists tell_at,drop column if exists told_at;
alter table public.papa_snow_hits drop column if exists used_n,drop column if exists owe_n;
