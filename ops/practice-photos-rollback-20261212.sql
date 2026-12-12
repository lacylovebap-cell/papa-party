-- 回滾 202612120001_practice_photos.sql（會刪掉照片紀錄）。
-- 先用 Storage 介面（或 party-api）清空 practice-photos 裡的檔案，最後一行才刪得掉空間。
drop function if exists papa_practice_photo_access(text,uuid,text[]);
drop function if exists papa_practice_photo_set(text,uuid,jsonb);
drop function if exists papa_practice_photo_remove(text,uuid);
drop function if exists papa_practice_photo_drop(text,uuid,int,boolean);
drop function if exists papa_practice_photo_add(text,text,uuid,jsonb,int);
drop function if exists papa_practice_photos_get(text,text,text[]);
drop function if exists papa_practice_photo_usage(text);
drop function if exists papa_practice_photo_json(papa_practice_photos);
drop table if exists papa_practice_photos;
delete from storage.buckets where id='practice-photos' and not exists(select 1 from storage.objects where bucket_id='practice-photos');
