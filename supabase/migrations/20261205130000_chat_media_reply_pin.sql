-- 12.05-MEDIA.1 私訊圖片／影片附件（Cloudinary 私密檔案）、引用回覆、置頂（每個對話最多 2 則）。
-- 原則：只新增欄位／資料表／函式，不改既有私訊的權限、頻率限制、封鎖、靜音、已讀與通知流程。
-- 檔案本身不進 Supabase；這裡只存檔案代號與尺寸等小資料。私訊附件 60 天到期。
-- 還原：ops/chat-media-reply-pin-rollback-20261205.sql

create table if not exists public.papa_media(
 id uuid primary key default gen_random_uuid(),
 provider text not null default 'cloudinary',
 public_id text not null unique,
 resource_type text not null check (resource_type in ('image','video')),
 format text not null check (format ~ '^[a-z0-9]{2,5}$'),
 version bigint not null,
 bytes bigint, width int, height int, duration numeric,
 streamer_id text not null, player_id text not null, owner_key text not null,
 message_id uuid,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '60 days',
 deleted_at timestamptz
);
create index if not exists papa_media_expiry on public.papa_media(expires_at) where deleted_at is null;
alter table public.papa_media enable row level security;
revoke all on public.papa_media from anon, authenticated;

create table if not exists public.papa_media_state(
 id int primary key check (id=1),
 used_percent numeric, checked_at timestamptz, swept_at timestamptz
);
insert into public.papa_media_state(id) values(1) on conflict do nothing;
alter table public.papa_media_state enable row level security;
revoke all on public.papa_media_state from anon, authenticated;

alter table public.papa_chat_messages add column if not exists attachments jsonb;
alter table public.papa_chat_messages add column if not exists reply_to jsonb;

create table if not exists public.papa_chat_pins(
 streamer_id text not null, player_id text not null, seq bigint not null,
 message_id uuid not null, pinned_by text not null check (pinned_by in ('player','manager')),
 pinned_at timestamptz not null default now(),
 primary key(streamer_id,player_id,seq)
);
alter table public.papa_chat_pins enable row level security;
revoke all on public.papa_chat_pins from anon, authenticated;

-- 送出：先走原本的 papa_chat_send_in_space（權限、頻率、封鎖、通知全部照舊），同一個交易內再補附件與引用。
-- 附件已由 Edge 驗證過 Cloudinary 回傳簽名與對話歸屬；這裡再檢查格式、數量、不可重複使用。
create or replace function public.papa_chat_send_rich_in_space(room text, player text, side text, sender text, content text,
 request_id uuid, room_name text, player_name text, allowed_space text, actor_context jsonb, p_attachments jsonb, p_reply_seq bigint)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r jsonb; mid uuid; existing jsonb; a jsonb; n int; vids int; ref papa_chat_messages; reply jsonb;
begin
 r:=papa_chat_send_in_space(room,player,side,sender,content,request_id,room_name,player_name,allowed_space,actor_context);
 mid:=(r->>'id')::uuid;
 select m.attachments into existing from papa_chat_messages m where m.id=mid;
 if p_attachments is not null and jsonb_typeof(p_attachments)='array' and jsonb_array_length(p_attachments)>0 then
  if existing is not null then
   if existing<>jsonb_strip_nulls(p_attachments) then raise exception 'CHAT_REQUEST_REUSED';end if;
  else
   n:=jsonb_array_length(p_attachments);
   select count(*) into vids from jsonb_array_elements(p_attachments) x where x->>'resource_type'='video';
   if n>4 or vids>1 or (vids=1 and n>1) then raise exception 'CHAT_MEDIA_LIMIT';end if;
   for a in select * from jsonb_array_elements(p_attachments) loop
    if a->>'resource_type' not in ('image','video') or coalesce(a->>'public_id','') !~ '^papa/chat/[a-z0-9-]{20,80}$'
     or coalesce(a->>'format','') !~ '^[a-z0-9]{2,5}$' or coalesce(a->>'version','') !~ '^[0-9]{1,15}$'
    then raise exception 'CHAT_MEDIA_INVALID';end if;
    insert into papa_media(public_id,resource_type,format,version,bytes,width,height,duration,streamer_id,player_id,owner_key,message_id)
    values(a->>'public_id',a->>'resource_type',a->>'format',(a->>'version')::bigint,
     nullif(a->>'bytes','')::bigint,nullif(a->>'width','')::int,nullif(a->>'height','')::int,nullif(a->>'duration','')::numeric,
     room,player,sender,mid);
   end loop;
   update papa_chat_messages set attachments=jsonb_strip_nulls(p_attachments) where id=mid;
  end if;
 end if;
 if p_reply_seq is not null then
  select * into ref from papa_chat_messages where streamer_id=room and player_id=player and seq=p_reply_seq;
  if ref.id is null then raise exception 'CHAT_REPLY_MISSING';end if;
  reply:=jsonb_build_object('seq',ref.seq,'id',ref.id,'side',ref.sender_side,'preview',left(regexp_replace(btrim(ref.body),'\s+',' ','g'),40));
  update papa_chat_messages set reply_to=reply where id=mid and reply_to is null;
 end if;
 return (select to_jsonb(m) from papa_chat_messages m where m.id=mid);
