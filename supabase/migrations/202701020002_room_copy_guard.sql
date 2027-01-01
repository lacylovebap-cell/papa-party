-- 共用一份：再忙也不占住大家用的資料庫（1/2 凌晨塞車之後加的）。
-- 一、整頁同一時間全站只准抓一份；二、大家用的連線正忙就馬上回「在忙」；三、五秒沒抓完就放手（本來是 30 秒）。
-- 退回：再跑一次 202701020001_room_copy.sql 裡的 papa_room_copy；整個拿掉：ops/room-copy-rollback-20270102.sql
begin;
set local lock_timeout='3s';
create or replace function public.papa_room_copy(pass text,ask text,args jsonb default '{}')
returns json language plpgsql volatile security definer set search_path to 'public' set statement_timeout to '5s' as $function$
declare want_room text=args->>'room';
begin
 if pass is null or length(pass)<>64 or not exists(select 1 from papa_room_copy_gate g where g.pass_hash=encode(sha256(convert_to(pass,'UTF8')),'hex'))
  then raise exception 'ROOM_COPY_DENIED';end if;
 if ask='rooms' then
  return (select json_build_object('rooms',coalesce(json_agg(json_build_object('id',r->>'id','slug',r->>'slug')),'[]')) from jsonb_array_elements(papa_streamer_directory_in_space('space-001')) r
   join papa_room_copy_rooms c on c.room_id=r->>'id');
 end if;
 if want_room is null or not exists(select 1 from papa_room_copy_rooms c join papa_space_streamers s on s.streamer_id=c.room_id and s.space_id='space-001' where c.room_id=want_room)
  then raise exception 'ROOM_COPY_DENIED';end if;
 if ask='rev' then return (select json_build_object('revision',revision) from papa_v2_revision where id=1); -- 每分鐘對一次號碼；關掉那一間，這裡就不給，一分鐘內全部回到原本的路
 elsif ask='pull' then
  -- 大家用的連線正忙（五條以上在跑）：馬上回「在忙」；已經有一份在抓：回「等一下」。都不排隊、不占位子
  if (select count(*) from pg_stat_activity where usename='authenticator' and state<>'idle' and pid<>pg_backend_pid())>=5 then raise sqlstate 'PT503' using message='ROOM_COPY_BUSY';end if;
  if not pg_try_advisory_xact_lock(hashtext('papa_room_copy_pull')) then raise sqlstate 'PT529' using message='ROOM_COPY_TURN';end if;
  return papa_room_pull(want_room,'space-001',args->'want');
 elsif ask='who' then return papa_verified_session_actor(args->>'session_hash',nullif(args->>'requested_room',''))::json;
 elsif ask='perm' then return to_json(papa_management_room_permission((args->>'subject')::uuid,want_room,args->>'permission_name'));
 elsif ask='seen' then return papa_activity_record('space-001',want_room,args->'actor_context',args->>'requested_actor_key',args->>'page_name',(args->>'is_visible')::boolean)::json;
 end if;
 raise exception 'ROOM_COPY_DENIED';
end $function$;
revoke all on function public.papa_room_copy(text,text,jsonb) from public;
grant execute on function public.papa_room_copy(text,text,jsonb) to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
