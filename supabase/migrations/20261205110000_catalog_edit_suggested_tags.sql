-- 12.05-TAGS.1 共同曲庫建議標籤可在「編輯共同歌曲主資料」修改（總裁用）
-- 只加欄位白名單與解析；不改讀取、RLS、Realtime。標籤以頓號／逗號／空白分隔的字串傳入。
create or replace function public.papa_catalog_parse_tags(t text) returns text[]
 language sql immutable set search_path=public as $$
 select coalesce(array(select x from (select distinct on (x) x,ord from (
   select btrim(s) x,ord from regexp_split_to_table(coalesce(t,''),'[,，、\s]+') with ordinality as r(s,ord)) q
  where x<>'' and length(x)<=20 order by x,ord) d order by ord limit 12),'{}'::text[]);
$$;

do $$
declare def text; patched text;
begin
 def:=pg_get_functiondef('public.papa_catalog_update_variant_full(uuid,jsonb,jsonb,timestamptz,text)'::regprocedure);
 patched:=replace(def,$a$('versionKind','performerDetail','versionNote')) or$a$,$a$('versionKind','performerDetail','versionNote','suggestedTags')) or$a$);
 patched:=replace(patched,$a$(details ? 'versionNote' and (jsonb_typeof(details->'versionNote')<>'string' or length(details->>'versionNote')>500))$a$,
  $a$(details ? 'versionNote' and (jsonb_typeof(details->'versionNote')<>'string' or length(details->>'versionNote')>500)) or
  (details ? 'suggestedTags' and (jsonb_typeof(details->'suggestedTags')<>'string' or length(details->>'suggestedTags')>300))$a$);
 patched:=replace(patched,$a$version_note=case when details ? 'versionNote' then trim(details->>'versionNote') else version_note end,$a$,
  $a$version_note=case when details ? 'versionNote' then trim(details->>'versionNote') else version_note end,
  suggested_tags=case when details ? 'suggestedTags' then papa_catalog_parse_tags(details->>'suggestedTags') else suggested_tags end,$a$);
 if patched=def or position('suggestedTags' in patched)=0 then raise exception 'PATCH_NOOP_UPDATE_FULL';end if;
 execute patched;

 def:=pg_get_functiondef('public.papa_catalog_variant_info(uuid)'::regprocedure);
 patched:=replace(def,$a$'updatedAt',v.updated_at,'active',v.active)$a$,$a$'updatedAt',v.updated_at,'active',v.active,'suggestedTags',to_jsonb(coalesce(v.suggested_tags,'{}'::text[])))$a$);
 if patched=def then raise exception 'PATCH_NOOP_VARIANT_INFO';end if;
 execute patched;
end $$;
