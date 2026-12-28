-- 主播三種狀態：開通、還沒開通、停用。
-- 還沒開通（active=false 且 trial=true）：可以用自己的帳號登入、只開待播頁；玩家看不到、進不去主頁、不能點歌；
-- 雪人照樣堆、照樣出現在大家的雪人裡。停用（active=false、沒有 trial）跟以前一樣。
create or replace function public.papa_room_state(room jsonb) returns text
language sql immutable set search_path to '' as $$
 select case when coalesce(room->>'active','true')<>'false' then 'open'
  when room->>'trial'='true' then 'trial' else 'closed' end
$$;

-- 驗身分時順便說這位主播還沒開通，後端用它擋鎖住的功能（每次都看最新的，總裁一開通馬上就能用）。
create or replace function public.papa_verified_session_actor(session_hash text,requested_room text default null)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare sess public.papa_v2_sessions%rowtype; device public.papa_device_sessions%rowtype;
 scope_id text; actor_role text; requested_id text; requested_space text;
begin
 if session_hash !~ '^[a-f0-9]{64}$' then return null; end if;
 select * into sess from public.papa_v2_sessions
 where token_hash=session_hash and expires_at>now();
 if not found then return null; end if;
 if sess.player_id='__admin__' and coalesce(sess.role,'super_admin')='super_admin' then
  actor_role:='super_admin';
 elsif sess.role='streamer_admin' and sess.streamer_id is not null
  and sess.player_id='__streamer__:'||sess.streamer_id
  and exists(select 1 from public.papa_streamer_accounts
   where streamer_id=sess.streamer_id and enabled) then
  actor_role:='streamer_admin';
  select space_id into scope_id from public.papa_space_streamers
   where streamer_id=sess.streamer_id;
  if scope_id is null then return null; end if;
 elsif coalesce(sess.role,'player')='player' and sess.player_id not in ('__admin__','')
  and sess.player_id not like '__streamer__:%' then
  -- Batch 2: a player session of another open Space carries that Space; 聲瑪 keeps null.
  actor_role:='player';scope_id:=coalesce(sess.space_id,'space-001');
 else return null; end if;
 if sess.device_session_id is not null then
  select * into device from public.papa_device_sessions
   where id=sess.device_session_id and account_id=sess.account_id
    and revoked_at is null and expires_at>now();
  if not found or (actor_role='super_admin' and device.role<>'president')
   or (actor_role='streamer_admin' and
    (device.role<>'streamer_admin' or device.streamer_id<>sess.streamer_id
     or device.space_id<>scope_id))
   or (actor_role='player' and device.role<>'player')
  then return null; end if;
  if actor_role='player' then scope_id:=device.space_id; end if;
 end if;
 if sess.account_id is null then
  if scope_id is not null and scope_id<>'space-001' then return null; end if;
 else
  if not exists(select 1 from public.papa_accounts
   where id=sess.account_id and disabled_at is null) then return null; end if;
  if actor_role='player' then
   if sess.player_id is distinct from papa_account_player_in_space(sess.account_id,scope_id)
   then return null; end if;
  elsif not exists(select 1 from public.papa_manager_account_links
   where account_id=sess.account_id and manager_key=
    (case when actor_role='super_admin' then 'president' else 'streamer:'||sess.streamer_id end))
  then return null; end if;
  if actor_role='super_admin' then
   if not exists(select 1 from public.papa_platform_roles
    where account_id=sess.account_id and role='president') then return null; end if;
  elsif not exists(select 1 from public.papa_space_memberships m
   join public.papa_spaces s on s.id=m.space_id
   where m.account_id=sess.account_id and m.space_id=scope_id
    and m.role=actor_role and m.status='active' and s.status='active'
    and (m.streamer_id is not distinct from
     (case when actor_role='streamer_admin' then sess.streamer_id else null end))) then
   return null;
  end if;
 end if;
 if nullif(requested_room,'') is not null then
  select room->>'id' into requested_id from public.papa_v2_entities e
  cross join lateral jsonb_array_elements(
   case when jsonb_typeof(e.data->'streamers')='array' then e.data->'streamers' else '[]'::jsonb end
  ) room where e.kind='meta' and e.id='1'
   and (room->>'id'=requested_room or room->>'slug'=requested_room) limit 1;
  if requested_id is null then return null; end if;
  select space_id into requested_space from public.papa_space_streamers
   where streamer_id=requested_id;
  if requested_space is null or
   (actor_role<>'super_admin' and requested_space<>scope_id) or
   (actor_role='streamer_admin' and requested_id<>sess.streamer_id)
  then return null; end if;
 end if;
 return jsonb_build_object('role',actor_role,'accountId',sess.account_id,
  'spaceId',scope_id,'playerId',case when actor_role='player' then sess.player_id else null end,
  'loginId',case when actor_role='player' then sess.login_id else null end,
  'streamerId',sess.streamer_id,'deviceSessionId',sess.device_session_id)
  ||case when actor_role='streamer_admin' and exists(select 1 from public.papa_v2_entities e
   cross join lateral jsonb_array_elements(case when jsonb_typeof(e.data->'streamers')='array' then e.data->'streamers' else '[]'::jsonb end) room
   where e.kind='meta' and e.id='1' and room->>'id'=sess.streamer_id and public.papa_room_state(room)='trial')
   then jsonb_build_object('trial',true) else '{}'::jsonb end;
