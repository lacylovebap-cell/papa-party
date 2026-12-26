-- 回滾 202612260003_catalog_auto_check.sql：新歌回到「先送審、總裁自己決定」。
-- 已經加進曲庫的歌、版本、連結都留著，不會刪資料；還在核對、還沒看的歌會回到「單筆審核」。
-- 前端也要一起退回（舊的審核畫面才看得到待審的歌）。papa_catalog_variants.origin 欄位和記住的錯字留著，沒有影響。
-- 想連資料都回到上線前：papa_release_backups 的 12.26-CAT.1-before 有當時每一首歌、每一個連結。
begin;
select cron.unschedule('papa-catalog-check') where exists(select 1 from cron.job where jobname='papa-catalog-check');
drop trigger if exists papa_catalog_look_notice_t on papa_catalog_checks;
drop trigger if exists papa_catalog_link_moved_t on papa_catalog_song_links;
drop trigger if exists papa_catalog_link_gone_t on papa_catalog_song_links;
drop trigger if exists papa_catalog_auto_lock_t on papa_catalog_variants;
drop trigger if exists papa_catalog_auto_lock_t on papa_catalog_families;
drop trigger if exists papa_catalog_auto_lock_t on papa_catalog_song_links;
CREATE OR REPLACE FUNCTION public.papa_catalog_index_song()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
drop function if exists papa_catalog_look_notice();
drop trigger if exists papa_catalog_check_call_t on papa_catalog_checks;
drop function if exists papa_catalog_check_call();
drop function if exists papa_catalog_check_end(boolean);
drop function if exists papa_catalog_check_begin();
drop function if exists papa_catalog_check_kick();
drop table if exists papa_catalog_check_run;
drop function if exists papa_catalog_check_decide(uuid,timestamptz,text,jsonb,text);
drop function if exists papa_catalog_song_text(text,text,uuid,text,text,text);
drop function if exists papa_catalog_check_page(int,int,boolean);
drop function if exists papa_catalog_checks_open();
drop function if exists papa_catalog_check_due();
drop function if exists papa_catalog_check_later(uuid,text);
drop function if exists papa_catalog_check_save(uuid,text,boolean,jsonb,jsonb,text);
drop function if exists papa_catalog_check_claim(int,uuid);
drop function if exists papa_catalog_singer_types(text[]);
drop function if exists papa_catalog_check_hints(text,text,uuid);
drop function if exists papa_catalog_redecide(uuid,timestamptz,text,uuid,jsonb,text);
drop function if exists papa_catalog_redecide_options(uuid);
drop function if exists papa_catalog_recent(int,int,text);
drop function if exists papa_catalog_auto_summary();
drop function if exists papa_catalog_auto_judge(uuid);
drop function if exists papa_catalog_auto_apply(papa_catalog_candidates,jsonb,text);
drop function if exists papa_catalog_auto_plan(papa_catalog_candidates);
drop function if exists papa_catalog_auto_lock();
drop function if exists papa_catalog_link_moved();
drop function if exists papa_catalog_tidy_variant(uuid);
drop function if exists papa_catalog_look_alikes(text,text);
drop function if exists papa_catalog_human_touched(uuid);
drop function if exists papa_catalog_performer_of(text);
drop function if exists papa_catalog_performer_name(text);
drop function if exists papa_catalog_language_name(text);
drop function if exists papa_catalog_one_char_apart(text,text);
drop function if exists papa_catalog_version_clear(text);
drop function if exists papa_catalog_artist_canonical(text);
drop function if exists papa_catalog_artist_set(text);
drop function if exists papa_catalog_version_key(text,text);
drop table if exists papa_catalog_checks;
drop index if exists papa_catalog_variant_artist_key,papa_catalog_variant_off_key,papa_catalog_candidate_auto;
drop trigger if exists papa_catalog_pending_notice_t on papa_catalog_candidates;
create trigger papa_catalog_pending_notice_t after insert on papa_catalog_candidates referencing new table as new_rows for each statement execute function papa_catalog_pending_notice();
commit;
