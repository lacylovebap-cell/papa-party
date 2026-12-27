-- 12.28-SNOW.4 玩雪：只有一顆雪球的雪人也算一個（20 公斤以上），照雪球大小算公斤；
-- 雪人只剩一顆雪球時，每被砸 500 下這顆就變小（半徑少 10），小到半徑不到 15 就不見。
-- 以前存的單顆雪人補算進排行榜（個數 +1、公斤加上那顆的重量）。
-- 回滾：ops/snow-one-ball-rollback-20261228.sql（變小、不見的不會回來）
-- 掉一塊：還有兩顆以上雪球時，拿掉最高的那顆（身上的配件一起掉）；只剩一顆就把整個雪人縮小一圈，太小就不見（回傳 null）。
create or replace function public.papa_snow_chip(w jsonb,n integer) returns jsonb
language plpgsql immutable set search_path=public as $$
declare p jsonb:=w->'p';cut integer;b jsonb;r numeric;r2 numeric;k numeric;bx numeric;bb numeric;
begin
 for i in 1..greatest(0,coalesce(n,0)) loop
  exit when p is null;
  if (select count(*) from jsonb_array_elements(p) e where e->>0='b')>=2 then
   select t.o-1 into cut from jsonb_array_elements(p) with ordinality t(e,o)
    where t.e->>0='b' and not exists(select 1 from jsonb_array_elements(p) c where c->>0<>'a' and (c->>1)::int=t.o-1)
    order by (t.e->>3)::numeric-(t.e->>4)::numeric,t.o desc limit 1;
  else
   cut=null;b=null;
   select t.o-1,t.e into cut,b from jsonb_array_elements(p) with ordinality t(e,o) where t.e->>0='b' limit 1;
   exit when b is null;
   r=(b->>4)::numeric;r2=r-10;
   if r2>=15 then
    -- 整個雪人以雪球底部為中心縮小，雪球還是站在地上。
    k=r2/r;bx=(b->>2)::numeric;bb=(b->>3)::numeric+r;
    select jsonb_agg(case when t.e->>0='b' then jsonb_build_array('b',t.e->1,round(bx+((t.e->>2)::numeric-bx)*k),round(bb+((t.e->>3)::numeric-bb)*k),round((t.e->>4)::numeric*k))
     when t.e->>0='a' then jsonb_set(jsonb_set(jsonb_set(t.e,'{2}',to_jsonb(round(bx+((t.e->>2)::numeric-bx)*k))),'{3}',to_jsonb(round(bb+((t.e->>3)::numeric-bb)*k))),'{4}',to_jsonb(greatest(6,round((t.e->>4)::numeric*k))))
     else jsonb_set(jsonb_set(jsonb_set(t.e,'{2}',to_jsonb(round(bx+((t.e->>2)::numeric-bx)*k))),'{3}',to_jsonb(round(bb+((t.e->>3)::numeric-bb)*k))),'{5}',to_jsonb(greatest(30,round((t.e->>5)::numeric*k)))) end order by t.o)
     into p from jsonb_array_elements(p) with ordinality t(e,o);
    continue;
   end if;
  end if;
  exit when cut is null;
  with t as (select x.e,x.o-1 i from jsonb_array_elements(p) with ordinality x(e,o)),
   kept as (select t.e,t.i,row_number() over(order by t.i)-1 j from t where not(t.i=cut or t.e->>0='a' and (t.e->>1)::int=cut))
  select coalesce(jsonb_agg(jsonb_set(a.e,'{1}',to_jsonb(coalesce((select b2.j from kept b2 where b2.i=(a.e->>1)::int),-1))) order by a.i),'[]'::jsonb) into p from kept a;
  -- 雪都沒了（只剩配件）＝雪人不見了。
  if not exists(select 1 from jsonb_array_elements(p) e where e->>0<>'a') then p=null;end if;
 end loop;
 return case when p is null then null else jsonb_build_object('v',3,'p',p) end;
end $$;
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
 if lost>0 and old is not null then chipped=old;
  for i in 1..lost loop nxt=papa_snow_chip(chipped,1);exit when nxt is not distinct from chipped;chipped=nxt;fell=fell+1;exit when chipped is null;end loop;
  if fell>0 then gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
   update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;end if;end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'w',case when fell>0 then chipped end,'gone',fell>0 and chipped is null);
end $$;
-- 以前存的單顆雪人（當時不算）補進排行榜。
update public.papa_snow_people p set made=p.made+1,kg=p.kg+round(papa_snow_ball_kg(p.work))::int
 where p.work is not null and p.made=0 and p.kg=0 and papa_snow_balls(p.work)=1 and papa_snow_ball_kg(p.work)>=20;