end $$;

-- 登入：主播本人可以登入還沒開通的房間；玩家一樣不行。
create or replace function papa_device_space_scope_allowed(subject uuid,actor_role text,chosen_space text,chosen_streamer text)
returns boolean language plpgsql stable security definer set search_path=public as $$
begin
 if not exists(select 1 from papa_accounts where id=subject and disabled_at is null)
 then return false;end if;
 if actor_role='president' then
  if not exists(select 1 from papa_platform_roles where account_id=subject and role='president')
   or not exists(select 1 from papa_manager_account_links where account_id=subject and manager_key='president')
  then return false;end if;
  if chosen_space is null then return chosen_streamer is null;end if;
 end if;
 if not exists(select 1 from papa_spaces where id=chosen_space and status='active') then return false;end if;
 if chosen_streamer is not null and not exists(
  select 1 from papa_v2_entities e cross join lateral jsonb_array_elements(
   case when jsonb_typeof(e.data->'streamers')='array' then e.data->'streamers' else '[]'::jsonb end) room
  join papa_space_streamers scope on scope.streamer_id=room->>'id' and scope.space_id=chosen_space
  where e.kind='meta' and e.id='1' and room->>'id'=chosen_streamer
   and (public.papa_room_state(room)='open'
    or actor_role='streamer_admin' and public.papa_room_state(room)='trial')) then return false;end if;
 if actor_role='president' then return true;
 elsif actor_role='streamer_admin' then
  return exists(select 1 from papa_space_memberships m
   join papa_streamer_accounts streamer on streamer.streamer_id=m.streamer_id and streamer.enabled
   join papa_manager_account_links link on link.account_id=m.account_id and link.manager_key='streamer:'||m.streamer_id
   where m.account_id=subject and m.space_id=chosen_space and m.role='streamer_admin'
    and m.streamer_id=chosen_streamer and m.status='active');
 elsif actor_role='player' then
  if chosen_space='space-001' then
   return exists(select 1 from papa_space_memberships m
    join papa_account_legacy_players binding on binding.account_id=m.account_id
    join papa_v2_entities player on player.kind='players' and player.id=binding.legacy_player_id
    where m.account_id=subject and m.space_id=chosen_space and m.role='player' and m.status='active');
  end if;
  return exists(select 1 from papa_space_player_profiles p
   join papa_space_memberships m on m.id=p.membership_id and m.account_id=p.account_id and m.space_id=p.space_id
   where p.account_id=subject and p.space_id=chosen_space and m.role='player' and m.status='active');
 end if;
 return false;
end $$;

