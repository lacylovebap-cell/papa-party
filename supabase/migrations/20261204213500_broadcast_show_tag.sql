-- 12.04-WISH.1 群發卡片「📢 系統群發」標記：主播可選擇不顯示，預設顯示。
alter table public.papa_broadcasts add column if not exists show_tag boolean not null default true;
