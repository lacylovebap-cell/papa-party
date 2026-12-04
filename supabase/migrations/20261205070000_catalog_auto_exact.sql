-- 12.05-CAT.2 歌名、歌手、語言、版本都跟共同曲庫某一版本完全相同（且只有一個）→ 自動綁定、不送審。
-- 演唱類型不同（例如女歌手被選成男歌手）也算同一首，以共同曲庫為準。其他情況照舊送審。
create or replace function public.papa_catalog_index_song() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare cand record; target uuid; n int;
begin
 if NEW.kind<>'songs' or coalesce(NEW.data->>'streamer_id','')='' then return NEW; end if;
 begin
  insert into papa_catalog_candidates(streamer_id,song_id,source_hash,source_revision,
   title,artist,language_text,performer_type_text,version_label,title_key,artist_key)
  values(NEW.data->>'streamer_id',NEW.id,papa_catalog_source_hash(NEW.data),
   coalesce((select revision from papa_v2_revision where id=1),0),
   coalesce(NEW.data->>'title',''),coalesce(NEW.data->>'artist',''),
   coalesce(NEW.data->>'cat',''),coalesce(NEW.data->>'artistType',''),
   coalesce(NEW.data->>'version',''),papa_catalog_normalize(coalesce(NEW.data->>'title','')),
   papa_catalog_normalize(coalesce(NEW.data->>'artist','')))
  on conflict(streamer_id,song_id) do update set
   source_hash=excluded.source_hash,source_revision=excluded.source_revision,
   title=excluded.title,artist=excluded.artist,language_text=excluded.language_text,
   performer_type_text=excluded.performer_type_text,version_label=excluded.version_label,
   title_key=excluded.title_key,artist_key=excluded.artist_key,
   status=case when papa_catalog_candidates.source_hash<>excluded.source_hash then 'pending' else papa_catalog_candidates.status end,
   reviewed_by=case when papa_catalog_candidates.source_hash<>excluded.source_hash then null else papa_catalog_candidates.reviewed_by end,
   reviewed_at=case when papa_catalog_candidates.source_hash<>excluded.source_hash then null else papa_catalog_candidates.reviewed_at end,
   updated_at=now()
  where papa_catalog_candidates.source_hash is distinct from excluded.source_hash;
  -- 完全相同就自動綁定（失敗不影響送審）
  begin
  select * into cand from papa_catalog_candidates where streamer_id=NEW.data->>'streamer_id' and song_id=NEW.id;
  if found and cand.status='pending' and cand.preferred_family is null then
   select count(*),min(v.id::text)::uuid into n,target from papa_catalog_variants v join papa_catalog_families f on f.id=v.family_id and f.active
    where v.active and papa_catalog_normalize(v.title)=cand.title_key and papa_catalog_normalize(v.artist)=cand.artist_key
     and coalesce(v.language_text,'')=coalesce(cand.language_text,'') and papa_catalog_normalize(coalesce(v.version_label,''))=papa_catalog_normalize(coalesce(cand.version_label,''));
   if n=1 then
    insert into papa_catalog_song_links(streamer_id,song_id,variant_id,source_hash) values(cand.streamer_id,cand.song_id,target,cand.source_hash)
     on conflict on constraint papa_catalog_song_links_pkey do update set variant_id=excluded.variant_id,source_hash=excluded.source_hash,linked_at=now();
    insert into papa_catalog_lyric_selections(streamer_id,song_id,variant_id,mode,body)
     values(cand.streamer_id,cand.song_id,target,case when trim(coalesce(NEW.data->>'lyrics',''))<>'' then 'own' else 'shared' end,case when trim(coalesce(NEW.data->>'lyrics',''))<>'' then NEW.data->>'lyrics' end)
     on conflict on constraint papa_catalog_lyric_selections_pkey do nothing;
    update papa_catalog_candidates set status='approved',reviewed_by='auto:exact',reviewed_at=now(),updated_at=now() where id=cand.id;
   end if;
  end if;
  exception when others then null;
  end;
 exception when others then
  null;
 end;
 return NEW;
end $function$;
