-- 12.05-FIX.3 共同曲庫「加入歌本」：自動配對觸發器已先建好連結，batch_add 改為 upsert，避免主鍵衝突整批失敗。
do $$
declare d text; n text;
begin
 select pg_get_functiondef('public.papa_catalog_batch_add(text,uuid[],text,text)'::regprocedure) into d;
 n=replace(d,'values(room_id,song_key,v.id,papa_catalog_source_hash(song_data));',
  'values(room_id,song_key,v.id,papa_catalog_source_hash(song_data))
   on conflict on constraint papa_catalog_song_links_pkey do update set variant_id=excluded.variant_id,source_hash=excluded.source_hash,linked_at=now();');
 n=replace(n,'case when lyrics_mode=''shared'' then null else coalesce(copied_body,'''') end);',
  'case when lyrics_mode=''shared'' then null else coalesce(copied_body,'''') end)
   on conflict on constraint papa_catalog_lyric_selections_pkey do update set variant_id=excluded.variant_id,mode=excluded.mode,body=excluded.body;');
 if (length(n)-length(d))<100 or position('papa_catalog_lyric_selections_pkey' in n)=0 or position('papa_catalog_song_links_pkey' in n)=0 then raise exception 'FIX3_PATCH_FAILED'; end if;
 execute n;
end $$;
