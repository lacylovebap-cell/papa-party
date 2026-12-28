-- 回滾 12.29-SNOW.17（202612290015_snow_help_soft.sql）：先把網頁退回上一版，再跑這個。
-- 退回以後「幫我堆一個」又會變成：整個雪人有記號才會一次不見；已經存的雪人都沒有整個的記號，所以會全部照自己堆的算（500 下一塊），不會突然不見。
-- 多出來的兩欄（soft、tell_help）留著不影響。

create or replace function public.papa_snow_need(w jsonb) returns integer
language sql immutable set search_path=public as $$
 select case when w is null then null when w->>'h'='1' or papa_snow_balls(w)>0 then 500 when papa_snow_molds(w)>0 then 10 end
$$;

create or replace function public.papa_snow_chip(w jsonb,n integer) returns jsonb
language plpgsql immutable set search_path=public as $$
declare p jsonb:=w->'p';balls integer;cut integer;c jsonb;f jsonb;r numeric;r2 numeric;k numeric;bx numeric;bb numeric;
 cb numeric[];fb numeric[];dx numeric;dy numeric;home integer;ground constant numeric:=3;
begin
 for i in 1..greatest(0,coalesce(n,0)) loop
  exit when p is null;cut=null;c=null;f=null;
  select count(*) into balls from jsonb_array_elements(p) e where e->>0='b';
  if balls>=2 then
   -- 最高的那顆，身上不能還頂著別顆雪球；畫的雪和壓的形狀不算擋住。
   with recursive t as (select e,o::int-1 i,(e->>1)::int u from jsonb_array_elements(p) with ordinality x(e,o)),
    up as (select t.i b,t.u a from t where t.e->>0='b' union select up.b,t.u from up join t on t.i=up.a)
   select t.i into cut from t where t.e->>0='b'
    order by exists(select 1 from up where up.a=t.i and up.b<>t.i),(t.e->>3)::numeric-(t.e->>4)::numeric,t.i desc limit 1;
  elsif balls=1 then
   select o::int-1,e into cut,c from jsonb_array_elements(p) with ordinality x(e,o) where e->>0='b' limit 1;
   r=(c->>4)::numeric;r2=r-10;
   if r2>=15 then
    -- 只剩一顆：雪球以底部為中心縮小，戴的配件、畫在上面的雪跟著小；壓的形狀大小不變，跟著往下降。
    k=r2/r;bx=(c->>2)::numeric;bb=(c->>3)::numeric+r;
    with recursive t as (select e,o::int-1 i,(e->>1)::int u,e->>0='s' and exists(select 1 from jsonb_array_elements(e->6) q where q->>0='s') mold from jsonb_array_elements(p) with ordinality x(e,o)),
     small as (select cut i union select t.i from small s join t on t.u=s.i where not t.mold and t.e->>0<>'b'),
     ride as (select t.i,t.i g from small s join t on t.u=s.i where t.mold union select t.i,q.g from ride q join t on t.u=q.i where t.i not in(select s.i from small s)),
     fall as (select q.g,greatest(0,least(2*(r-r2),ground-max((papa_snow_box(t.e))[4]))) d from ride q join t on t.i=q.i where t.e->>0<>'a' group by q.g),
     moved as (select q.i,max(d) d from ride q join fall using(g) group by q.i)
    select jsonb_agg(case when s.i is null then case when m.d>0 then jsonb_set(t.e,'{3}',to_jsonb(round((t.e->>3)::numeric+m.d))) else t.e end
      when t.e->>0='b' then jsonb_build_array('b',t.u,round(bx),round(bb-r2),round(r2))
      when t.e->>0='a' then jsonb_set(jsonb_set(jsonb_set(t.e,'{2}',to_jsonb(round(bx+((t.e->>2)::numeric-bx)*k))),'{3}',to_jsonb(round(bb+((t.e->>3)::numeric-bb)*k))),'{4}',to_jsonb(greatest(6,round((t.e->>4)::numeric*k))))
      else jsonb_set(jsonb_set(jsonb_set(t.e,'{2}',to_jsonb(round(bx+((t.e->>2)::numeric-bx)*k))),'{3}',to_jsonb(round(bb+((t.e->>3)::numeric-bb)*k))),'{5}',to_jsonb(greatest(30,round((t.e->>5)::numeric*k)))) end order by t.i)
     into p from t left join small s on s.i=t.i left join moved m on m.i=t.i;
    continue;
   end if;
  else
   -- 雪球都沒了：掉最高的那個壓的形狀。
   select o::int-1 into cut from jsonb_array_elements(p) with ordinality x(e,o)
    where e->>0='s' and exists(select 1 from jsonb_array_elements(e->6) q where q->>0='s') order by (papa_snow_box(e))[2],o desc limit 1;
  end if;
  exit when cut is null;
  -- 拿掉它和它戴的配件。上面畫的雪、壓的形狀往下移到底下那顆（沒有就掉到地上），不會浮在半空中。
  -- 畫的雪整組一起動，臉不會散掉；掉到地上時停在雪面上，太小也不會被雪蓋住。
  c=p->cut;home=(c->>1)::int;f=case when home>=0 and home<>cut then p->home end;if f is null or f->>0='a' then f=null;home=-1;end if;
  dx=0;dy=null;
  if f is not null then cb=papa_snow_box(c);fb=papa_snow_box(f);
   if (cb[1]+cb[3])/2 between fb[1] and fb[3] and fb[2]>=cb[2] then dy=fb[2]-cb[2];if f->>0='b' and c->>0='b' then dx=(f->>2)::numeric-(c->>2)::numeric;end if;end if;
  end if;
  with recursive t as (select e,o::int-1 i,(e->>1)::int u,e->>0='s' and exists(select 1 from jsonb_array_elements(e->6) q where q->>0='s') mold from jsonb_array_elements(p) with ordinality x(e,o)),
   gone as (select cut i union select t.i from gone g join t on t.u=g.i where t.e->>0='a'),
   ride as (select t.i,case when t.mold then t.i else -1 end g from gone g join t on t.u=g.i where t.i not in(select g2.i from gone g2) union select t.i,q.g from ride q join t on t.u=q.i where t.i<>cut),
   fall as (select q.g,round(greatest(0,least(dy,case when q.g<0 then -3 else ground end-max((papa_snow_box(t.e))[4])))) d from ride q join t on t.i=q.i where t.e->>0<>'a' group by q.g),
   moved as (select q.i,max(d) d from ride q join fall using(g) group by q.i),
   kept as (select t.i,t.u,t.e,m.d,row_number() over(order by t.i)::int-1 j from t left join moved m on m.i=t.i where t.i not in(select g.i from gone g)),
   -- 底下沒有東西可以站的，接到剩下的雪上，整個還是同一個雪人。
   base as (select coalesce(case when home>=0 then home end,(select min(q.i) from kept q where q.e->>0<>'a' and q.u<0),(select min(q.i) from kept q where q.e->>0<>'a' and q.u in(select g.i from gone g))) i)
  select coalesce(jsonb_agg(jsonb_set(case when a.d is null then a.e else jsonb_set(jsonb_set(a.e,'{2}',to_jsonb(round((a.e->>2)::numeric+dx))),'{3}',to_jsonb((a.e->>3)::numeric+a.d)) end,'{1}',
    to_jsonb(case when a.u<0 then -1 when a.u in(select g.i from gone g) then case when a.i=(select b.i from base b) then -1 else coalesce((select q.j from kept q where q.i=(select b.i from base b)),-1) end
     else coalesce((select q.j from kept q where q.i=a.u),-1) end)) order by a.i),'[]'::jsonb) into p from kept a;
  -- 雪都沒了（只剩配件）＝雪人不見了。
  if not exists(select 1 from jsonb_array_elements(p) e where e->>0<>'a') then p=null;end if;
 end loop;
 return case when p is null then null else jsonb_build_object('v',3,'p',p) end;
