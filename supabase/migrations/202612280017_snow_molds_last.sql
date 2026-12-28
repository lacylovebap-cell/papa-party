-- 12.28-SNOW.10 玩雪：壓的形狀不算數；被砸一定先掉自己堆的雪球，雪球都沒了，最後才輪到壓的形狀（怕怕 12/28）。
-- 每滿 500 下掉一個的規則不變：兩顆以上掉最高那顆；只剩一顆就變小，太小就不見；雪球都沒了就掉最高的那個壓的形狀。
-- 雪球上有畫的雪、壓的形狀，以前會擋住不讓它掉；現在照掉，上面的東西往下移到底下那顆（沒有就掉到地上），樣子和大小不變。
-- 畫的雪砸不掉（怕怕決定維持）。「幫我堆一個」的雪人一掉就整個不見，也沒變。
-- 壓的形狀沒有公斤，通知分開寫。不動任何人現在的雪人、公斤、個數。回滾：ops/snow-molds-last-rollback-20261228.sql

-- 還沒跟他說的那幾塊裡面，有幾個是壓的形狀。
alter table public.papa_snow_people add column if not exists tell_mold integer not null default 0;

-- 有幾個壓的形狀。
create or replace function public.papa_snow_molds(w jsonb) returns integer
language sql immutable set search_path=public as $$
 select count(*)::int from jsonb_array_elements(coalesce(w->'p','[]'::jsonb)) e where e->>0='s' and exists(select 1 from jsonb_array_elements(e->6) i where i->>0='s')
$$;

-- 一件東西佔多大：左、上、右、下（跟網頁 snow-work.js 的 bounds 同一個算法；配件不用算）。
create or replace function public.papa_snow_box(e jsonb) returns numeric[]
language plpgsql immutable set search_path=public as $$
declare x numeric:=(e->>2)::numeric;y numeric:=(e->>3)::numeric;r numeric;a float8;k float8;i jsonb;s text;d float8;px integer;py integer;n integer;
 x0 float8:=1e9;y0 float8:=1e9;x1 float8:=-1e9;y1 float8:=-1e9;code constant text:='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';box numeric[];
begin
 if e->>0='b' then r=(e->>4)::numeric;return array[x-r,y-r,x+r,y+r];end if;
 if e->>0<>'s' then return array[x,y,x,y];end if;
 for i in select v from jsonb_array_elements(e->6) v loop
  if i->>0='s' then d=(array[17,25,36])[(i->>2)::int+1];px=(i->>3)::numeric;py=(i->>4)::numeric;
   x0=least(x0,px-d*1.25-1);x1=greatest(x1,px+d*1.45+1);y0=least(y0,py-d*2.1-1);y1=greatest(y1,py+3);
  elsif i->>0='p' then d=(array[5,12,24])[(i->>2)::int+1]/2.0+1;px=(i->>3)::numeric;py=(i->>4)::numeric;s=i->>5;n=1;
   loop
    x0=least(x0,px-d);x1=greatest(x1,px+d);y0=least(y0,py-d);y1=greatest(y1,py+d);
    exit when n+1>length(s);px=px+position(substr(s,n,1) in code)-33;py=py+position(substr(s,n+1,1) in code)-33;n=n+2;
   end loop;
  end if;
 end loop;
 if x1<x0 then return array[x,y,x,y];end if;
 -- 先放大，再轉，轉過去的四個角就是它佔的地方。
 a=radians((e->>4)::float8);k=(e->>5)::float8/100;
 select array[min(x+u*cos(a)-v*sin(a)),min(y+u*sin(a)+v*cos(a)),max(x+u*cos(a)-v*sin(a)),max(y+u*sin(a)+v*cos(a))]::numeric[] into box
  from (values(x0*k,y0*k),(x1*k,y0*k),(x1*k,y1*k),(x0*k,y1*k)) c(u,v);
 return box;
end $$;

-- 掉 n 塊。整個不見回傳 null；沒有東西可以掉（只剩畫的雪）就原封不動。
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

-- 發一則：壓的形狀沒有公斤，跟雪球分開寫。
create or replace function public.papa_snow_tell(target bigint) returns uuid
language plpgsql volatile security definer set search_path=public as $$
declare p papa_snow_people;names text[];many integer;who text;said text;room text;made uuid;balls integer;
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
end $$;

-- 砸雪球：次數、每 500 下掉一塊都沒變，多記「其中幾個是壓的形狀」。
create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;lost integer:=0;chipped jsonb;nxt jsonb;old jsonb;gone integer:=0;fell integer:=0;small integer:=0;mold integer:=0;all_n integer;all_kg integer;due timestamptz;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 -- 先鎖雪人再記是誰砸的：好幾個人同時砸同一個也不會互相卡住。
 perform 1 from papa_snow_people p where p.id=target for no key update;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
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

-- 他回來補雪存檔了：還沒說的那幾塊不用再說。
create or replace function public.papa_snow_tell_seen() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 new.tell_n=0;new.tell_small=0;new.tell_mold=0;new.tell_kg=0;new.tell_gone=false;new.tell_at=null;
 update papa_snow_hits h set owe_n=0 where h.to_id=new.id and h.owe_n>0;
 return new;
end $$;

revoke all on function public.papa_snow_molds(jsonb),public.papa_snow_box(jsonb) from public,anon,authenticated;
grant execute on function public.papa_snow_molds(jsonb),public.papa_snow_box(jsonb) to service_role;
