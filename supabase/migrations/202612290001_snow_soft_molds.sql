-- 12.29-SNOW.12 玩雪（怕怕 12/28、12/29）：
-- 1. 壓的形狀很好砸：雪球都掉光後，每 10 下掉一個（雪球維持每 500 下掉一塊，一定先掉雪球）。
--    一次砸很多下剛好跨過去時，先扣雪球的 500，剩下的才算到形狀。只剩畫的雪不會掉，也不累積。
-- 2. 雪球越大顆越痛（小顆 1 下、中顆 2、大顆 3、超大顆 5，網頁加起來送過來），這裡加上限，改網頁亂送也不能一直丟最大傷害。
-- 3. 看得到被砸之前的樣子：第一次掉雪的那一刻，把還完整的樣子留一份（whole），補到一樣大或換一個新的就收掉。
--    只給人看，存檔的規則完全沒變，不能拿它把砸掉的補回來。上線前就掉的雪沒有留，看得到的只有之後的（late＝1）。
-- 已經被砸的下數不動：有雪球的接著原本的進度，只剩壓的形狀的從 0 開始算，不會有人一上線就掉。
-- 10 分鐘一則通知、「幫我堆一個」滿 500 下整個不見都沒變。回滾：ops/snow-soft-molds-rollback-20261229.sql

-- 這個人對這個雪人，手上還能算幾下。
alter table public.papa_snow_hits add column if not exists room numeric not null default 60;

-- 這個雪人砸幾下掉一次；沒有東西可以掉（只剩畫的雪、沒有雪人）就是 null。跟網頁 snow.js 的 need 同一個規則。
create or replace function public.papa_snow_need(w jsonb) returns integer
language sql immutable set search_path=public as $$
 select case when w is null then null when w->>'h'='1' or papa_snow_balls(w)>0 then 500 when papa_snow_molds(w)>0 then 10 end
$$;

-- toward＝離下一次掉，已經累積幾下。第一次加的時候才填，重跑不會洗掉。
do $$ begin
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='papa_snow_people' and column_name='toward') then
  alter table public.papa_snow_people add column toward integer not null default 0;
  update public.papa_snow_people p set toward=p.hits%500 where p.hits%500>0 and (p.work is null or papa_snow_need(p.work)=500);
 end if;
end $$;

-- 被砸之前完整的樣子；沒被砸過就是空的。
alter table public.papa_snow_people add column if not exists whole jsonb;

-- 是不是同一個雪人：原本的雪球、形狀有一半以上還在，就是在補雪，不是換一個新的。
create or replace function public.papa_snow_same(a jsonb,b jsonb) returns boolean
language sql immutable set search_path=public as $$
 with x as (select case e->>0 when 'b' then 'b'||(e->>4) else (e->6)::text end k,count(*) n from jsonb_array_elements(coalesce(a->'p','[]'::jsonb)) e where e->>0<>'a' group by 1),
  y as (select case e->>0 when 'b' then 'b'||(e->>4) else (e->6)::text end k,count(*) n from jsonb_array_elements(coalesce(b->'p','[]'::jsonb)) e where e->>0<>'a' group by 1)
 select coalesce(sum(least(x.n,coalesce(y.n,0)))*2>=sum(x.n),false) from x left join y using(k)
$$;

-- 他存檔了：還在補同一個、還沒補到原本那麼大，就繼續留著給他對照；不然就收掉，下次掉雪再留新的。
create or replace function public.papa_snow_whole_saved() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.work is not distinct from old.work then return new;end if;
 if old.work is null or new.work is null or not papa_snow_same(old.work,new.work)
  or (case when papa_snow_balls(old.whole)>0 then papa_snow_ball_kg(new.work)>=papa_snow_ball_kg(old.whole)*0.97 else papa_snow_molds(new.work)>=papa_snow_molds(old.whole) end) then new.whole=null;end if;
 return new;
