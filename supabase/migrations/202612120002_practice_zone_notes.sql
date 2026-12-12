-- 練歌筆記搬進待練區（怕怕 12/12 更正）：
-- 待練區的歌用「pz:<待練id>」當鑰匙存標記與照片；按「上架到歌本」後整份搬到歌本那首歌，歌本那邊打開就是同一份。
-- 阿碧「我該練什麼」改看待練區（練唱中 → 聽熟中 → 想學）。星星、練唱狀態、文字筆記的畫面拿掉（資料表留著不動）。
-- 回滾：ops/practice-zone-notes-rollback-20261212.sql（還原成 202612110004 版本的函式）

create or replace function papa_practice_zone_item(room_id text,p_key text) returns jsonb
language sql stable security definer set search_path=public as $$
 select x from papa_v2_entities e, jsonb_array_elements(coalesce(e.data->'streamerSettings'->room_id->'practiceZone','[]')) x
 where e.kind='meta' and p_key like 'pz:%' and x->>'id'=substr(p_key,4) limit 1;
$$;

create or replace function papa_practice_song(room_id text,p_song text) returns uuid language plpgsql stable security definer set search_path=public as $$
declare vid uuid;item jsonb;
begin
 if coalesce(room_id,'')='' or coalesce(p_song,'')='' or length(p_song)>200 then raise exception 'PRACTICE_INPUT_INVALID';end if;
 if p_song like 'pz:%' then
  item=papa_practice_zone_item(room_id,p_song);
  if item is null then raise exception 'PRACTICE_SONG_MISSING';end if;
  if coalesce(item->>'variantId','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return (item->>'variantId')::uuid;end if;
  return null;
 end if;
 perform 1 from papa_v2_entities where kind='songs' and id=p_song and data->>'streamer_id'=room_id;
 if not found then raise exception 'PRACTICE_SONG_MISSING';end if;
 select variant_id into vid from papa_catalog_song_links where streamer_id=room_id and song_id=p_song;
 return vid;
end $$;

-- 待練歌的歌名、歌手、歌詞（自己填的優先，沒有就用共同曲庫已審核的歌詞）。
create or replace function papa_practice_zone_info(room_id text,p_key text) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare item jsonb;vid uuid;body text;
begin
 item=papa_practice_zone_item(room_id,p_key);
 if item is null then raise exception 'PRACTICE_SONG_MISSING';end if;
 vid=papa_practice_song(room_id,p_key);
 body=nullif(trim(coalesce(item->>'lyrics','')),'');
 if body is null and vid is not null then
  select r.body into body from papa_catalog_lyric_revisions r where r.variant_id=vid and r.active and trim(r.body)<>'' order by r.revision desc limit 1;
 end if;
 return jsonb_build_object('title',coalesce(item->>'title',''),'artist',coalesce(item->>'artist',''),'lyrics',coalesce(body,''),'ownLyrics',nullif(trim(coalesce(item->>'lyrics','')),'') is not null,'variantId',vid);
end $$;

-- 上架後把待練區的標記與照片搬到歌本那首歌。歌本那首已有標記就保留歌本的、待練的丟掉；照片全部搬過去。
create or replace function papa_practice_move(room_id text,p_from text,p_to text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare vid uuid;moved int=0;photos int=0;
begin
 if p_from not like 'pz:%' or p_to like 'pz:%' then raise exception 'PRACTICE_INPUT_INVALID';end if;
 vid=papa_practice_song(room_id,p_to);
 perform pg_advisory_xact_lock(hashtext('papa_practice_move:'||room_id));
 if exists(select 1 from papa_practice_docs where streamer_id=room_id and song_id=p_to and jsonb_array_length(marks)>0) then
  delete from papa_practice_docs where streamer_id=room_id and song_id=p_from;
 else
  delete from papa_practice_docs where streamer_id=room_id and song_id=p_to;
  update papa_practice_docs set song_id=p_to,variant_id=vid,updated_at=now() where streamer_id=room_id and song_id=p_from;
  get diagnostics moved=row_count;
 end if;
 update papa_practice_photos set song_id=p_to,variant_id=vid,updated_at=now() where streamer_id=room_id and song_id=p_from;
 get diagnostics photos=row_count;
 update papa_practice_notes set song_id=p_to,variant_id=vid,updated_at=now() where streamer_id=room_id and song_id=p_from;
 return jsonb_build_object('marks',moved,'photos',photos);
end $$;

-- 阿碧用：這位主播待練區裡還沒上架、還沒學會的歌，練唱中優先。
drop function if exists papa_practice_list(text,text,int,int,int);
create or replace function papa_practice_list(room_id text,page_limit int default 8) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('rows',coalesce((select jsonb_agg(r) from (
  select x->>'title' as title,x->>'artist' as artist,coalesce(x->>'stage','want') as stage,x->>'due' as due
  from papa_v2_entities e, jsonb_array_elements(coalesce(e.data->'streamerSettings'->room_id->'practiceZone','[]')) x
  where e.kind='meta' and coalesce(x->>'learnedAt','')='' and coalesce((x->>'published')::boolean,false)=false
  order by case coalesce(x->>'stage','want') when 'sing' then 0 when 'listen' then 1 else 2 end,nullif(x->>'due','') nulls last,x->>'addedAt'
  limit least(greatest(page_limit,1),20)) r),'[]'));
$$;

revoke all on function papa_practice_zone_item(text,text),papa_practice_zone_info(text,text),papa_practice_move(text,text,text),papa_practice_list(text,int) from public,anon,authenticated;
grant execute on function papa_practice_zone_item(text,text),papa_practice_zone_info(text,text),papa_practice_move(text,text,text),papa_practice_list(text,int) to service_role;
