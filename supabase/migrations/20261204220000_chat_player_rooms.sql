-- 12.04-DM.1 玩家的跨主播私訊列表（唯讀）：每個主播台最後一則訊息＋玩家未讀數。不改任何已讀資料。
create or replace function public.papa_chat_player_rooms(p_player text, p_rooms text[])
returns table(streamer_id text, last_body text, last_side text, last_at timestamptz, unread integer)
language sql stable set search_path to 'public' as $$
 select r.streamer_id, m.body, m.sender_side, m.created_at,
  (select count(*)::int from public.papa_chat_messages x
    where x.streamer_id=r.streamer_id and x.player_id=p_player and x.sender_side<>'player'
      and x.seq>coalesce((select last_seq from public.papa_chat_reads cr where cr.streamer_id=r.streamer_id and cr.player_id=p_player and cr.reader='player'),0))
 from unnest(p_rooms) as r(streamer_id)
 cross join lateral (select body,sender_side,created_at from public.papa_chat_messages m
   where m.streamer_id=r.streamer_id and m.player_id=p_player order by m.seq desc limit 1) m;
$$;
revoke all on function public.papa_chat_player_rooms(text,text[]) from public, anon, authenticated;
grant execute on function public.papa_chat_player_rooms(text,text[]) to service_role;
