-- 發通知（怕怕 1/1「照這樣做」）：公告、群發私訊、推播同一個入口。
-- 總裁可以發給全部／玩家／主播／主持／自己挑；主播只能發給自己的玩家，每天公告 2 則、私訊 2 則照舊。
-- 一個人只收一次、一台手機只跳一次，不分在哪個主播頁；定時沿用原本的鬧鐘 papa-due，不加新的定時器。
-- 公告沿用 papa_announcements、私訊沿用 papa_broadcasts，只加欄位，舊的都留著。
-- 回滾：ops/notice-send-rollback-20270101.sql

-- 1. 公告多記：發給哪一種人、留不留、按下去去哪、什麼時候發、同一次只收一次
alter table public.papa_announcements
 add column if not exists reach text,
 add column if not exists people text[] not null default '{}',
 add column if not exists keep boolean not null default true,
 add column if not exists go text not null default 'ann',
 add column if not exists url text,
 add column if not exists status text not null default 'sent',
 add column if not exists send_at timestamptz,
 add column if not exists sent_at timestamptz,
 add column if not exists days smallint not null default 0,
 add column if not exists reached integer,
 add column if not exists client_id uuid;
update public.papa_announcements set sent_at=coalesce(sent_at,created_at),
 reach=case when audience='targets' then 'pick' when scope='platform' then 'streamer' else 'mine' end,
 people=case when audience='targets' then array(select case when scope='platform' then 'streamer:' else 'player:' end||t from unnest(targets) t) else '{}' end
where reach is null;
alter table public.papa_announcements alter column reach set not null;
alter table public.papa_announcements
 drop constraint if exists papa_announcements_title_check,
 drop constraint if exists papa_announcements_body_check,
 drop constraint if exists papa_announcements_targets_check,
 drop constraint if exists papa_announcements_send_check;
alter table public.papa_announcements
 add constraint papa_announcements_title_check check(char_length(title) between 1 and 60),
 add constraint papa_announcements_body_check check(char_length(body)<=500),
 add constraint papa_announcements_targets_check check(cardinality(targets)<=1000 and cardinality(people)<=1000),
 add constraint papa_announcements_send_check check(
  reach in('all','player','streamer','host','pick','mine','asked') and status in('later','sent','cancelled')
  and go in('ann','home','songs','game','snow','zodiac','url') and (go='url')=(url is not null) and (url is null or char_length(url)<=300 and url~'^https://')
  and (scope='platform' or reach in('pick','mine','asked') and keep) and (scope='room' or reach not in('mine','asked')) and days between 0 and 30 and (status<>'sent' or sent_at is not null));
create unique index if not exists papa_announcements_client_idx on public.papa_announcements(client_id) where client_id is not null;
create index if not exists papa_announcements_later_idx on public.papa_announcements(send_at) where status='later';

-- 2. 私訊多記：手機要不要跳、同一次只收一次；一句話＋想多說的，合起來放寬到 600 字
alter table public.papa_broadcasts add column if not exists push boolean not null default true,add column if not exists client_id uuid;
alter table public.papa_broadcasts drop constraint if exists papa_broadcasts_body_check;
alter table public.papa_broadcasts add constraint papa_broadcasts_body_check check(char_length(body) between 1 and 600);
create unique index if not exists papa_broadcasts_client_idx on public.papa_broadcasts(client_id) where client_id is not null;

-- 3. 查「這一則有誰收到、看了沒」要快
create index if not exists papa_notifications_send_idx on public.papa_notifications(entity_id) where entity_id like 'ann:%' or entity_id like 'bc:%';

-- 4. 主持只在主持看板開過通知、沒在 PA Party 登入開過的：用看板那一份送，跟原本的推播同一條路、同一個時間送
create table if not exists public.papa_notice_board_jobs(
 id bigint generated always as identity primary key,
 announcement_id uuid not null references public.papa_announcements(id) on delete cascade,
 person text not null,endpoint text not null,body text not null check(char_length(body) between 1 and 200),
 status text not null default 'pending' check(status in('pending','sent','failed')),
 attempts integer not null default 0,available_at timestamptz not null default now(),lease uuid,last_error text,created_at timestamptz not null default now());
