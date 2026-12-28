-- 還原：自己換雪人不再留一版。已經留下來的先藏起來（hidden，沒有刪），舊的算法才不會把它當成被砸光。網頁先退回上一版（12.29-SNOW.15、MUSEUM.1）再跑這個。
-- 之後要再上線：update public.papa_snow_past set hidden=false where swapped;（總裁拿掉的人除外）
update public.papa_snow_past set hidden=true where swapped and not hidden;
create or replace function public.papa_snow_save(requested_space text,actor jsonb,save_id uuid,new_work jsonb,new_words text,add_made integer,add_kg integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;person papa_snow_people;today date:=(now() at time zone 'Asia/Taipei')::date;used integer;allow integer;weight integer;said text:=btrim(coalesce(new_words,''));nw jsonb;parts jsonb;help numeric;
begin
 if save_id is null or jsonb_typeof(new_work) is distinct from 'object' or new_work->>'v' is distinct from '3' or jsonb_typeof(new_work->'p') is distinct from 'array'
  or jsonb_array_length(new_work->'p') not between 1 and 300 or octet_length(new_work::text)>40000 or char_length(said)>10 or said ~ '[[:cntrl:]]'
  or add_made is null or add_made not between 0 and 12 or add_kg is null or add_kg not between 0 and 60000 then raise exception 'SNOW_INPUT_INVALID';end if;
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
  used=case when person.day=today then person.day_made else 0 end;allow=least(add_made,greatest(0,200-used));
  weight=case when add_made=0 then least(add_kg,2000) when allow=0 then 0 else least(add_kg,allow*1000+2000) end;
  update papa_snow_people p set work=nw,words=said,work_no=p.work_no+case when p.work is distinct from nw then 1 else 0 end,
   made=p.made+allow,kg=p.kg+weight,day=today,day_made=used+allow,saved_at=now(),last_save=save_id where p.id=who;
 end if;
 return papa_snow_card(who,who);
end $$;
create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'toward',papa_snow_toward(p.work,p.toward),'was',p.whole is not null,'lost_n',p.lost_n,'lost_kg',p.lost_kg,'at',p.saved_at,'me',p.id=viewer,'save',case when p.id=viewer then p.last_save end,
  'gone',p.work is null and p.gone_at is not null,'past',(select count(*) from papa_snow_past x where x.person_id=p.id and not x.hidden),
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p where p.id=target
$$;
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
   'list',case when requested_page=100000 then (select coalesce(jsonb_agg(jsonb_build_object('v',o.v,'at',o.gone_at,'by',(select n.name from names n where n.person_id=o.by_id),'words',o.words,'has',o.work is not null) order by o.v),'[]'::jsonb) from old o) end,
   'look',(select jsonb_build_object('v',o.v,'w',o.work) from old o where o.v=case when requested_page<100000 then requested_page-90000 when p.whole is null then o.c end),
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
drop function if exists public.papa_snow_keep_swap(public.papa_snow_people);
