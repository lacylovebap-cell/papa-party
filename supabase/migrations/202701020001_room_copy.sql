-- 1.02-ROOMCOPY.1 「看的」共用一份放在 Cloudflare：資料庫這邊要加的東西（不改任何現有資料、現有函式、現有畫面）
-- 1) papa_room_pull：只讀。一次只給「變了的那幾小塊」，內容規則跟 papa_room_read 一樣，多拿掉玩家密碼。
-- 2) papa_room_copy：唯一的門。要對通關碼才開，而且只能做五件只讀的事＋記玩家在看哪一頁；通關碼外流也寫不進點歌、存歌、帳。
-- 3) papa_room_copy_ping：資料真的存好之後，喊一聲「哪幾間有變」；喊失敗也不會影響點歌、存歌。
-- 沒有開任何一間之前，這些東西都不會動。開哪幾間：papa_room_copy_rooms。
-- 退回：ops/room-copy-rollback-20270102.sql
begin;
set local lock_timeout='3s';
create table if not exists public.papa_room_copy_gate(id boolean primary key default true check(id),pass_hash text,ping_url text,made_at timestamptz);
insert into public.papa_room_copy_gate(id) values(true) on conflict do nothing;
create table if not exists public.papa_room_copy_rooms(room_id text primary key,since timestamptz not null default now());
alter table public.papa_room_copy_gate enable row level security;
alter table public.papa_room_copy_rooms enable row level security;
revoke all on public.papa_room_copy_gate,public.papa_room_copy_rooms from public,anon,authenticated;
grant select,insert,update,delete on public.papa_room_copy_gate,public.papa_room_copy_rooms to service_role;

create or replace function public.papa_room_pull(requested_room text,allowed_space text,want jsonb)
returns json language plpgsql stable security definer set search_path to 'public' set statement_timeout to '30s' as $function$
declare base jsonb;room_id text;recent text;w jsonb;maps jsonb='{}';cur jsonb;ref jsonb;known jsonb;out text='';part text;gone text;
 extra text;trim_history boolean;viewer_player text;summary text;pricing text;cat jsonb;rev text;
begin
 base=papa_scoped_snapshot_before_extra_quota(requested_room,allowed_space);rev=base->>'revision';
 select r->>'id' into room_id from jsonb_array_elements(papa_streamer_directory_in_space(allowed_space)) with ordinality entry(r,n)
  where r->>'id'=requested_room or r->>'slug'=requested_room order by n limit 1;
 if room_id is null then raise exception 'UNKNOWN_STREAMER_SPACE';end if;
 recent=to_char(now() at time zone 'UTC'-interval '3 days','YYYY-MM-DD');
 summary=(papa_accounting_summary(allowed_space,room_id,null)-'revision')::text;
 select p.value::text into pricing from papa_space_policies p where p.space_id=allowed_space and p.policy_key='pricing' limit 1;
 cat=papa_catalog_song_metadata_in_space(room_id);
 for w in select value from jsonb_array_elements(want) loop
  trim_history=(w->>'trim')::boolean;viewer_player=w->>'viewer';known=coalesce(w->'known','{}');ref=case when w ? 'base' then maps->(w->>'base') else '{}'::jsonb end;
  extra=(papa_extra_quota_snapshot_metadata(base,requested_room,allowed_space,w->>'quota')-array['rows','revision'])::text;
  with sent as materialized(select e.id,e.kind,'{"kind":'||to_jsonb(e.kind)::text||',"data":'||(case
    when e.kind='meta' and (w->>'full')::boolean then e.data
    when e.kind='meta' then jsonb_set(e.data,'{streamerSettings}',case when e.data->'streamerSettings' ? room_id
      then jsonb_build_object(room_id,e.data->'streamerSettings'->room_id) else '{}'::jsonb end)
    when not trim_history then case when e.kind='players' then e.data-array['password'] else e.data end
    when e.data->>'playerId'=viewer_player then case when e.kind='players' and coalesce(e.data->>'password','')<>'' then e.data||'{"password":"*"}' else e.data end -- 只留「有沒有設密碼」
    when e.kind='players' then e.data-array['ids','names','certification','note','password','birthday','welcomeAt','settings']
    when e.kind='ledger' then e.data-array['id','note','at','effective_at','created_at','updated_at','performance_id','settlement_id','source_transaction_id','allocation_id','reversal_id','correction_of','accounting_kind','queueId','learn','venue']
    when e.kind='queue' and e.data->>'status' in ('completed','cancelled','stored') and coalesce(e.data->>'updated_at',e.data->>'at','')<recent
      and greatest(e.data->>'at',e.data->>'acceptedAt',e.data->>'completedAt',e.data->>'effective_at',e.data->>'quota_effective_at',e.data->>'created_at')<recent
      and least(e.data->>'at',e.data->>'acceptedAt',e.data->>'completedAt',e.data->>'effective_at',e.data->>'quota_effective_at',e.data->>'created_at')>='2020'
     then (e.data-array['id','fees','completion_created_at','effective_at','acceptedAt','preparationStartedAt','preparationEndsAt','readyAt','created_at','updated_at','completedAt','at','achievement_tags','acknowledgedAt','performance_id','settlement_id','createdAt','quota_effective_at','quota_original_at','quota_decided_at','cancelledAt','cancel_settlement','preparationMinutes','loginId','title','artist','note','requestNote','source_transaction_id','allocation_id','consumed_storage_pool','crownId','price','venue','source','stage','awaitingAcknowledgment','awaitingPreparation','recordedAt','items'])
      ||case when jsonb_typeof(e.data->'items')='array' then jsonb_build_object('items',(select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('songId',i->'songId','performances',i->'performances')) order by k),'[]'::jsonb) from jsonb_array_elements(e.data->'items') with ordinality item(i,k)))
         when e.data ? 'items' then jsonb_build_object('items',e.data->'items') else '{}'::jsonb end
    else e.data end)::text||'}' t
   from (select x->>'kind' kind,x->>'id' id,x->'data' data from jsonb_array_elements(base->'rows') x) e),
  cats as materialized(select m->>'songId' id,'cat' kind,(case when trim_history then m-array['catalogStatus','catalogFamilyId','otherStreamerCount'] else m end)::text t from jsonb_array_elements(cat) m),
  both_ as(select * from sent union all select id,kind,t from cats),
  size as(select kind,(power(2,ceil(log(2,greatest(1,count(*)/8.0))))::int-1) mask from both_ group by kind),
  chunks as materialized(select b.kind||':'||(('x'||substr(md5(b.id),1,4))::bit(16)::int & s.mask) k,string_agg(b.t,',' order by b.id) t from both_ b join size s using(kind) group by 1
   union all select 'extra',extra union all select 'summary',summary union all select 'pricing',coalesce(pricing,'null')),
  hashed as materialized(select k,t,substr(encode(sha256(convert_to(t,'UTF8')),'hex'),1,16) h from chunks)
  select (select jsonb_object_agg(k,h) from hashed),
   (select string_agg(to_json(k)::text||':{"h":"'||h||'","v":['||t||']}',',' order by k) from hashed where h is distinct from ref->>k and h is distinct from known->>k),
   (select json_agg(j.k order by j.k)::text from jsonb_object_keys(known) j(k) left join hashed n on n.k=j.k where n.k is null or n.h is not distinct from ref->>j.k)
   into cur,part,gone;
  maps=maps||jsonb_build_object(w->>'c',cur);
  out=out||case when out='' then '' else ',' end||'{"c":'||to_json(w->>'c')::text||',"set":{'||coalesce(part,'')||'},"gone":'||coalesce(gone,'[]')||'}';
 end loop;
 return ('{"version":1,"revision":'||rev||',"parts":['||out||']}')::json;
