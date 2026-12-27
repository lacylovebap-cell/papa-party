-- 回滾 202612280007_snow_one_ball.sql：回到 SNOW.3（只剩一顆就不再掉）。變小、不見的雪人和補算的排行榜不會改回來。
create or replace function public.papa_snow_chip(w jsonb,n integer) returns jsonb
language plpgsql immutable set search_path=public as $$
declare p jsonb:=w->'p';cut integer;
begin
 for k in 1..greatest(0,coalesce(n,0)) loop
  exit when (select count(*) from jsonb_array_elements(p) e where e->>0='b')<=1;
  select t.o-1 into cut from jsonb_array_elements(p) with ordinality t(e,o)
   where t.e->>0='b' and not exists(select 1 from jsonb_array_elements(p) c where c->>0<>'a' and (c->>1)::int=t.o-1)
   order by (t.e->>3)::numeric-case when t.e->>0='b' then (t.e->>4)::numeric else 0 end,t.o desc limit 1;
  exit when cut is null;
  with t as (select x.e,x.o-1 i from jsonb_array_elements(p) with ordinality x(e,o)),
   kept as (select t.e,t.i,row_number() over(order by t.i)-1 j from t where not(t.i=cut or t.e->>0='a' and (t.e->>1)::int=cut))
  select coalesce(jsonb_agg(jsonb_set(a.e,'{1}',to_jsonb(coalesce((select b.j from kept b where b.i=(a.e->>1)::int),-1))) order by a.i),'[]'::jsonb) into p from kept a;
 end loop;
 return jsonb_build_object('v',3,'p',p);
end $$;
create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;lost integer:=0;chipped jsonb;old jsonb;gone integer:=0;fell integer:=0;all_n integer;all_kg integer;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg into total,old,all_n,all_kg;
 -- 被砸的總次數每滿 500 下掉一顆雪球（換新作品也照總次數算），公斤一起扣，堆的人要自己補回來。
 lost=floor(total/500.0)::int-floor((total-times)/500.0)::int;
 if lost>0 and old is not null then chipped=papa_snow_chip(old,lost);
  fell=papa_snow_balls(old)-papa_snow_balls(chipped);gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
  if fell>0 then update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;else chipped=null;gone=0;end if;end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'w',chipped);
end $$;