create index if not exists papa_notice_board_jobs_due_idx on public.papa_notice_board_jobs(available_at) where status='pending';
create index if not exists papa_notice_board_jobs_ann_idx on public.papa_notice_board_jobs(announcement_id);
alter table public.papa_notice_board_jobs enable row level security;
revoke all on public.papa_notice_board_jobs from public,anon,authenticated;
grant select,insert,update,delete on public.papa_notice_board_jobs to service_role;

-- 主持名單對到人：有主播帳號就算那位主播，剛好一位同名玩家就算那位玩家，都沒有才只算主持。
create or replace function public.papa_notice_hosts() returns table(name text,person text)
language sql stable security definer set search_path=public,pg_temp as $$
 select h.name,coalesce(
  (select 'streamer:'||(x.room->>'id') from jsonb_array_elements(papa_streamer_directory()) with ordinality x(room,n)
    where x.room->>'spaceId'='space-001' and btrim(x.room->>'display_name')=h.name and papa_room_state(x.room) in('open','trial')
    order by papa_room_state(x.room)='open' desc,x.n limit 1),
  (select 'player:'||min(e.id) from papa_v2_entities e where e.kind='players' and e.space_id is null and btrim(e.data->>'name')=h.name
    and coalesce(e.data->>'archived','')<>'true' having count(*)=1),
  'host:'||h.name)
 from papa_host_people h where h.space_id='space-001'
$$;

-- 發給誰。p_room 有給＝主播在發，只會有他自己的玩家（點過、來過、開過他主播頁通知的）；沒給＝總裁。
-- p_reach：all 全部、player 玩家、streamer 主播、host 主持、mine 我的玩家、asked 點過歌的、pick 只有 p_people 那幾位、list 全部列出來給挑人用。
create or replace function public.papa_notice_people(p_room text,p_reach text,p_people text[] default '{}') returns table(person text,kind text,name text)
language sql stable security definer set search_path=public,pg_temp as $$
 with asked as materialized (select distinct q.data->>'playerId' id from papa_v2_entities q where p_room is not null and q.kind='queue' and q.data->>'streamer_id'=p_room and coalesce(q.data->>'test','')<>'true'),
 host as materialized (select h.name,h.person from papa_notice_hosts() h where p_room is null),
 player as materialized (
  select 'player:'||e.id person,e.id,coalesce(nullif(btrim(e.data->>'name'),''),'玩家') name from papa_v2_entities e
  where e.kind='players' and e.space_id is null and coalesce(e.data->>'archived','')<>'true'
   and (p_room is null or e.id in(select a.id from asked a) or exists(select 1 from papa_notice_preferences n where n.streamer_id=p_room and n.recipient=e.id))),
 manager as materialized (
  select 'streamer:'||(x.room->>'id') person,papa_room_state(x.room) state,x.n,x.room->>'slug' slug,coalesce(nullif(btrim(x.room->>'display_name'),''),'主播') name
  from jsonb_array_elements(papa_streamer_directory()) with ordinality x(room,n)
  where p_room is null and x.room->>'spaceId'='space-001' and papa_room_state(x.room) in('open','trial'))
 select p.person,case when exists(select 1 from host h where h.person=p.person) then 'host' else 'player' end,p.name from player p
  where p_reach in('all','player','mine','list') or p_reach='pick' and p.person=any(p_people) or p_reach='asked' and p.id in(select a.id from asked a)
   or p_reach='host' and exists(select 1 from host h where h.person=p.person)
 union all
 select m.person,case when m.state<>'open' and exists(select 1 from host h where h.person=m.person) then 'host' else 'streamer' end,
  m.name||case when (select count(*) from manager o where o.name=m.name)>1 then '（'||m.slug||'）' else '' end from manager m
  where p_reach in('all','streamer','list') or p_reach='pick' and m.person=any(p_people) or p_reach='host' and exists(select 1 from host h where h.person=m.person)
 union all
 select h.person,'host',h.name from host h where h.person like 'host:%' and (p_reach in('all','host','list') or p_reach='pick' and h.person=any(p_people))
$$;