end $$;
revoke all on function public.papa_chat_send_rich_in_space(text,text,text,text,text,uuid,text,text,text,jsonb,jsonb,bigint) from public, anon, authenticated;
grant execute on function public.papa_chat_send_rich_in_space(text,text,text,text,text,uuid,text,text,text,jsonb,jsonb,bigint) to service_role;

-- 置頂：雙方都可以，每個對話最多 2 則；誰都可以取消。存取權由 Edge 的 chatAccess 先檢查。
create or replace function public.papa_chat_pin_set(room text, player text, target_seq bigint, by_side text, pinned boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare ref papa_chat_messages;
begin
 if by_side not in ('player','manager') then raise exception 'CHAT_PIN_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('pin:'||room||':'||player,0));
 if pinned then
  select * into ref from papa_chat_messages where streamer_id=room and player_id=player and seq=target_seq;
  if ref.id is null then raise exception 'CHAT_REPLY_MISSING';end if;
  if not exists(select 1 from papa_chat_pins where streamer_id=room and player_id=player and seq=target_seq) then
   if (select count(*) from papa_chat_pins where streamer_id=room and player_id=player)>=2 then raise exception 'CHAT_PIN_LIMIT';end if;
   insert into papa_chat_pins(streamer_id,player_id,seq,message_id,pinned_by) values(room,player,target_seq,ref.id,by_side);
  end if;
 else
  delete from papa_chat_pins where streamer_id=room and player_id=player and seq=target_seq;
 end if;
 return papa_chat_pins_get(room,player);
end $$;
create or replace function public.papa_chat_pins_get(room text, player text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
 select coalesce(jsonb_agg(jsonb_build_object('seq',p.seq,'id',m.id,'side',m.sender_side,'by',p.pinned_by,
  'preview',left(regexp_replace(btrim(m.body),'\s+',' ','g'),40),'at',p.pinned_at) order by p.pinned_at),'[]'::jsonb)
 from papa_chat_pins p join papa_chat_messages m on m.id=p.message_id
 where p.streamer_id=room and p.player_id=player;
$$;
revoke all on function public.papa_chat_pin_set(text,text,bigint,text,boolean) from public, anon, authenticated;
revoke all on function public.papa_chat_pins_get(text,text) from public, anon, authenticated;
grant execute on function public.papa_chat_pin_set(text,text,bigint,text,boolean) to service_role;
grant execute on function public.papa_chat_pins_get(text,text) to service_role;

-- 其他 Space 的讀取函式多回傳 attachments、reply_to（一般 Space 由 Edge 直接選欄位）。
do $$ declare def text; p text; begin
 def:=pg_get_functiondef('public.papa_chat_page_in_space(text,text,bigint,bigint,text,jsonb)'::regprocedure);
 p:=replace(def,'select id,seq,sender_side,body,created_at from papa_chat_messages','select id,seq,sender_side,body,created_at,attachments,reply_to from papa_chat_messages');
 if p=def then raise exception 'PATCH_NOOP';end if;
 execute p;
end $$;
