-- 1.01-EASY.1 一首歌只算一則：同一首歌的「收到、準備好、唱完」和剛好扣的那筆存歌，紅點只算 1。
-- 只改「數字怎麼數」，每一則通知都還在，已讀、推播、聲音都不動。還原：ops/notice-one-song-rollback-20270101.sql
create or replace function public.papa_notice_category_counts_v2(requested_space text, requested_room text, actor_context jsonb, scope_mode text default 'room'::text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
 set statement_timeout to '30s'
as $function$
declare scope jsonb;pref jsonb;totals jsonb;unread_categories jsonb;unread_types jsonb;badge_categories jsonb;
 zero constant jsonb:='{"system":0,"catalog":0,"activity":0,"message":0,"board":0,"wish":0}'::jsonb;
begin
 scope=public.papa_notice_category_scope(requested_space,requested_room,actor_context,scope_mode);
 pref=coalesce(public.papa_notice_center_preferences_json(requested_space,requested_room,actor_context,scope_mode),'{}'::jsonb);
 with selected as (
  select n.type,n.read_at,public.papa_notice_category_v2(n.type,n.entity_id) category,
   (pref->'types'->public.papa_notice_preference_type(n.type)->>'center') is distinct from 'false' visible,
   (pref->'types'->public.papa_notice_preference_type(n.type)->>'badge') is distinct from 'false' badge_enabled,
   -- 同一首歌用同一個代號；已經讀過的不用找，省時間
   case when n.read_at is not null then null
    when n.entity_id is not null and n.type in ('live','saved','accepted','ready','call','completed','cancel','status') then n.streamer_id||'|'||n.entity_id
    when n.type='credit' then coalesce((select c.streamer_id||'|'||c.entity_id from public.papa_notifications c
      where c.recipient=n.recipient and c.streamer_id=n.streamer_id and c.type='completed' and c.entity_id is not null and c.read_at is null
       and c.created_at between n.created_at-interval '15 seconds' and n.created_at+interval '15 seconds'
      order by abs(extract(epoch from c.created_at-n.created_at)) limit 1),n.id::text)
    else n.id::text end one
  from public.papa_notifications n join public.papa_space_streamers m on m.streamer_id=n.streamer_id and m.space_id=n.space_id
  where n.space_id=requested_space and n.recipient=scope->>'recipient' and (scope_mode='space' or n.streamer_id=requested_room)
 ), grouped as (
  select category,count(*) filter(where visible) total,count(distinct one) filter(where visible and read_at is null) unread,
   count(distinct one) filter(where badge_enabled and read_at is null) badge_unread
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
