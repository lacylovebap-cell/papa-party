-- 訊息中心六分類（v2）。只新增函式，不修改既有 v1 函式、資料表、RLS 或通知資料。
-- 權限範圍沿用 papa_notice_category_scope（同一個 recipient／空間／主播判斷），只換「類型→分類」對應。
-- 分類：system 系統通知、catalog 共同曲庫、activity 空間與主播動態、message 私訊、board 留言、wish 許願；all 只用於列表與已讀。
-- Rollback：ops/notice-categories-v2-rollback-20261130.sql

create or replace function public.papa_notice_category_v2(notice_type text, notice_entity text)
returns text language sql immutable set search_path to 'public' as $$
 select case
  when notice_type='message' then 'message'
  when notice_type in ('comment','announcement') then 'board'
  when notice_type='wish' then 'wish'
  when notice_type='system' and coalesce(notice_entity,'') like 'catalog%' then 'catalog'
  when notice_type in ('system','delivery') then 'system'
  else 'activity' end;
$$;

create or replace function public.papa_notice_category_counts_v2(requested_space text, requested_room text, actor_context jsonb, scope_mode text default 'room')
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare scope jsonb;pref jsonb;totals jsonb;unread_categories jsonb;unread_types jsonb;badge_categories jsonb;
 zero constant jsonb:='{"system":0,"catalog":0,"activity":0,"message":0,"board":0,"wish":0}'::jsonb;
begin
 scope=public.papa_notice_category_scope(requested_space,requested_room,actor_context,scope_mode);
 pref=coalesce(public.papa_notice_center_preferences_json(requested_space,requested_room,actor_context,scope_mode),'{}'::jsonb);
 with selected as (
  select n.type,n.read_at,public.papa_notice_category_v2(n.type,n.entity_id) category,
   (pref->'types'->public.papa_notice_preference_type(n.type)->>'center') is distinct from 'false' visible,
   (pref->'types'->public.papa_notice_preference_type(n.type)->>'badge') is distinct from 'false' badge_enabled
  from public.papa_notifications n join public.papa_space_streamers m on m.streamer_id=n.streamer_id and m.space_id=n.space_id
  where n.space_id=requested_space and n.recipient=scope->>'recipient' and (scope_mode='space' or n.streamer_id=requested_room)
 ), grouped as (
  select category,count(*) filter(where visible) total,count(*) filter(where visible and read_at is null) unread,
   count(*) filter(where badge_enabled and read_at is null) badge_unread
  from selected group by category
 ), types as (select type,count(*) unread from selected where read_at is null group by type)
 select (select coalesce(jsonb_object_agg(category,total),'{}'::jsonb) from grouped),
  (select coalesce(jsonb_object_agg(category,unread),'{}'::jsonb) from grouped),
  (select coalesce(jsonb_object_agg(type,unread),'{}'::jsonb) from types),
  (select coalesce(jsonb_object_agg(category,badge_unread),'{}'::jsonb) from grouped)
 into totals,unread_categories,unread_types,badge_categories;
 return jsonb_build_object('version',1,'categories',2,'scope',scope-'recipient'-'preferencesRoom',
  'totalsByCategory',zero||totals,'unreadByCategory',zero||unread_categories,'unreadByType',unread_types,
  'badgeUnreadByCategory',zero||badge_categories);
end $function$;