create or replace function papa_account_space_entry(subject uuid,actor_role text,chosen_streamer text,
 requested_slug text default null,requested_hostname text default null,
 page_limit int default 50,page_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare host_scope text;rows_json jsonb;total_count int;membership_count int;
begin
 if page_limit is null or page_offset is null or page_limit not between 1 and 100
  or page_offset not between 0 and 10000 then raise exception 'SPACE_ENTRY_PAGE_INVALID';end if;
 if subject is null or actor_role is null or actor_role not in ('player','streamer_admin','president')
  or not exists(select 1 from papa_accounts where id=subject and disabled_at is null)
  or actor_role='streamer_admin' and nullif(btrim(chosen_streamer),'') is null
 then return jsonb_build_object('spaces','[]'::jsonb,'total',0,'hasMore',false,'membershipCount',0);end if;
 if requested_slug is not null and (nullif(btrim(requested_slug),'') is null or length(requested_slug)>100)
 then return jsonb_build_object('spaces','[]'::jsonb,'total',0,'hasMore',false,'membershipCount',0);end if;
 if requested_hostname is not null then
  if length(requested_hostname)>253 then return jsonb_build_object('spaces','[]'::jsonb,'total',0,'hasMore',false,'membershipCount',0);end if;
  select space_id into host_scope from papa_space_hostnames
   where hostname=lower(btrim(requested_hostname)) and verified_at is not null;
  if host_scope is null then return jsonb_build_object('spaces','[]'::jsonb,'total',0,'hasMore',false,'membershipCount',0);end if;
 end if;
 -- Authorize the canonical Account role once per Space before aggregating its
 -- registry destinations. URL/hostname selection is only an additional filter.
 with authorized as materialized (
  select s.id,s.slug,s.display_name from papa_spaces s where s.status='active'
   and papa_device_space_scope_allowed(subject,actor_role,s.id,
    case when actor_role='streamer_admin' then chosen_streamer else null end)
 ), rooms as materialized (
  select scope.space_id,room->>'id' id,coalesce(nullif(room->>'slug',''),room->>'id') slug,
   coalesce(nullif(room->>'display_name',''),room->>'id') name,ordinal
  from papa_v2_entities e cross join lateral jsonb_array_elements(
   case when jsonb_typeof(e.data->'streamers')='array' then e.data->'streamers' else '[]'::jsonb end)
   with ordinality entry(room,ordinal)
  join papa_space_streamers scope on scope.streamer_id=room->>'id'
  join authorized s on s.id=scope.space_id
  where e.kind='meta' and e.id='1' and (public.papa_room_state(room)='open'
    or actor_role='streamer_admin' and public.papa_room_state(room)='trial')
   and (actor_role<>'streamer_admin' or room->>'id'=chosen_streamer)
 ), summaries as materialized (
  select space_id,count(distinct id)::int room_count,
   (jsonb_agg(jsonb_build_object('id',id,'slug',slug,'name',name) order by
    case when actor_role<>'streamer_admin' and (id=chosen_streamer or slug=chosen_streamer) then 0 else 1 end,
    ordinal,id)->0) first_room
  from rooms group by space_id
 ), eligible as materialized (
  select s.id,s.slug,s.display_name,r.room_count,r.first_room
  from authorized s join summaries r on r.space_id=s.id
 ), matched as materialized (
  select * from eligible where (requested_slug is null or slug=requested_slug)
   and (requested_hostname is null or id=host_scope)
 ), paged as materialized (
  select * from matched order by slug,id limit page_limit offset page_offset
 )
 select (select count(*)::int from matched),(select count(*)::int from eligible),
  (select coalesce(jsonb_agg(jsonb_build_object('id',id,'slug',slug,'name',display_name,
   'streamerCount',room_count,'streamerId',first_room->>'id','streamerSlug',first_room->>'slug',
   'streamerName',first_room->>'name') order by slug,id),'[]'::jsonb) from paged)
 into total_count,membership_count,rows_json;
 if total_count=0 and (requested_slug is not null or requested_hostname is not null) then membership_count=0;end if;
 return jsonb_build_object('spaces',rows_json,'total',total_count,'hasMore',page_offset+page_limit<total_count,
  'membershipCount',membership_count);
end $$;

create or replace function papa_switch_device_space(chosen_session uuid,current_refresh_hash text,
 requested_slug text,requested_streamer text,new_refresh_hash text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare device papa_device_sessions%rowtype;installation papa_installations%rowtype;
 target_space text;target_streamer text;target_player text;started jsonb;preferences jsonb;
 home_space text;home_streamer text;
begin
 if chosen_session is null or current_refresh_hash is null or new_refresh_hash is null
  or current_refresh_hash !~ '^[a-f0-9]{64}$' or new_refresh_hash !~ '^[a-f0-9]{64}$'
  or new_refresh_hash=current_refresh_hash or requested_slug is null
  or nullif(btrim(requested_slug),'') is null or length(requested_slug)>100
  or requested_streamer is not null and (nullif(btrim(requested_streamer),'') is null or length(requested_streamer)>200)
 then raise exception 'DEVICE_SWITCH_INVALID';end if;
 select * into device from papa_device_sessions where id=chosen_session;
 if not found then return null;end if;
 -- Match start's installation lock, then lock the old credential row. Do not
 -- lock the installation row first: existing refresh locks session then updates
 -- installation, and reversing that order would deadlock refresh against switch.
 perform pg_advisory_xact_lock(hashtext('installation:'||device.installation_id::text));
 select * into device from papa_device_sessions where id=chosen_session for update;
 if not found or device.revoked_at is not null or device.expires_at<=now()
  or device.refresh_hash is distinct from current_refresh_hash then return null;end if;
 if not papa_device_space_scope_allowed(device.account_id,device.role,device.space_id,device.streamer_id)
 then raise exception 'DEVICE_SWITCH_IDENTITY_INVALID';end if;
 select id into target_space from papa_spaces where slug=requested_slug and status='active';
 if target_space is null then raise exception 'DEVICE_SWITCH_SPACE_INVALID';end if;
 if requested_streamer is not null then
  select room->>'id' into target_streamer from papa_v2_entities e
  cross join lateral jsonb_array_elements(case when jsonb_typeof(e.data->'streamers')='array'
   then e.data->'streamers' else '[]'::jsonb end) room
  join papa_space_streamers scope on scope.streamer_id=room->>'id' and scope.space_id=target_space
  where e.kind='meta' and e.id='1' and (room->>'id'=requested_streamer or room->>'slug'=requested_streamer)
   and (public.papa_room_state(room)='open'
    or device.role='streamer_admin' and public.papa_room_state(room)='trial') limit 1;
  if target_streamer is null then raise exception 'DEVICE_SWITCH_ROOM_INVALID';end if;
 elsif device.role='streamer_admin' then target_streamer=device.streamer_id;end if;
 if device.role='streamer_admin' and target_streamer is distinct from device.streamer_id
 then raise exception 'DEVICE_SWITCH_ROOM_INVALID';end if;
 if not papa_device_space_scope_allowed(device.account_id,device.role,target_space,target_streamer)
 then raise exception 'DEVICE_SWITCH_MEMBERSHIP_REQUIRED';end if;
 if device.role='player' then
  target_player=papa_account_player_in_space(device.account_id,target_space);
  if target_player is null then raise exception 'DEVICE_SWITCH_PROFILE_REQUIRED';end if;
 end if;
 select * into installation from papa_installations where id=device.installation_id;
 if not found then raise exception 'DEVICE_SWITCH_INSTALLATION_INVALID';end if;
 -- Preserve the original role and immutable scope model. President devices
 -- remain global; their selected Space is a navigation preference, not a grant.
 started=papa_start_device_session(device.account_id,device.installation_id,installation.platform,
  installation.app_version,device.role,case when device.role='president' then null else target_space end,
  case when device.role='streamer_admin' then target_streamer else null end,new_refresh_hash,
  case when device.role='player' and device.space_id=target_space then device.login_id else '' end);
 home_space=case when device.role='president' then target_space else device.space_id end;
 home_streamer=case when device.role='president' then target_streamer else device.streamer_id end;
 insert into papa_device_space_preferences as previous(account_id,installation_id,session_kind,role,
  home_space_id,home_streamer_id,last_space_id,last_streamer_id,last_session_id)
 values(device.account_id,device.installation_id,device.session_kind,device.role,home_space,home_streamer,
  target_space,target_streamer,(started->>'sessionId')::uuid)
 on conflict(account_id,installation_id,session_kind) do update set
  home_space_id=case when previous.role=excluded.role then previous.home_space_id else excluded.home_space_id end,
  home_streamer_id=case when previous.role=excluded.role then previous.home_streamer_id else excluded.home_streamer_id end,
  role=excluded.role,last_space_id=excluded.last_space_id,last_streamer_id=excluded.last_streamer_id,
  last_session_id=excluded.last_session_id,updated_at=now();
 preferences=papa_read_device_space_preferences((started->>'sessionId')::uuid,new_refresh_hash);
 return started||jsonb_build_object('playerId',target_player,'spaceSlug',requested_slug,
  'selectedSpace',papa_device_space_public_scope(device.account_id,device.role,target_space,target_streamer),
  'selectedStreamerId',target_streamer)||preferences;
end $$;

-- 大家的雪人：還沒開通的主播也在，但沒有主頁可以去。
create or replace function public.papa_snow_names(requested_space text) returns table(person_id bigint,kind text,name text,slug text,room_no bigint)
language sql stable security definer set search_path=public as $$
 with rooms as (
  select room.value->>'id' id,case when public.papa_room_state(room.value)='open' then coalesce(room.value->>'slug',room.value->>'id') end slug,coalesce(nullif(btrim(room.value->>'display_name'),''),'主播') name,room.ordinality no
  from papa_v2_entities meta cross join lateral jsonb_array_elements(coalesce(meta.data->'streamers','[]'::jsonb)) with ordinality room
  where meta.kind='meta' and meta.id='1' and public.papa_room_state(room.value)<>'closed'
 )
 select p.id,p.kind,rooms.name,rooms.slug,rooms.no from papa_snow_people p join rooms on rooms.id=p.owner_id where p.space_id=requested_space and p.kind='streamer'
 union all
 select p.id,p.kind,coalesce(nullif(btrim(e.data->>'name'),''),'玩家'),null,null
 from papa_snow_people p join papa_v2_entities e on e.kind='players' and e.id=p.owner_id
 where p.space_id=requested_space and p.kind='player' and not coalesce((e.data->>'test')::boolean,false) and not coalesce((e.data->>'archived')::boolean,false)
$$;

-- 誰也會唱這首：只列已開通的主播。
create or replace function papa_catalog_family_singers_in_space(chosen_family uuid,requested_space text) returns jsonb
 language sql stable security definer set search_path=public as $$
 with room_names as materialized (
  select room->>'id' id,room->>'display_name' name
  from papa_v2_entities m cross join lateral
   jsonb_array_elements(coalesce(m.data->'streamers','[]'::jsonb)) room
  join papa_space_streamers scope on scope.streamer_id=room->>'id'
  join papa_spaces space on space.id=scope.space_id and space.status='active'
  where m.kind='meta' and m.id='1' and scope.space_id=requested_space and public.papa_room_state(room)='open'
 )
 select coalesce(jsonb_agg(jsonb_build_object('variantId',v.id,'versionLabel',v.version_label,
  'artist',v.artist,'rooms',coalesce((select jsonb_agg(jsonb_build_object('streamerId',r.id,
   'name',coalesce(r.name,r.id)) order by coalesce(r.name,r.id))
   from room_names r where exists(select 1 from papa_catalog_song_links sl
    join papa_v2_entities e on e.kind='songs' and e.id=sl.song_id
     and e.data->>'streamer_id'=sl.streamer_id
     and papa_catalog_source_hash(e.data)=sl.source_hash
    where sl.variant_id=v.id and sl.streamer_id=r.id)),'[]'::jsonb))
  order by v.version_label,v.id),'[]'::jsonb)
 from papa_catalog_variants v where v.family_id=chosen_family and v.active
$$;

-- 主持看板：多給一份「還沒開通」的名字，舊的班表不會變成「已移除」。
CREATE OR REPLACE FUNCTION public.papa_host_board(p_space text, p_hour timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  tz constant text := 'Asia/Taipei';
  hs timestamptz := date_trunc('hour', coalesce(p_hour, now()) at time zone tz) at time zone tz;
  he timestamptz := hs + interval '1 hour';
  result jsonb;
begin
  with dir as (
    select d->>'id' id, coalesce(nullif(d->>'display_name',''), d->>'slug') name, (d->>'active')::boolean active
    from jsonb_array_elements(papa_streamer_directory()) d where d->>'spaceId' = p_space
  ),
  st as (select s.key id, s.value->>'status' status from papa_v2_entities m, jsonb_each(m.data->'streamerSettings') s where m.kind='meta'),
  ev as (
    select e.*, first_value(e.created_at) over (partition by e.entity_id order by e.created_at) first_at,
           first_value(e.action) over (partition by e.entity_id order by e.created_at) first_action,
           row_number() over (partition by e.entity_id order by e.created_at desc) rn,
           coalesce(e.target_player_name_snapshot, first_value(e.target_player_name_snapshot) over (partition by e.entity_id order by e.created_at), e.actor_display_name_snapshot) who
    from papa_events e
    where e.entity_kind='queue' and e.action<>'request_failed' and e.created_at > hs - interval '8 hours' and e.streamer_id in (select id from dir)
  ),
  cur as (
    select ev.streamer_id sid, ev.action, ev.who, ev.after_data a, ev.first_at, ev.first_action,
      coalesce((ev.after_data->>'quota_effective_at')::timestamptz,(ev.after_data->>'at')::timestamptz,ev.first_at) t,
      case when ev.after_data ? 'linked_receipt_id' then 'live' when ev.after_data->>'kind'='saved' then 'saved' else 'live' end k
    from ev where rn=1 and coalesce(ev.after_data->>'test','false')<>'true'
  ),
  linked as (select distinct a->>'linked_receipt_id' rid from cur where a ? 'linked_receipt_id'),
  hour_rows as (
    select cur.*,
      (coalesce(a->>'status','') in ('cancelled','canceled','void','voided','removed','deleted','rejected') or action in ('queue:void','cancelOwn')) gone,
      (action='allocate' or a->>'status'='stored') stored,
      (select coalesce(sum(coalesce((i->>'creditCost')::numeric,1)),1) from jsonb_array_elements(case when jsonb_typeof(a->'items')='array' and jsonb_array_length(a->'items')>0 then a->'items' else jsonb_build_array(jsonb_build_object('creditCost',a->'creditCost')) end) i) units,
      (select string_agg('《'||left(coalesce(i->>'title',''),20)||'》','') from jsonb_array_elements(case when jsonb_typeof(a->'items')='array' and jsonb_array_length(a->'items')>0 then a->'items' else jsonb_build_array(jsonb_build_object('title',a->>'title')) end) i) songs,
      (t < hs or coalesce(a->>'quota_carried','false')='true' and (a->>'quota_original_at')::timestamptz >= hs - interval '1 hour' and (a->>'quota_original_at')::timestamptz < hs) carried
    from cur where (t >= hs and t < he)
      or (t >= hs - interval '1 hour' and t < hs
          and hs = date_trunc('hour', now() at time zone tz) at time zone tz
          and coalesce(a->>'status','') not in ('completed','cancelled','canceled','void','voided','removed','deleted','rejected','stored')
          and action not in ('queue:void','cancelOwn','allocate'))
  ),
  -- 12.25：主播按了「提1／提滿」、還沒補輸入的首數（主播設定裡的 quotaHold，只算按下的那個整點小時）。
  -- 按下之後由主播補登的提歌（有 recordedAt 欄位）先抵掉，剩下的才算進提歌圓點；算法跟 PA Party 的額度一樣。
  hold as (
    select s.key sid, (s.value->'quotaHold'->>'at')::timestamptz at, (s.value->'quotaHold'->>'units')::numeric units
    from papa_v2_entities m, jsonb_each(m.data->'streamerSettings') s
    where m.kind='meta' and s.key in (select id from dir) and jsonb_typeof(s.value->'quotaHold')='object'
      and (s.value->'quotaHold'->>'at')::timestamptz >= hs and (s.value->'quotaHold'->>'at')::timestamptz < he
  ),
  hold_left as (
    select h.sid, h.at, greatest(0, h.units - coalesce((select sum(coalesce((r.a->>'creditCost')::numeric,1)) from hour_rows r
      where r.sid=h.sid and r.k='saved' and not r.gone and not r.stored and r.a ? 'recordedAt'
        and (r.a->>'created_at')::timestamptz >= h.at and r.t >= hs and r.t < he),0)) units
    from hold h
  ),
  stores as (
    select e.streamer_id sid, e.after_data->>'id' rid, e.target_player_name_snapshot who, (e.after_data->>'amount')::numeric amt,
      coalesce((e.after_data->>'effective_at')::timestamptz, e.created_at) t
    from papa_events e
    where e.entity_kind='ledger' and e.action='ledger' and e.after_data->>'accounting_kind'='receipt'
      and coalesce((e.after_data->>'amount')::numeric,0) > 0
      and coalesce(e.after_data->>'test','false')<>'true' and coalesce(e.after_data->>'openingBalance','false')<>'true'
      and coalesce(e.after_data->>'excludeStats','false')<>'true'
      and e.created_at > hs - interval '2 hours' and e.streamer_id in (select id from dir)
      and e.after_data->>'id' not in (select rid from linked where rid is not null)
      -- 12.24：退款一定在收款之後，只看同一個時間窗（比照 12/21 papa_host_live_by_hour），不再整張 papa_events 掃一遍
      and not exists (select 1 from papa_events r where r.entity_kind='ledger' and r.created_at > hs - interval '2 hours'
        and r.after_data ? 'reversal_of' and r.after_data->>'reversal_of' = e.after_data->>'id')
  ),
  store_rows as (select * from stores where t >= hs and t < he),
  per as (
    select d.id, d.name, coalesce(st.status,'') status,
      coalesce((select sum(h.units) from hour_rows h where h.sid=d.id and h.k='saved' and not h.gone and not h.stored),0)
        + coalesce((select l.units from hold_left l where l.sid=d.id),0) pulled,
      coalesce((select count(*) from hour_rows h where h.sid=d.id and h.k='live' and not h.gone and not exists (select 1 from store_rows s2 where s2.sid=d.id and s2.rid = h.a->>'source_transaction_id')),0)
        + coalesce((select sum(amt) from store_rows s where s.sid=d.id),0) live,
      coalesce((select count(*) from hour_rows h where h.sid=d.id and h.carried and not h.gone),0) carried,
      coalesce((select jsonb_agg(x order by x->>'ts') from (
        select jsonb_build_object('t', to_char(h.t at time zone tz,'HH24:MI'), 'ts', h.t, 'who', left(coalesce(h.who,'有人'),12),
          'kind', h.k, 'songs', h.songs, 'units', h.units,
          'gone', h.gone, 'stored', h.stored, 'done', h.a->>'status'='completed', 'carried', h.carried,
          'orig', to_char((h.a->>'quota_original_at')::timestamptz at time zone tz,'HH24:MI')) x
        from hour_rows h where h.sid=d.id
        union all
        select jsonb_build_object('t', to_char(s.t at time zone tz,'HH24:MI'), 'ts', s.t, 'who', left(coalesce(s.who,'有人'),12),
          'kind', 'live', 'songs', '存歌 '||s.amt||' 首', 'units', s.amt, 'gone', false, 'stored', true, 'done', false, 'carried', false, 'orig', null)
        from store_rows s where s.sid=d.id
        union all
        select jsonb_build_object('t', to_char(l.at at time zone tz,'HH24:MI'), 'ts', l.at, 'who', '口頭',
          'kind', 'saved', 'songs', '（歌名待補）', 'units', l.units, 'gone', false, 'stored', false, 'done', false, 'carried', false, 'orig', null)
        from hold_left l where l.sid=d.id and l.units > 0) q),'[]'::jsonb) rows
    from dir d left join st on st.id=d.id
    where d.active
  ),
  -- 通知：每首歌一行，顯示最後的樣子；時間用第一次點的時間
  feed as (
    select c.first_at created_at, c.sid streamer_id, c.action, c.a, c.who, c.k, c.first_action fa,
      (coalesce(c.a->>'status','') in ('cancelled','canceled','void','voided','removed','deleted','rejected') or c.action in ('queue:void','cancelOwn')) gone,
      (c.a->>'status'='completed' and coalesce(c.a->>'quota_carried','false')='true') carry
    from cur c
    where c.first_at > now() - interval '3 hours' and c.first_action in ('request','onBehalf','requestBatch')
    order by c.first_at desc limit 120
  )
  select jsonb_build_object(
    'hour', to_char(hs at time zone tz,'HH24:00')||'–'||to_char(hs at time zone tz,'HH24:59'),
    'hourStart', hs, 'now', now(),
    'locked', coalesce((select jsonb_agg(jsonb_build_object('id',d->>'id','name',coalesce(nullif(d->>'display_name',''),d->>'slug')))
      from jsonb_array_elements(papa_streamer_directory()) d where d->>'spaceId' = p_space and public.papa_room_state(d)='trial'),'[]'::jsonb),
    'streamers', coalesce((select jsonb_agg(to_jsonb(per) order by (per.pulled+per.live) desc, per.name) from per),'[]'::jsonb),
    'feed', coalesce((select jsonb_agg(jsonb_build_object('at', f.created_at, 't', to_char(f.created_at at time zone tz,'HH24:MI'),
        'streamer', (select name from dir where dir.id=f.streamer_id), 'streamerId', f.streamer_id, 'who', left(coalesce(f.who,'有人'),12),
        'verb', case when f.gone then 'cancel' when f.carry then 'carry' when f.k='saved' then 'pull' else 'live' end,
        'kind', f.k, 'by', case when f.fa='onBehalf' then 'staff' else 'player' end,
        'cancelBy', case when f.action='cancelOwn' then 'player' else 'staff' end, 'waiting', (not f.gone and coalesce(f.a->>'status','') <> 'completed'),
        'songs', (select string_agg('《'||left(coalesce(i->>'title',''),20)||'》','') from jsonb_array_elements(case when jsonb_typeof(f.a->'items')='array' and jsonb_array_length(f.a->'items')>0 then f.a->'items' else jsonb_build_array(jsonb_build_object('title',f.a->>'title')) end) i),
        'orig', to_char((f.a->>'quota_original_at')::timestamptz at time zone tz,'HH24:MI')) order by f.created_at desc) from feed f),'[]'::jsonb)
  ) into result;
  return result;
end $function$;

-- 總裁開通／改回還沒開通／停用。看板同一個人的兩筆（自動、手動）一起換過去，過去的紀錄不動。
create or replace function public.papa_streamer_open_level(subject uuid,requested_streamer text,requested_level text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare rev bigint;old_meta jsonb;old_room jsonb;new_room jsonb;mapped papa_space_streamers%rowtype;
 room_name text;before_level text;ext_id text;old_id text;new_id text;moved int:=0;touched int;
 this_hour timestamptz:=date_trunc('hour',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei';from_hour timestamptz;
begin
 if not papa_management_is_president(subject) then raise exception 'MANAGEMENT_ACCESS_DENIED';end if;
 if requested_level is null or requested_level not in ('open','trial','closed') then raise exception 'STREAMER_LEVEL_INVALID';end if;
 select revision into rev from papa_v2_revision where id=1 for update;
 select data into old_meta from papa_v2_entities where kind='meta' and id='1' for update;
 select room into old_room from jsonb_array_elements(case when jsonb_typeof(old_meta->'streamers')='array'
  then old_meta->'streamers' else '[]'::jsonb end) room where room->>'id'=requested_streamer limit 1;
 select * into mapped from papa_space_streamers where streamer_id=requested_streamer for update;
 if old_room is null or mapped.streamer_id is null or mapped.deleted_at is not null
  or not exists(select 1 from papa_spaces where id=mapped.space_id and status='active' and deleted_at is null)
 then raise exception 'STREAMER_NOT_FOUND';end if;
 if mapped.archived_at is not null then raise exception 'STREAMER_ARCHIVED';end if;
 if requested_streamer='papa' and requested_level<>'open' then raise exception 'STREAMER_PROTECTED';end if;
 before_level=papa_room_state(old_room);
 room_name=btrim(coalesce(nullif(btrim(old_room->>'display_name'),''),old_room->>'slug',requested_streamer));
 if before_level<>requested_level then
  new_room=(old_room-'trial')||jsonb_build_object('active',requested_level='open',
   'updated_at',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
   ||case when requested_level='trial' then jsonb_build_object('trial',true) else '{}'::jsonb end;
  rev=papa_release_b_commit(rev,jsonb_build_array(jsonb_build_object('kind','meta','id','1','data',
    jsonb_set(old_meta,'{streamers}',(select jsonb_agg(case when room->>'id'=requested_streamer then new_room else room end order by ordinal)
     from jsonb_array_elements(old_meta->'streamers') with ordinality rooms(room,ordinal))))),'[]'::jsonb,
   jsonb_build_object('role','super_admin','account_id',subject::text,'space_id',mapped.space_id,
    'streamer_id',requested_streamer,'action','streamer'),'[]'::jsonb);
 end if;
 if requested_level='open' then
  select id into ext_id from papa_host_ext where space_id=mapped.space_id and name=room_name and deleted_at is null;
  old_id=ext_id;new_id=requested_streamer;
  -- 這個小時主持已經手動記了數字，就從下一個小時開始換，數字才不會不見。
  from_hour=this_hour+case when exists(select 1 from papa_host_hourly h where h.space_id=mapped.space_id and h.hour=this_hour
   and h.subject=ext_id and (h.pulls>0 or h.live>0 or h.gold>0 or h.gold_asked>0 or h.busy or h.note<>'')) then interval '1 hour' else interval '0' end;
 else
  insert into papa_host_ext(space_id,name) values(mapped.space_id,room_name) on conflict do nothing;
  select id into ext_id from papa_host_ext where space_id=mapped.space_id and name=room_name and deleted_at is null;
  old_id=requested_streamer;new_id=ext_id;
  from_hour=this_hour+case when exists(select 1 from papa_events where streamer_id=requested_streamer
   and entity_kind in ('queue','ledger') and created_at>=this_hour) then interval '1 hour' else interval '0' end;
 end if;
 if old_id is not null and new_id is not null then
  update papa_host_schedule set lineup=case when new_id=any(lineup) then array_remove(lineup,old_id) else array_replace(lineup,old_id,new_id) end
   where space_id=mapped.space_id and hour>=from_hour and old_id=any(lineup);
  get diagnostics touched=row_count;moved=moved+touched;
  update papa_host_shift set
    lineup=case when new_id=any(lineup) then array_remove(lineup,old_id) else array_replace(lineup,old_id,new_id) end,
    unassigned=case when new_id=any(unassigned) then array_remove(unassigned,old_id) else array_replace(unassigned,old_id,new_id) end
   where space_id=mapped.space_id and hour>=from_hour and (old_id=any(lineup) or old_id=any(unassigned));
  get diagnostics touched=row_count;moved=moved+touched;
 end if;
 return jsonb_build_object('streamerId',requested_streamer,'name',room_name,'before',before_level,'level',requested_level,'boardMoved',moved,'revision',rev);
end $$;

revoke all on function public.papa_room_state(jsonb) from public,anon,authenticated;
revoke all on function public.papa_streamer_open_level(uuid,text,text) from public,anon,authenticated;
grant execute on function public.papa_room_state(jsonb) to service_role;
grant execute on function public.papa_streamer_open_level(uuid,text,text) to service_role;
notify pgrst,'reload schema';
