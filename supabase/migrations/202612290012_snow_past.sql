-- 12.29-SNOW.13 玩雪（怕怕 12/29）：
-- 1. 雪人被砸光的人照樣留在上面（名字、留言、被砸幾下都在），雪人的位置是空的。gone_at＝什麼時候被砸光的。
-- 2. 每被砸光一次，生前的樣貌就收進 papa_snow_past，一次一版，不管幾版都留、不會自動清掉；重新堆了也還在。
--    words＝那時候的留言、saved_at＝最後一次堆好、gone_at＝被砸光、by_id＝砸最後一下的人、hits＝到那時一共被砸幾下（跟上一版相減就是這一版的）。
--    只給人看：存檔、被砸、公斤的規則都沒變，不能拿它把砸掉的補回來。內容按了才拿，一次一版，省流量。
-- 3. 排行榜多一個「攻擊最多」：一共砸了別人幾下，加上把誰砸到不見。下數從玩雪一開始就有記；把誰砸到不見只算有紀錄的。
-- 4. 現在已經被砸光的一起補上。空的雪人不能再被砸，所以砸它的人裡面最後動手的那個就是砸最後一下的。
--    12/29 0:32 以前就不見的沒有自動留樣子，只記得是誰砸的、什麼時候（後來找回來的在下面補）。
-- 總裁按「拿掉」：站著的跟以前一樣拿掉；已經空的就整個不顯示，以前的樣子也先藏起來（hidden，沒有刪）。
-- 「攻擊最多」和「第幾版」走原本的 papa_snow_rank、papa_snow_hitters，用很後面的頁碼分開，所以 party-api 不用重新部署：
--    rank 的 made 第 50001 頁起＝攻擊最多第 1 頁起；hitters 第 100000 頁＝總覽，90001 起＝第 1 版起。
-- 回滾：ops/snow-past-rollback-20261229.sql

alter table public.papa_snow_people add column if not exists gone_at timestamptz;

create table if not exists public.papa_snow_past(
 id bigint generated always as identity primary key,
 person_id bigint not null references public.papa_snow_people(id) on delete cascade,
 work jsonb,
 words text not null default '',
 gone_at timestamptz not null default now(),
 by_id bigint references public.papa_snow_people(id) on delete set null,
 saved_at timestamptz,
 hits integer not null default 0,
 hidden boolean not null default false
);
create index if not exists papa_snow_past_person_idx on public.papa_snow_past(person_id,gone_at,id);
create index if not exists papa_snow_past_by_idx on public.papa_snow_past(by_id);
alter table public.papa_snow_past enable row level security;
revoke all on public.papa_snow_past from public,anon,authenticated;
grant select,insert,update,delete on public.papa_snow_past to service_role;

-- 現在已經空的（被砸光的；被總裁拿掉的留言會是空的，不算）。
with gone as (
 select p.id,p.whole,p.words,p.saved_at,p.hits,l.from_id,coalesce(l.last_at,p.told_at,now()) at
 from public.papa_snow_people p left join lateral (select h.from_id,h.last_at from public.papa_snow_hits h where h.to_id=p.id order by h.last_at desc limit 1) l on true
 where p.work is null and p.gone_at is null and p.lost_n>0 and (p.words<>'' or p.whole is not null)
),kept as (insert into public.papa_snow_past(person_id,work,words,gone_at,by_id,saved_at,hits) select id,whole,words,at,from_id,saved_at,hits from gone)
update public.papa_snow_people p set gone_at=gone.at,whole=null from gone where gone.id=p.id;

