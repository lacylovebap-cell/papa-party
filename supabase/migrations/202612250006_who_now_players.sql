-- 待播最下面的「目前誰在看」抓不到玩家：host-board 的 watchers（只有總裁帳號能叫）直接讀 papa_player_activity，
-- 但這張表當初連伺服器都沒開放讀，所以一直回 403，玩家那一區永遠是空的。
-- 只開放伺服器「讀」畫面用得到的六個欄位；裝置識別碼 actor_key 和寫入照舊不開放，瀏覽器（anon／authenticated）一樣讀不到。
-- 退回：revoke select(space_id,streamer_id,player_id,page,visible,last_seen) on public.papa_player_activity from service_role;
grant select(space_id,streamer_id,player_id,page,visible,last_seen) on public.papa_player_activity to service_role;
