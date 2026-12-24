-- 回滾 202612250001_player_song_favs.sql。主播已記的最愛歌曲會一起刪掉；要保留就先匯出 papa_player_song_favs。
drop function if exists public.papa_player_song_fav_set(text,text,text,text,boolean);
drop function if exists public.papa_player_song_favs_list(text,text,text);
drop table if exists public.papa_player_song_favs;