end $$;

create or replace function public.papa_snow_save(requested_space text,actor jsonb,save_id uuid,new_work jsonb,new_words text,add_made integer,add_kg integer) returns jsonb
language plpgsql security definer set search_path=public as $$
declare who bigint;person papa_snow_people;today date:=(now() at time zone 'Asia/Taipei')::date;used integer;allow integer;weight integer;said text:=btrim(coalesce(new_words,''));nw jsonb;parts jsonb;help numeric;mark text;swap boolean:=false;
begin
 if save_id is null or jsonb_typeof(new_work) is distinct from 'object' or new_work->>'v' is distinct from '3' or jsonb_typeof(new_work->'p') is distinct from 'array'
  or jsonb_array_length(new_work->'p') not between 1 and 300 or octet_length(new_work::text)>40000 or char_length(said)>10 or said ~ '[[:cntrl:]]'
  or add_made is null or add_made not between 0 and 12 or add_kg is null or add_kg not between 0 and 60000 then raise exception 'SNOW_INPUT_INVALID';end if;
 -- 第一塊最後一格：是不是換了另一個雪人。看完就拿掉。
 if jsonb_typeof(new_work#>'{p,0}')='array' and jsonb_typeof(new_work#>'{p,0,-1}')='string' and (new_work#>>'{p,0,-1}'='new' or new_work#>>'{p,0,-1}' like 'same:%') then
  mark=new_work#>>'{p,0,-1}';new_work=new_work#-'{p,0,-1}';end if;
 -- 剛用「幫我堆一個」堆的雪球（第 6 格是 1）：算幾公斤，然後把記號拿掉。
 select jsonb_agg(case when jsonb_typeof(e)='array' and e->>0='b' then e-5 else e end order by i),
  coalesce(sum(case when jsonb_typeof(e)='array' and e->>0='b' and e->>5='1' then pi()*((e->>4)::numeric)^2/100 else 0 end),0)
  into parts,help from jsonb_array_elements(new_work->'p') with ordinality x(e,i);
 -- h：裡面有「幫我堆一個」的雪。
 nw=jsonb_build_object('v',3,'p',parts)||case when new_work->>'h'='1' then '{"h":1}'::jsonb else '{}'::jsonb end;
 who=papa_snow_person(requested_space,actor);
 select * into person from papa_snow_people p where p.id=who for no key update;
 if person.last_save is distinct from save_id then
  -- 被砸過（掉過雪）：只能比現在多出這次新堆的（自己堆的＋剛幫忙堆的），不能把砸掉的補回來。
  if coalesce(person.lost_n,0)>0 and papa_snow_ball_kg(nw)>papa_snow_ball_kg(person.work)+add_kg+(case when nw->>'h'='1' then least(help,2000) else 0 end)+2 then
   return papa_snow_card(who,who)||jsonb_build_object('stale',true);
  end if;
  -- 站著的換成另一個：舊的先收成一版，生前的樣貌這一格空出來給新的用。
  if person.work is not null and person.work is distinct from nw then
   swap=case when mark='new' then true when mark='same:'||person.last_save::text then false else (mark is not null or add_made>0) and not papa_snow_same(person.work,nw) end;
   if swap then perform papa_snow_keep_swap(person);end if;
  end if;
  used=case when person.day=today then person.day_made else 0 end;allow=least(add_made,greatest(0,200-used));
  weight=case when add_made=0 then least(add_kg,2000) when allow=0 then 0 else least(add_kg,allow*1000+2000) end;
  update papa_snow_people p set work=nw,words=said,work_no=p.work_no+case when p.work is distinct from nw then 1 else 0 end,whole=case when swap then null else p.whole end,
   made=p.made+allow,kg=p.kg+weight,day=today,day_made=used+allow,saved_at=now(),last_save=save_id where p.id=who;
 end if;
 return papa_snow_card(who,who);
end $$;

create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;chipped jsonb;nxt jsonb;old jsonb;h0 papa_snow_hits;spare numeric;need integer;pool integer;late boolean;gone integer:=0;fell integer:=0;small integer:=0;mold integer:=0;all_n integer;all_kg integer;due timestamptz;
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
  select papa_snow_toward(p.work,p.toward) into pool from papa_snow_people p where p.id=target;
  return jsonb_build_object('id',target,'hits',total,'mine',h0.n,'lost',0,'molds',0,'kg_lost',0,'lost_n',all_n,'lost_kg',all_kg,'toward',pool,'w',null,'gone',false);
 end if;
 insert into papa_snow_hits as h(to_id,from_id,n,room,last_at) values(target,who,times,spare-times,clock_timestamp()) on conflict(to_id,from_id) do update set n=h.n+excluded.n,room=excluded.room,last_at=excluded.last_at returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg,papa_snow_toward(p.work,p.toward)+times,
  p.lost_n>0 and p.saved_at<timestamptz '2026-12-29 01:00+08' into total,old,all_n,all_kg,pool,late;
 -- 累積夠了就掉一塊：先掉雪球（500 下，公斤一起扣），雪球都沒了才掉壓的形狀（10 下，沒有公斤）。
 need=papa_snow_need(old);
 if need is null then pool=0;end if;
 if pool>=need and old->>'h'='1' then
  -- 用到「幫我堆一個」的雪人：一被砸掉就整個不見，公斤全部扣掉。
  chipped=null;fell=1;pool=0;gone=round(papa_snow_ball_kg(old))::int;
  update papa_snow_people p set work=null,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+1,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;
 elsif pool>=need then chipped=old;
  while pool>=need loop nxt=papa_snow_chip(chipped,1);exit when nxt is not distinct from chipped;pool=pool-need;
   if papa_snow_balls(chipped)=0 then mold=mold+1;elsif nxt is not null and papa_snow_balls(nxt)=papa_snow_balls(chipped) then small=small+1;end if;
   chipped=nxt;fell=fell+1;need=papa_snow_need(chipped);if need is null then pool=0;end if;exit when need is null;end loop;
  if fell>0 then gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
   update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;end if;end if;
 -- 第一次掉的時候，把掉之前完整的樣子留起來。
 update papa_snow_people p set toward=pool,whole=case when fell>0 then coalesce(p.whole,old||case when late then '{"late":1}'::jsonb else '{}'::jsonb end) else p.whole end where p.id=target;
 -- 掉了雪就記下來；10 分鐘內沒發過就現在發。通知出錯不影響砸雪球，鬧鐘會再補發。
 if fell>0 then
  begin
   update papa_snow_hits h set owe_n=h.owe_n+h.n-h.used_n,used_n=h.n where h.to_id=target and h.n>h.used_n;
   update papa_snow_people p set tell_n=p.tell_n+fell,tell_small=p.tell_small+small,tell_mold=p.tell_mold+mold,tell_kg=p.tell_kg+gone,tell_gone=chipped is null,
    tell_at=coalesce(p.tell_at,greatest(now(),p.told_at+interval '10 minutes')) where p.id=target returning p.tell_at into due;
   if due<=now() then begin perform papa_snow_tell(target);exception when others then raise warning 'papa_snow_tell %: %',target,sqlerrm;end;end if;
  exception when others then raise warning 'papa_snow_hit notice %: %',target,sqlerrm;end;
 end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'molds',mold,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'toward',pool,'w',case when fell>0 then chipped end,'gone',fell>0 and chipped is null);
