-- 還原 12.28-SNOW.10（migration snow_molds_last_20261228）：雪球上有畫的雪、壓的形狀就不會掉，形狀砸不掉，回到 SNOW.9 的寫法。
-- 已經被砸掉的雪球和形狀不會回來；tell_mold 欄位留著沒關係。網頁不用跟著退（多的欄位它會略過）。
CREATE OR REPLACE FUNCTION public.papa_snow_chip(w jsonb, n integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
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
end $function$

;
CREATE OR REPLACE FUNCTION public.papa_snow_tell(target bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p papa_snow_people;names text[];many integer;who text;said text;room text;made uuid;
begin
 select * into p from papa_snow_people s where s.id=target for no key update;
 if not found then return null;end if;
 select count(*)::int,array_agg(x.name order by x.owe_n desc,x.last_at desc,x.from_id) into many,names from (
  select h.from_id,h.owe_n,h.last_at,left(coalesce(nullif(btrim(regexp_replace(papa_snow_own_name(h.from_id),'[[:cntrl:]]','','g')),''),'玩家'),20) name
  from papa_snow_hits h where h.to_id=target and h.owe_n>0) x;
 update papa_snow_hits h set owe_n=0 where h.to_id=target and h.owe_n>0;
 update papa_snow_people s set tell_n=0,tell_small=0,tell_kg=0,tell_gone=false,tell_at=null where s.id=target;
 -- 沒有東西要說，或雪人已經被總裁拿掉。
 if p.tell_n<=0 or p.work is null and not p.tell_gone then return null;end if;
 who=case when coalesce(many,0)=0 then '有人' when many=1 then names[1] when many=2 then names[1]||'和'||names[2] else names[1]||'、'||names[2]||'等 '||many||' 人' end;
 said=case when p.tell_gone then '⛄ 你的雪人被'||who||'砸到整個不見了，少了 '||p.tell_kg||' 公斤，請趕快來重新堆一個！'
  when p.tell_small>=p.tell_n then '⛄ '||who||'把你的雪人砸小了，少了 '||p.tell_kg||' 公斤，請趕快來補雪！'
  else '⛄ '||who||'把你的雪人砸掉 '||p.tell_n||' 塊雪球、'||p.tell_kg||' 公斤，請趕快來補雪！' end;
 -- 主播：自己的主播台。玩家：他最近待的那個主播頁（畫面開著才會馬上跳）；推播不管在哪個主播頁登記的都會送，一台一則。
 if p.kind='streamer' then room=p.owner_id;
 else
  select a.streamer_id into room from papa_player_activity a join papa_space_streamers s on s.streamer_id=a.streamer_id and s.space_id=p.space_id and s.deleted_at is null
   where a.space_id=p.space_id and a.player_id=p.owner_id order by a.last_seen desc limit 1;
  if room is null then select b.streamer_id into room from papa_push_subscriptions b join papa_space_streamers s on s.streamer_id=b.streamer_id and s.space_id=p.space_id and s.deleted_at is null
   where b.recipient=p.owner_id order by b.created_at desc limit 1;end if;
  room=coalesce(room,'papa');
 end if;
 insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
  values(room,'玩雪',case when p.kind='streamer' then '__admin__' else p.owner_id end,'system',2,said,'snow:'||target) returning id into made;
 update papa_snow_people s set told_at=now() where s.id=target;
 return made;
end $function$

;
CREATE OR REPLACE FUNCTION public.papa_snow_hit(requested_space text, actor jsonb, target bigint, times integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare who bigint;total integer;mine integer;lost integer:=0;chipped jsonb;nxt jsonb;old jsonb;gone integer:=0;fell integer:=0;small integer:=0;all_n integer;all_kg integer;due timestamptz;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 -- 先鎖雪人再記是誰砸的：好幾個人同時砸同一個也不會互相卡住。
 perform 1 from papa_snow_people p where p.id=target for no key update;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg into total,old,all_n,all_kg;
 -- 被砸的總次數每滿 500 下掉一塊（兩顆以上掉最高那顆；只剩一顆就變小，太小就不見），公斤一起扣。
 lost=floor(total/500.0)::int-floor((total-times)/500.0)::int;
 if lost>0 and old is not null and old->>'h'='1' then
  -- 用到「幫我堆一個」的雪人：一被砸掉就整個不見，公斤全部扣掉。
  chipped=null;fell=1;gone=round(papa_snow_ball_kg(old))::int;
  update papa_snow_people p set work=null,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+1,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;
 elsif lost>0 and old is not null then chipped=old;
  for i in 1..lost loop nxt=papa_snow_chip(chipped,1);exit when nxt is not distinct from chipped;if nxt is not null and papa_snow_balls(nxt)=papa_snow_balls(chipped) then small=small+1;end if;chipped=nxt;fell=fell+1;exit when chipped is null;end loop;
  if fell>0 then gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
   update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;end if;end if;
 -- 掉了雪就記下來；10 分鐘內沒發過就現在發。通知出錯不影響砸雪球，鬧鐘會再補發。
 if fell>0 then
  begin
   update papa_snow_hits h set owe_n=h.owe_n+h.n-h.used_n,used_n=h.n where h.to_id=target and h.n>h.used_n;
   update papa_snow_people p set tell_n=p.tell_n+fell,tell_small=p.tell_small+small,tell_kg=p.tell_kg+gone,tell_gone=chipped is null,
    tell_at=coalesce(p.tell_at,greatest(now(),p.told_at+interval '10 minutes')) where p.id=target returning p.tell_at into due;
   if due<=now() then begin perform papa_snow_tell(target);exception when others then raise warning 'papa_snow_tell %: %',target,sqlerrm;end;end if;
  exception when others then raise warning 'papa_snow_hit notice %: %',target,sqlerrm;end;
 end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'w',case when fell>0 then chipped end,'gone',fell>0 and chipped is null);
end $function$

;
CREATE OR REPLACE FUNCTION public.papa_snow_tell_seen()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
 new.tell_n=0;new.tell_small=0;new.tell_kg=0;new.tell_gone=false;new.tell_at=null;
 update papa_snow_hits h set owe_n=0 where h.to_id=new.id and h.owe_n>0;
 return new;
end $function$

;
drop function if exists public.papa_snow_box(jsonb),public.papa_snow_molds(jsonb);
