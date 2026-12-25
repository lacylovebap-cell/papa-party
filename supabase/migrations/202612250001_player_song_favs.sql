-- 12.25-LOVE.1 主播看「這位玩家愛聽的歌」（靈感：米雪、怕怕）。
-- 1) papa_player_song_favs：主播幫玩家記的最愛歌曲，每位主播各自一份、可以排順序，玩家端讀不到。
-- 2) papa_player_loves：最愛（含點過幾次）＋點過的歌分成「你會唱」「你還不會」＋常點的歌手。
--    點過的歌含同一個廳其他主播那邊唱完的，只回傳歌名、歌手、次數，不回傳是哪位主播。
-- 3) papa_player_elsewhere：玩家自己看「在別的主播收藏過／聽過，這位主播也會唱」的歌。
-- 全部經 party-api（service_role）；加待播選到玩家、或打開「愛聽的歌」時才讀，先給前 10／前 5，按更多才一頁一頁讀。
-- 回滾：ops/player-song-favs-rollback-20261225.sql
begin;

create table if not exists public.papa_player_song_favs(
 space_id text not null check(length(space_id) between 1 and 200),
 streamer_id text not null check(length(streamer_id) between 1 and 200),
 player_id text not null check(length(player_id) between 1 and 128),
 song_id text not null check(length(song_id) between 1 and 128),
 position integer not null default 0,
 created_at timestamptz not null default now(),
 primary key(space_id,streamer_id,player_id,song_id)
);
alter table public.papa_player_song_favs enable row level security;
revoke all on public.papa_player_song_favs from public,anon,authenticated;
grant select,insert,update,delete on public.papa_player_song_favs to service_role;

create or replace function public.papa_player_song_favs_list(p_space text,p_room text,p_player text)
returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('songIds',coalesce(jsonb_agg(f.song_id order by f.position,f.created_at,f.song_id),'[]'::jsonb))
 from public.papa_player_song_favs f
 where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player;
$$;

-- 聲瑪的玩家在 papa_v2_entities（沒有 space_id）；其他廳的玩家在各廳自己的玩家檔。
create or replace function public.papa_player_love_guard(p_space text,p_room text,p_player text)
returns void language plpgsql stable security definer set search_path=public as $$
begin
 if coalesce(p_space,'')='' or coalesce(p_room,'')='' or coalesce(p_player,'')='' or length(p_player)>128 then raise exception 'PLAYER_FAV_INVALID';end if;
 if p_space='space-001' then perform 1 from papa_v2_entities where kind='players' and id=p_player;
 else perform 1 from papa_space_player_profiles where space_id=p_space and player_id=p_player;end if;
 if not found then raise exception 'PLAYER_FAV_PLAYER_INVALID';end if;
end $$;

