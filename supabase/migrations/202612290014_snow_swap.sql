-- 12.29-SNOW.16 玩雪（怕怕 12/29）：不管幾個版本都留著。本人自己換一個雪人時，舊的樣子、留言、時間也存成一版，給歷史博物館看。
-- swapped＝自己換掉的：不算被砸光、沒有兇手（by_id 空的），「被砸光幾次」和「攻擊最多」都不會變多。
-- work＝那個雪人完整的樣子（被砸過的是掉雪前的樣子），stood＝換掉那時候的樣子（沒被砸過就空著）。words、saved_at、hits 跟被砸光的那種一樣。
-- 是不是換了另一個，由網頁在存檔時說：第一塊最後面多帶一格，'new'＝換另一個，'same:上次存檔的編號'＝還是同一個。這一格看完就拿掉，不會存進去，party-api 不用重新部署。
--   同一個補雪、改一點、自動存檔都不會多一版。沒說的（還沒換新版的舊畫面）：這次有新堆的、而且跟原本的不像，才算換了。
--   編號對不上＝別台裝置中間換過，網頁以為的不是現在站著的，不像就留一版。
-- 一模一樣的樣子和留言又換掉一次，只更新時間，不重複存。一個人一天最多留 60 版（正常玩碰不到，擋亂送）。
-- 存檔、公斤、被砸的規則都沒變。回滾：ops/snow-swap-rollback-20261229.sql

alter table public.papa_snow_past add column if not exists swapped boolean not null default false,add column if not exists stood jsonb;

-- 換掉的收成一版。
create or replace function public.papa_snow_keep_swap(person public.papa_snow_people) returns void
language plpgsql security definer set search_path=public as $$
declare look jsonb:=coalesce(person.whole,person.work);kept jsonb:=case when person.whole is not null then person.work end;
begin
 update papa_snow_past x set gone_at=clock_timestamp(),saved_at=person.saved_at,hits=person.hits
 where x.id=(select y.id from papa_snow_past y where y.person_id=person.id and y.swapped and not y.hidden and y.words=person.words and y.work=look and y.stood is not distinct from kept order by y.gone_at desc,y.id desc limit 1);
 if found or (select count(*) from papa_snow_past x where x.person_id=person.id and x.swapped and x.gone_at>now()-interval '1 day')>=60 then return;end if;
 insert into papa_snow_past(person_id,work,words,gone_at,saved_at,hits,swapped,stood) values(person.id,look,person.words,clock_timestamp(),person.saved_at,person.hits,true,kept);
end $$;
revoke all on function public.papa_snow_keep_swap(public.papa_snow_people) from public,anon,authenticated;
grant execute on function public.papa_snow_keep_swap(public.papa_snow_people) to service_role;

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

-- 名片：past＝被砸光幾次（自己換掉的不算），swap＝自己換掉幾個。
create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'toward',papa_snow_toward(p.work,p.toward),'was',p.whole is not null,'lost_n',p.lost_n,'lost_kg',p.lost_kg,'at',p.saved_at,'me',p.id=viewer,'save',case when p.id=viewer then p.last_save end,
  'gone',p.work is null and p.gone_at is not null,'past',old.fell,'swap',old.swap,
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p cross join lateral (select count(*) filter (where not x.swapped) fell,count(*) filter (where x.swapped) swap from papa_snow_past x where x.person_id=p.id and not x.hidden) old where p.id=target
$$;

-- 誰砸的：總覽的每一版多寫是不是自己換掉的；看那一版時，被砸過才換掉的多給換掉那時候的樣子（now）。其他都沒變。
create or replace function public.papa_snow_hitters(requested_space text,actor jsonb,target bigint,requested_page integer) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;answer jsonb;size constant integer:=10;
begin
 viewer=papa_snow_seen(requested_space,actor);
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space) then raise exception 'SNOW_PERSON_MISSING';end if;
 if requested_page>90000 then
  with old as materialized(select x.*,row_number() over(order by x.gone_at,x.id) v,count(*) over() c from papa_snow_past x where x.person_id=target and not x.hidden),
  names as materialized(select * from papa_snow_names(requested_space))
  select jsonb_build_object('id',p.id,'hits',p.hits,'made',p.made,'was',case when requested_page=100000 then p.whole end,'w',case when requested_page=100000 then p.work end,'gone',p.work is null and p.gone_at is not null,
   'list',case when requested_page=100000 then (select coalesce(jsonb_agg(jsonb_build_object('v',o.v,'at',o.gone_at,'by',(select n.name from names n where n.person_id=o.by_id),'words',o.words,'has',o.work is not null,'swap',o.swapped) order by o.v),'[]'::jsonb) from old o) end,
   'look',(select jsonb_build_object('v',o.v,'w',o.work,'now',o.stood) from old o where o.v=case when requested_page<100000 then requested_page-90000 when p.whole is null then o.c end),
   'total',0,'pages',1,'page',1,'rows','[]'::jsonb) into answer from papa_snow_people p where p.id=target;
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
