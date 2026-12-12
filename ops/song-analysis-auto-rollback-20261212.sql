-- 回滾 202612120003_song_analysis_auto.sql（已寫入的分析留著；要清掉可刪 batch 開頭為「AI自動-」的 papa_catalog_moods）。
select cron.unschedule('papa-song-analysis') where exists(select 1 from cron.job where jobname='papa-song-analysis');
drop function if exists papa_song_analysis_fail(uuid,text,boolean);
drop function if exists papa_song_analysis_finish(uuid,jsonb);
drop function if exists papa_song_analysis_vocab();
drop function if exists papa_song_analysis_claim(int);
drop function if exists papa_song_analysis_due();
drop function if exists papa_song_analysis_item(uuid);
drop table if exists papa_song_analysis_state;
drop table if exists papa_song_analysis_jobs;