create or replace function public.papa_player_song_fav_set(p_space text,p_room text,p_player text,p_song text,p_on boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if p_on is null or coalesce(p_song,'')='' or length(p_song)>128 then raise exception 'PLAYER_FAV_INVALID';end if;
 perform papa_player_love_guard(p_space,p_room,p_player);
 -- 同一位玩家同時按好幾次，順序和上限都不會亂。
 perform pg_advisory_xact_lock(hashtextextended('papa_player_song_favs:'||p_space||':'||p_room||':'||p_player,0));
 if p_on then
  perform 1 from papa_v2_entities where kind='songs' and id=p_song and space_id=p_space and data->>'streamer_id'=p_room;
  if not found then raise exception 'PLAYER_FAV_SONG_INVALID';end if;
  if (select count(*) from public.papa_player_song_favs f where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player and f.song_id<>p_song)>=20
   then raise exception 'PLAYER_FAV_LIMIT';end if;
  insert into public.papa_player_song_favs(space_id,streamer_id,player_id,song_id,position)
  select p_space,p_room,p_player,p_song,coalesce(max(f.position),0)+1 from public.papa_player_song_favs f
  where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player
  on conflict do nothing;
 else
  delete from public.papa_player_song_favs f where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player and f.song_id=p_song;
 end if;
 return public.papa_player_song_favs_list(p_space,p_room,p_player);
end $$;

-- 拖曳排序：送來的順序排最前面；別台裝置剛加、這裡還沒看到的歌接在後面，不會弄丟。
create or replace function public.papa_player_song_fav_order(p_space text,p_room text,p_player text,p_songs text[])
returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if p_songs is null or cardinality(p_songs) not between 1 and 20 or (select count(distinct s)<>count(*) or bool_or(s is null or s='' or length(s)>128) from unnest(p_songs) s)
  then raise exception 'PLAYER_FAV_INVALID';end if;
 perform papa_player_love_guard(p_space,p_room,p_player);
 perform pg_advisory_xact_lock(hashtextextended('papa_player_song_favs:'||p_space||':'||p_room||':'||p_player,0));
 with ranked as (
  select f.song_id,row_number() over(order by o.n nulls last,f.position,f.created_at,f.song_id) place
  from public.papa_player_song_favs f left join unnest(p_songs) with ordinality o(song_id,n) on o.song_id=f.song_id
  where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player)
 update public.papa_player_song_favs f set position=ranked.place from ranked
 where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player and f.song_id=ranked.song_id;
 return public.papa_player_song_favs_list(p_space,p_room,p_player);
end $$;

-- 這位主播的歌本，配上共同曲庫的版本，拿來比對「同一首歌」。
create or replace function public.papa_room_song_keys(p_space text,p_room text,p_visible boolean default false)
returns table(song_id text,variant_id uuid,family_id uuid,title text,artist text,match_key text)
language sql stable security definer set search_path=public as $$
 select song.id,variant.id,variant.family_id,coalesce(variant.title,song.data->>'title'),coalesce(variant.artist,song.data->>'artist',''),
  papa_catalog_normalize(coalesce(variant.title,song.data->>'title',''))||'|'||papa_catalog_normalize(coalesce(variant.artist,song.data->>'artist',''))
 from papa_v2_entities song
 left join papa_catalog_song_links link on link.streamer_id=p_room and link.song_id=song.id and link.source_hash=papa_catalog_source_hash(song.data)
 left join papa_catalog_variants variant on variant.id=link.variant_id and variant.active
 where song.kind='songs' and song.space_id=p_space and song.data->>'streamer_id'=p_room
  and song.data->'deleted' is distinct from 'true'::jsonb and song.data->'disabled' is distinct from 'true'::jsonb
  and song.data->'active' is distinct from 'false'::jsonb and song.data->'available' is distinct from 'false'::jsonb
  and (not p_visible or song.data->'hidden' is distinct from 'true'::jsonb);
$$;

-- 這位玩家在同一個廳點過、唱完的歌（算法跟「我最常聽的歌」一樣：不算自帶、測試、作廢）。
create or replace function public.papa_player_song_plays(p_space text,p_player text)
returns table(room text,song_id text,times bigint,sung_at timestamptz,variant_id uuid,family_id uuid,lang text,title text,artist text,match_key text)
language sql stable security definer set search_path=public as $$
 with done as materialized (
  select e.data,e.data->>'streamer_id' room,papa_listening_snapshot_time(e.data) sung_at
  from papa_space_streamers scope join papa_v2_entities e on e.kind='queue' and e.space_id=p_space
   and e.data->>'streamer_id'=scope.streamer_id and e.data->>'playerId'=p_player and e.data->>'status'='completed'
  where scope.space_id=p_space and e.data->>'kind' is distinct from 'self' and nullif(e.data->>'voided_at','') is null
   and e.data->'test' is distinct from 'true'::jsonb and e.data->'selfProvided' is distinct from 'true'::jsonb
 ),items as (
  select done.room,done.sung_at,item.value->>'songId' song_id,
   coalesce(nullif(item.value->>'title',''),nullif(done.data->>'title','')) title,coalesce(nullif(item.value->>'artist',''),done.data->>'artist','') artist,
   case when jsonb_typeof(item.value->'performances')='number' and (item.value->>'performances')::numeric between 1 and 1000 then trunc((item.value->>'performances')::numeric)::integer end times
  from done cross join lateral jsonb_array_elements(case when jsonb_typeof(done.data->'items')='array' then done.data->'items'
   else jsonb_build_array(jsonb_build_object('songId',done.data->>'songId','title',done.data->>'title','artist',done.data->>'artist','performances',1)) end) item(value)
 ),plays as (
  select items.room,items.song_id,sum(items.times) times,max(items.sung_at) sung_at,(array_agg(items.title order by items.sung_at desc))[1] title,(array_agg(items.artist order by items.sung_at desc))[1] artist
  from items where items.times is not null and coalesce(items.song_id,'')<>'' group by items.room,items.song_id
 ),named as (
  select plays.room,plays.song_id,plays.times,plays.sung_at,variant.id variant_id,variant.family_id,coalesce(variant.language_text,nullif(song.data->>'cat','')) lang,
   coalesce(variant.title,nullif(song.data->>'title',''),plays.title,'歌曲') title,coalesce(variant.artist,song.data->>'artist',plays.artist,'') artist
  from plays left join papa_v2_entities song on song.kind='songs' and song.id=plays.song_id and song.space_id=p_space
  left join papa_catalog_song_links link on link.streamer_id=plays.room and link.song_id=plays.song_id and link.source_hash=papa_catalog_source_hash(song.data)
  left join papa_catalog_variants variant on variant.id=link.variant_id and variant.active
 )
 select named.room,named.song_id,named.times,named.sung_at,named.variant_id,named.family_id,named.lang,named.title,named.artist,
  papa_catalog_normalize(named.title)||'|'||papa_catalog_normalize(named.artist) from named;
$$;

-- p_section：summary＝一次給最愛＋會唱前 p_known 首＋不會前 p_unknown 首＋常點歌手；known／unknown＝那一段的某一頁（一頁 20 首）。
create or replace function public.papa_player_loves(p_space text,p_room text,p_player text,p_section text default 'summary',p_offset integer default 0,p_known integer default 10,p_unknown integer default 5)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
 if p_section is null or p_section not in ('summary','known','unknown') or p_offset is null or p_offset<0 or p_offset>100000
  or p_known is null or p_known not between 0 and 20 or p_unknown is null or p_unknown not between 0 and 20 then raise exception 'PLAYER_FAV_INVALID';end if;
 perform papa_player_love_guard(p_space,p_room,p_player);
 with mine as materialized (select * from papa_room_song_keys(p_space,p_room)
 ),matched as materialized (
  -- 會不會唱：同一首（同編號、同版本、同歌名歌手），或同一首歌的別的版本（例如別人翻唱的那版）。
  select plays.*,own.song_id own_id,own.title own_title,own.artist own_artist
  from papa_player_song_plays(p_space,p_player) plays left join lateral (select mine.* from mine
   where (plays.room=p_room and mine.song_id=plays.song_id) or mine.variant_id=plays.variant_id or mine.family_id=plays.family_id or mine.match_key=plays.match_key
   order by (plays.room=p_room and mine.song_id=plays.song_id) desc,(mine.variant_id=plays.variant_id) is true desc,(mine.match_key=plays.match_key) desc,mine.song_id limit 1) own on true
 ),favs as (
  select f.song_id,row_number() over(order by f.position,f.created_at,f.song_id) place from public.papa_player_song_favs f
  where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player
 ),known as (
  select own_id song_id,min(own_title) title,min(own_artist) artist,sum(times) times,max(sung_at) sung_at from matched where own_id is not null group by own_id
 ),known_rest as (
  select known.*,row_number() over(order by times desc,sung_at desc,song_id) place from known where not exists(select 1 from favs where favs.song_id=known.song_id)
 ),unknown as (
  select match_key,(array_agg(title order by sung_at desc))[1] title,(array_agg(artist order by sung_at desc))[1] artist,
   (array_agg(variant_id order by (variant_id is not null) desc,sung_at desc))[1] variant_id,(array_agg(lang order by (lang is not null) desc,sung_at desc))[1] lang,sum(times) times,max(sung_at) sung_at
  from matched where own_id is null group by match_key
 ),unknown_rest as (
  select unknown.*,row_number() over(order by times desc,sung_at desc,match_key) place from unknown
 ),singers as (
  select btrim(name) name,sum(times) times from matched cross join lateral regexp_split_to_table(artist,'\s*[/／、,，&＆]\s*') name
  where btrim(name)<>'' group by btrim(name) order by 2 desc,1 limit 6
 ),known_page as (
  select coalesce(jsonb_agg(jsonb_build_object('songId',song_id,'title',title,'artist',artist,'times',times) order by place),'[]'::jsonb) page from known_rest
  where case p_section when 'summary' then place<=p_known else place>p_offset and place<=p_offset+20 end
 ),unknown_page as (
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('title',title,'artist',artist,'variantId',variant_id,'lang',lang,'times',times)) order by place),'[]'::jsonb) page from unknown_rest
  where case p_section when 'summary' then place<=p_unknown else place>p_offset and place<=p_offset+20 end
 )
 select case p_section when 'summary' then jsonb_build_object(
   'favs',coalesce((select jsonb_agg(jsonb_build_object('songId',favs.song_id,'times',coalesce(known.times,0)) order by favs.place) from favs left join known on known.song_id=favs.song_id),'[]'::jsonb),
   'artists',coalesce((select jsonb_agg(jsonb_build_object('name',left(name,60),'times',times) order by times desc,name) from singers),'[]'::jsonb),
   'known',jsonb_build_object('total',(select count(*) from known_rest),'rows',(select page from known_page)),
   'unknown',jsonb_build_object('total',(select count(*) from unknown_rest),'rows',(select page from unknown_page)))
  when 'known' then jsonb_build_object('total',(select count(*) from known_rest),'rows',(select page from known_page))
  else jsonb_build_object('total',(select count(*) from unknown_rest),'rows',(select page from unknown_page)) end
 into result;
 return result;
