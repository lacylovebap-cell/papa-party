-- 12.25-GAME.3 「歌歌躲貓貓」再加八種玩法：emoji 猜歌、阿碧說、貓掌遮字、打翻字卡、歌名接龍、歌名找東西、哪部戲的歌、誰比較早；
-- 意象猜歌也用上補好的提示詞。只新增一張資料表、一個型別、兩個函式並更新出題；點歌、提歌、存歌、收藏的資料與規則都沒動。

-- 每首歌的遊戲資料（內容另外匯入，不放在公開程式庫）。title_key 是寫資料當時的歌名：歌名改了，跟歌名有關的題目就先不出。
create table public.papa_catalog_game_facts(
 variant_id uuid primary key references public.papa_catalog_variants(id) on delete cascade,
 title_key text not null,
 emoji text not null default '' check(length(emoji)<=40),
 cat_line text not null default '' check(length(cat_line)<=60),
 clues text[] not null default '{}' check(cardinality(clues)<=8),
 hint text not null default '' check(length(hint)<=40),
 level smallint not null default 2 check(level between 1 and 3),
 year smallint check(year between 1900 and 2100),
 tags text[] not null default '{}',
 maybe_tags text[] not null default '{}',
 masks text[] not null default '{}',
 head text not null default '',
 tail text not null default '',
 work_kind text not null default '',
 work_name text not null default '',
 work_use text not null default '',
 decoys uuid[] not null default '{}',
 updated_at timestamptz not null default now()
);
comment on table public.papa_catalog_game_facts is '猜歌小遊戲用的資料。clues＝補的提示詞；year＝只放核對過的年份；masks＝貓掌遮第幾個字；head/tail＝頭尾注音（不含聲調）；decoys＝合適的錯答案';
alter table public.papa_catalog_game_facts enable row level security;
revoke all on public.papa_catalog_game_facts from public,anon,authenticated;
grant select,insert,update,delete on public.papa_catalog_game_facts to service_role;

alter table public.papa_game_rounds drop constraint papa_game_rounds_game_check;
alter table public.papa_game_rounds add constraint papa_game_rounds_game_check
 check(game in ('sneak','who','image','emoji','cat','mask','cards','chain','find','work','year'));

-- 一回合只讀一次歌本，之後都用這份。
create type public.papa_game_song as(
 streamer_id text,room_no bigint,song_id text,title text,artist text,title_key text,artist_key text,
 variant_id uuid,cost numeric,short_mode text,pair_ids jsonb);

-- 內容和原本一樣，只是先把主播名單算好（原本每首歌都重算一次設定，約 0.2 秒）。
create or replace function public.papa_game_rooms(requested_space text) returns table(streamer_id text,slug text,name text,status text,room_no bigint,songs bigint)
language sql stable security definer set search_path=public as $$
 with rooms as materialized(
  select scope.streamer_id,coalesce(room.value->>'slug',scope.streamer_id) slug,
   coalesce(room.value->>'display_name',scope.streamer_id) name,
   case coalesce(settings.value->>'status','空閒中') when '空閒中' then 'idle' when '準備中' then 'preparing'
    when '忙碌中' then 'busy' else 'paused' end status,room.ordinality room_no
  from papa_v2_entities meta
  cross join lateral jsonb_array_elements(coalesce(meta.data->'streamers','[]'::jsonb)) with ordinality room
  join papa_space_streamers scope on scope.streamer_id=room.value->>'id' and scope.space_id=requested_space
  left join papa_v2_entities legacy on legacy.kind='settings' and legacy.id='1'
  cross join lateral (select coalesce(meta.data->'streamerSettings'->scope.streamer_id,
   case when requested_space='space-001' and scope.streamer_id='papa' then legacy.data end,'{}'::jsonb) value) settings
  where meta.kind='meta' and meta.id='1' and coalesce((room.value->>'active')::boolean,true)
 )
 select rooms.streamer_id,rooms.slug,rooms.name,rooms.status,rooms.room_no,count(song.id)
 from rooms join papa_v2_entities song on song.kind='songs' and song.space_id=requested_space and song.data->>'streamer_id'=rooms.streamer_id
  and not coalesce((song.data->>'hidden')::boolean,false) and not coalesce((song.data->>'deleted')::boolean,false)
  and song.data->'active' is distinct from 'false'::jsonb and song.data->'available' is distinct from 'false'::jsonb
  and song.data->'disabled' is distinct from 'true'::jsonb
 group by rooms.streamer_id,rooms.slug,rooms.name,rooms.status,rooms.room_no
 having count(song.id)>=10
