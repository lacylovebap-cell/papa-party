-- 回滾 202612260003_catalog_auto_judge.sql：新歌回到「先送審、總裁自己決定」。
-- 已經自動整理好的歌、版本、連結都留著，不會刪資料；還在等 AI 的歌會回到「疑似重複」。
-- 前端也要一起退回（舊的審核畫面才看得到待審的歌）。papa_catalog_variants.origin 欄位留著，沒有影響。
begin;
drop trigger if exists papa_catalog_link_moved_t on papa_catalog_song_links;
drop trigger if exists papa_catalog_link_gone_t on papa_catalog_song_links;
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
CREATE OR REPLACE FUNCTION public.papa_song_analysis_due()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 select coalesce((select paused_until is null or paused_until<=now() from papa_song_analysis_state where id=1),true)
  and (select count(*) from papa_song_analysis_jobs where status='done' and finished_at>=date_trunc('day',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei')<40
  and exists(select 1 from papa_catalog_variants v where v.active and not exists(select 1 from papa_catalog_moods m where m.variant_id=v.id)
   and not exists(select 1 from papa_song_analysis_jobs j where j.variant_id=v.id and (j.status in ('done','failed') or j.status='working' and j.claimed_at>now()-interval '10 minutes')));
$function$
;
CREATE OR REPLACE FUNCTION public.papa_song_analysis_claim(p_limit integer DEFAULT 3)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare picked jsonb;left_today int;
begin
 perform pg_advisory_xact_lock(hashtext('papa_song_analysis'));
 if not papa_song_analysis_due() then return '[]'::jsonb;end if;
 left_today=40-(select count(*) from papa_song_analysis_jobs where status='done' and finished_at>=date_trunc('day',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei');
 with c as (
  select v.id from papa_catalog_variants v
  where v.active and not exists(select 1 from papa_catalog_moods m where m.variant_id=v.id)
   and not exists(select 1 from papa_song_analysis_jobs j where j.variant_id=v.id and (j.status in ('done','failed') or j.status='working' and j.claimed_at>now()-interval '10 minutes'))
  order by v.created_at limit least(greatest(p_limit,1),5,left_today)),
 ins as (insert into papa_song_analysis_jobs(variant_id,status,claimed_at) select id,'working',now() from c
  on conflict(variant_id) do update set status='working',claimed_at=now() returning variant_id)
 select coalesce(jsonb_agg(jsonb_build_object('variantId',v.id,'title',v.title,'artist',v.artist,'language',coalesce(nullif(v.language_text,''),v.language_id,''),'version',coalesce(v.version_label,''),
   'lyrics',coalesce((select r.body from papa_catalog_lyric_revisions r where r.variant_id=v.id and r.active and trim(r.body)<>'' order by r.revision desc limit 1),''))),'[]')
  into picked from papa_catalog_variants v where v.id in (select variant_id from ins);
 update papa_song_analysis_state set last_run=now() where id=1;
 return picked;
end $function$
;
CREATE OR REPLACE FUNCTION public.papa_song_analysis_finish(p_variant uuid, p jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ok boolean;
begin
 insert into papa_catalog_moods(variant_id,theme,moods,tempo,energy,valence,vibes,scenes,genres,images,reliable,energy_unsure,caution,batch,story,feel,synonyms,tips,tips_source,confidence,status)
 values(p_variant,left(coalesce(p->>'theme',''),80),coalesce(p->'moods','{}'),left(coalesce(p->>'tempo',''),10),coalesce((p->>'energy')::smallint,3),coalesce((p->>'valence')::smallint,0),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'vibes','[]')) x),'{}'),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'scenes','[]')) x),'{}'),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'genres','[]')) x),'{}'),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'images','[]')) x),'{}'),
  coalesce((p->>'reliable')::boolean,false),false,left(coalesce(p->>'caution',''),120),'AI自動-'||to_char(now() at time zone 'Asia/Taipei','YYYY-MM-DD'),
  left(coalesce(p->>'story',''),300),coalesce(p->'feel','{}'),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'synonyms','[]')) x),'{}'),
  left(coalesce(p->>'tips',''),300),case when coalesce(p->>'tips','')<>'' then 'AI' else '' end,left(coalesce(p->>'confidence','中'),2),coalesce(p->>'status','partial'))
 on conflict(variant_id) do nothing;
 ok=found;
 update papa_song_analysis_jobs set status='done',finished_at=now(),last_error='' where variant_id=p_variant;
 return ok;
end $function$
;
drop function if exists papa_catalog_redecide(uuid,timestamptz,text,uuid,jsonb,text);
drop function if exists papa_catalog_redecide_options(uuid);
drop function if exists papa_catalog_recent(int,int,text);
drop function if exists papa_catalog_auto_summary();
drop function if exists papa_catalog_ai_fill(uuid,text,text,boolean);
drop function if exists papa_catalog_ai_fail(uuid[],text,boolean);
drop function if exists papa_catalog_ai_claim(int);
drop function if exists papa_catalog_ai_due();
drop function if exists papa_catalog_auto_judge(uuid,jsonb);
drop function if exists papa_catalog_link_moved();
drop function if exists papa_catalog_tidy_variant(uuid);
drop function if exists papa_catalog_look_alikes(text,text);
drop function if exists papa_catalog_human_touched(uuid);
drop function if exists papa_catalog_performer_of(text);
drop function if exists papa_catalog_performer_name(text);
drop function if exists papa_catalog_language_name(text);
drop function if exists papa_catalog_one_char_apart(text,text);
drop function if exists papa_catalog_artist_set(text);
drop function if exists papa_catalog_version_key(text,text);
drop table if exists papa_catalog_ai_jobs;
drop index if exists papa_catalog_variant_artist_key,papa_catalog_variant_off_key,papa_catalog_candidate_auto;
drop trigger if exists papa_catalog_pending_notice_t on papa_catalog_candidates;
create trigger papa_catalog_pending_notice_t after insert on papa_catalog_candidates referencing new table as new_rows for each statement execute function papa_catalog_pending_notice();
commit;
