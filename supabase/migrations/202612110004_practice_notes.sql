-- 共同曲庫 2.0 第一批：個人練歌筆記（標記、讀音、練唱狀態、文字／分段筆記、自訂標記、歌詞分享開關）
-- 全部經 party-api 後端呼叫；表開 RLS 且不開放任何規則，瀏覽器讀不到。
-- 回滾：ops/practice-notes-rollback-20261211.sql

create table if not exists papa_practice_docs(
 streamer_id text not null,
 song_id text not null,
 variant_id uuid,
 stars smallint not null default 0 check(stars between 0 and 5),
 status text not null default '' check(status in ('','new','practicing','learned','signature','paused')),
 last_practiced date,
 practice_count int not null default 0 check(practice_count between 0 and 100000),
 marks jsonb not null default '[]' check(jsonb_typeof(marks)='array' and jsonb_array_length(marks)<=3000),
 lyric_hash text not null default '' check(length(lyric_hash)<=64),
 marks_shared boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(streamer_id,song_id)
);
create index if not exists papa_practice_docs_shared on papa_practice_docs(variant_id) where marks_shared;

create table if not exists papa_practice_notes(
 id uuid primary key default gen_random_uuid(),
 streamer_id text not null,
 song_id text not null,
 variant_id uuid,
 kind text not null check(kind in ('text','section')),
 title text not null default '' check(length(title)<=100),
 section text not null default '' check(length(section)<=40),
 body text not null default '' check(length(body)<=5000),
 shared boolean not null default false,
 sort int not null default 0,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists papa_practice_notes_song on papa_practice_notes(streamer_id,song_id);
create index if not exists papa_practice_notes_shared on papa_practice_notes(variant_id) where shared;

create table if not exists papa_practice_profiles(
 streamer_id text primary key,
 custom_marks jsonb not null default '[]' check(jsonb_typeof(custom_marks)='array' and jsonb_array_length(custom_marks)<=12),
 updated_at timestamptz not null default now()
);

alter table papa_practice_docs enable row level security;
alter table papa_practice_notes enable row level security;
alter table papa_practice_profiles enable row level security;
revoke all on papa_practice_docs,papa_practice_notes,papa_practice_profiles from anon,authenticated;

-- 主播自己決定：自己貼的歌詞要不要提供給共同歌詞審核。預設「只有我」；
-- 已經送進審核清單的維持送審（不重新觸發，不改審核順序）。
alter table papa_catalog_lyric_selections add column if not exists share_lyrics boolean not null default false;
alter table papa_catalog_lyric_selections disable trigger papa_catalog_track_custom;
update papa_catalog_lyric_selections s set share_lyrics=true
 where exists(select 1 from papa_catalog_lyric_proposals p where p.variant_id=s.variant_id and p.streamer_id=s.streamer_id and p.song_id=s.song_id);
alter table papa_catalog_lyric_selections enable trigger papa_catalog_track_custom;

create or replace function papa_catalog_track_custom() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='UPDATE' and old.variant_id is distinct from new.variant_id then
  delete from papa_catalog_lyric_proposals where variant_id=old.variant_id and streamer_id=old.streamer_id and song_id=old.song_id;
 end if;
 if tg_op='UPDATE' and old.mode in ('copy','own') and trim(coalesce(old.body,''))<>'' and (new.mode='shared' or old.body is distinct from new.body) then
  insert into papa_catalog_custom_archives(streamer_id,song_id,body) values(old.streamer_id,old.song_id,old.body);
 end if;
 if new.share_lyrics and new.mode in ('copy','own') and trim(coalesce(new.body,''))<>'' and new.variant_id is not null and
  not exists(select 1 from papa_catalog_lyric_revisions r where r.variant_id=new.variant_id and r.active and trim(r.body)<>'') then
  insert into papa_catalog_lyric_proposals(variant_id,streamer_id,song_id) values(new.variant_id,new.streamer_id,new.song_id)
   on conflict(variant_id,streamer_id,song_id) do update set updated_at=now(),
    status=case when tg_op='UPDATE' and old.body is distinct from new.body then 'pending' else papa_catalog_lyric_proposals.status end;
 else
  delete from papa_catalog_lyric_proposals where variant_id=new.variant_id and streamer_id=new.streamer_id and song_id=new.song_id;
 end if;
 return new;
end $$;

-- 共用：確認歌曲屬於這位主播，回傳共同曲庫版本（沒連結就是 null）。
create or replace function papa_practice_song(room_id text,p_song text) returns uuid language plpgsql stable security definer set search_path=public as $$
declare vid uuid;
begin
 if coalesce(room_id,'')='' or coalesce(p_song,'')='' or length(p_song)>200 then raise exception 'PRACTICE_INPUT_INVALID';end if;
 perform 1 from papa_v2_entities where kind='songs' and id=p_song and data->>'streamer_id'=room_id;
 if not found then raise exception 'PRACTICE_SONG_MISSING';end if;
 select variant_id into vid from papa_catalog_song_links where streamer_id=room_id and song_id=p_song;
 return vid;
end $$;

create or replace function papa_practice_get(room_id text,p_song text,peer_rooms text[] default '{}') returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare vid uuid;doc jsonb;
begin
 vid=papa_practice_song(room_id,p_song);
 select to_jsonb(d)-'streamer_id'-'song_id' into doc from papa_practice_docs d where d.streamer_id=room_id and d.song_id=p_song;
 return jsonb_build_object(
  'variantId',vid,
  'doc',coalesce(doc,jsonb_build_object('stars',0,'status','','practice_count',0,'marks','[]'::jsonb,'lyric_hash','','marks_shared',false)),
  'notes',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'title',n.title,'section',n.section,'body',n.body,'shared',n.shared,'sort',n.sort,'updatedAt',n.updated_at) order by n.kind,n.sort,n.created_at)
   from papa_practice_notes n where n.streamer_id=room_id and n.song_id=p_song),'[]'),
  'profile',coalesce((select custom_marks from papa_practice_profiles where streamer_id=room_id),'[]'),
  'shareLyrics',coalesce((select share_lyrics from papa_catalog_lyric_selections s where s.streamer_id=room_id and s.song_id=p_song),false),
  'peers',case when vid is null then '[]'::jsonb else coalesce((select jsonb_agg(x) from (
   select p.sid as "streamerId",
    (select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'title',n.title,'section',n.section,'body',n.body,'updatedAt',n.updated_at) order by n.kind,n.sort),'[]') from papa_practice_notes n where n.streamer_id=p.sid and n.variant_id=vid and n.shared) as notes,
    (select jsonb_build_object('marks',d.marks,'profile',coalesce((select custom_marks from papa_practice_profiles pp where pp.streamer_id=p.sid),'[]')) from papa_practice_docs d where d.streamer_id=p.sid and d.variant_id=vid and d.marks_shared limit 1) as marks
   from (select distinct sid from unnest(coalesce(peer_rooms,'{}')) sid where sid<>room_id) p
   where exists(select 1 from papa_practice_notes n where n.streamer_id=p.sid and n.variant_id=vid and n.shared)
      or exists(select 1 from papa_practice_docs d where d.streamer_id=p.sid and d.variant_id=vid and d.marks_shared)
   limit 20) x),'[]') end,
  'mood',case when vid is null then null else (select jsonb_build_object('story',m.story,'feel',m.feel,'theme',m.theme,'moods',m.moods,'tempo',m.tempo,'energy',m.energy,'vibes',m.vibes,'scenes',m.scenes,'genres',m.genres,'images',m.images,'synonyms',m.synonyms,'tips',m.tips,'confidence',m.confidence,'status',m.status,'caution',m.caution)
   from papa_catalog_moods m where m.variant_id=vid) end);
