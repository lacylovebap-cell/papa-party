-- 還原：被砸光的又變成不顯示、以前的樣子點不到。papa_snow_past、gone_at 留著沒關係，資料還在。網頁也要退回上一版。
-- 只剩空的那幾位，把最近一個樣子放回 whole，舊網頁才看得到。
drop trigger if exists papa_snow_keep_past_t on public.papa_snow_people;
update public.papa_snow_people p set whole=(select x.work from public.papa_snow_past x where x.person_id=p.id and not x.hidden order by x.gone_at desc,x.id desc limit 1) where p.work is null and p.whole is null and p.gone_at is not null;
create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'toward',papa_snow_toward(p.work,p.toward),'was',p.whole is not null,'lost_n',p.lost_n,'lost_kg',p.lost_kg,'at',p.saved_at,'me',p.id=viewer,'save',case when p.id=viewer then p.last_save end,
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p where p.id=target
$$;
create or replace function public.papa_snow_home(requested_space text,actor jsonb,requested_streamer text) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;host jsonb;mine jsonb;
begin
 viewer=papa_snow_seen(requested_space,actor);
 if coalesce(requested_streamer,'')<>'' then
  select papa_snow_card(p.id,viewer,n.name,n.slug) into host from papa_snow_people p join papa_snow_names(requested_space) n on n.person_id=p.id
  where p.space_id=requested_space and p.kind='streamer' and p.owner_id=requested_streamer and p.work is not null;
 end if;
 if viewer is not null then mine=papa_snow_card(viewer,viewer);end if;
 return jsonb_build_object('host',host,'me',mine);
end $$;
create or replace function public.papa_snow_all(requested_space text,actor jsonb,requested_page integer,focus bigint) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;total integer;pages integer;page integer;at bigint;rows jsonb;size constant integer:=20;
begin
 viewer=papa_snow_seen(requested_space,actor);
 with line as (
  select n.person_id,n.name,n.slug,row_number() over(order by (n.person_id is distinct from viewer),(n.kind='player'),n.room_no,p.saved_at desc,p.id) place
  from papa_snow_names(requested_space) n join papa_snow_people p on p.id=n.person_id where p.work is not null
 ),info as (select count(*)::int c,max(place) filter (where person_id=focus) f from line)
 select c,f into total,at from info;
 pages=greatest(1,ceil(total/size::numeric)::int);page=least(pages,greatest(1,coalesce(case when at is not null then ceil(at/size::numeric)::int end,requested_page,1)));
 with line as (
  select n.person_id,n.name,n.slug,row_number() over(order by (n.person_id is distinct from viewer),(n.kind='player'),n.room_no,p.saved_at desc,p.id) place
  from papa_snow_names(requested_space) n join papa_snow_people p on p.id=n.person_id where p.work is not null
 )
 select coalesce(jsonb_agg(papa_snow_card(line.person_id,viewer,line.name,line.slug) order by line.place),'[]'::jsonb) into rows
 from line where line.place>(page-1)*size and line.place<=page*size;
 return jsonb_build_object('rows',rows,'total',total,'page',page,'pages',pages);
end $$;
create or replace function public.papa_snow_rank(requested_space text,actor jsonb,board text,requested_page integer) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;answer jsonb;size constant integer:=10;
begin
 if board is null or board not in ('made','likes') then raise exception 'SNOW_INPUT_INVALID';end if;
 viewer=papa_snow_seen(requested_space,actor);
 with line as materialized(
  select n.person_id,n.kind,n.name,p.words,p.made,p.kg,p.likes,p.work is not null has_work,case when board='made' then p.made*100+p.kg else p.likes end score,p.saved_at
  from papa_snow_names(requested_space) n join papa_snow_people p on p.id=n.person_id
 ),ranked as materialized(
  select line.*,row_number() over(order by score desc,saved_at nulls last,person_id) place from line where score>0
 ),info as (select count(*)::int total,greatest(1,ceil(count(*)/size::numeric)::int) pages from ranked),
 spot as (select total,pages,least(pages,greatest(1,coalesce(requested_page,1))) page from info),
 mine as (select r.place,r.score,(select jsonb_build_object('name',u.name,'score',u.score) from ranked u where u.place=r.place-1) above from ranked r where r.person_id=viewer)
 select jsonb_build_object('total',spot.total,'pages',spot.pages,'page',spot.page,
  'rows',coalesce((select jsonb_agg(jsonb_build_object('place',r.place,'id',r.person_id,'kind',r.kind,'name',r.name,'words',r.words,'made',r.made,'kg',r.kg,'likes',r.likes,'score',r.score,'show',r.has_work,'me',r.person_id is not distinct from viewer) order by r.place)
   from ranked r where r.place>(spot.page-1)*size and r.place<=spot.page*size),'[]'::jsonb),
  'mine',(select jsonb_build_object('place',mine.place,'score',mine.score,'above',mine.above) from mine)) into answer from spot;
 return answer;
end $$;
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
create or replace function public.papa_snow_take_down(requested_space text,actor jsonb,target bigint) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if actor->>'role' is distinct from 'super_admin' then raise exception 'SNOW_FORBIDDEN';end if;
 perform papa_snow_key(requested_space,actor);
 update papa_snow_people p set work=null,whole=null,words='',work_no=p.work_no+1 where p.id=target and p.space_id=requested_space;
 if not found then raise exception 'SNOW_PERSON_MISSING';end if;
 return jsonb_build_object('id',target,'gone',true);
end $$;
drop function if exists public.papa_snow_keep_past();
drop function if exists public.papa_snow_rank_hits(text,bigint,integer);