$$;

-- 可以拿來提示的詞：跟歌名重複的拿掉（一個字的歌名也算）、重複的只留一個，順序不變。
create function public.papa_game_clue_words(words text[],title_key text) returns text[]
language sql immutable set search_path=public as $$
 select coalesce(array_agg(w order by n),'{}') from (
  select w,min(n) n from unnest(words) with ordinality x(w,n)
  where papa_game_clean(w)<>'' and strpos(papa_game_clean(w),title_key)=0
   and not (length(papa_game_clean(w))>=2 and strpos(title_key,papa_game_clean(w))>0)
  group by w) y
$$;

-- 意象猜歌＋八種新玩法的題目。回傳 [{tk,ak,x:題目內容,o:另一首歌}]，誰會唱由 papa_game_round_start 補上。
-- 有提醒的歌（caution）不出題；大家都會的歌比較常出現（難度 1、2、3 的機會是 3：2：1），先簡單再難。
create function public.papa_game_pick(pool public.papa_game_song[],game text,target text) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare picked jsonb;
begin
 if game in ('image','emoji','cat','mask','cards') then
  with songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,p.variant_id,m.tempo,m.moods,
    m.images||coalesce(f.clues,'{}') words,btrim(regexp_replace(normalize(p.title,NFKC),'[(\[【].*$','')) base,
    coalesce(f.level,2) level,coalesce(f.decoys,'{}') decoys,
    case when f.title_key=p.title_key then f.emoji else '' end emoji,
    case when f.title_key=p.title_key and m.status<>'partial' then f.cat_line else '' end say,
    case when f.title_key=p.title_key then f.hint else '' end hint,
    case when f.title_key=p.title_key then f.masks else '{}' end masks
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   left join papa_catalog_game_facts f on f.variant_id=p.variant_id
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),sampled as (
   select songs.*,-ln(random()+1e-12)/(4-level) luck from songs where case game
     when 'image' then cardinality(words)>=3 when 'emoji' then emoji<>'' when 'cat' then say<>'' when 'mask' then cardinality(masks)>0
     else base ~ '^[一-鿿]{3,8}$' and (select count(distinct c) from regexp_split_to_table(base,'') c)>=3 end
   order by luck limit case game when 'image' then 60 when 'cards' then 14 else 10 end
  ),ready as materialized(
   select sampled.*,case when game='image' then papa_game_clue_words(words,title_key) else '{}'::text[] end clues from sampled
  ),chosen as materialized(
   select r.*,(row_number() over(order by r.level,random()))::int seat
   from (select * from ready where case game when 'image' then cardinality(clues)>=3
      -- 同樣的字換個順序也是一首歌（聽說你／聽你說）就不拿來排字卡，免得排對了還算錯。
      when 'cards' then not exists(select 1 from songs o where o.title_key<>ready.title_key and length(o.base)=length(ready.base)
       and translate(o.base,ready.base,'')='' and translate(ready.base,o.base,'')='') else true end
     order by luck limit 10) r
  ),wrong as (
   select c.seat,o.title from chosen c cross join lateral (
    select s.title from songs s
    where game in ('image','emoji','cat') and s.title_key<>c.title_key
     and strpos(s.title_key,c.title_key)=0 and strpos(c.title_key,s.title_key)=0 and (s.emoji='' or s.emoji<>c.emoji)
    order by (s.words&&c.words),case when s.variant_id=any(c.decoys) then 0 when s.tempo=c.tempo then 1 else 2 end,random() limit 3) o
  ),options as (
   select seat,jsonb_agg(title order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,title,true answer,random() shuffle from chosen union all select seat,title,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(
    jsonb_build_object('t',c.title,'a',c.artist,'say',nullif(c.say,''))||case game
     when 'image' then jsonb_build_object('img',to_jsonb(c.clues[1:4]),'tempo',c.tempo,'moods',coalesce((select jsonb_agg(e.key order by e.value desc,e.key)
       from jsonb_each_text(c.moods) e where e.value ~ '^[0-9]+$' and e.value::int>=3),'[]'::jsonb))
     when 'emoji' then jsonb_build_object('em',c.emoji)
     when 'cat' then jsonb_build_object('hint',nullif(c.hint,''))
     when 'mask' then jsonb_build_object('b',c.base,'mk',c.masks[1+floor(random()*cardinality(c.masks))::int])
     else jsonb_build_object('b',c.base) end
    ||case when game in ('image','emoji','cat') then jsonb_build_object('opts',o.opts,'key',o.key) else '{}'::jsonb end)) order by c.seat)
   into picked from chosen c join options o using(seat) where game in ('mask','cards') or jsonb_array_length(o.opts)>=2;

 elsif game='chain' then
  -- 接龍：這題的答案就是下一題的題目；真的接不下去就換一首重新開始。
  with recursive songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,f.head,f.tail,f.level,
    case when m.status<>'partial' then f.cat_line else '' end say,btrim(regexp_replace(normalize(p.title,NFKC),'[(\[【].*$','')) base
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key and f.head<>'' and f.tail<>''
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),heads as (select head,count(*) n from songs group by head
  ),nodes as materialized(
   select songs.*,coalesce(heads.n,0)-(songs.head=songs.tail)::int nexts from songs left join heads on heads.head=songs.tail
  ),walk as (
   (select 0 n,nodes.*,false linked,array[title_key] used from nodes where nexts>0 order by -ln(random()+1e-12)/(4-level) limit 1)
   union all
   select w.n+1,s.*,s.head=w.tail,w.used||s.title_key from walk w cross join lateral (
    select * from nodes where not title_key=any(w.used) order by (head=w.tail) desc,(nexts>0) desc,-ln(random()+1e-12)/(4-level) limit 1) s
   where w.n<24
  ),steps as (
   select walk.*,lag(title) over by_n before_title,lag(artist) over by_n before_artist,lag(base) over by_n before_base,
    lag(tail) over by_n before_tail,lag(title_key) over by_n before_key from walk window by_n as (order by n)
  ),chosen as materialized(
   select l.*,(row_number() over(order by l.n))::int seat from (select * from steps where linked order by n limit 10) l
  ),wrong as (
   select c.seat,o.title from chosen c cross join lateral (
    select s.title from nodes s where s.title_key not in (c.title_key,c.before_key) and s.head<>c.before_tail and left(s.base,1)<>right(c.before_base,1)
    order by -ln(random()+1e-12)/(4-s.level) limit 3) o
  ),options as (
   select seat,jsonb_agg(title order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,title,true answer,random() shuffle from chosen union all select seat,title,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(jsonb_build_object(
    't',c.title,'a',c.artist,'say',nullif(c.say,''),'opts',o.opts,'key',o.key,
    'from',jsonb_build_object('t',c.before_title,'a',c.before_artist,'b',c.before_base)))) order by c.seat)
   into picked from chosen c join options o using(seat) where jsonb_array_length(o.opts)>=2;

 elsif game='find' then
  with songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,f.tags,f.maybe_tags,f.level,length(p.title_key) len,
    case when m.status<>'partial' then f.cat_line else '' end say
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),tagged as (
   select songs.*,tag,row_number() over(partition by tag order by -ln(random()+1e-12)/(4-level)) turn from songs cross join unnest(tags) tag
  ),once as (select distinct on (title_key) * from tagged order by title_key,turn,random()
  ),chosen as materialized(
   select o.*,(row_number() over(order by o.level,random()))::int seat from (select * from once order by turn,random() limit 10) o
  ),wrong as (
   select c.seat,o.title from chosen c cross join lateral (
    select s.title from songs s where s.title_key<>c.title_key and not c.tag=any(s.tags||s.maybe_tags)
    order by abs(s.len-c.len)>2,-ln(random()+1e-12)/(4-s.level) limit 3) o
  ),options as (
   select seat,jsonb_agg(title order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,title,true answer,random() shuffle from chosen union all select seat,title,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(jsonb_build_object(
    't',c.title,'a',c.artist,'say',nullif(c.say,''),'tag',c.tag,'opts',o.opts,'key',o.key))) order by c.seat)
   into picked from chosen c join options o using(seat) where jsonb_array_length(o.opts)>=2;

 elsif game='work' then
  with songs as materialized(
   select distinct on (f.work_name) p.title_key,p.artist_key,p.title,p.artist,f.work_kind,f.work_name,f.work_use,f.level,
    case when m.status<>'partial' then f.cat_line else '' end say
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key and f.work_name<>''
   where target='' or p.streamer_id=target
   order by f.work_name,random()
  ),works as materialized(select distinct work_name,work_kind from papa_catalog_game_facts where work_name<>''
  ),chosen as materialized(
   select s.*,(row_number() over(order by s.level,random()))::int seat from (select * from songs order by -ln(random()+1e-12)/(4-level) limit 10) s
  ),wrong as (
   select c.seat,o.work_name from chosen c cross join lateral (
    select w.work_name from works w where w.work_name<>c.work_name order by w.work_kind<>c.work_kind,random() limit 3) o
  ),options as (
   select seat,jsonb_agg('《'||work_name||'》' order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,work_name,true answer,random() shuffle from chosen union all select seat,work_name,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(jsonb_build_object(
    't',c.title,'a',c.artist,'say',nullif(c.say,''),'work',jsonb_build_object('n',c.work_name,'k',c.work_kind,'u',c.work_use),'opts',o.opts,'key',o.key))) order by c.seat)
   into picked from chosen c join options o using(seat) where jsonb_array_length(o.opts)>=2;

 elsif game='year' then
  -- 兩首至少差三年；答案是比較早的那首，另一首也帶「誰會唱」。
  with songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,f.year,f.level,
    case when m.status<>'partial' then f.cat_line else '' end say
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key and f.year is not null
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),firsts as materialized(
   select s.*,(row_number() over(order by s.level,random()))::int seat from (select * from songs order by -ln(random()+1e-12)/(4-level) limit 10) s
  ),pairs as materialized(
   select f.seat,case when f.year<s.year then to_jsonb(f) else to_jsonb(s) end a,case when f.year<s.year then to_jsonb(s) else to_jsonb(f) end b,random()<0.5 flip
   from firsts f cross join lateral (
    select * from songs s where abs(s.year-f.year)>=3 and strpos(s.title_key,f.title_key)=0 and strpos(f.title_key,s.title_key)=0
    order by -ln(random()+1e-12)/(4-s.level) limit 1) s
  )
  select jsonb_agg(jsonb_build_object('tk',a->>'title_key','ak',a->>'artist_key','o',jsonb_build_object('tk',b->>'title_key','ak',b->>'artist_key'),
    'x',jsonb_strip_nulls(jsonb_build_object('t',a->>'title','a',a->>'artist','say',nullif(a->>'say',''),'key',flip::int,
     'opts',case when flip then jsonb_build_array(b->'title',a->'title') else jsonb_build_array(a->'title',b->'title') end,
     'by',case when flip then jsonb_build_array(b->'artist',a->'artist') else jsonb_build_array(a->'artist',b->'artist') end,
     'yrs',case when flip then jsonb_build_array(b->'year',a->'year') else jsonb_build_array(a->'year',b->'year') end))) order by seat)
   into picked from pairs;
 end if;
 return picked;