-- 這些人有哪些手機、電腦會跳。同一個人同一台只算一次。
-- state：ok 會跳、dead 太久沒開已經失效、off 關掉通知或已經登出。board 有值＝只能從主持看板那一份送。
create or replace function public.papa_notice_devices(p_people text[]) returns table(person text,endpoint text,sub uuid,board boolean,state text)
language sql stable security definer set search_path=public,pg_temp as $$
 with last as materialized (
  select distinct on(s.endpoint) s.endpoint,j.last_error from papa_push_jobs j join papa_push_subscriptions s on s.id=j.subscription_id
  where j.status in('sent','failed') order by s.endpoint,j.id desc),
 found as materialized (
  select w.person,s.endpoint,s.id sub,
   case when l.last_error like 'subscription\_expired%' then 'dead'
    when coalesce(p.preferences->>'muteAll','')='true' or case when left(s.recipient,2)='__' then coalesce(p.preferences->>'pushEnabled','')<>'true' else coalesce(p.preferences->>'pushEnabled','')='false' end then 'off'
    when s.device_session_id is not null and not papa_device_push_recipient(s.device_session_id,case when s.recipient='__super__' then 'papa' else s.streamer_id end,s.recipient) then 'off'
    else 'ok' end state,s.created_at
  from (select distinct x person from unnest(p_people) x) w
  join papa_push_subscriptions s on case when w.person like 'player:%' then s.recipient=substr(w.person,8) and left(s.recipient,2)<>'__'
    when w.person like 'streamer:%' then s.recipient='__admin__' and s.streamer_id=substr(w.person,10) or w.person='streamer:papa' and s.recipient='__super__' else false end
  left join last l on l.endpoint=s.endpoint
  left join papa_notice_preferences p on p.recipient=s.recipient and p.streamer_id=s.streamer_id
  where s.recipient='__super__' or exists(select 1 from papa_space_streamers r where r.streamer_id=s.streamer_id and r.space_id='space-001' and r.deleted_at is null)),
 own as materialized (select distinct on(f.person,f.endpoint) f.* from found f order by f.person,f.endpoint,array_position(array['ok','off','dead'],f.state),f.created_at desc)
 select o.person,o.endpoint,o.sub,false,o.state from own o
 union all
 select h.person,b.endpoint,null::uuid,true,'ok' from papa_notice_hosts() h join papa_host_push b on b.space_id='space-001' and b.host=h.name
  where h.person=any(p_people) and not exists(select 1 from own o where o.person=h.person and o.state='ok')
$$;

-- 送出前算人數：幾個人、幾個人的手機會跳、幾台。
create or replace function public.papa_notice_count(p_room text,p_reach text,p_people text[],p_keep boolean) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare who text[];n integer;res jsonb;
begin
 select coalesce(array_agg(x.person),'{}') into who from papa_notice_people(p_room,p_reach,p_people) x;
 select jsonb_build_object('pushPeople',count(distinct d.person) filter(where d.state='ok'),'devices',count(distinct d.endpoint) filter(where d.state='ok'),'dead',count(distinct d.endpoint) filter(where d.state='dead')) into res from papa_notice_devices(who) d;
 n:=case when p_keep then cardinality(who) else (res->>'pushPeople')::int end;
 return res||jsonb_build_object('people',n);
end $$;

-- 打開「發通知」要的東西：每一種人有幾位、可以挑的名單。
create or replace function public.papa_notice_open(p_room text) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare rows jsonb;who text[];asks integer;
begin
 select coalesce(array_agg(x.person),'{}') into who from papa_notice_people(p_room,'list') x;
 select coalesce(jsonb_agg(jsonb_build_object('key',x.person,'name',x.name,'kind',x.kind,'push',d.person is not null) order by d.person is null,x.name),'[]'::jsonb) into rows
  from papa_notice_people(p_room,'list') x left join (select distinct v.person from papa_notice_devices(who) v where v.state='ok') d on d.person=x.person;
 if p_room is not null then select count(*) into asks from papa_notice_people(p_room,'asked');end if;
 return jsonb_build_object('people',rows,'count',jsonb_build_object('all',cardinality(who),'mine',cardinality(who),'asked',asks,
  'player',(select count(*) from unnest(who) w where w like 'player:%'),'streamer',(select count(*) from unnest(who) w where w like 'streamer:%'),
  'host',case when p_room is null then (select count(distinct h.person) from papa_notice_hosts() h) end));
end $$;

