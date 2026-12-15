-- 12.15 全麥歌單每小時重新計數：記在「那一小時、那位主持」的那一列，打卡表把她這次主持的每小時加總
alter table public.papa_host_shift add column if not exists full_mic integer not null default 0;