end $$;

-- 出一回合。最多 10 題；回傳題目、答案、誰會唱（玩家多帶愛聽狀態）。
create or replace function public.papa_game_round_start(requested_space text,actor jsonb,game text,mode text default '',target text default '')
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;player text;rid uuid;picked jsonb;rooms jsonb;questions jsonb;n int;in_count int;pool papa_game_song[];
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';player=who->>'player';
 mode=coalesce(mode,'');target=coalesce(target,'');
 if game is null or game not in ('sneak','who','image','emoji','cat','mask','cards','chain','find','work','year') or mode not in ('','easy','hard') or length(target)>80
  or game='who' and mode='' or game<>'who' and mode<>'' or game='who' and target<>'' or game='sneak' and target=''
 then raise exception 'GAME_INPUT_INVALID';end if;
 if game='sneak' and kind<>'player' then raise exception 'GAME_PLAYER_ONLY';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.streamer_id,'slug',r.slug,'name',r.name,'status',r.status) order by r.room_no),'[]'::jsonb)
  into rooms from papa_game_rooms(requested_space) r;
 if target<>'' and not exists(select 1 from jsonb_array_elements(rooms) r where r->>'id'=target)
 then raise exception 'GAME_ROOM_INVALID';end if;
 if (select count(*) from papa_game_rounds r where r.account_id=subject and r.space_id=requested_space and r.owner_kind=kind
  and r.created_at>now()-interval '1 day')>=200 then raise exception 'GAME_ROUND_LIMIT';end if;
 select array_agg(row(p.streamer_id,p.room_no,p.song_id,p.title,p.artist,p.title_key,p.artist_key,p.variant_id,p.cost,p.short_mode,p.pair_ids)::papa_game_song)
  into pool from papa_game_pool(requested_space) p;

 -- picked：[{tk,ak,x,o}] 依出題順序。
 if game='sneak' then
  select least(7,greatest(3,count(*) filter (where random()<0.5)))::int into in_count from generate_series(1,10);
  with songs as materialized(select title_key,artist_key,bool_or(streamer_id=target) mine from unnest(pool) group by title_key,artist_key),
  has as (select distinct title_key from unnest(pool) where streamer_id=target),
  inside as (select title_key,artist_key from songs where mine order by random() limit in_count),
  outside as (select title_key,artist_key from songs where not mine and not exists(select 1 from has where has.title_key=songs.title_key)
   order by random() limit 10-in_count)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked
  from (select * from inside union all select * from outside) x;
 elsif game='who' then
  with songs as materialized(select title_key,artist_key,count(*) owners,min(streamer_id) solo from unnest(pool) group by title_key,artist_key),
  titles as (select title_key,count(distinct streamer_id) owners from unnest(pool) group by title_key),
  fit as (select songs.title_key,songs.artist_key,songs.solo from songs join titles using(title_key)
   where titles.owners=songs.owners and case when mode='easy' then songs.owners=1 else songs.owners between 2 and 4 end),
  sized as (select solo,count(*) size from fit group by solo),
  -- 簡單模式：每位主播被抽到的機會一樣，不讓歌最多的人一直出現。
  ranked as (select fit.title_key,fit.artist_key,
    case when mode='easy' then -ln(random()+1e-12)*sized.size else random() end weight
   from fit left join sized on sized.solo=fit.solo),
  chosen as (select title_key,artist_key from ranked order by weight limit 10)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked from chosen;
 else picked=papa_game_pick(pool,game,target);
 end if;
 if coalesce(jsonb_array_length(picked),0)<1 then raise exception 'GAME_NOT_ENOUGH_SONGS';end if;

 with ask as (
  select ordinality::int seat,value->>'tk' tk,value->>'ak' ak,coalesce(value->'x','{}'::jsonb) x,value->'o' o from jsonb_array_elements(picked) with ordinality
 ),favs as (select f.streamer_id,f.song_id from papa_song_favorites f
  where kind='player' and f.account_id=subject and f.space_id=requested_space and f.player_id=player and f.is_favorite
 ),need as (select tk,ak from ask union select o->>'tk',o->>'ak' from ask where o is not null
 ),owned as (
  select need.tk,need.ak,(array_agg(p.title order by p.room_no))[1] title,(array_agg(p.artist order by p.room_no))[1] artist,array_agg(p.streamer_id) ids,
   jsonb_agg(jsonb_build_object('r',p.streamer_id,'id',p.song_id,'t',p.title,'a',p.artist,'c',p.cost,'m',p.short_mode,
     'p',case when p.cost=0.5 then coalesce((select jsonb_agg(jsonb_build_object('id',o.song_id,'t',o.title,'a',o.artist) order by pair.ordinality)
        from jsonb_array_elements_text(p.pair_ids) with ordinality pair
        join unnest(pool) o on o.streamer_id=p.streamer_id and o.song_id=pair.value),'[]'::jsonb) else '[]'::jsonb end,
     'f',exists(select 1 from favs where favs.streamer_id=p.streamer_id and favs.song_id=p.song_id)) order by p.room_no) list
  from need join unnest(pool) p on p.title_key=need.tk and p.artist_key=need.ak group by need.tk,need.ak
 )
 select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('t',mine.title,'a',mine.artist,'own',mine.list,'in',case when game='sneak' then target=any(mine.ids) end)||ask.x
   ||case when other.tk is null then '{}'::jsonb else jsonb_build_object('other',jsonb_build_object('t',other.title,'a',other.artist,'own',other.list)) end) order by ask.seat)
  into questions from ask join owned mine on mine.tk=ask.tk and mine.ak=ask.ak left join owned other on other.tk=ask.o->>'tk' and other.ak=ask.o->>'ak';

 n=coalesce(jsonb_array_length(questions),0);
 if n<1 then raise exception 'GAME_NOT_ENOUGH_SONGS';end if;
 insert into papa_game_rounds(space_id,owner_kind,account_id,streamer_id,game,mode,questions,max_score)
  values(requested_space,kind,subject,who->>'streamer',game,mode,n,n*10+greatest(n-2,0)*5) returning id into rid;
 return jsonb_build_object('round',rid,'game',game,'mode',mode,'target',target,'rooms',rooms,'questions',questions,
  'wallet',papa_game_wallet(requested_space,kind,subject));
end $$;

revoke all on function public.papa_game_rooms(text),public.papa_game_clue_words(text[],text),public.papa_game_pick(public.papa_game_song[],text,text),
 public.papa_game_round_start(text,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.papa_game_rooms(text),public.papa_game_clue_words(text[],text),public.papa_game_pick(public.papa_game_song[],text,text),
 public.papa_game_round_start(text,jsonb,text,text,text) to service_role;
