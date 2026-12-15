-- 主持看板：分得出「主持本人改的」還是「怕怕代改」（12.15）
-- 每台裝置一個固定代號（瀏覽器裡的隨機碼），記住每位主持常用哪幾台；陌生裝置標出來。
-- 只在「修改」和「每小時第一次打開」時寫，不增加看板輪詢的流量；紀錄只留 30 天。
create table if not exists public.papa_host_devices (
  space_id text not null,
  device_id text not null,
  label text not null default '',
  papa boolean not null default false,          -- 這台曾經用 PA Party 登入的怕怕身分打開（怕怕的裝置）
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  last_name text,                                -- 最後用的身分（底下「目前誰在看」用）
  last_act text,
  last_subject text,
  last_act_at timestamptz,
  primary key (space_id, device_id)
);
create table if not exists public.papa_host_device_names (
  space_id text not null,
  device_id text not null,
  name text not null,
  first_day date not null,
  last_day date not null,
  days int not null default 1,
  verified boolean not null default false,      -- 這台用這個名字時有 PA Party 登入
  last_at timestamptz not null default now(),
  primary key (space_id, device_id, name)
);
create table if not exists public.papa_host_edits (
  id bigserial primary key,
  space_id text not null,
  at timestamptz not null default now(),
  first_at timestamptz not null default now(),
  n int not null default 1,
  hour timestamptz,
  host text not null default '',                -- 資料記在誰名下（當班主持）
  by_name text not null default '',             -- 這台選的身分
  device_id text,
  label text not null default '',
  tag text not null default '',                 -- login／usual／new／papa／papa_as／unknown
  act text not null,
  subject text not null default ''
);
create index if not exists papa_host_edits_space_at on public.papa_host_edits (space_id, at desc);
alter table public.papa_host_devices enable row level security;
alter table public.papa_host_device_names enable row level security;
alter table public.papa_host_edits enable row level security;
alter table public.papa_host_pad add column if not exists edited_by text;
alter table public.papa_host_pad add column if not exists edited_tag text;

-- 記一筆：回傳這次的標籤
create or replace function public.papa_host_track(
  p_space text, p_dev text, p_label text, p_by text, p_host text,
  p_verified boolean, p_verified_papa boolean, p_act text, p_subject text, p_hour timestamptz
) returns text language plpgsql security definer set search_path to 'public' as $$
declare
  today date := (now() at time zone 'Asia/Taipei')::date;
  dev text := nullif(left(coalesce(p_dev,''),64),'');
  nm record; is_papa boolean := false; t text; last_id bigint;
begin
  if dev is not null then
    insert into papa_host_devices(space_id, device_id, label, papa) values (p_space, dev, left(coalesce(p_label,''),60), coalesce(p_verified_papa,false))
      on conflict (space_id, device_id) do update set label = case when excluded.label <> '' then excluded.label else papa_host_devices.label end,
        papa = papa_host_devices.papa or excluded.papa, last_at = now()
      returning papa into is_papa;
    select * into nm from papa_host_device_names where space_id=p_space and device_id=dev and name=p_by;
    update papa_host_devices set last_name = coalesce(nullif(p_by,''), last_name),
      last_act = case when p_act is not null and p_act <> 'open' then p_act else last_act end,
      last_subject = case when p_act is not null and p_act <> 'open' then left(coalesce(p_subject,''),80) else last_subject end,
      last_act_at = case when p_act is not null and p_act <> 'open' then now() else last_act_at end
      where space_id = p_space and device_id = dev;
  end if;
  if coalesce(p_by,'') = '' then t := 'unknown';
  elsif p_by = '怕怕' and coalesce(p_host,'') not in ('', '怕怕', '#交接') then t := 'papa';
  elsif is_papa and p_by <> '怕怕' then t := 'papa_as';
  elsif p_verified then t := 'login';
  elsif dev is null then t := 'unknown';
  elsif nm.name is not null and (nm.first_day < today or nm.verified) then t := 'usual';
  else t := 'new';
  end if;
  if dev is not null and coalesce(p_by,'') <> '' then
    insert into papa_host_device_names(space_id, device_id, name, first_day, last_day, verified) values (p_space, dev, left(p_by,20), today, today, coalesce(p_verified,false))
      on conflict (space_id, device_id, name) do update set
        days = papa_host_device_names.days + case when papa_host_device_names.last_day < today then 1 else 0 end,
        last_day = today, verified = papa_host_device_names.verified or excluded.verified, last_at = now();
  end if;
  if p_act is not null then
    if p_act = 'open' then
      if not exists (select 1 from papa_host_edits where space_id=p_space and act='open' and hour=p_hour and by_name=coalesce(p_by,'') and device_id is not distinct from dev) then
        insert into papa_host_edits(space_id, hour, host, by_name, device_id, label, tag, act, subject)
          values (p_space, p_hour, coalesce(p_host,''), coalesce(p_by,''), dev, left(coalesce(p_label,''),60), t, 'open', '');
      end if;
    else
      -- 一直打字的自動儲存：同一台、同一個人、同一件事 2 分鐘內併成一筆
      select id into last_id from papa_host_edits where space_id=p_space and act=p_act and subject=coalesce(p_subject,'') and host=coalesce(p_host,'')
        and by_name=coalesce(p_by,'') and device_id is not distinct from dev and at > now() - interval '2 minutes' order by at desc limit 1;
      if last_id is not null then
        update papa_host_edits set at = now(), n = n + 1, tag = t where id = last_id;
      else
        insert into papa_host_edits(space_id, hour, host, by_name, device_id, label, tag, act, subject)
          values (p_space, p_hour, coalesce(p_host,''), coalesce(p_by,''), dev, left(coalesce(p_label,''),60), t, p_act, left(coalesce(p_subject,''),80));
      end if;
    end if;
    if random() < 0.02 then delete from papa_host_edits where at < now() - interval '30 days'; end if;
  end if;
  return t;
end $$;
revoke all on function public.papa_host_track(text,text,text,text,text,boolean,boolean,text,text,timestamptz) from public, anon, authenticated;

-- 「目前誰在看」：開著的看板本來就每 15 秒更新一次，順便（每台每分鐘最多一次）記「還開著」，不多送任何請求
create or replace function public.papa_host_seen(p_space text, p_dev text, p_label text, p_by text)
returns void language sql security definer set search_path to 'public' as $$
  insert into papa_host_devices(space_id, device_id, label, last_name) values (p_space, left(p_dev,64), left(coalesce(p_label,''),60), nullif(left(coalesce(p_by,''),20),''))
  on conflict (space_id, device_id) do update set last_at = now(),
    label = case when excluded.label <> '' then excluded.label else papa_host_devices.label end,
    last_name = coalesce(excluded.last_name, papa_host_devices.last_name);
$$;
revoke all on function public.papa_host_seen(text,text,text,text) from public, anon, authenticated;
