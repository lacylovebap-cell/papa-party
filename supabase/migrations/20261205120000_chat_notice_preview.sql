-- 12.05-CHAT.2 私訊通知／推播顯示「誰傳了什麼」：前 20 字預覽，貼圖顯示「傳了貼圖「名稱」」。
-- 只改 papa_chat_send 內通知文字那一行；不改權限、頻率限制、封鎖、靜音與已讀。
-- 還原：ops/chat-notice-preview-rollback-20261205.sql
do $$ declare def text; p text; begin
 def:=pg_get_functiondef('public.papa_chat_send(text,text,text,text,text,uuid,text,text)'::regprocedure);
 p:=replace(def,
  $a$room_name||'｜'||case when side='player' then player_name||' 傳來私人訊息' else '你收到新的私人訊息' end$a$,
  $a$room_name||case when side='player' then '｜'||player_name else '' end||'：'||case when content ~ '^\[貼圖:[^]]+\]$' then '傳了貼圖「'||substring(content from '^\[貼圖:([^]]+)\]$')||'」' else left(regexp_replace(btrim(content),'\s+',' ','g'),20)||case when char_length(regexp_replace(btrim(content),'\s+',' ','g'))>20 then '…' else '' end end$a$);
 if p=def then raise exception 'PATCH_NOOP';end if;
 execute p;
end $$;
