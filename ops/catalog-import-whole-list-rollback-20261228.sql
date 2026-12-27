-- 退回 202612280002_catalog_import_whole_list：拿掉兩支函式，權限名單改回原本的。已經匯入的歌都留著，不受影響。
begin;
do $$
declare def text;
begin
 select pg_get_functiondef('public.papa_management_guarded_rpc(text,jsonb,jsonb)'::regprocedure) into def;
 if position(',''papa_catalog_import_add''' in def)>0 then execute replace(def,',''papa_catalog_import_add''','');end if;
end $$;
drop function if exists public.papa_catalog_import_add(text,jsonb,text);
drop function if exists public.papa_catalog_import_index();
notify pgrst,'reload schema';
commit;
