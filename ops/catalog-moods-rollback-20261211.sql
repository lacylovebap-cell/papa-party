-- 回滾 202612110001_catalog_moods.sql。先把 Edge 退回 party-api-12.09-STATS.1 再執行。
drop function if exists public.papa_song_mood_match(text,text,jsonb,integer,text[],boolean);
drop table if exists public.papa_catalog_moods;
