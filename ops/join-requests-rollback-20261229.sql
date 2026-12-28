-- 退回 12.29-JOIN.1：先把網站和 party-api 退回前一版，再跑這份。已經審核建好的玩家檔案不會動。
drop function if exists public.papa_join_password_done(text);
drop function if exists public.papa_join_request_decide(uuid,text,text,text);
drop function if exists public.papa_join_request_add(text,text,text,text,text,text,text,text,text);
drop function if exists public.papa_join_player_names();
drop table if exists public.papa_join_requests;
