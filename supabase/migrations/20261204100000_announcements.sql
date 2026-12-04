-- 12.04-ANN.1 公告：主播→自己玩家、總裁→所有主播；置頂、我知道了、已讀名單、到期下架、每主播每天 2 則。
-- 只新增，不改既有資料表。Edge (service_role) 專用：開 RLS、不給 anon/authenticated 權限。
create table if not exists public.papa_announcements(
 id uuid primary key default gen_random_uuid(),
 scope text not null check (scope in ('room','platform')),
 streamer_id text not null,                 -- room：主播 id；platform：'__global__'
 space_id text not null,
 author_key text not null,                  -- 'streamer:<id>' 或 'super'
 author_name text not null check (char_length(author_name) between 1 and 80),
 title text not null check (char_length(title) between 1 and 40),
 body text not null check (char_length(body) between 1 and 500),
 audience text not null default 'all' check (audience in ('all','targets')),
 targets text[] not null default '{}' check (cardinality(targets)<=300),
 pinned boolean not null default false,
 require_ack boolean not null default false,
 push boolean not null default false,
 created_at timestamptz not null default now(),
 expires_at timestamptz,
 removed_at timestamptz,
 check ((scope='platform')=(streamer_id='__global__')),
 check (audience='all' or cardinality(targets)>=1)
);
create index if not exists papa_announcements_room_idx on public.papa_announcements(streamer_id,created_at desc);
create table if not exists public.papa_announcement_reads(
 announcement_id uuid not null references public.papa_announcements(id) on delete cascade,
 reader text not null check (char_length(reader) between 1 and 220),   -- 'player:<id>' 或 'streamer:<id>'
 read_at timestamptz not null default now(),
 acked_at timestamptz,
 primary key (announcement_id,reader)
);
alter table public.papa_announcements enable row level security;
alter table public.papa_announcement_reads enable row level security;
revoke all on public.papa_announcements, public.papa_announcement_reads from anon, authenticated;

-- 每個主播台每天（台北時間）最多 2 則；平台公告不限。
create or replace function public.papa_announcement_daily_guard() returns trigger language plpgsql set search_path to 'public' as $$
declare n int;
begin
 if new.scope='room' then
  select count(*) into n from public.papa_announcements a
   where a.scope='room' and a.streamer_id=new.streamer_id
     and a.created_at >= (date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei');
  if n>=2 then raise exception 'ANNOUNCE_DAILY_LIMIT'; end if;
 end if;
 return new;
end $$;
drop trigger if exists papa_announcement_daily_guard on public.papa_announcements;
create trigger papa_announcement_daily_guard before insert on public.papa_announcements for each row execute function public.papa_announcement_daily_guard();

-- 已讀／我知道了：第一次讀取時間不被覆蓋；ack 只寫一次。
create or replace function public.papa_announcement_mark(ann uuid, who text, ack boolean) returns jsonb language sql set search_path to 'public' as $$
 insert into public.papa_announcement_reads as r(announcement_id,reader,acked_at)
 values (ann, who, case when ack then now() end)
 on conflict (announcement_id,reader) do update set acked_at=coalesce(r.acked_at, excluded.acked_at)
 returning jsonb_build_object('read_at',r.read_at,'acked_at',r.acked_at);
$$;
revoke all on function public.papa_announcement_mark(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.papa_announcement_mark(uuid,text,boolean) to service_role;
revoke all on function public.papa_announcement_daily_guard() from public, anon, authenticated;

create or replace function public.papa_announcement_create(
 p_scope text, p_streamer text, p_space text, p_author_key text, p_author_name text, p_title text, p_body text,
 p_audience text, p_targets text[], p_pinned boolean, p_ack boolean, p_push boolean, p_expires timestamptz)
returns public.papa_announcements language sql set search_path to 'public' as $$
 insert into public.papa_announcements(scope,streamer_id,space_id,author_key,author_name,title,body,audience,targets,pinned,require_ack,push,expires_at)
 values (p_scope,p_streamer,p_space,p_author_key,p_author_name,p_title,p_body,p_audience,coalesce(p_targets,'{}'),p_pinned,p_ack,p_push,p_expires)
 returning *;
$$;
revoke all on function public.papa_announcement_create(text,text,text,text,text,text,text,text,text[],boolean,boolean,boolean,timestamptz) from public, anon, authenticated;
grant execute on function public.papa_announcement_create(text,text,text,text,text,text,text,text,text[],boolean,boolean,boolean,timestamptz) to service_role;
