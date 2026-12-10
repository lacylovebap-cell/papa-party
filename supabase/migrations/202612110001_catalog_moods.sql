-- 12.11-ABI.1 歌曲情緒資料（AI 判讀）。獨立一張表：不改共同曲庫、不改主播歌本、不覆寫主播標籤。
-- 星座抽歌與「小阿碧找歌」共用。只有 service_role（Edge Function）能讀寫。
-- 資料內容不放在公開 repo；匯入檔在 papa-ai-hub 的 projects/pa-party-song-ai-db/ready/。
create table public.papa_catalog_moods(
 variant_id uuid primary key references public.papa_catalog_variants(id) on delete cascade,
 theme text not null default '',
 moods jsonb not null check(jsonb_typeof(moods)='object' and moods<>'{}'::jsonb),
 tempo text not null check(tempo in ('慢板','中慢','中板','中快','快板')),
 energy smallint not null check(energy between 1 and 5),
 valence smallint not null check(valence between -2 and 2),
 vibes text[] not null default '{}',
 scenes text[] not null default '{}',
 genres text[] not null default '{}',
 images text[] not null default '{}',
 reliable boolean not null default false,
 energy_unsure boolean not null default false,
 caution text not null default '',
 batch text not null,
 updated_at timestamptz not null default now()
);
comment on table public.papa_catalog_moods is 'AI 判讀的歌曲情緒；images=意象關鍵字（AI 判讀，不是歌詞原文）；reliable=兩邊獨立判讀一致；caution 非空的歌不主動推薦';
alter table public.papa_catalog_moods enable row level security;
revoke all on public.papa_catalog_moods from public,anon,authenticated;
grant select,insert,update,delete on public.papa_catalog_moods to service_role;

-- 依「想聽什麼」從單一主播自己的歌本挑歌。可點歌條件與 papa_player_song_choices 相同。
-- want：{moods[],avoid[],tempos[],tagWords[],words[],language,performer,said}
-- 主播自己貼的標籤（tagWords）一定算數；沒有情緒資料的歌就靠標籤比對，不會被漏掉。
-- words 依序比對：歌名 → 這間房目前使用的歌詞（主播自己貼的；只回傳有沒有，不回傳歌詞內容）→ 意象關鍵字 → 主題／標籤。
create function public.papa_song_mood_match(requested_space text,requested_room text,want jsonb,page_limit integer default 6,
 exclude_ids text[] default '{}',random_choice boolean default false) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare w_moods text[];w_avoid text[];w_tempos text[];w_tags text[];w_words text[];w_lang text;w_perf text;w_said text;result jsonb;
