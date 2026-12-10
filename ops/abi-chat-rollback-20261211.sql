-- 回滾 202612110002_abi_chat.sql。先把 Edge 退回 party-api-12.09-STATS.1 再執行。
drop function if exists public.papa_abi_match_rooms(text,text[],jsonb,integer,text[],boolean);
drop function if exists public.papa_abi_take(date,text,text,integer,integer);
drop function if exists public.papa_abi_cache_put(text,date,jsonb);
drop function if exists public.papa_abi_cache_get(text,date);
drop function if exists public.papa_abi_note(date,text,text,text);
drop function if exists public.papa_abi_report();
drop function if exists public.papa_abi_teach(text,text,text[]);
drop function if exists public.papa_abi_learned(text);
drop table if exists public.papa_abi_notes;
drop table if exists public.papa_abi_lessons;
drop table if exists public.papa_abi_usage;
drop table if exists public.papa_abi_cache;
