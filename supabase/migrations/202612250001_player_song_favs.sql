-- 12.25-FAV.1 主播幫玩家記的「最愛歌曲」（靈感：米雪）。
-- 每位主播各自一份、只存歌本裡的歌曲編號，玩家端讀不到；全部經 party-api（service_role）。
-- 每位玩家最多 20 首；加待播選到玩家時才讀一次，回傳只有歌曲編號，流量很小。
-- 回滾：ops/player-song-favs-rollback-20261225.sql
begin;

create table if not exists public.papa_player_song_favs(
 space_id text not null check(length(space_id) between 1 and 200),
 streamer_id text not null check(length(streamer_id) between 1 and 200),
 player_id text not null check(length(player_id) between 1 and 128),
 song_id text not null check(length(song_id) between 1 and 128),
 created_at timestamptz not null default now(),
 primary key(space_id,streamer_id,player_id,song_id)
);
alter table public.papa_player_song_favs enable row level security;
revoke all on public.papa_player_song_favs from public,anon,authenticated;
grant select,insert,delete on public.papa_player_song_favs to service_role;

create or replace function public.papa_player_song_favs_list(p_space text,p_room text,p_player text)
returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('songIds',coalesce(jsonb_agg(f.song_id order by f.created_at,f.song_id),'[]'::jsonb))
 from public.papa_player_song_favs f
 where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player;
$$;

create or replace function public.papa_player_song_fav_set(p_space text,p_room text,p_player text,p_song text,p_on boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if p_on is null or coalesce(p_space,'')='' or coalesce(p_room,'')='' or coalesce(p_player,'')='' or coalesce(p_song,'')=''
  or length(p_player)>128 or length(p_song)>128 then raise exception 'PLAYER_FAV_INVALID';end if;
 if p_on then
  perform 1 from papa_v2_entities where kind='songs' and id=p_song and space_id=p_space and data->>'streamer_id'=p_room;
  if not found then raise exception 'PLAYER_FAV_SONG_INVALID';end if;
  -- 聲瑪的玩家在 papa_v2_entities（沒有 space_id）；其他廳的玩家在各廳自己的玩家檔。
  if p_space='space-001' then perform 1 from papa_v2_entities where kind='players' and id=p_player;
  else perform 1 from papa_space_player_profiles where space_id=p_space and player_id=p_player;end if;
  if not found then raise exception 'PLAYER_FAV_PLAYER_INVALID';end if;
  -- 同一位玩家同時按好幾次也不會超過上限。
  perform pg_advisory_xact_lock(hashtextextended('papa_player_song_favs:'||p_space||':'||p_room||':'||p_player,0));
  if (select count(*) from public.papa_player_song_favs f where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player and f.song_id<>p_song)>=20
   then raise exception 'PLAYER_FAV_LIMIT';end if;
  insert into public.papa_player_song_favs(space_id,streamer_id,player_id,song_id) values(p_space,p_room,p_player,p_song) on conflict do nothing;
 else
  delete from public.papa_player_song_favs f where f.space_id=p_space and f.streamer_id=p_room and f.player_id=p_player and f.song_id=p_song;
 end if;
 return public.papa_player_song_favs_list(p_space,p_room,p_player);
end $$;

revoke all on function public.papa_player_song_favs_list(text,text,text) from public,anon,authenticated;
revoke all on function public.papa_player_song_fav_set(text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.papa_player_song_favs_list(text,text,text) to service_role;
grant execute on function public.papa_player_song_fav_set(text,text,text,text,boolean) to service_role;
commit;
