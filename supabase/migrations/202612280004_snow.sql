-- 12.28-SNOW.1 玩雪：每個人（玩家、主播都算）一筆，記放在主頁的那個作品、一句話、堆了幾個、幾公斤。
-- 讚和砸雪球各一張明細，總數記在每個人那一筆。作品只存位置和代號，不存圖片，一個最多 8 KB。
-- 只新增三張表與函式，不改點歌、存歌、歌本的任何資料。只有 service_role（Edge Function）能用。
-- 回滾：ops/snow-rollback-20261228.sql
create table public.papa_snow_people(
 id bigint generated always as identity primary key,
 space_id text not null references public.papa_spaces(id),
 kind text not null check(kind in ('player','streamer')),
 owner_id text not null check(length(owner_id) between 1 and 120),
 work jsonb check(work is null or octet_length(work::text)<=8000),
 words text not null default '' check(char_length(words)<=10),
 work_no integer not null default 0,
 made integer not null default 0 check(made>=0),
 kg integer not null default 0 check(kg>=0),
 likes integer not null default 0 check(likes>=0),
 hits integer not null default 0 check(hits>=0),
 last_save uuid,
 day date,
 day_made integer not null default 0,
 saved_at timestamptz,
 created_at timestamptz not null default now(),
 unique(space_id,kind,owner_id)
);
create table public.papa_snow_likes(
 to_id bigint not null references public.papa_snow_people(id) on delete cascade,
 work_no integer not null,
 from_id bigint not null references public.papa_snow_people(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(to_id,work_no,from_id),
 check(to_id<>from_id)
);
create index papa_snow_likes_from_idx on public.papa_snow_likes(from_id);
create table public.papa_snow_hits(
 to_id bigint not null references public.papa_snow_people(id) on delete cascade,
 from_id bigint not null references public.papa_snow_people(id) on delete cascade,
 n integer not null check(n>0),
 last_at timestamptz not null default now(),
 primary key(to_id,from_id),
 check(to_id<>from_id)
);
create index papa_snow_hits_from_idx on public.papa_snow_hits(from_id);
alter table public.papa_snow_people enable row level security;
alter table public.papa_snow_likes enable row level security;
alter table public.papa_snow_hits enable row level security;
revoke all on public.papa_snow_people,public.papa_snow_likes,public.papa_snow_hits from public,anon,authenticated;
grant select,insert,update,delete on public.papa_snow_people,public.papa_snow_likes,public.papa_snow_hits to service_role;

-- 這個人是誰：玩家用玩家編號，主播用主播台（同一個主播台換帳號登入還是同一個人）。身分檢查沿用小遊戲那一套。
create function public.papa_snow_key(requested_space text,actor jsonb,out who_kind text,out who_owner text)
language plpgsql stable security definer set search_path=public as $$
declare who jsonb;
begin
 begin who=papa_game_actor(requested_space,actor);
 exception when raise_exception then raise exception 'SNOW_ACTOR_INVALID';end;
 who_kind=who->>'kind';who_owner=case when who_kind='player' then who->>'player' else who->>'streamer' end;
 if who_owner is null or who_kind='streamer' and not exists(select 1 from papa_space_streamers s where s.space_id=requested_space and s.streamer_id=who_owner)
 then raise exception 'SNOW_ACTOR_INVALID';end if;
end $$;
-- 動作（存檔、按讚、砸）才會開一筆；只是看看不會。
create function public.papa_snow_person(requested_space text,actor jsonb) returns bigint
language plpgsql volatile security definer set search_path=public as $$
declare k text;o text;found_id bigint;
begin
 select who_kind,who_owner into k,o from papa_snow_key(requested_space,actor);
 insert into papa_snow_people(space_id,kind,owner_id) values(requested_space,k,o) on conflict(space_id,kind,owner_id) do nothing;
 select p.id into found_id from papa_snow_people p where p.space_id=requested_space and p.kind=k and p.owner_id=o;
 return found_id;
end $$;
create function public.papa_snow_seen(requested_space text,actor jsonb) returns bigint
language plpgsql stable security definer set search_path=public as $$
declare k text;o text;found_id bigint;
begin
 if actor is null or jsonb_typeof(actor)='null' then return null;end if;
 -- 帳號還沒綁好也能看，只是當成沒登入。
 begin select who_kind,who_owner into k,o from papa_snow_key(requested_space,actor);
 exception when raise_exception then return null;end;
 select p.id into found_id from papa_snow_people p where p.space_id=requested_space and p.kind=k and p.owner_id=o;
 return found_id;
end $$;

-- 名字整個露出來（怕怕 2026-12-28 決定）。測試、封存的玩家和停用的主播不給別人看到。
create function public.papa_snow_names(requested_space text) returns table(person_id bigint,kind text,name text,slug text,room_no bigint)
language sql stable security definer set search_path=public as $$
 with rooms as (
  select room.value->>'id' id,coalesce(room.value->>'slug',room.value->>'id') slug,coalesce(nullif(btrim(room.value->>'display_name'),''),'主播') name,room.ordinality no
  from papa_v2_entities meta cross join lateral jsonb_array_elements(coalesce(meta.data->'streamers','[]'::jsonb)) with ordinality room
  where meta.kind='meta' and meta.id='1' and coalesce((room.value->>'active')::boolean,true)
 )
 select p.id,p.kind,rooms.name,rooms.slug,rooms.no from papa_snow_people p join rooms on rooms.id=p.owner_id where p.space_id=requested_space and p.kind='streamer'
 union all
 select p.id,p.kind,coalesce(nullif(btrim(e.data->>'name'),''),'玩家'),null,null
 from papa_snow_people p join papa_v2_entities e on e.kind='players' and e.id=p.owner_id
 where p.space_id=requested_space and p.kind='player' and not coalesce((e.data->>'test')::boolean,false) and not coalesce((e.data->>'archived')::boolean,false)
$$;
create function public.papa_snow_own_name(target bigint) returns text
language sql stable security definer set search_path=public as $$
 select case when p.kind='player' then (select nullif(btrim(e.data->>'name'),'') from papa_v2_entities e where e.kind='players' and e.id=p.owner_id)
  else (select room.value->>'display_name' from papa_v2_entities meta cross join lateral jsonb_array_elements(coalesce(meta.data->'streamers','[]'::jsonb)) room
   where meta.kind='meta' and meta.id='1' and room.value->>'id'=p.owner_id limit 1) end
 from papa_snow_people p where p.id=target
$$;
create function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'at',p.saved_at,'me',p.id=viewer,
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p where p.id=target
$$;

-- 一頁要用的：這位主播放在主頁的那個，加上我自己的。
create function public.papa_snow_home(requested_space text,actor jsonb,requested_streamer text) returns jsonb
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

-- 看全部：我的排第一個，再來主播、玩家（新存的在前）。focus＝直接翻到那個人在的那一頁。
create function public.papa_snow_all(requested_space text,actor jsonb,requested_page integer,focus bigint) returns jsonb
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

-- 排行榜：made＝堆最多（一個 100 分，加 1 公斤 1 分）；likes＝最多讚。主播和玩家排在一起。
create function public.papa_snow_rank(requested_space text,actor jsonb,board text,requested_page integer) returns jsonb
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

-- 誰砸的：一人一行，砸最多的在前。
create function public.papa_snow_hitters(requested_space text,actor jsonb,target bigint,requested_page integer) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;answer jsonb;size constant integer:=10;
begin
 viewer=papa_snow_seen(requested_space,actor);
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space) then raise exception 'SNOW_PERSON_MISSING';end if;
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

