-- 12.05-TAG.2 加入歌本時預設帶入共同曲庫建議標籤；搜尋結果回傳 suggestedTags 供前端顯示。
-- 只做字串替換既有函式，替換失敗即中止（避免半套）。
do $$
declare d text; n text;
begin
 select pg_get_functiondef('public.papa_catalog_batch_add(text,uuid[],text,text)'::regprocedure) into d;
 n=replace(d,'for v in select sv.id,sv.title,','for v in select sv.id,sv.suggested_tags,sv.title,');
 n=replace(n,'''tags'',''[]''::jsonb,''new''','''tags'',to_jsonb(coalesce(v.suggested_tags,''{}''::text[])),''new''');
 if n=d or position('to_jsonb(coalesce(v.suggested_tags' in n)=0 or position('sv.suggested_tags' in n)=0 then raise exception 'TAG2_BATCH_PATCH_FAILED'; end if;
 execute n;
 select pg_get_functiondef('public.papa_catalog_search_filtered_v2(text,integer,integer,text,text,text,text,text,text,text,text,text)'::regprocedure) into d;
 n=replace(d,'coalesce(member.already_added,false) as "alreadyAdded"','coalesce(member.already_added,false) as "alreadyAdded",v.suggested_tags as "suggestedTags"');
 if n=d then raise exception 'TAG2_SEARCH_PATCH_FAILED'; end if;
 execute n;
end $$;
