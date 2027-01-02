-- 1.3-ONCE.1 第三步：一次問完，少傳重複的東西（流量）。
-- 全部只讀現有的資料，算法不動；後台（party-api、host-board）拿不到、被關掉就照原本一句一句問。
-- 還原：ops/ask-once-rollback-20270103.sql
-- 開關：papa_room_copy_gate.ask_once。false＝全部照舊（一分鐘內），true＝用新的。
begin;
set local lock_timeout='3s';
alter table public.papa_room_copy_gate add column if not exists ask_once boolean not null default false;

create or replace function public.papa_ask_once_on() returns boolean language sql stable security definer set search_path to 'public' as $$
 select coalesce((select ask_once from papa_room_copy_gate where id),false) $$;

-- 進門：登入是誰、要看的那一位主播、有沒有這個功能的權限，一次回。
-- 以前為了找一位主播，每次都把整份名單（15 位、5 KB 多）拿一遍。rooms 的每一列跟名單裡的一模一樣，只挑代號或網址對得上的。
create or replace function public.papa_front_door(ask jsonb) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me jsonb;want text=ask->>'pick';rooms jsonb='[]';may boolean;
begin
 if not papa_ask_once_on() then return '{"v":1,"off":true}';end if;
 if ask->>'hash' is not null then
  me=papa_verified_session_actor(ask->>'hash',ask->>'room');
  if ask->>'permission' is not null and me->>'role'='streamer_admin' and me->>'accountId' is not null then
   may=papa_management_room_permission((me->>'accountId')::uuid,me->>'streamerId',ask->>'permission');end if;
 end if;
 if want is not null then
  select coalesce(jsonb_agg(room||jsonb_build_object('spaceId',scope.space_id) order by ordinal),'[]'::jsonb) into rooms
   from papa_v2_entities e cross join lateral jsonb_array_elements(coalesce(e.data->'streamers','[]'::jsonb)) with ordinality entry(room,ordinal)
   join papa_space_streamers scope on scope.streamer_id=room->>'id'
   join papa_spaces space on space.id=scope.space_id and space.status='active'
   where e.kind='meta' and e.id='1' and (room->>'id'=want or room->>'slug'=want);
 end if;
 return jsonb_build_object('v',1,'who',me,'rooms',rooms,'may',may);
end $$;

