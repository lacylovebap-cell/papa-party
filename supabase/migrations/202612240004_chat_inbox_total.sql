-- 12.24-DM.3 主播私訊列表可以跳頁：要知道總共有幾位玩家的對話（每頁 50 位），才能限制合法頁碼。
-- 只回傳一個數字；只有 service_role 能用（由 Edge Function 檢查身分後呼叫）。
create or replace function public.papa_chat_inbox_total(room text,owner_player text)
returns integer language sql stable security definer set search_path to 'public' as $$
 select count(distinct player_id)::integer from papa_chat_messages
 where streamer_id=room and (owner_player is null or player_id=owner_player);
$$;
revoke all on function public.papa_chat_inbox_total(text,text) from public,anon,authenticated;
grant execute on function public.papa_chat_inbox_total(text,text) to service_role;
