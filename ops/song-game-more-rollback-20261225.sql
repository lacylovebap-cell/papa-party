-- 退回 12.25-GAME.2（只有三種玩法）。先把前端和 party-api 退回 12.25-GAME.2，再跑這份。
-- 小魚和已經玩完的回合都留著；遊戲資料表 papa_catalog_game_facts 可以留，真的要拆才跑最後一行。
begin;
create or replace function public.papa_game_rooms(requested_space text) returns table(streamer_id text,slug text,name text,status text,room_no bigint,songs bigint)
language sql stable security definer set search_path=public as $$
 with rooms as (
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

create or replace function public.papa_game_round_start(requested_space text,actor jsonb,game text,mode text default '',target text default '')
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;player text;rid uuid;picked jsonb;rooms jsonb;questions jsonb;n int;in_count int;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';player=who->>'player';
 mode=coalesce(mode,'');target=coalesce(target,'');
 if game is null or game not in ('sneak','who','image') or mode not in ('','easy','hard') or length(target)>80
  or game='who' and mode='' or game<>'who' and mode<>'' or game='who' and target<>'' or game='sneak' and target=''
 then raise exception 'GAME_INPUT_INVALID';end if;
 if game='sneak' and kind<>'player' then raise exception 'GAME_PLAYER_ONLY';end if;
 if target<>'' and not exists(select 1 from papa_game_rooms(requested_space) r where r.streamer_id=target)
 then raise exception 'GAME_ROOM_INVALID';end if;
 if (select count(*) from papa_game_rounds r where r.account_id=subject and r.space_id=requested_space and r.owner_kind=kind
  and r.created_at>now()-interval '1 day')>=200 then raise exception 'GAME_ROUND_LIMIT';end if;

 select coalesce(jsonb_agg(jsonb_build_object('id',r.streamer_id,'slug',r.slug,'name',r.name,'status',r.status) order by r.room_no),'[]'::jsonb)
  into rooms from papa_game_rooms(requested_space) r;

 -- picked：[{tk,ak}] 依出題順序。
 if game='sneak' then
  select least(7,greatest(3,count(*) filter (where random()<0.5)))::int into in_count from generate_series(1,10);
  with pool as materialized(select * from papa_game_pool(requested_space)),
  songs as (select title_key,artist_key,bool_or(streamer_id=target) mine from pool group by title_key,artist_key),
  has as (select distinct title_key from pool where streamer_id=target),
  inside as (select title_key,artist_key from songs where mine order by random() limit in_count),
  outside as (select title_key,artist_key from songs where not mine and not exists(select 1 from has where has.title_key=songs.title_key)
   order by random() limit 10-in_count)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked
  from (select * from inside union all select * from outside) x;
 elsif game='who' then
  with pool as materialized(select * from papa_game_pool(requested_space)),
  songs as (select title_key,artist_key,count(*) owners,min(streamer_id) solo from pool group by title_key,artist_key),
  titles as (select title_key,count(distinct streamer_id) owners from pool group by title_key),
  fit as (select songs.title_key,songs.artist_key,songs.solo from songs join titles using(title_key)
   where titles.owners=songs.owners and case when mode='easy' then songs.owners=1 else songs.owners between 2 and 4 end),
  sized as (select solo,count(*) size from fit group by solo),
  -- 簡單模式：每位主播被抽到的機會一樣，不讓歌最多的人一直出現。
  ranked as (select fit.title_key,fit.artist_key,
    case when mode='easy' then -ln(random()+1e-12)*sized.size else random() end weight
   from fit left join sized on sized.solo=fit.solo),
  chosen as (select title_key,artist_key from ranked order by weight limit 10)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked from chosen;
 else
  with pool as materialized(select * from papa_game_pool(requested_space)),
  clued as (
   select p.title_key,p.artist_key,bool_or(target='' or p.streamer_id=target) wanted
   from pool p join papa_catalog_moods m on m.variant_id=p.variant_id
   where m.caution='' and (select count(*) from unnest(m.images) w
     where not (length(p.title_key)>=2 and (strpos(papa_game_clean(w),p.title_key)>0
       or length(papa_game_clean(w))>=2 and strpos(p.title_key,papa_game_clean(w))>0)))>=3
   group by p.title_key,p.artist_key
  ),chosen as (select title_key,artist_key from clued where wanted order by random() limit 10)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked from chosen;
 end if;
 n=coalesce(jsonb_array_length(picked),0);
 if n<1 then raise exception 'GAME_NOT_ENOUGH_SONGS';end if;

 with pool as materialized(select * from papa_game_pool(requested_space)),
 ask as (select (ordinality)::int seat,value->>'tk' title_key,value->>'ak' artist_key from jsonb_array_elements(picked) with ordinality),
 favs as (select f.streamer_id,f.song_id from papa_song_favorites f
  where kind='player' and f.account_id=subject and f.space_id=requested_space and f.player_id=player and f.is_favorite),
 -- 意象題的圖卡與干擾選項
 clue as (
  select ask.seat,picks.title,picks.artist,picks.tempo,picks.images,picks.moods
  from ask cross join lateral (
   select p.title,p.artist,m.tempo,
    array(select w from unnest(m.images) w where not (length(p.title_key)>=2 and (strpos(papa_game_clean(w),p.title_key)>0
       or length(papa_game_clean(w))>=2 and strpos(p.title_key,papa_game_clean(w))>0)) limit 4) images,
    coalesce((select jsonb_agg(e.key order by e.value desc,e.key) from jsonb_each_text(m.moods) e where e.value ~ '^[0-9]+$' and e.value::int>=3),'[]'::jsonb) moods
   from pool p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   where p.title_key=ask.title_key and p.artist_key=ask.artist_key and (target='' or p.streamer_id=target)
    and (select count(*) from unnest(m.images) w where not (length(p.title_key)>=2 and (strpos(papa_game_clean(w),p.title_key)>0
       or length(papa_game_clean(w))>=2 and strpos(p.title_key,papa_game_clean(w))>0)))>=3
   order by p.room_no limit 1) picks
  where game='image'
 ),
 decoy_pool as (
  select distinct on (p.title_key) p.title_key,p.title,m.tempo from pool p join papa_catalog_moods m on m.variant_id=p.variant_id
  where game='image' and m.caution='' and (target='' or p.streamer_id=target)
  order by p.title_key,p.room_no
 ),
 options as (
  select seat,jsonb_agg(title order by shuffle) opts,(array_agg(is_answer order by shuffle)) marks
  from (
   select clue.seat,x.title,x.answer::int is_answer,random() shuffle from clue
   join ask using(seat) cross join lateral (
    select clue.title,true answer
    union all
    select d.title,false from (select d.title from decoy_pool d where d.title_key<>ask.title_key order by (d.tempo<>clue.tempo),random() limit 3) d
   ) x
  ) y group by seat
 ),
 built as (
  select ask.seat,jsonb_build_object(
    't',coalesce(clue.title,first.title),'a',coalesce(clue.artist,first.artist),
    'own',owners.list,
    'in',case when game='sneak' then exists(select 1 from pool p where p.title_key=ask.title_key and p.artist_key=ask.artist_key and p.streamer_id=target) end,
    'img',to_jsonb(clue.images),'moods',clue.moods,'tempo',clue.tempo,
    'opts',options.opts,'key',array_position(options.marks,1)-1) q
  from ask
  cross join lateral (select p.title,p.artist from pool p where p.title_key=ask.title_key and p.artist_key=ask.artist_key order by p.room_no limit 1) first
  cross join lateral (
   select jsonb_agg(jsonb_build_object('r',p.streamer_id,'id',p.song_id,'t',p.title,'a',p.artist,'c',p.cost,'m',p.short_mode,
     'p',case when p.cost=0.5 then coalesce((select jsonb_agg(jsonb_build_object('id',o.song_id,'t',o.title,'a',o.artist) order by pair.ordinality)
        from jsonb_array_elements_text(p.pair_ids) with ordinality pair
        join pool o on o.streamer_id=p.streamer_id and o.song_id=pair.value),'[]'::jsonb) else '[]'::jsonb end,
     'f',exists(select 1 from favs where favs.streamer_id=p.streamer_id and favs.song_id=p.song_id)) order by p.room_no) list
   from pool p where p.title_key=ask.title_key and p.artist_key=ask.artist_key) owners
  left join clue on clue.seat=ask.seat
  left join options on options.seat=ask.seat
 )
 select jsonb_agg(jsonb_strip_nulls(q) order by seat) into questions from built;

 n=coalesce(jsonb_array_length(questions),0);
 if n<1 then raise exception 'GAME_NOT_ENOUGH_SONGS';end if;
 insert into papa_game_rounds(space_id,owner_kind,account_id,streamer_id,game,mode,questions,max_score)
  values(requested_space,kind,subject,who->>'streamer',game,mode,n,n*10+greatest(n-2,0)*5) returning id into rid;
 return jsonb_build_object('round',rid,'game',game,'mode',mode,'target',target,'rooms',rooms,'questions',questions,
  'wallet',papa_game_wallet(requested_space,kind,subject));
end $$;

drop function if exists public.papa_game_pick(public.papa_game_song[],text,text);
drop function if exists public.papa_game_clue_words(text[],text);
drop type if exists public.papa_game_song;
alter table public.papa_game_rounds drop constraint if exists papa_game_rounds_game_check;
alter table public.papa_game_rounds add constraint papa_game_rounds_game_check check(game in ('sneak','who','image')) not valid;
revoke all on function public.papa_game_rooms(text),public.papa_game_round_start(text,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.papa_game_rooms(text),public.papa_game_round_start(text,jsonb,text,text,text) to service_role;
commit;
-- drop table public.papa_catalog_game_facts;
