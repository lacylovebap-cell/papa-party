-- 共用一份：以後新加的歌手自動也走共用那一份（只有「已經開了」的時候才加；整個關掉時不會自己打開）。
-- 退回：drop trigger papa_room_copy_join on public.papa_space_streamers; drop function public.papa_room_copy_join();
set local lock_timeout='3s';
create or replace function public.papa_room_copy_join()
returns trigger language plpgsql volatile security definer set search_path to 'public' as $function$
begin
 if new.space_id='space-001' and exists(select 1 from papa_room_copy_rooms) then
  insert into papa_room_copy_rooms(room_id) values(new.streamer_id) on conflict do nothing;
 end if;
 return null;
exception when others then return null; -- 加不進去也不能擋到新增歌手
end $function$;
revoke all on function public.papa_room_copy_join() from public,anon,authenticated;
drop trigger if exists papa_room_copy_join on public.papa_space_streamers;
create trigger papa_room_copy_join after insert on public.papa_space_streamers for each row execute function public.papa_room_copy_join();