-- 真的發：一人一則、一台一次。p_only＝只提醒那一位；p_say＝提醒時說的話。
-- 沒開過手機通知、也沒在線上的玩家不寫通知（打開 PA Party 就看得到公告），不佔資料庫。
create or replace function public.papa_notice_deliver(p_id uuid,p_only text default null,p_say text default null) returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare a papa_announcements;who text[];made uuid[];n integer;dev jsonb;
begin
 select * into a from papa_announcements where id=p_id;if not found then return 0;end if;
 select coalesce(array_agg(x.person),'{}') into who from papa_notice_people(case when a.scope='room' then a.streamer_id end,a.reach,a.people) x where p_only is null or x.person=p_only;
 select coalesce(jsonb_agg(d),'[]'::jsonb) into dev from papa_notice_devices(who) d;
 with open_room as materialized (select x.room->>'id' id from jsonb_array_elements(papa_streamer_directory()) x(room) where x.room->>'spaceId'='space-001' and papa_room_state(x.room)='open'),
 target as (
  select '__admin__' recipient,substr(w,10) room from unnest(who) w where w like 'streamer:%'
  union all select '__super__','papa' where a.scope='platform' and 'streamer:papa'=any(who)
  union all
  select p.id,case when a.scope='room' then a.streamer_id else coalesce(
    (select v.streamer_id from papa_player_activity v join open_room o on o.id=v.streamer_id where v.space_id='space-001' and v.player_id=p.id order by v.last_seen desc limit 1),
    (select s.streamer_id from papa_push_subscriptions s join open_room o on o.id=s.streamer_id where s.recipient=p.id order by s.created_at desc limit 1),'papa') end
  from (select substr(w,8) id,w person from unnest(who) w where w like 'player:%') p
  where p_only is not null or exists(select 1 from jsonb_to_recordset(dev) as d(person text,endpoint text,sub uuid,board boolean,state text) where d.person=p.person)
   or a.keep and exists(select 1 from papa_player_activity v where v.space_id='space-001' and v.player_id=p.id and v.last_seen>now()-interval '15 minutes')),
 wrote as (insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
  select t.room,a.author_name,t.recipient,case when a.scope='room' then 'announcement' else 'feature' end,1,coalesce(p_say,'')||a.title,'ann:'||a.id from target t returning id)
 select coalesce(array_agg(w.id),'{}') into made from wrote w;
 -- 寫通知的時候原本的程式會自己排推播（同一台可能排到好幾次），全部拿掉，改成一台一次。
 delete from papa_push_jobs where notice_id=any(made);
 if a.push or p_only is not null then
  insert into papa_push_jobs(notice_id,subscription_id)
  select distinct on(d.endpoint) t.id,d.sub from jsonb_to_recordset(dev) as d(person text,endpoint text,sub uuid,board boolean,state text) join papa_push_subscriptions s on s.id=d.sub
   join papa_notifications t on t.id=any(made) and t.recipient=s.recipient and (s.recipient<>'__admin__' or t.streamer_id=s.streamer_id)
  where not d.board order by d.endpoint,array_position(array['ok','off','dead'],d.state);
  insert into papa_notice_board_jobs(announcement_id,person,endpoint,body)
  select distinct on(d.endpoint) a.id,d.person,d.endpoint,coalesce(p_say,'')||a.title from jsonb_to_recordset(dev) as d(person text,endpoint text,sub uuid,board boolean,state text) where d.board order by d.endpoint;
 end if;
 if p_only is null then
  select case when a.keep then cardinality(who) else (select count(distinct d.person) from jsonb_to_recordset(dev) as d(person text,endpoint text,sub uuid,board boolean,state text) where d.state='ok') end into n;
  update papa_announcements set reached=n where id=a.id;
 end if;
 return cardinality(made)+(select count(*) from jsonb_to_recordset(dev) as d(person text,endpoint text,sub uuid,board boolean,state text) where d.board);
end $$;

-- 到時間的一則一則發。p_id 有給＝馬上發的那一則，出錯就直接回報，不會只發一半。
create or replace function public.papa_notice_release(p_id uuid default null) returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare r record;done integer:=0;
begin
 for r in select id from papa_announcements where status='later' and send_at<=now() and (p_id is null or id=p_id) order by send_at limit 20 for update skip locked loop
  begin
   update papa_announcements set status='sent',sent_at=now(),expires_at=case when days>0 then now()+make_interval(days=>days) end where id=r.id;
   perform papa_notice_deliver(r.id);done:=done+1;
  exception when others then
   if p_id is not null then raise;end if;
   raise warning 'papa_notice_release %: %',r.id,sqlerrm;
   update papa_announcements set send_at=now()+interval '10 minutes' where id=r.id;
  end;
 end loop;
 return done;
