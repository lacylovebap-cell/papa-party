-- 12.29-SNOW.17 玩雪（怕怕 12/29）：雪人被砸掉的通知，10 分鐘最多一則改成 1 小時最多一則。
-- 第一次掉馬上發；之後 1 小時內掉的先記著，滿 1 小時合成一則，塊數、公斤、是誰砸的都加總，不漏。
-- 已經排好 10 分鐘後要發的，也改照 1 小時算。發送出錯的重試（10 分鐘後再試）沒變，那是沒發成功的。
-- 只有 papa_snow_hit 的那一個時間不一樣，砸的規則都沒動。回滾：ops/snow-tell-hour-rollback-20261229.sql

create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;chipped jsonb;nxt jsonb;old jsonb;h0 papa_snow_hits;spare numeric;need integer;pool integer;late boolean;gone integer:=0;fell integer:=0;small integer:=0;mold integer:=0;helps integer:=0;crumb integer:=0;lost_help numeric:=0;all_n integer;all_kg integer;due timestamptz;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 -- 先鎖雪人再記是誰砸的：好幾個人同時砸同一個也不會互相卡住。
 perform 1 from papa_snow_people p where p.id=target for no key update;
 -- 大顆的一次算好幾下，所以要有上限：一個人對同一個雪人，手上最多存 60 下，每秒補 6 下。正常玩碰不到，亂送的超過就不算。
 select * into h0 from papa_snow_hits h where h.to_id=target and h.from_id=who;
 spare=case when h0.to_id is null then 60 else least(60,h0.room+6*greatest(0,extract(epoch from clock_timestamp()-h0.last_at))) end;
 times=least(times,floor(spare)::int);
 if times<1 then
  select p.hits,p.lost_n,p.lost_kg into total,all_n,all_kg from papa_snow_people p where p.id=target;
  select case when papa_snow_helped(p.work)>0 then p.soft else papa_snow_toward(p.work,p.toward) end into pool from papa_snow_people p where p.id=target;
  return jsonb_build_object('id',target,'hits',total,'mine',h0.n,'lost',0,'molds',0,'helps',0,'kg_lost',0,'lost_n',all_n,'lost_kg',all_kg,'toward',pool,'w',null,'gone',false);
 end if;
 insert into papa_snow_hits as h(to_id,from_id,n,room,last_at) values(target,who,times,spare-times,clock_timestamp()) on conflict(to_id,from_id) do update set n=h.n+excluded.n,room=excluded.room,last_at=excluded.last_at returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg,p.toward,p.soft,
  p.lost_n>0 and p.saved_at<timestamptz '2026-12-29 01:00+08' into total,old,all_n,all_kg,pool,crumb,late;
 chipped=old;
 -- 先掉幫忙堆的，5 下一顆，公斤不扣（本來就沒算進排行榜）。都掉完了，剩下的下數才算到後面。
 if papa_snow_helped(old)>0 then
  crumb=crumb+times;times=0;
  while crumb>=5 and papa_snow_helped(chipped)>0 loop chipped=papa_snow_chip(chipped,1);crumb=crumb-5;helps=helps+1;fell=fell+1;end loop;
  if papa_snow_helped(chipped)=0 then times=crumb;crumb=0;end if;
  lost_help=papa_snow_help_kg(old)-papa_snow_help_kg(chipped);
 else crumb=0;end if;
 -- 累積夠了就掉一塊：先掉自己堆的雪球（500 下，公斤一起扣），雪球都沒了才掉壓的形狀（10 下，沒有公斤）。
 need=papa_snow_need(chipped);
 if need is null then pool=0;elsif need>5 then pool=papa_snow_toward(chipped,pool)+times;end if;
 if need>5 and pool>=need then
  while pool>=need loop nxt=papa_snow_chip(chipped,1);exit when nxt is not distinct from chipped;pool=pool-need;
   if papa_snow_balls(chipped)=0 then mold=mold+1;elsif nxt is not null and papa_snow_balls(nxt)=papa_snow_balls(chipped) then small=small+1;end if;
   chipped=nxt;fell=fell+1;need=papa_snow_need(chipped);if need is null then pool=0;end if;exit when need is null;end loop;end if;
 if fell>0 then gone=round(greatest(0,papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped)-lost_help))::int;
  update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;end if;
 -- 第一次掉的時候，把掉之前完整的樣子留起來。
 update papa_snow_people p set toward=pool,soft=crumb,whole=case when fell>0 then coalesce(p.whole,old||case when late then '{"late":1}'::jsonb else '{}'::jsonb end) else p.whole end where p.id=target;
 -- 掉了雪就記下來；1 小時內沒發過就現在發。通知出錯不影響砸雪球，鬧鐘會再補發。
 if fell>0 then
  begin
   update papa_snow_hits h set owe_n=h.owe_n+h.n-h.used_n,used_n=h.n where h.to_id=target and h.n>h.used_n;
   update papa_snow_people p set tell_n=p.tell_n+fell,tell_small=p.tell_small+small,tell_mold=p.tell_mold+mold,tell_help=p.tell_help+helps,tell_kg=p.tell_kg+gone,tell_gone=chipped is null,
    tell_at=coalesce(p.tell_at,greatest(now(),p.told_at+interval '1 hour')) where p.id=target returning p.tell_at into due;
   if due<=now() then begin perform papa_snow_tell(target);exception when others then raise warning 'papa_snow_tell %: %',target,sqlerrm;end;end if;
  exception when others then raise warning 'papa_snow_hit notice %: %',target,sqlerrm;end;
 end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'molds',mold,'helps',helps,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'toward',case when papa_snow_helped(chipped)>0 then crumb else pool end,'w',case when fell>0 then chipped end,'gone',fell>0 and chipped is null);
end $$;

update public.papa_snow_people set tell_at=greatest(now(),told_at+interval '1 hour') where tell_at is not null and told_at is not null;