begin
 if requested_space is null or requested_room is null or jsonb_typeof(want) is distinct from 'object' or length(want::text)>4000
  or page_limit is null or page_limit not between 1 and 20 or random_choice is null or exclude_ids is null or cardinality(exclude_ids)>60
  or exists(select 1 from unnest(array['moods','avoid','tempos','tagWords','words']) k where want ? k and jsonb_typeof(want->k)<>'array')
 then raise exception 'SONG_MOOD_INPUT_INVALID';end if;
 w_moods=array(select jsonb_array_elements_text(coalesce(want->'moods','[]'))limit 5);
 w_avoid=array(select jsonb_array_elements_text(coalesce(want->'avoid','[]'))limit 5);
 w_tempos=array(select jsonb_array_elements_text(coalesce(want->'tempos','[]'))limit 5);
 w_tags=array(select x from(select lower(btrim(jsonb_array_elements_text(coalesce(want->'tagWords','[]'))))x)t where x<>'' limit 30);
 w_words=array(select x from(select lower(btrim(jsonb_array_elements_text(coalesce(want->'words','[]'))))x)t where x<>'' limit 8);
 w_lang=coalesce(want->>'language','');w_perf=coalesce(want->>'performer','');
 w_said=lower(regexp_replace(left(coalesce(want->>'said',''),200),'[[:space:]　]+','','g'));
 with source as materialized(
  select song.id song_id,song.data,coalesce(variant.title,song.data->>'title','歌曲') title,coalesce(variant.artist,song.data->>'artist','') artist,
   coalesce(nullif(variant.language_text,''),song.data->>'cat','') lang,coalesce(nullif(variant.performer_type_text,''),song.data->>'artistType','') perf,
   case when jsonb_typeof(song.data->'tags')='array' then array(select jsonb_array_elements_text(song.data->'tags')) else '{}'::text[] end tags,
   mood.variant_id is not null known,mood.theme,mood.moods,mood.tempo,
   coalesce(mood.images,'{}') images,concat_ws(' ',mood.theme,array_to_string(mood.vibes,' '),array_to_string(mood.scenes,' '),array_to_string(mood.genres,' ')) about,coalesce(mood.reliable,false) reliable,coalesce(mood.caution,'') caution,
   case when cardinality(w_words)>0 then lower(case when own.mode in ('copy','own') then coalesce(own.body,'')
    when variant.id is not null then coalesce((select body from papa_catalog_lyric_revisions r where r.variant_id=variant.id and r.active),'')
    else coalesce(song.data->>'lyrics','') end) else '' end lyric
  from papa_v2_entities song
  left join papa_catalog_song_links link on link.streamer_id=requested_room and link.song_id=song.id
   and link.source_hash=papa_catalog_source_hash(song.data)
  left join papa_catalog_variants variant on variant.id=link.variant_id and variant.active
   and exists(select 1 from papa_catalog_families family where family.id=variant.family_id and family.active)
  left join papa_catalog_moods mood on mood.variant_id=variant.id
  left join papa_catalog_lyric_selections own on own.streamer_id=requested_room and own.song_id=song.id
  where song.kind='songs' and song.space_id=requested_space and song.data->>'streamer_id'=requested_room
   and not coalesce((song.data->>'hidden')::boolean,false) and not coalesce((song.data->>'deleted')::boolean,false)
   and song.data->'active' is distinct from 'false'::jsonb and song.data->'available' is distinct from 'false'::jsonb
   and song.data->'disabled' is distinct from 'true'::jsonb and song.id<>all(exclude_ids)
 ),facts as materialized(
  select source.*,
   coalesce((select sum((moods->>m)::int) from unnest(w_moods) m where jsonb_typeof(moods->m)='number'),0) mood_hit,
   (select count(*) from unnest(w_tags) t where exists(select 1 from unnest(tags) own where strpos(lower(own),t)>0)) tag_hit,
   (select w from unnest(w_words) with ordinality t(w,n) where strpos(lower(title),w)>0 order by n limit 1) title_word,
   (select w from unnest(w_words) with ordinality t(w,n) where strpos(lyric,w)>0 order by n limit 1) lyric_word,
   (select w from unnest(w_words) with ordinality t(w,n) where w=any(images) order by n limit 1) image_word,
   (select w from unnest(w_words) with ordinality t(w,n) where strpos(lower(concat_ws(' ',about,array_to_string(tags,' '))),w)>0 order by n limit 1) about_word,
   w_said<>'' and length(title)>=3 and strpos(w_said,lower(regexp_replace(title,'[[:space:]　]+','','g')))>0 said_title,
   case when w_said='' then false else exists(select 1 from regexp_split_to_table(lower(regexp_replace(artist,'[[:space:]　]+','','g')),'[／/,，、&＆]') a
    where length(a)>=2 and strpos(w_said,a)>0) end said_artist,
   exists(select 1 from unnest(w_avoid) m where jsonb_typeof(moods->m)='number' and (moods->>m)::int>=3) avoided
  from source
 ),asked as(select coalesce(bool_or(said_artist),false) artist,coalesce(bool_or(said_title),false) title from facts),
 fit as materialized(
  select facts.*,
   mood_hit*1.0+least(tag_hit,2)*case when known then 1 else 3 end+case when title_word is not null then 8 when lyric_word is not null then 7
    when image_word is not null then 5 when about_word is not null then 3 else 0 end
    +case when said_title then 20 else 0 end+case when tempo=any(w_tempos) then 2 else 0 end
    +case when reliable and cardinality(w_moods)>0 then 1 else 0 end score
  from facts,asked
  where not avoided and (caution='' or said_title or title_word is not null)
   and (w_lang='' or strpos(lang,w_lang)>0) and (w_perf='' or strpos(perf,w_perf)>0)
   and (not asked.title or said_title or cardinality(w_moods)+cardinality(w_words)>0)
   and (not asked.artist or said_artist or said_title)
   and (cardinality(w_words)=0 or said_title or coalesce(title_word,lyric_word,image_word,about_word) is not null)
   and (cardinality(w_moods)=0 or said_title or mood_hit>=3 or tag_hit>0)
   and (cardinality(w_tempos)=0 or cardinality(w_moods)+cardinality(w_words)>0 or said_title or tempo=any(w_tempos) or tag_hit>0)
 ),best as materialized(
  select * from(select fit.*,row_number() over(order by score+random()*2 desc,song_id) place from fit) t
  where place<=case when random_choice then 12 else page_limit end
 ),page as materialized(
  select *,row_number() over(order by case when random_choice then random() end,place) seat from best
 ),pairs as materialized(
  select page.song_id owner_song_id,pair.ordinal,paired.id song_id,
   coalesce(variant.title,paired.data->>'title','歌曲') title,coalesce(variant.artist,paired.data->>'artist','') artist
  from page cross join lateral jsonb_array_elements(case when jsonb_typeof(page.data->'pairSongIds')='array'
   then page.data->'pairSongIds' else '[]'::jsonb end) with ordinality pair(value,ordinal)
  join papa_v2_entities paired on paired.kind='songs' and paired.id=pair.value#>>'{}'
   and paired.space_id=requested_space and paired.data->>'streamer_id'=requested_room
   and not coalesce((paired.data->>'hidden')::boolean,false) and not coalesce((paired.data->>'deleted')::boolean,false)
   and paired.data->'active' is distinct from 'false'::jsonb and paired.data->'available' is distinct from 'false'::jsonb
   and paired.data->'disabled' is distinct from 'true'::jsonb
  left join papa_catalog_song_links link on link.streamer_id=requested_room and link.song_id=paired.id
   and link.source_hash=papa_catalog_source_hash(paired.data)
  left join papa_catalog_variants variant on variant.id=link.variant_id and variant.active
   and exists(select 1 from papa_catalog_families family where family.id=variant.family_id and family.active)
  where page.seat<=page_limit and jsonb_typeof(pair.value)='string' and pair.ordinal<=50
 )
 select jsonb_build_object('total',(select count(*) from fit),'rows',coalesce((select jsonb_agg(jsonb_build_object(
  'songId',song_id,'title',title,'artist',artist,'tags',to_jsonb(tags),
  'creditCost',coalesce((data->>'creditCost')::numeric,1),'shortMode',coalesce(data->>'shortMode','repeat'),
  'pairSongIds',coalesce((select jsonb_agg(pairs.song_id order by ordinal) from pairs where owner_song_id=page.song_id),'[]'::jsonb),
  'pairOptions',coalesce((select jsonb_agg(jsonb_build_object('songId',pairs.song_id,'title',pairs.title,'artist',pairs.artist) order by ordinal)
   from pairs where owner_song_id=page.song_id),'[]'::jsonb),
  'theme',coalesce(theme,''),'tempo',coalesce(tempo,''),
  'moods',coalesce((select jsonb_agg(key order by value desc,key) from jsonb_each_text(moods) m(key,value) where value::int>=3),'[]'::jsonb),
  'known',known,'hit',case when said_title or title_word is not null then 'title' when lyric_word is not null then 'lyric' when image_word is not null then 'image'
   when about_word is not null then 'about' else '' end,'hitWord',coalesce(title_word,lyric_word,image_word,about_word,'')) order by seat) from page where seat<=page_limit),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.papa_song_mood_match(text,text,jsonb,integer,text[],boolean) from public,anon,authenticated;
grant execute on function public.papa_song_mood_match(text,text,jsonb,integer,text[],boolean) to service_role;
