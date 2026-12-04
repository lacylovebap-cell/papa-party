-- 12.05-TAG.2 共同曲庫（家族列表）每個版本回傳建議標籤 suggestedTags
do $$ declare d text; n text; begin
 select pg_get_functiondef('papa_catalog_families_page_v4_in_space(text,text,integer,integer,text,text,text,text,text,text,text)'::regprocedure) into d;
 n=replace(d,'''lyricProposalCount'',v.proposal_count)','''lyricProposalCount'',v.proposal_count,''suggestedTags'',(select sv.suggested_tags from papa_catalog_variants sv where sv.id=v.id))');
 if n=d then raise exception 'TAG2_FAMILIES_PATCH_FAILED'; end if;
 execute n;
end $$;
