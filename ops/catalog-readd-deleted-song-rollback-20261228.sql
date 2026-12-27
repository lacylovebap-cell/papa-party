-- 退回 202612280003_catalog_readd_deleted_song：加歌的判斷改回原本的。已經加回來的歌都留著，不受影響。
begin;
do $$
declare def text;
 was constant text='exists(select 1 from papa_catalog_song_links sl where sl.streamer_id=room_id and sl.variant_id=v.id)';
 now_is constant text='exists(select 1 from papa_catalog_song_links sl join papa_v2_entities live on live.kind=''songs'' and live.id=sl.song_id where sl.streamer_id=room_id and sl.variant_id=v.id)';
begin
 select pg_get_functiondef('public.papa_catalog_batch_add(text,uuid[],text,text)'::regprocedure) into def;
 if position(now_is in def)>0 then execute replace(def,now_is,was);end if;
end $$;
commit;
