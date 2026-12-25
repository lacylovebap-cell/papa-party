-- 回復 12.25-GAME.1：只移除小遊戲新增的函式與兩張表（小魚紀錄會一起刪掉，執行前先備份）。
-- 不影響歌曲、點歌、提歌、存歌。先回復 Edge Function，再執行本檔。
drop function if exists public.papa_game_home(text,jsonb);
drop function if exists public.papa_game_round_finish(text,jsonb,uuid,integer);
drop function if exists public.papa_game_round_start(text,jsonb,text,text,text);
drop function if exists public.papa_game_wallet(text,text,uuid);
drop function if exists public.papa_game_pool(text);
drop function if exists public.papa_game_rooms(text);
drop function if exists public.papa_game_title_key(text);
drop function if exists public.papa_game_clean(text);
drop function if exists public.papa_game_actor(text,jsonb);
drop table if exists public.papa_game_fish;
drop table if exists public.papa_game_rounds;
