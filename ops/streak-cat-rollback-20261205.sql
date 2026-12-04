-- 回復 12.05-STREAK.1（先把 Edge 退回 DM.1）。會刪除連續天數紀錄；已頒發的小貓勳章先標為摘除再退役。
update public.papa_global_badge_awards set active=false, revoked_at=now(), revocation_reason='rollback' where code='cat_friend' and revoked_at is null;
update public.papa_achievement_catalog set retired=true where code='cat_friend';
drop function if exists public.papa_cat_found(text,text);
drop function if exists public.papa_visit_touch(text,text);
drop function if exists public.papa_streak_subject(text,text);
drop table if exists public.papa_player_streaks;