end $$;
drop trigger if exists papa_snow_whole_saved_t on public.papa_snow_people;
create trigger papa_snow_whole_saved_t before update of last_save on public.papa_snow_people for each row
 when (new.last_save is distinct from old.last_save and old.whole is not null) execute function public.papa_snow_whole_saved();

-- 換成只有壓的形狀時，以前砸雪球累積的不能拿來算（不然一下就掉一堆），從 0 開始。
create or replace function public.papa_snow_toward(w jsonb,n integer) returns integer
language sql immutable set search_path=public as $$
 select case when papa_snow_need(w)=10 and n>=10 then 0 else n end
$$;

-- 名片多給 toward，網頁才寫得出「再幾下」；was＝有沒有留被砸之前的樣子（內容按了才拿，省流量）。
create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'toward',papa_snow_toward(p.work,p.toward),'was',p.whole is not null,'lost_n',p.lost_n,'lost_kg',p.lost_kg,'at',p.saved_at,'me',p.id=viewer,'save',case when p.id=viewer then p.last_save end,
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p where p.id=target
$$;

-- 誰砸的：第 100000 頁拿來放「被砸之前的樣子」，其他頁都沒變。
create or replace function public.papa_snow_hitters(requested_space text,actor jsonb,target bigint,requested_page integer) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;answer jsonb;size constant integer:=10;
begin
 viewer=papa_snow_seen(requested_space,actor);
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space) then raise exception 'SNOW_PERSON_MISSING';end if;
 if requested_page=100000 then
  select jsonb_build_object('id',p.id,'was',p.whole,'w',p.work,'hits',p.hits,'total',0,'pages',1,'page',1,'rows','[]'::jsonb) into answer from papa_snow_people p where p.id=target;
  return answer;
 end if;
 with line as materialized(
  select h.from_id,h.n,h.last_at,p.kind,p.work is not null has_work,coalesce(n.name,case when h.from_id=viewer then papa_snow_own_name(h.from_id) end,'玩家') name,n.person_id is not null known,
   row_number() over(order by h.n desc,h.last_at desc,h.from_id) place
  from papa_snow_hits h join papa_snow_people p on p.id=h.from_id left join papa_snow_names(requested_space) n on n.person_id=h.from_id where h.to_id=target
 ),info as (select count(*)::int total,greatest(1,ceil(count(*)/size::numeric)::int) pages from line),
 spot as (select total,pages,least(pages,greatest(1,coalesce(requested_page,1))) page from info)
 select jsonb_build_object('total',spot.total,'pages',spot.pages,'page',spot.page,'hits',(select p.hits from papa_snow_people p where p.id=target),
  'rows',coalesce((select jsonb_agg(jsonb_build_object('place',l.place,'id',l.from_id,'kind',l.kind,'name',l.name,'n',l.n,'show',l.has_work and l.known,'me',l.from_id is not distinct from viewer) order by l.place)
   from line l where l.place>(spot.page-1)*size and l.place<=spot.page*size),'[]'::jsonb)) into answer from spot;
 return answer;
end $$;

-- 總裁拿掉作品：留的那份也一起拿掉。
create or replace function public.papa_snow_take_down(requested_space text,actor jsonb,target bigint) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if actor->>'role' is distinct from 'super_admin' then raise exception 'SNOW_FORBIDDEN';end if;
 perform papa_snow_key(requested_space,actor);
 update papa_snow_people p set work=null,whole=null,words='',work_no=p.work_no+1 where p.id=target and p.space_id=requested_space;
 if not found then raise exception 'SNOW_PERSON_MISSING';end if;
 return jsonb_build_object('id',target,'gone',true);
end $$;

-- 砸雪球：多了「最多能算幾下」，掉的算法改成看累積（toward）夠不夠掉。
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

revoke all on function public.papa_snow_need(jsonb),public.papa_snow_toward(jsonb,integer),public.papa_snow_same(jsonb,jsonb),public.papa_snow_whole_saved() from public,anon,authenticated;
grant execute on function public.papa_snow_need(jsonb),public.papa_snow_toward(jsonb,integer),public.papa_snow_same(jsonb,jsonb) to service_role;
