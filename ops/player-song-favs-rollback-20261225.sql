-- 回滾 202612250001_player_song_favs.sql（主播幫玩家記的最愛會一起刪除；要留資料請先匯出）。
begin;
drop function if exists public.papa_player_elsewhere(text,text,jsonb);
drop function if exists public.papa_player_loves(text,text,text,text,integer,integer,integer);
drop function if exists public.papa_player_song_plays(text,text);
drop function if exists public.papa_room_song_keys(text,text,boolean);
drop function if exists public.papa_player_song_fav_order(text,text,text,text[]);
drop function if exists public.papa_player_song_fav_set(text,text,text,text,boolean);
drop function if exists public.papa_player_song_favs_list(text,text,text);
drop function if exists public.papa_player_love_guard(text,text,text);
drop table if exists public.papa_player_song_favs;
notify pgrst,'reload schema';
commit;