end $$;

create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'toward',papa_snow_toward(p.work,p.toward),'was',p.whole is not null,'lost_n',p.lost_n,'lost_kg',p.lost_kg,'at',p.saved_at,'me',p.id=viewer,'save',case when p.id=viewer then p.last_save end,
  'gone',p.work is null and p.gone_at is not null,'past',old.fell,'swap',old.swap,
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p cross join lateral (select count(*) filter (where not x.swapped) fell,count(*) filter (where x.swapped) swap from papa_snow_past x where x.person_id=p.id and not x.hidden) old where p.id=target
$$;

create or replace function public.papa_snow_tell(target bigint) returns uuid
language plpgsql volatile security definer set search_path=public as $$
declare p papa_snow_people;names text[];many integer;who text;said text;room text;made uuid;balls integer;opened text[];
begin
 select * into p from papa_snow_people s where s.id=target for no key update;
 if not found then return null;end if;
 select count(*)::int,array_agg(x.name order by x.owe_n desc,x.last_at desc,x.from_id) into many,names from (
  select h.from_id,h.owe_n,h.last_at,left(coalesce(nullif(btrim(regexp_replace(papa_snow_own_name(h.from_id),'[[:cntrl:]]','','g')),''),'玩家'),20) name
  from papa_snow_hits h where h.to_id=target and h.owe_n>0) x;
 update papa_snow_hits h set owe_n=0 where h.to_id=target and h.owe_n>0;
 update papa_snow_people s set tell_n=0,tell_small=0,tell_mold=0,tell_kg=0,tell_gone=false,tell_at=null where s.id=target;
 -- 沒有東西要說，或雪人已經被總裁拿掉。
 if p.tell_n<=0 or p.work is null and not p.tell_gone then return null;end if;
 who=case when coalesce(many,0)=0 then '有人' when many=1 then names[1] when many=2 then names[1]||'和'||names[2] else names[1]||'、'||names[2]||'等 '||many||' 人' end;
 balls=p.tell_n-p.tell_mold;
 said=case when p.tell_gone then '⛄ 你的雪人被'||who||'砸到整個不見了，'||case when p.tell_kg>0 then '少了 '||p.tell_kg||' 公斤，' else '' end||'請趕快來重新堆一個！'
  when balls<=0 then '⛄ '||who||'把你的雪人砸掉 '||p.tell_mold||' 個壓的形狀，請趕快來補雪！'
  else '⛄ '||who||'把你的雪人'||case when p.tell_small>=balls then '砸小了，少了 '||p.tell_kg||' 公斤' else '砸掉 '||balls||' 塊雪球、'||p.tell_kg||' 公斤' end
   ||case when p.tell_mold>0 then '，還掉了 '||p.tell_mold||' 個壓的形狀' else '' end||'，請趕快來補雪！' end;
 -- 主播：自己的主播台。玩家：他最近待的那個主播頁（畫面開著才會馬上跳）；推播不管在哪個主播頁登記的都會送，一台一則。
 if p.kind='streamer' then room=p.owner_id;
 else
  -- 只挑玩家看得到主頁的主播。還沒開通、停用的主頁點過去是「還沒開放」，就改去怕怕那邊。
  select array_agg(r->>'id') into opened from papa_v2_entities m,jsonb_array_elements(case when jsonb_typeof(m.data->'streamers')='array' then m.data->'streamers' else '[]'::jsonb end) r
   where m.kind='meta' and m.id='1' and papa_room_state(r)='open';
  select a.streamer_id into room from papa_player_activity a join papa_space_streamers s on s.streamer_id=a.streamer_id and s.space_id=p.space_id and s.deleted_at is null
   where a.space_id=p.space_id and a.player_id=p.owner_id and a.streamer_id=any(opened) order by a.last_seen desc limit 1;
  if room is null then select b.streamer_id into room from papa_push_subscriptions b join papa_space_streamers s on s.streamer_id=b.streamer_id and s.space_id=p.space_id and s.deleted_at is null
   where b.recipient=p.owner_id and b.streamer_id=any(opened) order by b.created_at desc limit 1;end if;
  room=coalesce(room,'papa');
 end if;
 insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
  values(room,'玩雪',case when p.kind='streamer' then '__admin__' else p.owner_id end,'system',2,said,'snow:'||target) returning id into made;
 update papa_snow_people s set told_at=now() where s.id=target;
 return made;
end $$;

create or replace function public.papa_snow_tell_seen() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 new.tell_n=0;new.tell_small=0;new.tell_mold=0;new.tell_kg=0;new.tell_gone=false;new.tell_at=null;
 update papa_snow_hits h set owe_n=0 where h.to_id=new.id and h.owe_n>0;
 return new;
end $$;

drop function if exists public.papa_snow_helped(jsonb),public.papa_snow_help_kg(jsonb);
