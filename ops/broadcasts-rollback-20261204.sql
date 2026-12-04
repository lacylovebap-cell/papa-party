-- 回復 12.04-CAST.1（先移除排程、Edge 退回 ANN.1）
select cron.unschedule('papa-broadcast-release');
drop function if exists public.papa_broadcast_release();
drop function if exists public.papa_broadcast_create(text,text,text,text,text,text[],text,text,text,timestamptz);
drop table if exists public.papa_broadcasts;
drop function if exists public.papa_broadcast_daily_guard();
