-- 移除訊息中心六分類 v2 函式；v1 函式與通知資料不受影響。先把前端切回 v1 再執行。
drop function if exists public.papa_notice_category_read_v2(text,text,jsonb,text,uuid[],text);
drop function if exists public.papa_notice_category_page_v2(text,text,jsonb,text,integer,text,timestamptz,uuid);
drop function if exists public.papa_notice_category_counts_v2(text,text,jsonb,text);
drop function if exists public.papa_notice_category_v2(text,text);
delete from public.papa_notice_page_snapshots where category like 'v2:%';