-- 通知清單：手機手上已經有的那幾則只回第幾則，變了的、新的才回內容。rest＝清單以外的（未讀數、設定…），一樣就不回。
create or replace function public.papa_notice_inbox_light(ask jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare box jsonb;rest jsonb;rest_h text;have text[];rows jsonb;
begin
 if not papa_ask_once_on() then return '{"v":1,"off":true}';end if;
 box=papa_notice_inbox(ask->>'room',ask->>'owner',coalesce((ask->>'page')::int,0));
 rest=box-'rows';rest_h=substr(md5(rest::text),1,12);
 select coalesce(array_agg(x order by n),'{}') into have from jsonb_array_elements_text(coalesce(ask->'have','[]')) with ordinality t(x,n);
 select coalesce(jsonb_agg(case when p is null then jsonb_build_object('h',h,'r',r) else to_jsonb(p-1) end order by n),'[]'::jsonb) into rows
  from (select r,n,h,array_position(have,h) p from (select r,n,substr(md5(r::text),1,12) h from jsonb_array_elements(box->'rows') with ordinality t(r,n)) a) b;
 return jsonb_build_object('v',1,'rows',rows,'restH',rest_h)
  ||case when ask->>'rest' is not distinct from rest_h then '{}'::jsonb else jsonb_build_object('rest',rest) end
  ||case when (ask->>'sound')::boolean then jsonb_build_object('sound',papa_notice_sound_version()) else '{}'::jsonb end;
end $$;

-- 主持看板整份要用的表，一次拿回來。每一塊的欄位、條件、排序都跟原本那一句一樣，怎麼算還是在 host-board 裡。
-- want 裡有的才查：board（這小時的點歌）、names（名單）、host（這位主持自己的）、memo（記事本）、handover（交接）、bday（生日）
create or replace function public.papa_host_pack(ask jsonb) returns json language plpgsql stable security definer set search_path to 'public' as $$
declare sp text=ask->>'space';hs timestamptz=(ask->>'hour')::timestamptz;who text=ask->>'host';pre_from bigint=(ask->>'preFrom')::bigint;
 since timestamptz=(ask->>'since')::timestamptz;marks json;out jsonb='{}';sids text[];from_ms bigint;sid_ text=ask->>'sid';
begin
 if not papa_ask_once_on() then return '{"v":1,"off":true}'::json;end if;
 select coalesce(json_agg(x),'[]') into marks from (select id,sid,kind,hour,at,name,song,whom,rec,no,deny,gone,quit,told,dec from papa_host_pre
  where space_id=sp and hour>=pre_from and (sid_ is null or sid=sid_) order by seq limit 1000) x;
 select array_agg(distinct m->>'sid'),min((m->>'hour')::bigint) into sids,from_ms from json_array_elements(marks) m where not (m->>'gone')::boolean;
 return json_build_object('v',1,
  'board',case when ask ? 'board' then papa_host_board(sp,(ask->>'board')::timestamptz) end,
  'marks',marks,
  'talk',(select coalesce(json_agg(x),'[]') from (select id,sid,hour,at,side,name,text,ref from papa_host_talk where space_id=sp and hour>=pre_from and (sid_ is null or sid=sid_) order by id limit 500) x),
  'recs',case when sids is null then '[]'::jsonb else papa_pre_recs(sids,to_timestamp((from_ms-3600000)/1000.0)) end,
  'layer',case when ask ? 'board' then json_build_object(
   'ext',(select coalesce(json_agg(x),'[]') from (select id,name from papa_host_ext where space_id=sp and deleted_at is null order by name) x),
   'hourly',(select coalesce(json_agg(x),'[]') from (select subject,pulls,live,gold,busy,note,gold_asked from papa_host_hourly where space_id=sp and hour=hs) x),
   'freq',papa_host_lineup_freq(sp),
   'sch',(select coalesce(json_agg(x),'[]') from (select hour,host,lineup from papa_host_schedule where space_id=sp and hour>=(ask->>'schFrom')::timestamptz and hour<=(ask->>'schTo')::timestamptz) x)) end,
  'names',case when ask ? 'names' then json_build_object(
   'sp',(select row_to_json(x) from (select display_name from papa_spaces where id=sp) x),
   'people',(select coalesce(json_agg(x),'[]') from (select name from papa_host_people where space_id=sp order by created_at) x)) end,
  'mine',case when coalesce(who,'')<>'' then json_build_object(
   'everyone',(select coalesce(json_agg(x),'[]') from (select host,hour,lineup,unassigned,revenue,full_mic,seen_at from papa_host_shift where space_id=sp and hour>=since and hour<=hs order by hour) x),
   'pad',(select row_to_json(x) from (select pad,history,shortcuts,tasks,checkin_override,template,updated_at,edited_by,edited_tag from papa_host_pad where space_id=sp and host=who) x),
   'plan',(select coalesce(json_agg(x),'[]') from (select hour,host,lineup from papa_host_schedule where space_id=sp and hour>=since and hour<=hs) x),
   'biz',(select row_to_json(x) from (select open_from,open_to,extend_until from papa_host_share where space_id=sp and revoked_at is null order by created_at desc limit 1) x)) end,
  'topic',case when ask ? 'topic' then papa_host_topic(sp) end,
  'from',ask->>'from','more',case when ask ? 'from' then papa_host_pack2(ask) end, -- 已經知道打卡表從哪一小時開始的話，明細也一起帶
  'handover',case when ask ? 'handover' then (select row_to_json(x) from (select pad,updated_at,checkin_override,edited_by,edited_tag from papa_host_pad where space_id=sp and host=ask->>'handover') x) end,
  'memo',case when ask ? 'memo' then (select coalesce(json_agg(x),'[]') from (select host,template,updated_at from papa_host_pad where space_id=sp and host in (select jsonb_array_elements_text(ask->'memo'))) x) end,
  -- 生日：只回看板用得到的（不是測試、沒封存、接下來十天內的月日；2/29 一律回，讓後台照原本的算法挑）
  'bday',case when ask ? 'bday' then (select coalesce(json_agg(x),'[]') from (select data->>'name' n,data->>'birthday' md,data->>'test' test,data->>'archived' arch from papa_v2_entities
    where kind='players' and (case when sp='space-001' then space_id is null or space_id=sp else space_id=sp end)
     and (data->>'birthday'='02-29' or data->>'birthday' in (select to_char((now() at time zone 'Asia/Taipei')::date+k,'MM-DD') from generate_series(0,10) k))
     and data->>'test' is distinct from 'true' and data->>'archived' is distinct from 'true') x) end,
  -- 歌手那一邊要知道這檔誰在主持
  'duty',case when ask ? 'duty' then json_build_object(
   'open',(select papa_host_share_open(token)->'open' from papa_host_share where space_id=sp and revoked_at is null order by created_at desc limit 1),
   'plan',(select row_to_json(x) from (select host from papa_host_schedule where space_id=sp and hour=hs) x),
   'rows',(select coalesce(json_agg(x),'[]') from (select host,seen_at from papa_host_shift where space_id=sp and hour=hs) x)) end);
end $$;

-- 打卡表要的每小時明細（要先算出從哪一小時開始，所以分開問）
create or replace function public.papa_host_pack2(ask jsonb) returns json language plpgsql stable security definer set search_path to 'public' as $$
declare sp text=ask->>'space';
begin
 if not papa_ask_once_on() then return '{"v":1,"off":true}'::json;end if;
 return json_build_object('v',1,
  'hourly',(select coalesce(json_agg(x),'[]') from (select hour,subject,live,gold from papa_host_hourly where space_id=sp and hour>=(ask->>'from')::timestamptz) x),
  'live',(select coalesce(json_agg(x),'[]') from papa_host_live_by_hour(sp,(ask->>'from')::timestamptz,(ask->>'to')::timestamptz) x));
end $$;

-- 主持看板：網址還有沒有效＋有沒有變；有變的話整份要用的表（papa_host_pack）順便一起回，少等一趟。
-- 「有沒有變」的算法跟 host-board 的一樣（它會再算一次才算數）；打烊後看之前的小時一律回整份
create or replace function public.papa_host_open(ask jsonb) returns json language plpgsql stable security definer set search_path to 'public' as $$
declare st jsonb;raw text;mark text;pk json;
begin
 if not papa_ask_once_on() then return '{"v":1,"off":true}'::json;end if;
 st=papa_host_share_open(ask->>'token');
 if st is not null then
  raw=papa_host_fp(st->>'space',(ask->>'hour')::timestamptz);
  if (st->>'open')::boolean or (ask->>'past')::boolean then
   mark=substr(encode(sha256(convert_to(concat(raw,'~',ask->>'hour','~',ask->>'bucket','~',st->>'open','~',ask->>'past','~',st->>'closesAt','~',st->>'extendUntil','~',ask->'pack'->>'host'),'UTF8')),'hex'),1,16);
   if not (st->>'open')::boolean or mark is distinct from ask->>'fp' then pk=papa_host_pack((ask->'pack')||jsonb_build_object('space',st->>'space'));end if;
  end if;
 end if;
 return json_build_object('v',1,'st',st,'fp',raw,'pack',pk);
end $$;

-- PA Party 裡用登入身分開的（主持氣泡、歌手先記、主播報到）：登入是誰＋要的東西，一次問。
-- name＝名單上的名字；pack＝順便把 papa_host_pack 那幾塊帶回來；here＝報到（每台 100 秒最多寫一次）；state＝主持狀態＋有沒有變
-- hn＝氣泡上次拿到的主持名字：還在主持的話順便記「還開著」（一分鐘最多寫一次）；row＝這小時已經有那一列
create or replace function public.papa_host_me(ask jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me jsonb;sid text;sp text;web jsonb;bind jsonb;wx jsonb;hs timestamptz=(ask->>'hour')::timestamptz;row_ boolean=false;out jsonb;
begin
 if not papa_ask_once_on() then return '{"v":1,"off":true}';end if;
 me=papa_verified_session_actor(ask->>'hash',null);
 if me->>'role'='streamer_admin' and coalesce(me->>'streamerId','')<>'' and coalesce(me->>'spaceId','')<>'' then sid=me->>'streamerId';sp=me->>'spaceId';
 elsif me->>'role'='super_admin' then sid='papa';sp='space-001';end if;
 out=jsonb_build_object('v',1,'who',me);
 if sid is null then return out;end if;
 if ask ? 'name' then out=out||jsonb_build_object('name',(select r->>'display_name' from jsonb_array_elements(papa_streamer_directory()) r where r->>'id'=sid limit 1));end if;
 if ask ? 'pack' then out=out||jsonb_build_object('pack',papa_host_pack((ask->'pack')||jsonb_build_object('space',sp,'sid',sid))::jsonb);end if;
 if ask ? 'here' then
  insert into papa_streamer_activity as a(space_id,streamer_id,device_key,label,page,last_seen) values(sp,sid,ask->'here'->>'key',coalesce(ask->'here'->>'label',''),coalesce(ask->'here'->>'page',''),now())
   on conflict(space_id,streamer_id,device_key) do update set label=excluded.label,page=excluded.page,last_seen=excluded.last_seen where a.last_seen<now()-interval '100 seconds';
 end if;
 if ask ? 'state' then
  select to_jsonb(x) into web from (select started_at,ends_at,watch,watch_hour from papa_host_web where streamer_id=sid and ends_at>now()) x;
  select to_jsonb(x) into bind from (select openid from papa_wechat_bindings where streamer_id=sid) x;
  if coalesce(bind->>'openid','')<>'' then select to_jsonb(x) into wx from (select started_at,ends_at from papa_wechat_host_sessions where openid=bind->>'openid' and ends_at>now()) x;end if;
  if coalesce(ask->>'hn','')<>'' and (web is not null or wx is not null) then
   update papa_host_shift set seen_at=now() where space_id=sp and host=ask->>'hn' and hour=hs and seen_at<now()-interval '60 seconds';
   row_=exists(select 1 from papa_host_shift where space_id=sp and host=ask->>'hn' and hour=hs);
  end if;
  out=out||jsonb_build_object('web',web,'bind',bind,'wx',wx,'row',row_,'fp',papa_host_fp(sp,hs),
   'token',(select token from papa_host_share where space_id=sp and revoked_at is null order by created_at desc limit 1));
 end if;
 return out;
end $$;

do $$ declare f text;begin
 foreach f in array array['papa_ask_once_on()','papa_front_door(jsonb)','papa_notice_inbox_light(jsonb)','papa_host_open(jsonb)','papa_host_pack(jsonb)','papa_host_pack2(jsonb)','papa_host_me(jsonb)'] loop
  execute 'revoke all on function public.'||f||' from public, anon, authenticated';
  execute 'grant execute on function public.'||f||' to service_role';
 end loop;
end $$;
commit;