end $function$;
revoke all on function public.papa_room_pull(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.papa_room_pull(text,text,jsonb) to service_role;

-- 門。對不上通關碼、或那一間沒開，一律當作沒這回事。
create or replace function public.papa_room_copy(pass text,ask text,args jsonb default '{}')
returns json language plpgsql volatile security definer set search_path to 'public' set statement_timeout to '30s' as $function$
declare want_room text=args->>'room';
begin
 if pass is null or length(pass)<>64 or not exists(select 1 from papa_room_copy_gate g where g.pass_hash=encode(sha256(convert_to(pass,'UTF8')),'hex'))
  then raise exception 'ROOM_COPY_DENIED';end if;
 if ask='rooms' then
  return (select json_build_object('rooms',coalesce(json_agg(json_build_object('id',r->>'id','slug',r->>'slug')),'[]')) from jsonb_array_elements(papa_streamer_directory_in_space('space-001')) r
   join papa_room_copy_rooms c on c.room_id=r->>'id');
 end if;
 if want_room is null or not exists(select 1 from papa_room_copy_rooms c join papa_space_streamers s on s.streamer_id=c.room_id and s.space_id='space-001' where c.room_id=want_room)
  then raise exception 'ROOM_COPY_DENIED';end if;
 if ask='rev' then return (select json_build_object('revision',revision) from papa_v2_revision where id=1); -- 每分鐘對一次號碼；關掉那一間，這裡就不給，一分鐘內全部回到原本的路
 elsif ask='pull' then return papa_room_pull(want_room,'space-001',args->'want');
 elsif ask='who' then return papa_verified_session_actor(args->>'session_hash',nullif(args->>'requested_room',''))::json;
 elsif ask='perm' then return to_json(papa_management_room_permission((args->>'subject')::uuid,want_room,args->>'permission_name'));
 elsif ask='seen' then return papa_activity_record('space-001',want_room,args->'actor_context',args->>'requested_actor_key',args->>'page_name',(args->>'is_visible')::boolean)::json;
 end if;
 raise exception 'ROOM_COPY_DENIED';
end $function$;
revoke all on function public.papa_room_copy(text,text,jsonb) from public;
grant execute on function public.papa_room_copy(text,text,jsonb) to anon,authenticated,service_role;

-- 產生新的通關碼：資料庫只留對照用的指紋，原文直接送到 Cloudflare 那支小程式，中間沒有人看得到，也不用誰複製貼上。
create or replace function public.papa_room_copy_invite(url text)
returns text language plpgsql volatile security definer set search_path to 'public','extensions' as $function$
declare fresh text=encode(extensions.gen_random_bytes(32),'hex');
begin
 if url !~ '^https://[a-z0-9.-]+(/[a-z0-9/_-]*)?$' then raise exception 'ROOM_COPY_URL';end if;
 update papa_room_copy_gate set pass_hash=encode(sha256(convert_to(fresh,'UTF8')),'hex'),ping_url=rtrim(url,'/'),made_at=now() where id;
 perform net.http_post(url:=rtrim(url,'/')||'/setup',body:=jsonb_build_object('pass',fresh),headers:='{"Content-Type":"application/json"}'::jsonb,timeout_milliseconds:=10000);
 return 'sent';
end $function$;
revoke all on function public.papa_room_copy_invite(text) from public,anon,authenticated;
grant execute on function public.papa_room_copy_invite(text) to service_role;

-- 喊一聲。同一次存檔裡同一間只喊一次；房間以外的共用資料（玩家、設定）變了就全部喊。
create or replace function public.papa_room_copy_say(rooms text[],signed_out boolean default false)
returns void language plpgsql volatile security definer set search_path to 'public' as $function$
declare gate papa_room_copy_gate;said text=coalesce(current_setting('papa.room_copy_said',true),'');fresh text[];
begin
 select * into gate from papa_room_copy_gate where id;
 if gate.ping_url is null or gate.pass_hash is null then return;end if;
 if '*'=any(rooms) then fresh=array['*'];
 else select array_agg(distinct r) into fresh from unnest(rooms) r join papa_room_copy_rooms c on c.room_id=r;end if;
 if fresh is null or not exists(select 1 from papa_room_copy_rooms) then return;end if;
 if not signed_out then
  select array_agg(r) into fresh from unnest(fresh) r where position('|*|' in said)=0 and position('|'||r||'|' in said)=0;
  if fresh is null then return;end if;
  perform set_config('papa.room_copy_said',said||'|'||array_to_string(fresh,'|')||'|',true);
 end if;
 perform net.http_post(url:=gate.ping_url||'/changed',body:=jsonb_build_object('rooms',fresh,'signedOut',signed_out),
  headers:=jsonb_build_object('Content-Type','application/json','x-key',gate.pass_hash),timeout_milliseconds:=3000);
exception when others then null; -- 喊不出去就算了，那邊每分鐘會自己對一次
end $function$;
revoke all on function public.papa_room_copy_say(text[],boolean) from public,anon,authenticated;

create or replace function public.papa_room_copy_ping()
returns trigger language plpgsql volatile security definer set search_path to 'public' as $function$
declare rooms text[];
begin
 select array_agg(distinct case when kind in ('songs','ledger','queue','crowns','cards','wishes') then data->>'streamer_id' else '*' end) into rooms from changed;
 if rooms is not null then perform papa_room_copy_say(rooms);end if;
 return null;
exception when others then return null;
end $function$;
drop trigger if exists papa_room_copy_ping_new on public.papa_v2_entities;
drop trigger if exists papa_room_copy_ping_edit on public.papa_v2_entities;
drop trigger if exists papa_room_copy_ping_gone on public.papa_v2_entities;
create trigger papa_room_copy_ping_new after insert on public.papa_v2_entities referencing new table as changed for each statement execute function public.papa_room_copy_ping();
create trigger papa_room_copy_ping_edit after update on public.papa_v2_entities referencing new table as changed for each statement execute function public.papa_room_copy_ping();
create trigger papa_room_copy_ping_gone after delete on public.papa_v2_entities referencing old table as changed for each statement execute function public.papa_room_copy_ping();

-- 登出、停權、改密碼：叫那邊馬上忘掉記住的登入
create or replace function public.papa_room_copy_out()
returns trigger language plpgsql volatile security definer set search_path to 'public' as $function$
begin perform papa_room_copy_say(array['*'],true);return null;
exception when others then return null;
end $function$;
drop trigger if exists papa_room_copy_out_device on public.papa_device_sessions;
create trigger papa_room_copy_out_device after update of revoked_at on public.papa_device_sessions for each row when (old.revoked_at is distinct from new.revoked_at) execute function public.papa_room_copy_out();
drop trigger if exists papa_room_copy_out_session on public.papa_v2_sessions;
create trigger papa_room_copy_out_session after delete on public.papa_v2_sessions for each row when (old.expires_at>now()) execute function public.papa_room_copy_out();
drop trigger if exists papa_room_copy_out_streamer on public.papa_streamer_accounts;
create trigger papa_room_copy_out_streamer after update on public.papa_streamer_accounts for each statement execute function public.papa_room_copy_out();
drop trigger if exists papa_room_copy_out_member on public.papa_space_memberships;
create trigger papa_room_copy_out_member after update or delete on public.papa_space_memberships for each statement execute function public.papa_room_copy_out();
notify pgrst,'reload schema';
commit;
