-- 跨主播點歌的「📖 歌本」：玩家不離開彈窗，直接翻另一位主播的歌本（靈感：小白，12/27）。
-- 找歌和排序直接用歌本頁同一支 papa_song_search_room_v4（歌名、歌手、歌詞、語言、標籤；新的在前面），
-- 這裡只多帶畫面要的：版本、次數、碎碎念、冠歌、標籤，還有點歌要用的首數和搭配歌（形狀同 papa_player_song_choices）。
-- 只讀不寫，一次最多 20 首；隱藏的歌不會出現。標籤清單只在第一頁帶，常用的在前。
-- 回滾：drop function public.papa_player_room_book(text,text,jsonb,text,text[],integer,integer);
create or replace function public.papa_player_room_book(requested_space text,requested_room text,actor_context jsonb,
 query_text text default '',tags text[] default '{}',page_limit integer default 20,page_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare found jsonb;ids text[];result jsonb;right_now text:=to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
 perform papa_song_favorite_actor(requested_space,requested_room,actor_context);
 if query_text is null or length(query_text)>100 or page_limit is null or page_limit not between 1 and 20
  or page_offset is null or page_offset not between 0 and 10000 or tags is null or cardinality(tags)>20
 then raise exception 'PLAYER_ROOM_BOOK_INPUT_INVALID';end if;
 found:=papa_song_search_room_v4(room_id=>requested_room,query_text=>query_text,tags=>tags,page_limit=>page_limit,page_offset=>page_offset,
  visibility=>'visible',catalog_status=>'all',requested_space=>requested_space,sort_order=>'newest',tag_match=>'all');
 select coalesce(array_agg(x.id order by x.n),'{}') into ids from jsonb_array_elements_text(found->'songIds') with ordinality x(id,n);
 with song as materialized (
  select e.id,ord.n,e.data,coalesce(v.title,nullif(e.data->>'title',''),'歌曲') title,coalesce(v.artist,e.data->>'artist','') artist,
   case when v.version_label in('原版','原唱','原唱版') then '' else coalesce(v.version_label,'') end version, -- 原版不寫，翻唱、DJ 版這類才標
   case when jsonb_typeof(e.data->'tags')='array' then e.data->'tags' else '[]'::jsonb end own_tags,
   case when jsonb_typeof(e.data->'pairSongIds')='array' then e.data->'pairSongIds' else '[]'::jsonb end pair_ids
  from unnest(ids) with ordinality ord(id,n) join papa_v2_entities e on e.kind='songs' and e.id=ord.id
  left join papa_catalog_song_links l on l.streamer_id=requested_room and l.song_id=e.id and l.source_hash=papa_catalog_source_hash(e.data)
  left join papa_catalog_variants v on v.id=l.variant_id and v.active and exists(select 1 from papa_catalog_families f where f.id=v.family_id and f.active)
 ),plays as materialized (
  -- 跟歌本頁的「N 次」同一種算法：唱完的才算，測試、作廢、自帶不算；半首搭配的兩首各算各的
  select item.value->>'songId' id,sum(case when jsonb_typeof(item.value->'performances')='number' then (item.value->>'performances')::numeric else 0 end) times
  from papa_v2_entities q cross join lateral jsonb_array_elements(case when jsonb_typeof(q.data->'items')='array' then q.data->'items'
   else jsonb_build_array(jsonb_build_object('songId',q.data->>'songId','performances',1)) end) item(value)
  where q.kind='queue' and q.space_id=requested_space and q.data->>'streamer_id'=requested_room and q.data->>'status'='completed'
   and coalesce(q.data->>'voided_at','')='' and q.data->'test' is distinct from 'true'::jsonb and q.data->'selfProvided' is distinct from 'true'::jsonb
   and item.value->>'songId'=any(ids) group by 1
 ),pairs as materialized (
  select song.id owner_id,pair.n,p.id,coalesce(v.title,p.data->>'title','歌曲') title,coalesce(v.artist,p.data->>'artist','') artist
  from song cross join lateral jsonb_array_elements_text(song.pair_ids) with ordinality pair(id,n)
  join papa_v2_entities p on p.kind='songs' and p.id=pair.id and p.space_id=requested_space and p.data->>'streamer_id'=requested_room
   and not coalesce((p.data->>'hidden')::boolean,false) and not coalesce((p.data->>'deleted')::boolean,false)
  left join papa_catalog_song_links l on l.streamer_id=requested_room and l.song_id=p.id and l.source_hash=papa_catalog_source_hash(p.data)
  left join papa_catalog_variants v on v.id=l.variant_id and v.active and exists(select 1 from papa_catalog_families f where f.id=v.family_id and f.active)
  where pair.n<=50
 )
 select jsonb_build_object('total',(found->>'total')::int,'pageLimit',page_limit,'pageOffset',page_offset,
  'rows',coalesce((select jsonb_agg(jsonb_build_object('songId',song.id,'title',song.title,'artist',song.artist,'version',song.version,
   'tags',song.own_tags||case when song.data->'new'='true'::jsonb and not song.own_tags ? '新練' then '["新練"]'::jsonb else '[]'::jsonb end,
   'murmur',coalesce(song.data->>'murmur',''),
   'plays',coalesce((select times from plays where plays.id=song.id),0)+case when jsonb_typeof(song.data->'playAdjustment')='number' then (song.data->>'playAdjustment')::numeric else 0 end,
   'crown',exists(select 1 from papa_v2_entities c where c.kind='crowns' and c.space_id=requested_space and c.data->>'streamer_id'=requested_room and c.data->>'songId'=song.id
    and coalesce(c.data->>'activatedAt','')<>'' and c.data->>'activatedAt'<=right_now and (coalesce(c.data->>'expiresAt','')='' or c.data->>'expiresAt'>right_now)),
   'creditCost',coalesce((song.data->>'creditCost')::numeric,1),'shortMode',coalesce(song.data->>'shortMode','repeat'),
   'pairSongIds',coalesce((select jsonb_agg(pairs.id order by pairs.n) from pairs where owner_id=song.id),'[]'::jsonb),
   'pairOptions',coalesce((select jsonb_agg(jsonb_build_object('songId',pairs.id,'title',pairs.title,'artist',pairs.artist) order by pairs.n) from pairs where owner_id=song.id),'[]'::jsonb))
   order by song.n) from song),'[]'::jsonb)) into result;
 if page_offset=0 then
  result:=result||jsonb_build_object('tagOptions',coalesce((select jsonb_agg(tag order by times desc,tag) from (
   select tag,count(*) times from papa_v2_entities e cross join lateral (select distinct btrim(value) tag from jsonb_array_elements_text(
     (case when jsonb_typeof(e.data->'tags')='array' then e.data->'tags' else '[]'::jsonb end)||case when e.data->'new'='true'::jsonb then '["新練"]'::jsonb else '[]'::jsonb end) value) own
   where e.kind='songs' and e.space_id=requested_space and e.data->>'streamer_id'=requested_room and length(tag) between 1 and 50
    and not coalesce((e.data->>'hidden')::boolean,false) and not coalesce((e.data->>'deleted')::boolean,false)
   group by tag order by times desc,tag limit 60) used),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.papa_player_room_book(text,text,jsonb,text,text[],integer,integer) from public,anon,authenticated;
grant execute on function public.papa_player_room_book(text,text,jsonb,text,text[],integer,integer) to service_role;
notify pgrst,'reload schema';
