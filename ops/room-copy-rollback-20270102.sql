-- 退回 1.02-ROOMCOPY.1（不會動到任何點歌、存歌、歌本資料）
-- 只想先停用：delete from public.papa_room_copy_rooms;  大家會自動走原本的路。
begin;
drop trigger if exists papa_room_copy_ping_new on public.papa_v2_entities;
drop trigger if exists papa_room_copy_ping_edit on public.papa_v2_entities;
drop trigger if exists papa_room_copy_ping_gone on public.papa_v2_entities;
drop trigger if exists papa_room_copy_out_device on public.papa_device_sessions;
drop trigger if exists papa_room_copy_out_session on public.papa_v2_sessions;
drop trigger if exists papa_room_copy_out_streamer on public.papa_streamer_accounts;
drop trigger if exists papa_room_copy_out_member on public.papa_space_memberships;
drop trigger if exists papa_room_copy_join on public.papa_space_streamers;
drop function if exists public.papa_room_copy_join();
drop function if exists public.papa_room_copy_ping();
drop function if exists public.papa_room_copy_out();
drop function if exists public.papa_room_copy_say(text[],boolean);
drop function if exists public.papa_room_copy_invite(text);
drop function if exists public.papa_room_copy(text,text,jsonb);
drop function if exists public.papa_room_pull(text,text,jsonb);
drop table if exists public.papa_room_copy_rooms;
drop table if exists public.papa_room_copy_gate;
notify pgrst,'reload schema';
commit;
