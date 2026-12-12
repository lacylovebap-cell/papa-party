-- 共同曲庫 2.0 第三批：新歌自動分析。
-- 只分析「啟用中、還沒有分析」的共同曲庫版本（原本 1,788 首都已分析，不會重做）；每首只做一次，失敗最多試 3 次。
-- 用現有的 Gemini 金鑰（免費額度）；遇到 429 額度用完就停到美西隔天 0 點，不會改用付費。每天最多 40 首。
-- 每 20 分鐘由 pg_cron 叫 party-api 的 songAnalysisWorker（用推播 worker 同一組密碼），沒有待分析的歌就不叫。
-- 回滾：ops/song-analysis-auto-rollback-20261212.sql

create table if not exists papa_song_analysis_jobs(
 variant_id uuid primary key,
 status text not null default 'pending' check(status in ('pending','working','done','failed')),
 attempts int not null default 0,
 last_error text not null default '',
 claimed_at timestamptz,
 finished_at timestamptz
);
create table if not exists papa_song_analysis_state(
 id int primary key default 1 check(id=1),
 paused_until timestamptz,
 last_run timestamptz
);
insert into papa_song_analysis_state(id) values(1) on conflict do nothing;
alter table papa_song_analysis_jobs enable row level security;
alter table papa_song_analysis_state enable row level security;
revoke all on papa_song_analysis_jobs,papa_song_analysis_state from anon,authenticated;

-- 有沒有要分析的歌（給排程判斷要不要叫 Edge）。
create or replace function papa_song_analysis_due() returns boolean language sql stable security definer set search_path=public as $$
 select coalesce((select paused_until is null or paused_until<=now() from papa_song_analysis_state where id=1),true)
  and (select count(*) from papa_song_analysis_jobs where status='done' and finished_at>=date_trunc('day',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei')<40
  and exists(select 1 from papa_catalog_variants v where v.active and not exists(select 1 from papa_catalog_moods m where m.variant_id=v.id)
   and not exists(select 1 from papa_song_analysis_jobs j where j.variant_id=v.id and (j.status in ('done','failed') or j.status='working' and j.claimed_at>now()-interval '10 minutes')));
$$;

-- 領幾首來做：附上歌名、歌手、語言、版本說明；有總裁審核過的共同歌詞才附歌詞。
create or replace function papa_song_analysis_claim(p_limit int default 3) returns jsonb
language plpgsql security definer set search_path=public as $$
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
end $$;

-- 給 AI 的詞彙表：沿用現有分析最常用的情緒／氛圍／場景／曲風，搜尋才會一致。
create or replace function papa_song_analysis_vocab() returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object(
  'moods',(select coalesce(jsonb_agg(k),'[]') from (select k from papa_catalog_moods,jsonb_object_keys(moods) k group by k order by count(*) desc limit 24) x),
  'vibes',(select coalesce(jsonb_agg(v),'[]') from (select v from papa_catalog_moods,unnest(vibes) v group by v order by count(*) desc limit 40) x),
  'scenes',(select coalesce(jsonb_agg(v),'[]') from (select v from papa_catalog_moods,unnest(scenes) v group by v order by count(*) desc limit 40) x),
  'genres',(select coalesce(jsonb_agg(v),'[]') from (select v from papa_catalog_moods,unnest(genres) v group by v order by count(*) desc limit 40) x));
$$;

-- 存結果：已經有分析就不覆蓋（不重複分析）。
create or replace function papa_song_analysis_finish(p_variant uuid,p jsonb) returns boolean
language plpgsql security definer set search_path=public as $$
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
end $$;

-- 失敗：429（額度用完）→ 放回去、停到美西隔天 0 點；其他錯 → 記一次，3 次就不再試。
create or replace function papa_song_analysis_fail(p_variant uuid,p_error text,p_quota boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
 if p_quota then
  update papa_song_analysis_jobs set status='pending',claimed_at=null,last_error=left(coalesce(p_error,''),200) where variant_id=p_variant;
  update papa_song_analysis_jobs set status='pending',claimed_at=null where status='working';
  update papa_song_analysis_state set paused_until=((date_trunc('day',now() at time zone 'America/Los_Angeles')+interval '1 day 5 minutes') at time zone 'America/Los_Angeles') where id=1;
 else
  update papa_song_analysis_jobs set attempts=attempts+1,status=case when attempts+1>=3 then 'failed' else 'pending' end,claimed_at=null,last_error=left(coalesce(p_error,''),200) where variant_id=p_variant;
 end if;
end $$;

-- 總裁試跑用：拿一首的資料（不領取、不存檔）。
create or replace function papa_song_analysis_item(p_variant uuid) returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('variantId',v.id,'title',v.title,'artist',v.artist,'language',coalesce(nullif(v.language_text,''),v.language_id,''),'version',coalesce(v.version_label,''),
  'lyrics',coalesce((select r.body from papa_catalog_lyric_revisions r where r.variant_id=v.id and r.active and trim(r.body)<>'' order by r.revision desc limit 1),''))
 from papa_catalog_variants v where v.id=p_variant;
$$;

revoke all on function papa_song_analysis_due(),papa_song_analysis_claim(int),papa_song_analysis_vocab(),papa_song_analysis_finish(uuid,jsonb),papa_song_analysis_fail(uuid,text,boolean),papa_song_analysis_item(uuid) from public,anon,authenticated;
grant execute on function papa_song_analysis_due(),papa_song_analysis_claim(int),papa_song_analysis_vocab(),papa_song_analysis_finish(uuid,jsonb),papa_song_analysis_fail(uuid,text,boolean),papa_song_analysis_item(uuid) to service_role;

select cron.schedule('papa-song-analysis','*/20 * * * *',$cron$
 select net.http_post(
  url:='https://zwhcgqwbtummydapuori.supabase.co/functions/v1/party-api',
  headers:='{"Content-Type":"application/json"}'::jsonb,
  body:=jsonb_build_object('op','songAnalysisWorker','secret',(select value->>'secret' from public.papa_notice_config where id='worker')),
  timeout_milliseconds:=120000
 ) where public.papa_song_analysis_due();
$cron$);
