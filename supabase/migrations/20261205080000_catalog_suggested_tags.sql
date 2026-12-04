-- 12.05-TAG.1 共同曲庫建議標籤（大眾標籤，AI 依歌曲判斷）。
alter table public.papa_catalog_variants add column if not exists suggested_tags text[] not null default '{}';