-- 其中兩位的樣子從當天的查詢紀錄找回來了（都是還沒掉過雪的時候查到的完整內容，球數、公斤對得上；第一位也跟怕怕給的截圖一樣）。
-- 另外兩位掉過雪、還站著的只記得幾顆、幾公斤，沒有完整內容，不補。
with kept_look(person_id,saved_at,work) as (values
 (101::bigint,timestamptz '2026-12-27 19:53:28.688522+00','{"v":3,"p":[["b",-1,0,-65,70]]}'::jsonb),
 (636::bigint,timestamptz '2026-12-28 13:21:49.638326+00','{"h":1,"p":[["b",-1,125,-80,58],["b",0,129,-179,58],["b",1,133,-279,58],["b",-1,294,-63,51],["b",3,293,-132,35],["a",3,253,-76,51,197,7,"branch"],["a",3,335,-76,51,-17,7,"branch"],["a",3,373,-98,35,6,7,"cane"],["a",4,293,-103,35,-1,7,"bell"],["a",4,293,-128,35,-1,7,"cat"],["a",4,293,-160,35,-1,7,"crown"],["b",-1,-21,-57,46],["b",11,-16,-122,36],["a",11,-58,-69,46,197,4,"branch"],["a",11,15,-69,46,-17,4,"branch"],["a",11,-21,-57,46,0,4,"buttons"],["a",12,-18,-93,36,5,4,"scarf"],["a",12,-16,-119,36,5,4,"smile"],["a",12,-16,-120,36,5,4,"carrot"],["a",12,-14,-151,36,5,4,"santa"],["b",-1,-166,-42,45],["b",20,-167,-107,36],["b",21,-164,-157,26],["a",21,-196,-116,36,197,9,"branch"],["a",21,-138,-116,36,-17,9,"branch"],["a",21,-167,-107,36,0,9,"buttons"],["a",22,-165,-136,26,4,9,"bell"],["a",22,-164,-155,26,4,9,"wink"],["a",22,-164,-156,26,4,9,"carrot"],["a",22,-164,-157,26,4,9,"phones"],["b",-1,-303,-67,52],["b",30,-306,-135,33],["a",30,-345,-80,52,197,2,"branch"],["a",30,-262,-80,52,-17,2,"branch"],["a",30,-303,-67,52,0,2,"buttons"],["a",31,-305,-108,33,-2,2,"bow"],["a",31,-306,-132,33,-2,2,"smile"],["a",31,-306,-133,33,-2,2,"carrot"],["a",31,-307,-162,33,-2,2,"santa"],["b",-1,209,-65,51],["b",39,209,-135,37],["b",40,203,-186,26],["a",40,180,-144,37,197,7,"branch"],["a",40,239,-144,37,-17,7,"branch"],["a",40,266,-160,26,11,7,"stick"],["a",40,209,-135,37,0,7,"buttons"],["a",41,206,-164,26,-7,7,"scarf"],["a",41,204,-183,26,-7,7,"smile"],["a",41,204,-184,26,-7,7,"carrot"],["a",41,201,-206,26,-7,7,"crown"],["b",-1,-224,-42,44],["b",50,-231,-106,36],["b",51,-223,-157,28],["a",51,-259,-115,36,197,4,"branch"],["a",51,-202,-115,36,-17,4,"branch"],["a",51,-231,-106,36,0,4,"buttons"],["a",52,-227,-134,28,8,4,"scarf"],["a",52,-224,-154,28,8,4,"smile"],["a",52,-224,-155,28,8,4,"carrot"],["a",52,-223,-157,28,8,4,"phones"],["b",-1,-106,-66,48],["b",60,-100,-133,35],["b",61,-108,-183,27],["a",61,-129,-141,35,197,5,"branch"],["a",61,-72,-141,35,-17,5,"branch"],["a",61,-46,-157,27,6,5,"cane"],["a",61,-100,-133,35,0,5,"buttons"],["a",62,-105,-161,27,-8,5,"scarf"],["a",62,-107,-180,27,-8,5,"wink"],["a",62,-107,-181,27,-8,5,"carrot"],["a",62,-111,-204,27,-8,5,"beanie"],["b",-1,36,-60,46],["b",71,30,-125,34],["b",72,29,-171,24],["a",72,3,-133,34,197,5,"branch"],["a",72,58,-133,34,-17,5,"branch"],["a",72,30,-125,34,0,5,"buttons"],["a",73,30,-152,24,-1,5,"bell"],["a",73,30,-169,24,-1,5,"wink"],["a",73,29,-169,24,-1,5,"carrot"],["a",73,29,-190,24,-1,5,"ears"],["b",4,292,-203,48],["s",39,143,-85,0,100,[["p",3,1,0,0,"etklxuzsRNQQgcqe8h1j1i4k5k4kxixiwgwgZcMeLeGgGgJiJiIiJgKgJf3g4h3gnkiigkbiOgNgQeQecdUTbefbic4Z6c6c5b1h1gtjmkklhygyVqUjDgCgcX"]]]],"v":3}'::jsonb))
update public.papa_snow_past x set work=l.work from kept_look l where x.person_id=l.person_id and x.saved_at=l.saved_at and x.work is null;

-- 雪人被砸光的那一刻（work 已經空了、完整的樣子剛留好）：收成一版，這一格空出來給下一個雪人用。
-- 砸的人在同一次動作裡剛記下時間（papa_snow_hit 先鎖住這個雪人才記），所以最後動手的就是他。
create or replace function public.papa_snow_keep_past() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 insert into papa_snow_past(person_id,work,words,gone_at,by_id,saved_at,hits) values(new.id,new.whole,new.words,clock_timestamp(),(select h.from_id from papa_snow_hits h where h.to_id=new.id order by h.last_at desc limit 1),new.saved_at,new.hits);
 new.whole=null;new.gone_at=clock_timestamp();
 return new;
