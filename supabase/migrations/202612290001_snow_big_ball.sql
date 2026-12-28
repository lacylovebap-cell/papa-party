-- 12.29-SNOW.11 玩雪：雪球越大顆越痛（怕怕 12/28）。小顆算 1 下、中顆 2 下、大顆 3 下、超大顆 5 下，網頁把幾下加起來送過來。
-- 每 500 下掉一塊、先掉雪球再掉壓的形狀、10 分鐘一則通知都沒變；已經被砸的下數原封不動，不會有人一上線就掉。
-- 這裡只加上限：改網頁亂送也不能一直丟最大傷害。回滾：ops/snow-big-ball-rollback-20261229.sql

-- 這個人對這個雪人，手上還能算幾下。
alter table public.papa_snow_hits add column if not exists room numeric not null default 60;

-- 砸雪球：其他都跟原本一樣，只多了開頭「最多能算幾下」那段。
create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;lost integer:=0;chipped jsonb;nxt jsonb;old jsonb;h0 papa_snow_hits;spare numeric;gone integer:=0;fell integer:=0;small integer:=0;mold integer:=0;all_n integer;all_kg integer;due timestamptz;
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
  return jsonb_build_object('id',target,'hits',total,'mine',h0.n,'lost',0,'molds',0,'kg_lost',0,'lost_n',all_n,'lost_kg',all_kg,'w',null,'gone',false);
 end if;
 insert into papa_snow_hits as h(to_id,from_id,n,room,last_at) values(target,who,times,spare-times,clock_timestamp()) on conflict(to_id,from_id) do update set n=h.n+excluded.n,room=excluded.room,last_at=excluded.last_at returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg into total,old,all_n,all_kg;
 -- 被砸的總次數每滿 500 下掉一塊：先掉雪球（公斤一起扣），雪球都沒了才掉壓的形狀（沒有公斤）。
 lost=floor(total/500.0)::int-floor((total-times)/500.0)::int;
 if lost>0 and old is not null and old->>'h'='1' then
  -- 用到「幫我堆一個」的雪人：一被砸掉就整個不見，公斤全部扣掉。
  chipped=null;fell=1;gone=round(papa_snow_ball_kg(old))::int;
  update papa_snow_people p set work=null,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+1,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;
 elsif lost>0 and old is not null then chipped=old;
  for i in 1..lost loop nxt=papa_snow_chip(chipped,1);exit when nxt is not distinct from chipped;
   if papa_snow_balls(chipped)=0 then mold=mold+1;elsif nxt is not null and papa_snow_balls(nxt)=papa_snow_balls(chipped) then small=small+1;end if;
   chipped=nxt;fell=fell+1;exit when chipped is null;end loop;
  if fell>0 then gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
   update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;end if;end if;
 -- 掉了雪就記下來；10 分鐘內沒發過就現在發。通知出錯不影響砸雪球，鬧鐘會再補發。
 if fell>0 then
  begin
   update papa_snow_hits h set owe_n=h.owe_n+h.n-h.used_n,used_n=h.n where h.to_id=target and h.n>h.used_n;
   update papa_snow_people p set tell_n=p.tell_n+fell,tell_small=p.tell_small+small,tell_mold=p.tell_mold+mold,tell_kg=p.tell_kg+gone,tell_gone=chipped is null,
    tell_at=coalesce(p.tell_at,greatest(now(),p.told_at+interval '10 minutes')) where p.id=target returning p.tell_at into due;
   if due<=now() then begin perform papa_snow_tell(target);exception when others then raise warning 'papa_snow_tell %: %',target,sqlerrm;end;end if;
  exception when others then raise warning 'papa_snow_hit notice %: %',target,sqlerrm;end;
 end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'molds',mold,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'w',case when fell>0 then chipped end,'gone',fell>0 and chipped is null);
end $$;
