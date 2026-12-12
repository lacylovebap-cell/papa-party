-- 共同曲庫 2.0 第二批：練歌筆記照片。
-- 圖片檔放 Storage 私人空間 practice-photos（不進資料庫），這裡只記標題、版本與大小。
-- 每位主播 50 MB、全站 300 MB、每首最多 20 張、每張最多 5 個版本（含原圖）。全部經 party-api。
-- 回滾：ops/practice-photos-rollback-20261212.sql

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('practice-photos','practice-photos',false,1048576,array['image/webp'])
on conflict(id) do update set public=false,file_size_limit=1048576,allowed_mime_types=array['image/webp'];

create table if not exists papa_practice_photos(
 id uuid primary key default gen_random_uuid(),
 streamer_id text not null,
 song_id text not null,
 variant_id uuid,
 title text not null default '' check(length(title)<=60),
 caption text not null default '' check(length(caption)<=300),
 shared boolean not null default false,
 shown int not null default 1,
 versions jsonb not null default '[]' check(jsonb_typeof(versions)='array' and jsonb_array_length(versions)<=5),
 bytes int not null default 0 check(bytes>=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists papa_practice_photos_song on papa_practice_photos(streamer_id,song_id);
create index if not exists papa_practice_photos_shared on papa_practice_photos(variant_id) where shared;
alter table papa_practice_photos enable row level security;
revoke all on papa_practice_photos from anon,authenticated;

create or replace function papa_practice_photo_json(p papa_practice_photos) returns jsonb language sql immutable as $$
 select jsonb_build_object('id',p.id,'title',p.title,'caption',p.caption,'shared',p.shared,'shown',p.shown,'versions',p.versions,'bytes',p.bytes,'createdAt',p.created_at,'updatedAt',p.updated_at);
$$;

-- 用量：自己用了多少、上限多少。
create or replace function papa_practice_photo_usage(room_id text) returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('used',coalesce((select sum(bytes) from papa_practice_photos where streamer_id=room_id),0),'quota',52428800);
$$;

create or replace function papa_practice_photos_get(room_id text,p_song text,peer_rooms text[] default '{}') returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare vid uuid;
begin
 vid=papa_practice_song(room_id,p_song);
 return jsonb_build_object(
  'mine',coalesce((select jsonb_agg(papa_practice_photo_json(p) order by p.created_at) from papa_practice_photos p where p.streamer_id=room_id and p.song_id=p_song),'[]'),
  'peers',case when vid is null then '[]'::jsonb else coalesce((select jsonb_agg(papa_practice_photo_json(p)||jsonb_build_object('streamerId',p.streamer_id) order by p.created_at)
    from papa_practice_photos p where p.variant_id=vid and p.shared and p.streamer_id<>room_id and p.streamer_id=any(coalesce(peer_rooms,'{}'))),'[]') end,
  'usage',papa_practice_photo_usage(room_id));
end $$;

-- 新照片或新版本：先記下（檢查額度），Edge 再把檔案放進 Storage；上傳失敗會呼叫 papa_practice_photo_drop 收回。
create or replace function papa_practice_photo_add(room_id text,p_song text,p_photo uuid,meta jsonb,add_bytes int) returns jsonb
language plpgsql security definer set search_path=public as $$
declare vid uuid;p papa_practice_photos;nv int;
begin
 vid=papa_practice_song(room_id,p_song);
 if add_bytes is null or add_bytes<=0 or add_bytes>1200000 then raise exception 'PRACTICE_PHOTO_INVALID';end if;
 if length(coalesce(meta->>'title',''))>60 or length(coalesce(meta->>'caption',''))>300 or length(coalesce(meta->>'label',''))>30 then raise exception 'PRACTICE_PHOTO_INVALID';end if;
 perform pg_advisory_xact_lock(hashtext('papa_practice_photos:'||room_id));
 if (select coalesce(sum(bytes),0) from papa_practice_photos where streamer_id=room_id)+add_bytes>52428800 then raise exception 'PRACTICE_PHOTO_QUOTA';end if;
 if (select coalesce(sum(bytes),0) from papa_practice_photos)+add_bytes>314572800 then raise exception 'PRACTICE_PHOTO_SITE_FULL';end if;
 if p_photo is null then
  if (select count(*) from papa_practice_photos where streamer_id=room_id and song_id=p_song)>=20 then raise exception 'PRACTICE_PHOTO_LIMIT';end if;
  insert into papa_practice_photos(streamer_id,song_id,variant_id,title,caption,shared,shown,versions,bytes)
   values(room_id,p_song,vid,coalesce(meta->>'title',''),coalesce(meta->>'caption',''),coalesce((meta->>'shared')::boolean,false),1,
    jsonb_build_array(jsonb_build_object('v',1,'label','原圖','bytes',add_bytes,'at',now())),add_bytes) returning * into p;
  return jsonb_build_object('id',p.id,'v',1);
 end if;
 select * into p from papa_practice_photos where id=p_photo and streamer_id=room_id and song_id=p_song for update;
 if not found then raise exception 'PRACTICE_PHOTO_MISSING';end if;
 if jsonb_array_length(p.versions)>=5 then raise exception 'PRACTICE_PHOTO_VERSIONS';end if;
 select coalesce(max((x->>'v')::int),0)+1 into nv from jsonb_array_elements(p.versions) x;
 update papa_practice_photos set versions=versions||jsonb_build_array(jsonb_build_object('v',nv,'label',coalesce(nullif(meta->>'label',''),'版本 '||nv),'bytes',add_bytes,'at',now())),
  bytes=bytes+add_bytes,shown=nv,updated_at=now() where id=p.id;
 return jsonb_build_object('id',p.id,'v',nv);
end $$;

-- 刪一個版本（原圖 v=1 不能單獨刪）；p_force 給「上傳失敗收回」用，可以收回剛建立的原圖（整張刪掉）。
create or replace function papa_practice_photo_drop(room_id text,p_photo uuid,p_v int,p_force boolean default false) returns jsonb
language plpgsql security definer set search_path=public as $$
declare p papa_practice_photos;gone jsonb;rest jsonb;
begin
 select * into p from papa_practice_photos where id=p_photo and streamer_id=room_id for update;
 if not found then raise exception 'PRACTICE_PHOTO_MISSING';end if;
 if p_v=1 and not p_force then raise exception 'PRACTICE_PHOTO_ORIGINAL';end if;
 select x into gone from jsonb_array_elements(p.versions) x where (x->>'v')::int=p_v;
 if gone is null then raise exception 'PRACTICE_PHOTO_MISSING';end if;
 select coalesce(jsonb_agg(x),'[]') into rest from jsonb_array_elements(p.versions) x where (x->>'v')::int<>p_v;
 if p_v=1 or jsonb_array_length(rest)=0 then
  delete from papa_practice_photos where id=p.id;
  return jsonb_build_object('removed',true,'versions',p.versions);
 end if;
 update papa_practice_photos set versions=rest,bytes=greatest(0,bytes-(gone->>'bytes')::int),
  shown=case when shown=p_v then (select max((x->>'v')::int) from jsonb_array_elements(rest) x) else shown end,updated_at=now() where id=p.id;
 return jsonb_build_object('removed',false,'versions',jsonb_build_array(gone));
end $$;

create or replace function papa_practice_photo_remove(room_id text,p_photo uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare p papa_practice_photos;
begin
 delete from papa_practice_photos where id=p_photo and streamer_id=room_id returning * into p;
 if not found then raise exception 'PRACTICE_PHOTO_MISSING';end if;
 return p.versions;
end $$;

create or replace function papa_practice_photo_set(room_id text,p_photo uuid,patch jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
declare p papa_practice_photos;
begin
 if jsonb_typeof(patch)<>'object' or length(coalesce(patch->>'title',''))>60 or length(coalesce(patch->>'caption',''))>300 then raise exception 'PRACTICE_PHOTO_INVALID';end if;
 select * into p from papa_practice_photos where id=p_photo and streamer_id=room_id for update;
 if not found then raise exception 'PRACTICE_PHOTO_MISSING';end if;
 if patch ? 'shown' and not exists(select 1 from jsonb_array_elements(p.versions) x where (x->>'v')::int=(patch->>'shown')::int) then raise exception 'PRACTICE_PHOTO_MISSING';end if;
 update papa_practice_photos set
  title=case when patch ? 'title' then patch->>'title' else title end,
  caption=case when patch ? 'caption' then patch->>'caption' else caption end,
  shared=case when patch ? 'shared' then (patch->>'shared')::boolean else shared end,
  shown=case when patch ? 'shown' then (patch->>'shown')::int else shown end,
  updated_at=now() where id=p.id returning * into p;
 return papa_practice_photo_json(p);
end $$;

-- 看大圖：自己的，或同空間主播分享、同一首共同曲庫歌的。回傳 Storage 路徑用的主人 id 與版本。
create or replace function papa_practice_photo_access(room_id text,p_photo uuid,peer_rooms text[] default '{}') returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('owner',p.streamer_id,'versions',p.versions,'shown',p.shown) from papa_practice_photos p
 where p.id=p_photo and (p.streamer_id=room_id or (p.shared and p.streamer_id=any(coalesce(peer_rooms,'{}')) and p.variant_id is not null
  and exists(select 1 from papa_catalog_song_links l where l.streamer_id=room_id and l.variant_id=p.variant_id)));
$$;

revoke all on function papa_practice_photo_json(papa_practice_photos),papa_practice_photo_usage(text),papa_practice_photos_get(text,text,text[]),papa_practice_photo_add(text,text,uuid,jsonb,int),
 papa_practice_photo_drop(text,uuid,int,boolean),papa_practice_photo_remove(text,uuid),papa_practice_photo_set(text,uuid,jsonb),papa_practice_photo_access(text,uuid,text[]) from public,anon,authenticated;
grant execute on function papa_practice_photo_json(papa_practice_photos),papa_practice_photo_usage(text),papa_practice_photos_get(text,text,text[]),papa_practice_photo_add(text,text,uuid,jsonb,int),
 papa_practice_photo_drop(text,uuid,int,boolean),papa_practice_photo_remove(text,uuid),papa_practice_photo_set(text,uuid,jsonb),papa_practice_photo_access(text,uuid,text[]) to service_role;
