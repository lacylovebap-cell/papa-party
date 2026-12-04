-- 回復 12.04-ANN.1（會刪除所有公告與已讀紀錄；先把 Edge 退回 HUB.2 再執行）
drop function if exists public.papa_announcement_create(text,text,text,text,text,text,text,text,text[],boolean,boolean,boolean,timestamptz);
drop function if exists public.papa_announcement_mark(uuid,text,boolean);
drop table if exists public.papa_announcement_reads;
drop table if exists public.papa_announcements;
drop function if exists public.papa_announcement_daily_guard();
