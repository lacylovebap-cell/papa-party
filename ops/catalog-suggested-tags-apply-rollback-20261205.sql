-- 回滾 12.05-TAG.2：把兩個函式改回原樣（原 md5 batch_add=6701e3eb… search=a5f3372a…）
do $$
declare d text; n text;
begin
 select pg_get_functiondef('public.papa_catalog_batch_add(text,uuid[],text,text)'::regprocedure) into d;
 n=replace(replace(d,'for v in select sv.id,sv.suggested_tags,sv.title,','for v in select sv.id,sv.title,'),'''tags'',to_jsonb(coalesce(v.suggested_tags,''{}''::text[])),''new''','''tags'',''[]''::jsonb,''new''');
 execute n;
 select pg_get_functiondef('public.papa_catalog_search_filtered_v2(text,integer,integer,text,text,text,text,text,text,text,text,text)'::regprocedure) into d;
 execute replace(d,',v.suggested_tags as "suggestedTags"','');
end $$;
do $$ declare d text; begin
 select pg_get_functiondef('papa_catalog_families_page_v4_in_space(text,text,integer,integer,text,text,text,text,text,text,text)'::regprocedure) into d;
 execute replace(d,',''suggestedTags'',(select sv.suggested_tags from papa_catalog_variants sv where sv.id=v.id))',')');
end $$;
