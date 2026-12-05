-- 12.05-TAGS.3 共同版本「使用此版本的主播」清單回傳每首歌是否隱藏（只多一個欄位，不改篩選）
do $$ declare def text; p text; begin
 def:=pg_get_functiondef('public.papa_catalog_variant_rooms_v3_in_space(uuid,integer,integer,text)'::regprocedure);
 p:=replace(def,$a$e.data->>'title' title,e.data->>'artist' artist$a$,$a$e.data->>'title' title,e.data->>'artist' artist,coalesce((e.data->>'hidden')::boolean,false) hidden$a$);
 p:=replace(p,$a$'title',v.title,'artist',v.artist)$a$,$a$'title',v.title,'artist',v.artist,'hidden',v.hidden)$a$);
 if p=def or position('''hidden'',v.hidden' in p)=0 then raise exception 'PATCH_NOOP';end if;
 execute p;
end $$;
-- 還原：把上面兩個 replace 反過來執行即可（移除 hidden 欄位）。