end $$;
drop trigger if exists papa_snow_keep_past_t on public.papa_snow_people;
create trigger papa_snow_keep_past_t before update of whole on public.papa_snow_people for each row
 when (new.work is null and new.whole is not null) execute function public.papa_snow_keep_past();

-- 名片多給 gone＝被砸光了還沒重新堆、past＝被砸光幾次。
create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'toward',papa_snow_toward(p.work,p.toward),'was',p.whole is not null,'lost_n',p.lost_n,'lost_kg',p.lost_kg,'at',p.saved_at,'me',p.id=viewer,'save',case when p.id=viewer then p.last_save end,
  'gone',p.work is null and p.gone_at is not null,'past',(select count(*) from papa_snow_past x where x.person_id=p.id and not x.hidden),
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p where p.id=target
$$;

-- 主播的主頁：被砸光了也照樣有他。
create or replace function public.papa_snow_home(requested_space text,actor jsonb,requested_streamer text) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;host jsonb;mine jsonb;
begin
 viewer=papa_snow_seen(requested_space,actor);
 if coalesce(requested_streamer,'')<>'' then
  select papa_snow_card(p.id,viewer,n.name,n.slug) into host from papa_snow_people p join papa_snow_names(requested_space) n on n.person_id=p.id
  where p.space_id=requested_space and p.kind='streamer' and p.owner_id=requested_streamer and (p.work is not null or p.gone_at is not null);
 end if;
 if viewer is not null then mine=papa_snow_card(viewer,viewer);end if;
 return jsonb_build_object('host',host,'me',mine);
end $$;

-- 看全部：被砸光的留在原本的位置。
create or replace function public.papa_snow_all(requested_space text,actor jsonb,requested_page integer,focus bigint) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;total integer;pages integer;page integer;at bigint;rows jsonb;size constant integer:=20;
begin
 viewer=papa_snow_seen(requested_space,actor);
 with line as (
  select n.person_id,n.name,n.slug,row_number() over(order by (n.person_id is distinct from viewer),(n.kind='player'),n.room_no,p.saved_at desc,p.id) place
  from papa_snow_names(requested_space) n join papa_snow_people p on p.id=n.person_id where p.work is not null or p.gone_at is not null
 ),info as (select count(*)::int c,max(place) filter (where person_id=focus) f from line)
 select c,f into total,at from info;
 pages=greatest(1,ceil(total/size::numeric)::int);page=least(pages,greatest(1,coalesce(case when at is not null then ceil(at/size::numeric)::int end,requested_page,1)));
 with line as (
  select n.person_id,n.name,n.slug,row_number() over(order by (n.person_id is distinct from viewer),(n.kind='player'),n.room_no,p.saved_at desc,p.id) place
  from papa_snow_names(requested_space) n join papa_snow_people p on p.id=n.person_id where p.work is not null or p.gone_at is not null
 )
 select coalesce(jsonb_agg(papa_snow_card(line.person_id,viewer,line.name,line.slug) order by line.place),'[]'::jsonb) into rows
 from line where line.place>(page-1)*size and line.place<=page*size;
 return jsonb_build_object('rows',rows,'total',total,'page',page,'pages',pages);
end $$;

