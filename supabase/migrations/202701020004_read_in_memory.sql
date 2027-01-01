-- 1/2 讀整間的時候不要在硬碟寫暫存檔
-- Supabase 1/2 02:25 來信：硬碟的每日額度快用完。查到的原因：拿整間資料的幾支函式，預設能用的記憶體（2184 kB）不夠放，
-- 每次都先寫 6～16 MB 暫存檔到硬碟再讀回來（按一次點歌、存歌約 16 MB，看一次約 8 MB）。
-- 只給這幾支多一點記憶體（8 MB），內容和規則完全不變；連線最多 10 條，最多多用幾十 MB。
-- 還原：把下面每一行的 set work_mem = '8MB' 換成 reset work_mem。
alter function public.papa_v2_room_write_snapshot_with_quota(text,text[],text,text) set work_mem = '8MB';
alter function public.papa_v2_scoped_read_snapshot_with_quota(text,text,text) set work_mem = '8MB';
alter function public.papa_v2_scoped_read_snapshot_in_space(text,text) set work_mem = '8MB';
alter function public.papa_room_read(text,text,text,text,boolean,text) set work_mem = '8MB';
alter function public.papa_room_copy(text,text,jsonb) set work_mem = '8MB';
alter function public.papa_catalog_request_metadata(text,text,text[]) set work_mem = '8MB';
