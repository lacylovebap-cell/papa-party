-- 回滾 202612120002_practice_zone_notes.sql：函式還原成 202612110004 的版本（已搬到歌本的資料不會搬回待練區）。
drop function if exists papa_practice_move(text,text,text);
drop function if exists papa_practice_zone_info(text,text);
drop function if exists papa_practice_list(text,int);
create or replace function papa_practice_song(room_id text,p_song text) returns uuid language plpgsql stable security definer set search_path=public as $$
declare vid uuid;
begin
 if coalesce(room_id,'')='' or coalesce(p_song,'')='' or length(p_song)>200 then raise exception 'PRACTICE_INPUT_INVALID';end if;
 perform 1 from papa_v2_entities where kind='songs' and id=p_song and data->>'streamer_id'=room_id;
 if not found then raise exception 'PRACTICE_SONG_MISSING';end if;
 select variant_id into vid from papa_catalog_song_links where streamer_id=room_id and song_id=p_song;
 return vid;
end $$;
-- 阿碧用：只列這位主播自己的練唱狀態（不含筆記內容）。
create or replace function papa_practice_list(room_id text,p_status text default '',max_stars int default 5,stale_days int default 0,page_limit int default 10) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('rows',coalesce((select jsonb_agg(r) from (
  select e.id as "songId",e.data->>'title' as title,e.data->>'artist' as artist,d.stars,d.status,d.last_practiced as "lastPracticed"
  from papa_practice_docs d join papa_v2_entities e on e.kind='songs' and e.id=d.song_id and e.data->>'streamer_id'=d.streamer_id
  where d.streamer_id=room_id and (coalesce(p_status,'')='' or d.status=p_status) and (max_stars>=5 or d.stars<=greatest(max_stars,0))
   and (d.status<>'' or d.stars>0)
   and (coalesce(stale_days,0)=0 or d.last_practiced is null or d.last_practiced<(now() at time zone 'Asia/Taipei')::date-stale_days)
  order by d.last_practiced nulls first,d.stars limit least(greatest(page_limit,1),20)) r),'[]'));
$$;
drop function if exists papa_practice_zone_item(text,text);
revoke all on function papa_practice_list(text,text,int,int,int) from public,anon,authenticated;
grant execute on function papa_practice_list(text,text,int,int,int) to service_role;
