-- 回滾 202612110004_practice_notes.sql（會刪掉所有練歌筆記資料，執行前先確認或先備份三張表）
drop function if exists papa_practice_find(text,text);
drop function if exists papa_practice_list(text,text,int,int,int);
drop function if exists papa_catalog_lyric_share(text,text,boolean);
drop function if exists papa_practice_profile_save(text,jsonb);
drop function if exists papa_practice_note_delete(text,uuid);
drop function if exists papa_practice_note_save(text,text,jsonb);
drop function if exists papa_practice_save(text,text,jsonb);
drop function if exists papa_practice_get(text,text,text[]);
drop function if exists papa_practice_song(text,text);
drop table if exists papa_practice_profiles;
drop table if exists papa_practice_notes;
drop table if exists papa_practice_docs;
-- 歌詞分享開關：先還原觸發函式，再移除欄位
create or replace function papa_catalog_track_custom() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='UPDATE' and old.variant_id is distinct from new.variant_id then
  delete from papa_catalog_lyric_proposals where variant_id=old.variant_id and streamer_id=old.streamer_id and song_id=old.song_id;
 end if;
 if tg_op='UPDATE' and old.mode in ('copy','own') and trim(coalesce(old.body,''))<>'' and (new.mode='shared' or old.body is distinct from new.body) then
  insert into papa_catalog_custom_archives(streamer_id,song_id,body) values(old.streamer_id,old.song_id,old.body);
 end if;
 if new.mode in ('copy','own') and trim(coalesce(new.body,''))<>'' and new.variant_id is not null and
  not exists(select 1 from papa_catalog_lyric_revisions r where r.variant_id=new.variant_id and r.active and trim(r.body)<>'') then
  insert into papa_catalog_lyric_proposals(variant_id,streamer_id,song_id) values(new.variant_id,new.streamer_id,new.song_id)
   on conflict(variant_id,streamer_id,song_id) do update set updated_at=now(),
    status=case when tg_op='UPDATE' and old.body is distinct from new.body then 'pending' else papa_catalog_lyric_proposals.status end;
 else
  delete from papa_catalog_lyric_proposals where variant_id=new.variant_id and streamer_id=new.streamer_id and song_id=new.song_id;
 end if;
 return new;
end $$;
alter table papa_catalog_lyric_selections drop column if exists share_lyrics;
