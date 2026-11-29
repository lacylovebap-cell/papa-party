-- Rollback for 20261130 chat mute/block/flood limit: restore original papa_chat_send (2-second rate limit only) and drop block objects.
create or replace function papa_chat_send(room text,player text,side text,sender text,content text,request_id uuid,room_name text,player_name text) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare m papa_chat_messages;
begin
 perform pg_advisory_xact_lock(hashtextextended(room||':'||player||':'||sender,0));
 select * into m from papa_chat_messages where streamer_id=room and player_id=player and sender_id=sender and client_id=request_id;
 if m.id is not null then
  if m.body<>content then raise exception 'CHAT_REQUEST_REUSED';end if;
  return to_jsonb(m);
 end if;
 if exists(select 1 from papa_chat_messages where streamer_id=room and player_id=player and sender_id=sender and created_at>now()-interval '2 seconds') then raise exception 'CHAT_RATE_LIMIT';end if;
 insert into papa_chat_messages(streamer_id,player_id,sender_side,sender_id,body,client_id) values(room,player,side,sender,content,request_id) returning * into m;
 insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
 values(room,room_name,case when side='player' then '__admin__' else player end,'message',2,room_name||'｜'||case when side='player' then player_name||' 傳來私人訊息' else '你收到新的私人訊息' end,m.id::text);
 insert into papa_events(streamer_id,entity_kind,entity_id,action,actor_role,actor_player_id,effective_at,after_data)
 values(room,'chat',m.id::text,'chat_send',case when side='player' then 'player' else 'manager' end,case when side='player' then player else null end,m.created_at::text,jsonb_build_object('player_id',player,'sender_side',side));
 return to_jsonb(m);
end $function$;
drop function if exists papa_chat_block_get(text,text,text);
drop function if exists papa_chat_block_set(text,text,text,text);
drop table if exists papa_chat_blocks;
