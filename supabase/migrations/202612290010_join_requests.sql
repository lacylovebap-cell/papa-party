-- 12.29-JOIN.1 登入畫面「找不到我，通知總裁」：玩家填名字、生日（探探 ID 選填），主播只填名字。
-- 主播登入「忘記密碼，找總裁」也用同一張表（kind=password）：只記哪一位主播，不存任何密碼。
-- 表格鎖住，網頁不能直接讀寫；只有 party-api 用伺服器身分呼叫下面三個函式。
-- 審核完，生日、探探 ID 就從這張表清掉（玩家的已經寫進他的檔案）；寄件來源只留雜湊，兩天後清掉。
create table if not exists public.papa_join_requests(
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('player','streamer','password')),
 name text not null check (char_length(name) between 1 and 30),
 name_key text not null check (char_length(name_key) between 1 and 60),
 birthday text check (birthday ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
 platform_id text check (char_length(platform_id) between 1 and 40),
 space_id text not null,
 room_name text not null default '' check (char_length(room_name)<=80),
 room_id text check (char_length(room_id) between 1 and 200),
 status text not null default 'pending' check (status in ('pending','approved','rejected','done')),
 note text check (char_length(note)<=100),
 player_id text,
 sender_hash text,
 created_at timestamptz not null default now(),
 decided_at timestamptz,
 constraint papa_join_requests_birthday_needed check (status<>'pending' or kind<>'player' or birthday is not null),
 constraint papa_join_requests_room_needed check (kind<>'password' or room_id is not null)
);
-- 同一個人連按、重新整理再送：只留一筆。
create unique index if not exists papa_join_requests_waiting on public.papa_join_requests(kind,space_id,name_key,(coalesce(birthday,''))) where status='pending';
create index if not exists papa_join_requests_recent on public.papa_join_requests(created_at desc);
alter table public.papa_join_requests enable row level security;
revoke all on public.papa_join_requests from public,anon,authenticated;
grant select,insert,update,delete on public.papa_join_requests to service_role;

-- 比對「名字很像」用：只拿聲瑪玩家的名字、ID、曾用名，不含密碼、生日、備註。
create or replace function public.papa_join_player_names() returns jsonb
language sql stable security definer set search_path to 'public' as $$
 select coalesce(jsonb_agg(jsonb_build_object('playerId',data->>'playerId','name',data->>'name','ids',coalesce(data->'ids','[]'::jsonb),'names',coalesce(data->'names','[]'::jsonb),'archived',coalesce(data->>'archived','')='true')),'[]'::jsonb)
 from papa_v2_entities where kind='players' and coalesce(space_id,'space-001')='space-001';
$$;

create or replace function public.papa_join_request_add(p_kind text,p_name text,p_name_key text,p_birthday text,p_platform_id text,p_space text,p_room_name text,p_sender text,p_room_id text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r public.papa_join_requests;
begin
 perform pg_advisory_xact_lock(hashtext('papa_join_requests'));
 update papa_join_requests set sender_hash=null where sender_hash is not null and created_at<now()-interval '2 days';
 select * into r from papa_join_requests where status='pending' and kind=p_kind and space_id=p_space and name_key=p_name_key and coalesce(birthday,'')=coalesce(p_birthday,'');
 if found then return jsonb_build_object('id',r.id,'created',false); end if;
 -- 沒登入也能送，所以要擋亂灌：同一個來源一小時 5 筆；全部加起來一小時 20 筆、等審核的最多 50 筆。
 if p_sender is not null and (select count(*) from papa_join_requests where sender_hash=p_sender and created_at>now()-interval '1 hour')>=5 then raise exception 'JOIN_TOO_MANY'; end if;
 if (select count(*) from papa_join_requests where created_at>now()-interval '1 hour')>=20 or (select count(*) from papa_join_requests where status='pending')>=50 then raise exception 'JOIN_BUSY'; end if;
 insert into papa_join_requests(kind,name,name_key,birthday,platform_id,space_id,room_name,sender_hash,room_id)
 values(p_kind,p_name,p_name_key,p_birthday,p_platform_id,p_space,coalesce(p_room_name,''),p_sender,p_room_id) returning * into r;
 return jsonb_build_object('id',r.id,'created',true);
end $$;

-- 審核結果只能寫一次；寫完把個人資料清掉，總裁那則通知一起變已讀。
create or replace function public.papa_join_request_decide(p_id uuid,p_status text,p_note text,p_player text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare r public.papa_join_requests;
begin
 if p_status not in ('approved','rejected','done') then raise exception 'JOIN_INVALID'; end if;
 update papa_join_requests set status=p_status,note=nullif(p_note,''),player_id=p_player,decided_at=now(),birthday=null,platform_id=null,sender_hash=null
  where id=p_id and status='pending' returning * into r;
 if not found then return jsonb_build_object('changed',false); end if;
 update papa_notifications set read_at=now() where recipient='__super__' and entity_id='join:'||p_id::text and read_at is null;
 return jsonb_build_object('changed',true,'status',r.status);
end $$;

-- 總裁換好某位主播的密碼：他的「忘記密碼」自動變成處理好了，通知一起變已讀。
create or replace function public.papa_join_password_done(p_room text) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare r record;n integer:=0;
begin
 for r in select id from papa_join_requests where kind='password' and status='pending' and room_id=p_room loop
  if (papa_join_request_decide(r.id,'done','',null)->>'changed')::boolean then n:=n+1; end if;
 end loop;
 return n;
end $$;

revoke all on function public.papa_join_player_names() from public,anon,authenticated;
revoke all on function public.papa_join_password_done(text) from public,anon,authenticated;
revoke all on function public.papa_join_request_add(text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
revoke all on function public.papa_join_request_decide(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.papa_join_player_names() to service_role;
grant execute on function public.papa_join_password_done(text) to service_role;
grant execute on function public.papa_join_request_add(text,text,text,text,text,text,text,text,text) to service_role;
grant execute on function public.papa_join_request_decide(uuid,text,text,text) to service_role;
