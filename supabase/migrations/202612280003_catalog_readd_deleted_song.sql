-- 從歌本刪掉的歌，可以再從共同曲庫加回來（12.28-ADD.1）。
-- 刪歌時，「這首接在曲庫哪一首」的紀錄會留著。以前加歌只看有沒有接過，沒看那首歌還在不在，
-- 所以刪掉的歌再加一次會回「已經在歌本裡了」、其實沒有加；待練區的「上架」走同一條路，也一樣。
-- 現在：接著的那首歌還在歌本裡，才算已經有了。只改這一個判斷，其他一個字都不動；跟預期的不一樣就停下來。
-- 不動任何歌和紀錄。回滾：ops/catalog-readd-deleted-song-rollback-20261228.sql
begin;
do $$
declare def text;
 was constant text='exists(select 1 from papa_catalog_song_links sl where sl.streamer_id=room_id and sl.variant_id=v.id)';
 now_is constant text='exists(select 1 from papa_catalog_song_links sl join papa_v2_entities live on live.kind=''songs'' and live.id=sl.song_id where sl.streamer_id=room_id and sl.variant_id=v.id)';
begin
 select pg_get_functiondef('public.papa_catalog_batch_add(text,uuid[],text,text)'::regprocedure) into def;
 if position(now_is in def)=0 then
  if (length(def)-length(replace(def,was,'')))/length(was)<>1 then raise exception 'CATALOG_BATCH_ADD_CHANGED';end if;
  execute replace(def,was,now_is);
 end if;
end $$;
commit;