end $$;

-- 玩家自己看：在別的主播收藏過／聽過、這位主播也會唱（而且這裡還沒收藏／還沒聽過）的歌，各給前 20 首。
-- 愛心的意思不變：收藏的是「這位主播唱的這首」；這裡只是提醒「這位也會唱」，不會自動幫玩家按。
create or replace function public.papa_player_elsewhere(requested_space text,requested_room text,actor_context jsonb)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare subject uuid;player text;result jsonb;
begin
 subject=papa_song_favorite_actor(requested_space,requested_room,actor_context);player=actor_context->>'player_id';
 with mine as materialized (select * from papa_room_song_keys(requested_space,requested_room,true)
 ),names as (
  select room->>'id' id,room->>'display_name' name from papa_v2_entities meta cross join lateral jsonb_array_elements(coalesce(meta.data->'streamers','[]'::jsonb)) room
  where meta.kind='meta' and meta.id='1' and coalesce((room->>'active')::boolean,true)
 ),liked as (
  select f.streamer_id room,f.updated_at,variant.id variant_id,variant.family_id,
   papa_catalog_normalize(coalesce(variant.title,song.data->>'title',''))||'|'||papa_catalog_normalize(coalesce(variant.artist,song.data->>'artist','')) match_key
  from papa_song_favorites f join papa_v2_entities song on song.kind='songs' and song.id=f.song_id and song.space_id=requested_space and song.data->>'streamer_id'=f.streamer_id
  left join papa_catalog_song_links link on link.streamer_id=f.streamer_id and link.song_id=f.song_id and link.source_hash=papa_catalog_source_hash(song.data)
  left join papa_catalog_variants variant on variant.id=link.variant_id and variant.active
  where f.account_id=subject and f.space_id=requested_space and f.player_id=player and f.streamer_id<>requested_room and f.is_favorite
 ),likes as (
  select own.song_id,max(liked.updated_at) updated_at,array_agg(distinct names.name) filter(where names.name is not null) rooms
  from liked join lateral (select mine.song_id from mine where mine.variant_id=liked.variant_id or mine.family_id=liked.family_id or mine.match_key=liked.match_key
   order by (mine.variant_id=liked.variant_id) is true desc,(mine.match_key=liked.match_key) desc,mine.song_id limit 1) own on true
  left join names on names.id=liked.room
  where not exists(select 1 from papa_song_favorites here where here.account_id=subject and here.space_id=requested_space and here.player_id=player
   and here.streamer_id=requested_room and here.song_id=own.song_id and here.is_favorite)
  group by own.song_id order by 2 desc,1 limit 20
 ),plays as materialized (
  select plays.room,plays.times,plays.sung_at,own.song_id own_id from papa_player_song_plays(requested_space,player) plays
  join lateral (select mine.song_id from mine where (plays.room=requested_room and mine.song_id=plays.song_id) or mine.variant_id=plays.variant_id or mine.family_id=plays.family_id or mine.match_key=plays.match_key
   order by (plays.room=requested_room and mine.song_id=plays.song_id) desc,(mine.variant_id=plays.variant_id) is true desc,(mine.match_key=plays.match_key) desc,mine.song_id limit 1) own on true
 ),heard as (
  select own_id song_id,sum(times) times,max(sung_at) sung_at from plays where room<>requested_room
   and not exists(select 1 from plays here where here.room=requested_room and here.own_id=plays.own_id)
  group by own_id order by 2 desc,3 desc,1 limit 20
 )
 select jsonb_build_object(
  'favs',coalesce((select jsonb_agg(jsonb_build_object('songId',song_id,'rooms',coalesce(to_jsonb(rooms),'[]'::jsonb)) order by updated_at desc,song_id) from likes),'[]'::jsonb),
  'heard',coalesce((select jsonb_agg(jsonb_build_object('songId',song_id,'times',times) order by times desc,sung_at desc,song_id) from heard),'[]'::jsonb)) into result;
 return result;
end $$;

revoke all on function public.papa_player_song_favs_list(text,text,text) from public,anon,authenticated;
revoke all on function public.papa_player_love_guard(text,text,text) from public,anon,authenticated;
revoke all on function public.papa_player_song_fav_set(text,text,text,text,boolean) from public,anon,authenticated;
revoke all on function public.papa_player_song_fav_order(text,text,text,text[]) from public,anon,authenticated;
revoke all on function public.papa_player_loves(text,text,text,text,integer,integer,integer) from public,anon,authenticated;
revoke all on function public.papa_room_song_keys(text,text,boolean) from public,anon,authenticated,service_role;
revoke all on function public.papa_player_song_plays(text,text) from public,anon,authenticated,service_role;
revoke all on function public.papa_player_elsewhere(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.papa_player_song_favs_list(text,text,text) to service_role;
grant execute on function public.papa_player_love_guard(text,text,text) to service_role;
grant execute on function public.papa_player_song_fav_set(text,text,text,text,boolean) to service_role;
grant execute on function public.papa_player_song_fav_order(text,text,text,text[]) to service_role;
grant execute on function public.papa_player_loves(text,text,text,text,integer,integer,integer) to service_role;
grant execute on function public.papa_player_elsewhere(text,text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
