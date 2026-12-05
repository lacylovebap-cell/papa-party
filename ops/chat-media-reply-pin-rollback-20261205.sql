-- 還原 12.05-MEDIA.1（新增的欄位與資料表保留資料，只停用新功能入口）
drop function if exists public.papa_chat_send_rich_in_space(text,text,text,text,text,uuid,text,text,text,jsonb,jsonb,bigint);
drop function if exists public.papa_chat_pin_set(text,text,bigint,text,boolean);
drop function if exists public.papa_chat_pins_get(text,text);
do $$ declare def text; p text; begin
 def:=pg_get_functiondef('public.papa_chat_page_in_space(text,text,bigint,bigint,text,jsonb)'::regprocedure);
 p:=replace(def,'select id,seq,sender_side,body,created_at,attachments,reply_to from papa_chat_messages','select id,seq,sender_side,body,created_at from papa_chat_messages');
 if p<>def then execute p; end if;
end $$;
-- 若要連資料一起移除（會失去附件紀錄，需另行清 Cloudinary）：
-- drop table public.papa_chat_pins; drop table public.papa_media; drop table public.papa_media_state;
-- alter table public.papa_chat_messages drop column attachments, drop column reply_to;