-- 存檔：放在主頁的換成這一個，新堆的個數、公斤加進排行榜。同一次存檔重送不會加兩次；一天最多算 200 個。
create function public.papa_snow_save(requested_space text,actor jsonb,save_id uuid,new_work jsonb,new_words text,add_made integer,add_kg integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;person papa_snow_people;today date:=(now() at time zone 'Asia/Taipei')::date;used integer;allow integer;weight integer;said text:=btrim(coalesce(new_words,''));
begin
 if save_id is null or jsonb_typeof(new_work) is distinct from 'object' or new_work->>'v' is distinct from '3' or jsonb_typeof(new_work->'p') is distinct from 'array'
  or jsonb_array_length(new_work->'p') not between 1 and 80 or octet_length(new_work::text)>8000 or char_length(said)>10 or said ~ '[[:cntrl:]]'
  or add_made is null or add_made not between 0 and 12 or add_kg is null or add_kg not between 0 and 12000 then raise exception 'SNOW_INPUT_INVALID';end if;
 who=papa_snow_person(requested_space,actor);
 select * into person from papa_snow_people p where p.id=who for no key update;
 if person.last_save is distinct from save_id then
  used=case when person.day=today then person.day_made else 0 end;allow=least(add_made,greatest(0,200-used));
  weight=case when add_made=0 then least(add_kg,2000) when allow=0 then 0 else least(add_kg,allow*1000+2000) end;
  update papa_snow_people p set work=jsonb_build_object('v',3,'p',new_work->'p'),words=said,work_no=p.work_no+case when p.work is distinct from jsonb_build_object('v',3,'p',new_work->'p') then 1 else 0 end,
   made=p.made+allow,kg=p.kg+weight,day=today,day_made=used+allow,saved_at=now(),last_save=save_id where p.id=who;
 end if;
 return papa_snow_card(who,who);
end $$;

-- 讚：一個人對同一個作品一個，再按一次收回；換了新作品可以再按，讚一直累積。自己的不能按。
create function public.papa_snow_like(requested_space text,actor jsonb,target bigint,want boolean) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;person papa_snow_people;changed integer:=0;
begin
 if want is null then raise exception 'SNOW_INPUT_INVALID';end if;
 select * into person from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null for no key update;
 if not found then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 if want then insert into papa_snow_likes(to_id,work_no,from_id) values(target,person.work_no,who) on conflict do nothing;get diagnostics changed=row_count;
 else delete from papa_snow_likes l where l.to_id=target and l.work_no=person.work_no and l.from_id=who;get diagnostics changed=row_count;changed=-changed;end if;
 if changed<>0 then update papa_snow_people p set likes=greatest(0,p.likes+changed) where p.id=target;end if;
 return jsonb_build_object('id',target,'likes',greatest(0,person.likes+changed),'liked',want);
end $$;

-- 砸雪球：手停下來才一起送，一次最多 60 下。雪人不會壞，只記次數。
create function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits into total;
 return jsonb_build_object('id',target,'hits',total,'mine',mine);
end $$;

-- 拿掉不適合的作品：只有總裁帳號能用。個數、公斤、讚不動，他可以再存新的。
create function public.papa_snow_take_down(requested_space text,actor jsonb,target bigint) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
begin
 if actor->>'role' is distinct from 'super_admin' then raise exception 'SNOW_FORBIDDEN';end if;
 perform papa_snow_key(requested_space,actor);
 update papa_snow_people p set work=null,words='',work_no=p.work_no+1 where p.id=target and p.space_id=requested_space;
 if not found then raise exception 'SNOW_PERSON_MISSING';end if;
 return jsonb_build_object('id',target,'gone',true);
end $$;

revoke all on function public.papa_snow_key(text,jsonb),
 public.papa_snow_person(text,jsonb),
 public.papa_snow_seen(text,jsonb),
 public.papa_snow_names(text),
 public.papa_snow_own_name(bigint),
 public.papa_snow_card(bigint,bigint,text,text),
 public.papa_snow_home(text,jsonb,text),
 public.papa_snow_all(text,jsonb,integer,bigint),
 public.papa_snow_rank(text,jsonb,text,integer),
 public.papa_snow_hitters(text,jsonb,bigint,integer),
 public.papa_snow_save(text,jsonb,uuid,jsonb,text,integer,integer),
 public.papa_snow_like(text,jsonb,bigint,boolean),
 public.papa_snow_hit(text,jsonb,bigint,integer),
 public.papa_snow_take_down(text,jsonb,bigint)
 from public,anon,authenticated;
grant execute on function public.papa_snow_key(text,jsonb),
 public.papa_snow_person(text,jsonb),
 public.papa_snow_seen(text,jsonb),
 public.papa_snow_names(text),
 public.papa_snow_own_name(bigint),
 public.papa_snow_card(bigint,bigint,text,text),
 public.papa_snow_home(text,jsonb,text),
 public.papa_snow_all(text,jsonb,integer,bigint),
 public.papa_snow_rank(text,jsonb,text,integer),
 public.papa_snow_hitters(text,jsonb,bigint,integer),
 public.papa_snow_save(text,jsonb,uuid,jsonb,text,integer,integer),
 public.papa_snow_like(text,jsonb,bigint,boolean),
 public.papa_snow_hit(text,jsonb,bigint,integer),
 public.papa_snow_take_down(text,jsonb,bigint)
 to service_role;