end $$;

-- 私訊到時間：跟原本一樣，只多了「手機不要跳」；通知只寫第一行（要說的那一句），細節點進私訊看。
create or replace function public.papa_broadcast_release() returns integer language plpgsql security definer set search_path to 'public' as $$
declare b record; done int:=0; made uuid[];
begin
 for b in select * from public.papa_broadcasts where status='scheduled' and send_at<=now() order by send_at limit 20 for update skip locked loop
  update public.papa_broadcasts set status='sent', sent_at=now() where id=b.id;
  with wrote as (insert into public.papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
  select b.streamer_id,b.streamer_name,r,'message',2,'📢 '||b.streamer_name||'：'||left(split_part(b.body,E'\n',1),80),'bc:'||b.id
  from unnest(b.recipients) r returning id) select array_agg(id) into made from wrote;
  if not b.push then delete from public.papa_push_jobs where notice_id=any(made);end if;
  done:=done+1;
 end loop;
 return done;
end $$;

-- 結果：幾個人、幾個看過、幾台有跳、沒跳的是為什麼。
create or replace function public.papa_notice_result(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare a papa_announcements;b papa_broadcasts;res jsonb;seen integer;total integer;
begin
 select * into a from papa_announcements where id=p_id;
 if found then
  total:=coalesce(a.reached,(select count(*) from papa_notice_people(case when a.scope='room' then a.streamer_id end,a.reach,a.people)));
  seen:=case when a.keep then (select count(*) from papa_announcement_reads r where r.announcement_id=a.id and r.reader<>'super') else (select count(distinct (t.recipient,t.streamer_id)) from papa_notifications t where t.entity_id='ann:'||a.id and t.read_at is not null and t.recipient<>'__super__') end;
  res:=jsonb_build_object('id',a.id,'text',a.title,'at',case when a.status='sent' then a.sent_at else a.send_at end,'push',a.push,'keep',case when a.keep then 'ann' else 'none' end,
   'status',case when a.removed_at is not null then 'removed' else a.status end,'scope',a.scope,'room',a.streamer_id);
 else
  select * into b from papa_broadcasts where id=p_id;if not found then return null;end if;
  total:=cardinality(b.recipients);
  seen:=(select count(distinct t.recipient) from papa_notifications t where t.entity_id='bc:'||b.id and t.read_at is not null);
  res:=jsonb_build_object('id',b.id,'text',split_part(b.body,E'\n',1),'at',coalesce(b.sent_at,b.send_at),'push',b.push,'keep','dm',
   'status',case b.status when 'scheduled' then 'later' when 'rejected' then 'back' else b.status end,'scope','room','room',b.streamer_id);
 end if;
 return res||(
  with job as materialized (
   select case t.recipient when '__super__' then 'streamer:papa' when '__admin__' then 'streamer:'||t.streamer_id else 'player:'||t.recipient end person,s.endpoint,j.status,j.last_error
   from papa_notifications t join papa_push_jobs j on j.notice_id=t.id join papa_push_subscriptions s on s.id=j.subscription_id where t.entity_id=case when a.id is null then 'bc:' else 'ann:' end||p_id
   union all select x.person,x.endpoint,x.status,x.last_error from papa_notice_board_jobs x where x.announcement_id=a.id),
  one as (select endpoint,bool_or(status='sent') sent,bool_or(status='pending') wait,bool_or(last_error like 'subscription\_expired%') dead,bool_or(status='skipped' and last_error in('push_disabled','authorization_invalid')) off from job group by endpoint)
  select jsonb_build_object('people',total,'read',least(seen,total),'sent',count(*) filter(where o.sent),'pending',count(*) filter(where o.wait and not o.sent),'dead',count(*) filter(where o.dead and not o.sent),
   'off',count(*) filter(where o.off and not o.sent and not o.dead),
   'quiet',(select count(*) from (select person from job group by person having bool_or(last_error='quiet_hours') and not bool_or(status='sent')) z),
   'never',greatest(0,total-(select count(distinct person) from job))) from one o);
end $$;

-- 誰看過：每個人的名字、有沒有開手機通知、幾點看的、有沒有按「我知道了」。名單外後來才看到的也列。
create or replace function public.papa_notice_readers(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare a papa_announcements;who text[];
begin
 select * into a from papa_announcements where id=p_id;if not found then return '[]'::jsonb;end if;
 select coalesce(array_agg(x.person),'{}') into who from papa_notice_people(case when a.scope='room' then a.streamer_id end,a.reach,a.people) x;
 return coalesce((select jsonb_agg(jsonb_build_object('key',z.person,'name',z.name,'push',d.person is not null,'read_at',r.read_at,'acked_at',r.acked_at) order by r.read_at desc nulls last,z.name)
  from (select x.person,x.name from papa_notice_people(case when a.scope='room' then a.streamer_id end,a.reach,a.people) x
   union all select o.reader,coalesce(nullif(btrim(e.data->>'name'),''),'玩家') from papa_announcement_reads o left join papa_v2_entities e on e.kind='players' and 'player:'||e.id=o.reader
    where o.announcement_id=a.id and o.reader like 'player:%' and not o.reader=any(who)) z
  left join (select distinct v.person from papa_notice_devices(who) v where v.state='ok') d on d.person=z.person
  left join papa_announcement_reads r on r.announcement_id=a.id and r.reader=z.person),'[]'::jsonb);
end $$;

-- 發出去（或排時間、送給總裁看）。同一個人的「發」排隊進來，同一次（client_id）只收一次：連按、網路重送都不會發兩次。
-- 誰能發給誰在這裡擋一次，party-api 也擋一次；身分只看登入，不看畫面傳來的。
create or replace function public.papa_notice_send(p jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare boss boolean:=coalesce((p->>'super')::boolean,false);room text:=p->>'room';reach_ text:=p->>'reach';keep_ text:=p->>'keep';key_ uuid:=(p->>'clientId')::uuid;
 due timestamptz:=greatest(now(),coalesce((p->>'sendAt')::timestamptz,now()));picks text[]:=array(select jsonb_array_elements_text(coalesce(p->'picks','[]'::jsonb)));who text[];made uuid;held boolean;
begin
 if room is null or key_ is null or p->>'name' is null then raise exception 'NOTICE_SEND_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('papa-notice:'||case when boss then 'super' else room end,0));
 select id into made from papa_announcements where client_id=key_;
 if made is null then select id into made from papa_broadcasts where client_id=key_;end if;
 if made is not null then return papa_notice_result(made);end if;
 if keep_ not in('ann','dm','none') or not boss and (keep_='none' or reach_ not in('mine','asked','pick')) or boss and reach_ not in('all','player','streamer','host','pick') then raise exception 'NOTICE_SEND_FORBIDDEN';end if;
 select coalesce(array_agg(x.person),'{}') into who from papa_notice_people(case when not boss then room end,reach_,picks) x;
 if cardinality(who)=0 then raise exception 'NOTICE_NOBODY';end if;
 if reach_='pick' and cardinality(who)<>(select count(distinct x) from unnest(picks) x) then raise exception 'NOTICE_PICK_INVALID';end if;
 if keep_='dm' then
  if exists(select 1 from unnest(who) w where w not like 'player:%') then raise exception 'NOTICE_DM_PLAYER_ONLY';end if;
  held:=not boss and reach_='mine';
  insert into papa_broadcasts(streamer_id,space_id,streamer_name,author_key,audience,recipients,body,link,status,send_at,push,show_tag,client_id)
   values(room,'space-001',p->>'name',case when boss then 'super' else 'streamer:'||room end,case reach_ when 'asked' then 'requested' when 'pick' then 'custom' else 'all' end,
    array(select substr(w,8) from unnest(who) w),concat_ws(E'\n',p->>'text',nullif(p->>'detail','')),nullif(p->>'url',''),case when held then 'review' else 'scheduled' end,due,coalesce((p->>'push')::boolean,true),coalesce((p->>'tag')::boolean,true),key_) returning id into made;
  if held then insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id) values(room,p->>'name','__super__','system',2,'📢 '||(p->>'name')||'申請群發給全體玩家（'||cardinality(who)||' 位），請到訊息泡泡審核','bc:'||made);
  elsif due<=now()+interval '5 seconds' then perform papa_broadcast_release();end if;
 else
  insert into papa_announcements(scope,streamer_id,space_id,author_key,author_name,title,body,audience,targets,pinned,require_ack,push,reach,people,keep,go,url,status,send_at,days,client_id)
   values(case when boss then 'platform' else 'room' end,case when boss then '__global__' else room end,case when boss then '__global__' else 'space-001' end,case when boss then 'super' else 'streamer:'||room end,
    case when boss then 'PA Party' else p->>'name' end,p->>'text',coalesce(p->>'detail',''),
    case when reach_ in('all','streamer','mine') then 'all' else 'targets' end,case when reach_ in('all','streamer','mine') then '{}' when reach_='player' then '{player:*}' else who end,
    false,coalesce((p->>'ack')::boolean,false) and keep_='ann',coalesce((p->>'push')::boolean,false),reach_,case when reach_ in('host','pick','asked') then who else '{}' end,
    keep_='ann',case when keep_='none' and p->>'go'='ann' then 'home' else coalesce(p->>'go','ann') end,case when p->>'go'='url' then p->>'url' end,'later',due,coalesce((p->>'days')::smallint,0),key_) returning id into made;
  if due<=now()+interval '5 seconds' then update papa_announcements set send_at=now() where id=made;perform papa_notice_release(made);end if;
 end if;
 return papa_notice_result(made);
end $$;

-- 舊的「發公告」還在開著的舊畫面會用到：補上新的欄位。
create or replace function public.papa_announcement_create(
 p_scope text, p_streamer text, p_space text, p_author_key text, p_author_name text, p_title text, p_body text,
 p_audience text, p_targets text[], p_pinned boolean, p_ack boolean, p_push boolean, p_expires timestamptz)
returns public.papa_announcements language sql set search_path to 'public' as $$
 insert into public.papa_announcements(scope,streamer_id,space_id,author_key,author_name,title,body,audience,targets,pinned,require_ack,push,expires_at,reach,people,sent_at)
 values (p_scope,p_streamer,p_space,p_author_key,p_author_name,p_title,p_body,p_audience,coalesce(p_targets,'{}'),p_pinned,p_ack,p_push,p_expires,
  case when p_audience='targets' then 'pick' when p_scope='platform' then 'streamer' else 'mine' end,
  case when p_audience='targets' then array(select case when p_scope='platform' then 'streamer:' else 'player:' end||t from unnest(p_targets) t) else '{}' end,now())
 returning *;
$$;
-- 每天 2 則照舊；取消的定時公告不算。
create or replace function public.papa_announcement_daily_guard() returns trigger language plpgsql set search_path to 'public' as $$
declare n int;
begin
 if new.scope='room' then
  select count(*) into n from public.papa_announcements a
   where a.scope='room' and a.streamer_id=new.streamer_id and a.status<>'cancelled'
     and a.created_at >= (date_trunc('day', now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei');
  if n>=2 then raise exception 'ANNOUNCE_DAILY_LIMIT'; end if;
 end if;
 return new;
end $$;

-- 主持看板那一份：領出來送，送不到的最多試 5 次。
create or replace function public.papa_notice_board_claim() returns table(id bigint,lease uuid,attempts integer,announcement_id uuid,body text,subscription jsonb,created_at timestamptz)
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update papa_notice_board_jobs j set status='failed',last_error=coalesce(j.last_error,'推播工作逾時') where j.status='pending' and j.available_at<=now() and (j.attempts>=5 or not exists(select 1 from papa_host_push h where h.endpoint=j.endpoint));
 return query with got as (update papa_notice_board_jobs j set attempts=j.attempts+1,available_at=now()+interval '2 minutes',lease=gen_random_uuid()
  where j.id in(select k.id from papa_notice_board_jobs k where k.status='pending' and k.available_at<=now() order by k.id for update skip locked limit 20) returning j.*)
  select g.id,g.lease,g.attempts,g.announcement_id,g.body,h.subscription,g.created_at from got g join papa_host_push h on h.endpoint=g.endpoint;
end $$;

-- 定時的公告、看板那一份：存檔的最後一刻調鬧鐘，跟原本的推播、群發共用同一個。
create or replace function public.papa_notice_watch() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare armed timestamptz;wanted timestamptz;
begin
 begin
  if TG_TABLE_NAME='papa_announcements' then wanted:=NEW.send_at;else wanted:=NEW.available_at;end if;
  select ring_at into armed from papa_due_alarm where id;
  if armed is null or armed<=clock_timestamp()+interval '3 seconds' or armed>papa_due_minute(wanted) then perform papa_due_rearm(wanted);end if;
 exception when others then raise warning 'papa_notice watch: %',sqlerrm;end;
 return null;
end $$;
drop trigger if exists papa_due_notice on public.papa_announcements;
create constraint trigger papa_due_notice after insert or update of status,send_at on public.papa_announcements deferrable initially deferred
 for each row when (new.status='later') execute function public.papa_notice_watch();
drop trigger if exists papa_due_board on public.papa_notice_board_jobs;
create constraint trigger papa_due_board after insert or update of status,available_at on public.papa_notice_board_jobs deferrable initially deferred
 for each row when (new.status='pending') execute function public.papa_notice_watch();

-- 下面三支是共用的，只加這一次要的，其他一個字都不動；內容跟預期不一樣就整個不做。
do $mig$
declare d text;a text;b text;
begin
 d=pg_get_functiondef('public.papa_due_next()'::regprocedure);
 if position('papa_announcements' in d)=0 then
  a='(select min(available_at) from papa_push_jobs where status=''pending''),';
  b=a||chr(10)||'  (select min(send_at) from papa_announcements where status=''later''),'||chr(10)||'  (select min(available_at) from papa_notice_board_jobs where status=''pending''),';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'papa_due_next 跟預期不一樣，沒改';end if;
  execute replace(d,a,b);
 end if;
 d=pg_get_functiondef('public.papa_due_tick()'::regprocedure);
 if position('papa_notice_release' in d)=0 then
  a='  if exists(select 1 from papa_push_jobs where status=''pending'' and available_at<=now()) then';
  b='  if exists(select 1 from papa_announcements where status=''later'' and send_at<=now()) then perform papa_notice_release();end if;'||chr(10)||' exception when others then raise warning ''papa_due notice: %'',sqlerrm;end;'||chr(10)||' begin'||chr(10)
   ||'  if exists(select 1 from papa_push_jobs where status=''pending'' and available_at<=now()) or exists(select 1 from papa_notice_board_jobs where status=''pending'' and available_at<=now()) then';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'papa_due_tick 跟預期不一樣，沒改';end if;
  execute replace(d,a,b);
 end if;
 -- 公告本來每位主播都複製一份給總裁（5 位就響 5 次），改成發的時候只給總裁一則。
 d=pg_get_functiondef('public.papa_notice_wakeup()'::regprocedure);
 if position('ann:%' in d)=0 then
  a='and coalesce(NEW.entity_id,'''') not like ''host:%'' and';
  b=a||' coalesce(NEW.entity_id,'''') not like ''ann:%'' and';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'papa_notice_wakeup 跟預期不一樣，沒改';end if;
  execute replace(d,a,b);
 end if;
end $mig$;

revoke all on function public.papa_notice_hosts(),public.papa_notice_people(text,text,text[]),public.papa_notice_devices(text[]),public.papa_notice_count(text,text,text[],boolean),public.papa_notice_open(text),
 public.papa_notice_deliver(uuid,text,text),public.papa_notice_release(uuid),public.papa_notice_result(uuid),public.papa_notice_readers(uuid),public.papa_notice_send(jsonb),public.papa_notice_board_claim(),public.papa_notice_watch(),
 public.papa_broadcast_release(),public.papa_announcement_daily_guard(),public.papa_announcement_create(text,text,text,text,text,text,text,text,text[],boolean,boolean,boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.papa_notice_count(text,text,text[],boolean),public.papa_notice_open(text),public.papa_notice_people(text,text,text[]),public.papa_notice_devices(text[]),public.papa_notice_deliver(uuid,text,text),public.papa_notice_release(uuid),
 public.papa_notice_result(uuid),public.papa_notice_readers(uuid),public.papa_notice_send(jsonb),public.papa_notice_board_claim(),public.papa_broadcast_release(),public.papa_announcement_create(text,text,text,text,text,text,text,text,text[],boolean,boolean,boolean,timestamptz) to service_role;

-- 公告的推播以前預設是關的（1/1 主播那則 7 台都沒跳就是這樣）：照怕怕的規則打開。勿擾時段、整個關掉通知的不動。
update public.papa_notice_preferences set preferences=jsonb_set(preferences,'{types,announcement,push}','true') where preferences#>>'{types,announcement,push}'='false';