end $$;

create or replace function papa_practice_save(room_id text,p_song text,patch jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
declare vid uuid;today date=(now() at time zone 'Asia/Taipei')::date;
begin
 vid=papa_practice_song(room_id,p_song);
 if jsonb_typeof(patch)<>'object' then raise exception 'PRACTICE_INPUT_INVALID';end if;
 if patch ? 'marks' and (jsonb_typeof(patch->'marks')<>'array' or jsonb_array_length(patch->'marks')>3000 or length((patch->'marks')::text)>300000) then raise exception 'PRACTICE_MARKS_INVALID';end if;
 insert into papa_practice_docs(streamer_id,song_id,variant_id) values(room_id,p_song,vid) on conflict do nothing;
 update papa_practice_docs d set
  variant_id=vid,
  stars=case when patch ? 'stars' then (patch->>'stars')::smallint else d.stars end,
  status=case when patch ? 'status' then patch->>'status' else d.status end,
  marks=case when patch ? 'marks' then patch->'marks' else d.marks end,
  lyric_hash=case when patch ? 'lyricHash' then left(patch->>'lyricHash',64) else d.lyric_hash end,
  marks_shared=case when patch ? 'marksShared' then (patch->>'marksShared')::boolean else d.marks_shared end,
  last_practiced=case when (patch->>'practiced')='true' then today else d.last_practiced end,
  practice_count=case when (patch->>'practiced')='true' and d.last_practiced is distinct from today then d.practice_count+1 else d.practice_count end,
  updated_at=now()
 where d.streamer_id=room_id and d.song_id=p_song;
 return (select to_jsonb(d)-'streamer_id'-'song_id'-'marks' from papa_practice_docs d where d.streamer_id=room_id and d.song_id=p_song);
end $$;

create or replace function papa_practice_note_save(room_id text,p_song text,note jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
declare vid uuid;nid uuid;r jsonb;
begin
 vid=papa_practice_song(room_id,p_song);
 if jsonb_typeof(note)<>'object' or coalesce(note->>'kind','') not in ('text','section') or length(coalesce(note->>'body',''))>5000 or length(coalesce(note->>'title',''))>100 or length(coalesce(note->>'section',''))>40 then raise exception 'PRACTICE_NOTE_INVALID';end if;
 if nullif(note->>'id','') is null then
  if (select count(*) from papa_practice_notes where streamer_id=room_id and song_id=p_song)>=50 then raise exception 'PRACTICE_NOTE_LIMIT';end if;
  insert into papa_practice_notes(streamer_id,song_id,variant_id,kind,title,section,body,shared,sort)
   values(room_id,p_song,vid,note->>'kind',coalesce(note->>'title',''),coalesce(note->>'section',''),coalesce(note->>'body',''),coalesce((note->>'shared')::boolean,false),coalesce((note->>'sort')::int,0)) returning id into nid;
 else
  update papa_practice_notes set kind=note->>'kind',title=coalesce(note->>'title',''),section=coalesce(note->>'section',''),body=coalesce(note->>'body',''),
   shared=coalesce((note->>'shared')::boolean,shared),sort=coalesce((note->>'sort')::int,sort),variant_id=vid,updated_at=now()
   where id=(note->>'id')::uuid and streamer_id=room_id and song_id=p_song returning id into nid;
  if nid is null then raise exception 'PRACTICE_NOTE_MISSING';end if;
 end if;
 select jsonb_build_object('id',n.id,'kind',n.kind,'title',n.title,'section',n.section,'body',n.body,'shared',n.shared,'sort',n.sort,'updatedAt',n.updated_at) into r from papa_practice_notes n where n.id=nid;
 return r;
end $$;

create or replace function papa_practice_note_delete(room_id text,note_id uuid) returns boolean
language plpgsql security definer set search_path=public as $$
begin
 delete from papa_practice_notes where id=note_id and streamer_id=room_id;
 if not found then raise exception 'PRACTICE_NOTE_MISSING';end if;
 return true;
end $$;

create or replace function papa_practice_profile_save(room_id text,marks jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if coalesce(room_id,'')='' or jsonb_typeof(marks)<>'array' or jsonb_array_length(marks)>12 or length(marks::text)>4000 then raise exception 'PRACTICE_PROFILE_INVALID';end if;
 insert into papa_practice_profiles(streamer_id,custom_marks) values(room_id,marks)
  on conflict(streamer_id) do update set custom_marks=excluded.custom_marks,updated_at=now();
 return marks;
end $$;

create or replace function papa_catalog_lyric_share(room_id text,p_song text,share boolean) returns boolean
language plpgsql security definer set search_path=public as $$
begin
 perform papa_practice_song(room_id,p_song);
 update papa_catalog_lyric_selections set share_lyrics=coalesce(share,true) where streamer_id=room_id and song_id=p_song;
 if not found then raise exception 'PRACTICE_LYRIC_MISSING';end if;
 return coalesce(share,true);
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

-- 阿碧用：句子裡提到的自己歌本歌名 → 自己的筆記（最多 3 首）。
create or replace function papa_practice_find(room_id text,said text) returns jsonb
language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(x),'[]') from (
  select e.id as "songId",e.data->>'title' as title,
   coalesce((select jsonb_agg(jsonb_build_object('kind',n.kind,'title',n.title,'section',n.section,'body',left(n.body,300)) order by n.kind,n.sort,n.created_at) from papa_practice_notes n where n.streamer_id=room_id and n.song_id=e.id),'[]') as notes
  from papa_v2_entities e
  where e.kind='songs' and e.data->>'streamer_id'=room_id and length(coalesce(e.data->>'title',''))>=2 and length(coalesce(said,''))<=500
   and position(lower(replace(e.data->>'title',' ','')) in lower(replace(said,' ','')))>0
  order by length(e.data->>'title') desc limit 3) x;
$$;

revoke all on function papa_practice_song(text,text),papa_practice_get(text,text,text[]),papa_practice_save(text,text,jsonb),papa_practice_note_save(text,text,jsonb),
 papa_practice_note_delete(text,uuid),papa_practice_profile_save(text,jsonb),papa_catalog_lyric_share(text,text,boolean),papa_practice_list(text,text,int,int,int),papa_practice_find(text,text) from public,anon,authenticated;
grant execute on function papa_practice_song(text,text),papa_practice_get(text,text,text[]),papa_practice_save(text,text,jsonb),papa_practice_note_save(text,text,jsonb),
 papa_practice_note_delete(text,uuid),papa_practice_profile_save(text,jsonb),papa_catalog_lyric_share(text,text,boolean),papa_practice_list(text,text,int,int,int),papa_practice_find(text,text) to service_role;