create or replace function public.papa_notice_category_page_v2(requested_space text, requested_room text, actor_context jsonb, category_filter text, page_number integer default 0, scope_mode text default 'room', snapshot_at timestamptz default null, snapshot_id uuid default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare scope jsonb;pref jsonb;result jsonb;frozen public.papa_notice_page_snapshots%rowtype;selected_ids uuid[];cutoff timestamptz;snap_cat text;
begin
 scope=public.papa_notice_category_scope(requested_space,requested_room,actor_context,scope_mode);
 if category_filter is null or category_filter not in ('all','system','catalog','activity','message','board','wish')
  or page_number is null or page_number<0 or page_number>100000 or snapshot_at>now()
 then raise exception 'NOTICE_PAGE_INVALID';end if;
 snap_cat='v2:'||category_filter; -- 與 v1 快照分開，避免互用
 pref=coalesce(public.papa_notice_center_preferences_json(requested_space,requested_room,actor_context,scope_mode),'{}'::jsonb);
 if snapshot_id is null then
  delete from public.papa_notice_page_snapshots where id in
   (select id from public.papa_notice_page_snapshots where expires_at<now() order by expires_at limit 100);
  cutoff=coalesce(snapshot_at,now());
  select coalesce(array_agg(n.id order by n.created_at desc,n.id desc),'{}'::uuid[]) into selected_ids
  from (select n.id,n.created_at from public.papa_notifications n
   join public.papa_space_streamers m on m.streamer_id=n.streamer_id and m.space_id=n.space_id
   where n.space_id=requested_space and n.recipient=scope->>'recipient'
    and (scope_mode='space' or n.streamer_id=requested_room)
    and (category_filter='all' or public.papa_notice_category_v2(n.type,n.entity_id)=category_filter) and n.created_at<=cutoff
    and (pref->'types'->public.papa_notice_preference_type(n.type)->>'center') is distinct from 'false'
   order by n.created_at desc,n.id desc limit 100001) n;
  if cardinality(selected_ids)>100000 then raise exception 'NOTICE_SNAPSHOT_TOO_LARGE';end if;
  insert into public.papa_notice_page_snapshots(space_id,room_id,recipient,account_id,actor_role,scope_mode,
   category,preferences_hash,notice_ids,snapshot_at,expires_at)
  values(requested_space,requested_room,scope->>'recipient',(actor_context->>'account_id')::uuid,
   actor_context->>'role',scope_mode,snap_cat,md5(pref::text),selected_ids,cutoff,now()+interval '15 minutes')
  returning * into frozen;
 else
  select * into frozen from public.papa_notice_page_snapshots where id=snapshot_id;
  if not found or frozen.expires_at<=now() or frozen.space_id<>requested_space or frozen.room_id<>requested_room
   or frozen.recipient<>scope->>'recipient' or frozen.account_id<>(actor_context->>'account_id')::uuid
   or frozen.actor_role<>actor_context->>'role' or frozen.scope_mode<>scope_mode or frozen.category<>snap_cat
   or frozen.preferences_hash<>md5(pref::text)
  then raise exception 'NOTICE_SNAPSHOT_INVALID';end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'space_id',n.space_id,'streamer_id',n.streamer_id,
  'streamer_name',n.streamer_name,'recipient',n.recipient,'type',n.type,'level',n.level,'body',n.body,
  'entity_id',n.entity_id,'created_at',n.created_at,'read_at',n.read_at,'category',n.category) order by n.position),'[]'::jsonb)
 into result from (
  select n.id,n.space_id,n.streamer_id,n.streamer_name,n.recipient,n.type,n.level,n.body,n.entity_id,n.created_at,n.read_at,
   public.papa_notice_category_v2(n.type,n.entity_id) category,chosen.position
  from unnest(frozen.notice_ids[(page_number*50+1):((page_number+1)*50)]) with ordinality as chosen(value,position)
  join public.papa_notifications n on n.id=chosen.value
  join public.papa_space_streamers m on m.streamer_id=n.streamer_id and m.space_id=n.space_id
  where n.space_id=requested_space and n.recipient=scope->>'recipient'
   and (scope_mode='space' or n.streamer_id=requested_room)
   and (category_filter='all' or public.papa_notice_category_v2(n.type,n.entity_id)=category_filter)
   and (pref->'types'->public.papa_notice_preference_type(n.type)->>'center') is distinct from 'false'
  order by chosen.position
 ) n;
 return jsonb_build_object('version',1,'categories',2,'scope',scope-'recipient'-'preferencesRoom','category',category_filter,
  'page',page_number,'pageSize',50,'total',cardinality(frozen.notice_ids),'snapshotAt',frozen.snapshot_at,'snapshotId',frozen.id,
  'rows',result,'hasMore',(page_number+1)*50<cardinality(frozen.notice_ids));
end $function$;

create or replace function public.papa_notice_category_read_v2(requested_space text, requested_room text, actor_context jsonb, category_filter text, notice_ids uuid[] default null, scope_mode text default 'room')
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare scope jsonb;pref jsonb;marked bigint;
begin
 scope=public.papa_notice_category_scope(requested_space,requested_room,actor_context,scope_mode);
 if category_filter is null or category_filter not in ('all','system','catalog','activity','message','board','wish')
  or notice_ids is not null and (cardinality(notice_ids)>50 or array_position(notice_ids,null) is not null)
  -- 「全部」只允許標記指定的通知，不允許一鍵把所有分類（含私訊）整批清除
  or category_filter='all' and notice_ids is null
 then raise exception 'NOTICE_READ_INVALID';end if;
 pref=coalesce(public.papa_notice_center_preferences_json(requested_space,requested_room,actor_context,scope_mode),'{}'::jsonb);
 update public.papa_notifications n set read_at=now()
 from public.papa_space_streamers m
 where m.streamer_id=n.streamer_id and m.space_id=n.space_id
  and n.space_id=requested_space and n.recipient=scope->>'recipient'
  and (scope_mode='space' or n.streamer_id=requested_room)
  and (category_filter='all' or public.papa_notice_category_v2(n.type,n.entity_id)=category_filter) and n.read_at is null
  and (pref->'types'->public.papa_notice_preference_type(n.type)->>'center') is distinct from 'false'
  and (notice_ids is null or n.id=any(notice_ids));
 get diagnostics marked=row_count;
 return jsonb_build_object('version',1,'categories',2,'scope',scope-'recipient'-'preferencesRoom','category',category_filter,'marked',marked);
end $function$;

revoke all on function public.papa_notice_category_v2(text,text) from public,anon,authenticated;
revoke all on function public.papa_notice_category_counts_v2(text,text,jsonb,text) from public,anon,authenticated;
revoke all on function public.papa_notice_category_page_v2(text,text,jsonb,text,integer,text,timestamptz,uuid) from public,anon,authenticated;
revoke all on function public.papa_notice_category_read_v2(text,text,jsonb,text,uuid[],text) from public,anon,authenticated;
grant execute on function public.papa_notice_category_v2(text,text) to service_role;
grant execute on function public.papa_notice_category_counts_v2(text,text,jsonb,text) to service_role;
grant execute on function public.papa_notice_category_page_v2(text,text,jsonb,text,integer,text,timestamptz,uuid) to service_role;
grant execute on function public.papa_notice_category_read_v2(text,text,jsonb,text,uuid[],text) to service_role;

-- 2026-11-30 後續（migration notice_categories_v2_merge_into_activity）：怕怕決定不需要「系統」與「共同曲庫」分頁，
-- papa_notice_category_v2 改為 message／board／wish／其餘一律 activity。v1 不變。