-- 攻擊最多：一共砸了別人幾下（大顆的一次算好幾下）；gone＝砸到不見的有誰、幾次，最近的在前。
create or replace function public.papa_snow_rank_hits(requested_space text,viewer bigint,requested_page integer) returns jsonb
language sql stable security definer set search_path=public as $$
 with names as materialized(select * from papa_snow_names(requested_space)),
 line as materialized(
  select n.person_id,n.kind,n.name,p.words,p.work is not null or p.gone_at is not null has_spot,t.score,t.last_at
  from (select h.from_id,sum(h.n)::int score,max(h.last_at) last_at from papa_snow_hits h group by 1) t join names n on n.person_id=t.from_id join papa_snow_people p on p.id=t.from_id
 ),ranked as materialized(select line.*,row_number() over(order by score desc,last_at,person_id) place from line),
 info as (select count(*)::int total,greatest(1,ceil(count(*)/10::numeric)::int) pages from ranked),
 spot as (select total,pages,least(pages,greatest(1,requested_page)) page from info),
 kills as (select x.by_id,x.person_id,count(*)::int n,max(x.gone_at) at from papa_snow_past x group by 1,2),
 mine as (select r.place,r.score,(select jsonb_build_object('name',u.name,'score',u.score) from ranked u where u.place=r.place-1) above from ranked r where r.person_id=viewer)
 select jsonb_build_object('total',spot.total,'pages',spot.pages,'page',spot.page,
  'rows',coalesce((select jsonb_agg(jsonb_build_object('place',r.place,'id',r.person_id,'kind',r.kind,'name',r.name,'words',r.words,'score',r.score,'show',r.has_spot,'me',r.person_id is not distinct from viewer,
    'gone',coalesce((select jsonb_agg(jsonb_build_object('name',n.name,'n',k.n) order by k.at desc) from kills k join names n on n.person_id=k.person_id where k.by_id=r.person_id),'[]'::jsonb)) order by r.place)
   from ranked r where r.place>(spot.page-1)*10 and r.place<=spot.page*10),'[]'::jsonb),
  'mine',(select jsonb_build_object('place',mine.place,'score',mine.score,'above',mine.above) from mine)) from spot
$$;

-- 堆最多、最多讚：分數沒變，只是被砸光的也點得進去看。
create or replace function public.papa_snow_rank(requested_space text,actor jsonb,board text,requested_page integer) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;answer jsonb;size constant integer:=10;
begin
 if board is null or board not in ('made','likes') then raise exception 'SNOW_INPUT_INVALID';end if;
 viewer=papa_snow_seen(requested_space,actor);
 if board='made' and requested_page>50000 then return papa_snow_rank_hits(requested_space,viewer,requested_page-50000);end if;
 with line as materialized(
  select n.person_id,n.kind,n.name,p.words,p.made,p.kg,p.likes,p.work is not null or p.gone_at is not null has_spot,p.work is null and p.gone_at is not null gone,case when board='made' then p.made*100+p.kg else p.likes end score,p.saved_at
  from papa_snow_names(requested_space) n join papa_snow_people p on p.id=n.person_id
 ),ranked as materialized(
  select line.*,row_number() over(order by score desc,saved_at nulls last,person_id) place from line where score>0
 ),info as (select count(*)::int total,greatest(1,ceil(count(*)/size::numeric)::int) pages from ranked),
 spot as (select total,pages,least(pages,greatest(1,coalesce(requested_page,1))) page from info),
 mine as (select r.place,r.score,(select jsonb_build_object('name',u.name,'score',u.score) from ranked u where u.place=r.place-1) above from ranked r where r.person_id=viewer)
 select jsonb_build_object('total',spot.total,'pages',spot.pages,'page',spot.page,
  'rows',coalesce((select jsonb_agg(jsonb_build_object('place',r.place,'id',r.person_id,'kind',r.kind,'name',r.name,'words',r.words,'made',r.made,'kg',r.kg,'likes',r.likes,'score',r.score,'show',r.has_spot,'gone',r.gone,'me',r.person_id is not distinct from viewer) order by r.place)
   from ranked r where r.place>(spot.page-1)*size and r.place<=spot.page*size),'[]'::jsonb),
  'mine',(select jsonb_build_object('place',mine.place,'score',mine.score,'above',mine.above) from mine)) into answer from spot;
 return answer;
end $$;

-- 誰砸的：第 100000 頁放總覽（站著的那個被砸過就給它完整的樣子、有哪幾版、沒有站著被砸過的就順便給最近一版），90001 起是第 1 版起，其他頁都沒變。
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

-- 總裁拿掉作品：站著的拿掉；已經空的就不顯示這個人，以前的樣子也藏起來。
create or replace function public.papa_snow_take_down(requested_space text,actor jsonb,target bigint) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if actor->>'role' is distinct from 'super_admin' then raise exception 'SNOW_FORBIDDEN';end if;
 perform papa_snow_key(requested_space,actor);
 update papa_snow_past x set hidden=true from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is null and x.person_id=p.id and not x.hidden;
 update papa_snow_people p set work=null,whole=null,gone_at=null,words='',work_no=p.work_no+1 where p.id=target and p.space_id=requested_space;
 if not found then raise exception 'SNOW_PERSON_MISSING';end if;
 return jsonb_build_object('id',target,'gone',true);
end $$;

revoke all on function public.papa_snow_keep_past(),public.papa_snow_rank_hits(text,bigint,integer) from public,anon,authenticated;
grant execute on function public.papa_snow_rank_hits(text,bigint,integer) to service_role;
