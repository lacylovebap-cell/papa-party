-- 12.04-CAST.1 群發私訊：一則群發只存一筆（收件人陣列），到時間才寫通知（推播由既有通知觸發器排程）。
create table if not exists public.papa_broadcasts(
 id uuid primary key default gen_random_uuid(),
 streamer_id text not null,
 space_id text not null,
 streamer_name text not null check (char_length(streamer_name) between 1 and 80),
 author_key text not null,
 audience text not null check (audience in ('requested','custom','all')),
 recipients text[] not null check (cardinality(recipients) between 1 and 1000),
 body text not null check (char_length(body) between 1 and 300),
 link text check (link is null or (char_length(link)<=300 and link ~ '^https://')),
 status text not null check (status in ('review','scheduled','sent','rejected','cancelled')),
 send_at timestamptz not null,
 created_at timestamptz not null default now(),
 sent_at timestamptz,
 decided_at timestamptz,
 decided_note text check (decided_note is null or char_length(decided_note)<=200)
);
create index if not exists papa_broadcasts_room_idx on public.papa_broadcasts(streamer_id,created_at desc);
create index if not exists papa_broadcasts_due_idx on public.papa_broadcasts(send_at) where status='scheduled';
create index if not exists papa_broadcasts_recipients_idx on public.papa_broadcasts using gin(recipients) where status='sent';
alter table public.papa_broadcasts enable row level security;
revoke all on public.papa_broadcasts from anon, authenticated;

-- 每個主播台每天（台北時間）最多 2 則（退回、取消的不算）。
create or replace function public.papa_broadcast_daily_guard() returns trigger language plpgsql set search_path to 'public' as $$
declare n int;
begin
 select count(*) into n from public.papa_broadcasts b
  where b.streamer_id=new.streamer_id and b.status not in ('rejected','cancelled')
    and b.created_at >= (date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei');
 if n>=2 then raise exception 'BROADCAST_DAILY_LIMIT'; end if;
 return new;
end $$;
drop trigger if exists papa_broadcast_daily_guard on public.papa_broadcasts;
create trigger papa_broadcast_daily_guard before insert on public.papa_broadcasts for each row execute function public.papa_broadcast_daily_guard();
revoke all on function public.papa_broadcast_daily_guard() from public, anon, authenticated;

create or replace function public.papa_broadcast_create(
 p_streamer text, p_space text, p_name text, p_author text, p_audience text, p_recipients text[], p_body text, p_link text, p_status text, p_send_at timestamptz)
returns public.papa_broadcasts language sql set search_path to 'public' as $$
 insert into public.papa_broadcasts(streamer_id,space_id,streamer_name,author_key,audience,recipients,body,link,status,send_at)
 values (p_streamer,p_space,p_name,p_author,p_audience,p_recipients,p_body,nullif(p_link,''),p_status,p_send_at)
 returning *;
$$;
revoke all on function public.papa_broadcast_create(text,text,text,text,text,text[],text,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.papa_broadcast_create(text,text,text,text,text,text[],text,text,text,timestamptz) to service_role;

-- 到時間的群發：每位收件人一則私訊通知（只有開推播的裝置會收到推播）。一次最多 20 則，鎖住避免重送。
create or replace function public.papa_broadcast_release() returns integer language plpgsql security definer set search_path to 'public' as $$
declare b record; done int:=0;
begin
 for b in select * from public.papa_broadcasts where status='scheduled' and send_at<=now() order by send_at limit 20 for update skip locked loop
  update public.papa_broadcasts set status='sent', sent_at=now() where id=b.id;
  insert into public.papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
  select b.streamer_id,b.streamer_name,r,'message',2,'📢 '||b.streamer_name||'：'||left(b.body,80),'bc:'||b.id
  from unnest(b.recipients) r;
  done:=done+1;
 end loop;
 return done;
end $$;
revoke all on function public.papa_broadcast_release() from public, anon, authenticated;
grant execute on function public.papa_broadcast_release() to service_role;
