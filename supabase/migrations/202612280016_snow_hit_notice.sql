-- 12.28-SNOW.9 玩雪：雪人被砸掉雪時，通知堆的人「誰把你砸掉幾塊、幾公斤，趕快來補雪」（怕怕 12/28）。
-- 同一個雪人 10 分鐘內最多一則：第一塊掉下來馬上發；之後 10 分鐘內又掉的先記著，滿 10 分鐘合成一則，塊數、公斤都加總，不漏。
-- 還沒發之前他自己回來補雪存檔了，就不用再叫他（那幾塊他已經看到了）。
-- 用 PA Party 原本的通知和推播（papa_notifications → papa_push_jobs），到時間發用原本的鬧鐘 papa-due，不加新的定時器。
-- 不動任何人的雪人、公斤、被砸次數。回滾：ops/snow-hit-notice-rollback-20261228.sql

-- 還沒跟他說的：掉幾塊、其中幾次只是變小、幾公斤、是不是整個不見、最晚什麼時候要說。
alter table public.papa_snow_people
 add column if not exists tell_n integer not null default 0,
 add column if not exists tell_small integer not null default 0,
 add column if not exists tell_kg integer not null default 0,
 add column if not exists tell_gone boolean not null default false,
 add column if not exists tell_at timestamptz,
 add column if not exists told_at timestamptz;
create index if not exists papa_snow_tell_idx on public.papa_snow_people(tell_at) where tell_at is not null;
-- 是誰砸的：used_n＝已經算進某一塊的；owe_n＝還沒跟他說的那幾塊裡，這個人砸了幾下。以前砸的都當作算過了。
alter table public.papa_snow_hits add column if not exists used_n integer not null default 0,add column if not exists owe_n integer not null default 0;
update public.papa_snow_hits set used_n=n where used_n<>n;

-- 發一則。叫的人要先鎖好這個雪人（papa_snow_hit、papa_snow_tell_due 都有）。
create or replace function public.papa_snow_tell(target bigint) returns uuid
language plpgsql volatile security definer set search_path=public as $$
declare p papa_snow_people;names text[];many integer;who text;said text;room text;made uuid;
begin
 select * into p from papa_snow_people s where s.id=target for no key update;
 if not found then return null;end if;
 select count(*)::int,array_agg(x.name order by x.owe_n desc,x.last_at desc,x.from_id) into many,names from (
  select h.from_id,h.owe_n,h.last_at,left(coalesce(nullif(btrim(regexp_replace(papa_snow_own_name(h.from_id),'[[:cntrl:]]','','g')),''),'玩家'),20) name
  from papa_snow_hits h where h.to_id=target and h.owe_n>0) x;
 update papa_snow_hits h set owe_n=0 where h.to_id=target and h.owe_n>0;
 update papa_snow_people s set tell_n=0,tell_small=0,tell_kg=0,tell_gone=false,tell_at=null where s.id=target;
 -- 沒有東西要說，或雪人已經被總裁拿掉。
 if p.tell_n<=0 or p.work is null and not p.tell_gone then return null;end if;
 who=case when coalesce(many,0)=0 then '有人' when many=1 then names[1] when many=2 then names[1]||'和'||names[2] else names[1]||'、'||names[2]||'等 '||many||' 人' end;
 said=case when p.tell_gone then '⛄ 你的雪人被'||who||'砸到整個不見了，少了 '||p.tell_kg||' 公斤，請趕快來重新堆一個！'
  when p.tell_small>=p.tell_n then '⛄ '||who||'把你的雪人砸小了，少了 '||p.tell_kg||' 公斤，請趕快來補雪！'
  else '⛄ '||who||'把你的雪人砸掉 '||p.tell_n||' 塊雪球、'||p.tell_kg||' 公斤，請趕快來補雪！' end;
 -- 主播：自己的主播台。玩家：他最近待的那個主播頁（畫面開著才會馬上跳）；推播不管在哪個主播頁登記的都會送，一台一則。
 if p.kind='streamer' then room=p.owner_id;
 else
  select a.streamer_id into room from papa_player_activity a join papa_space_streamers s on s.streamer_id=a.streamer_id and s.space_id=p.space_id and s.deleted_at is null
   where a.space_id=p.space_id and a.player_id=p.owner_id order by a.last_seen desc limit 1;
  if room is null then select b.streamer_id into room from papa_push_subscriptions b join papa_space_streamers s on s.streamer_id=b.streamer_id and s.space_id=p.space_id and s.deleted_at is null
   where b.recipient=p.owner_id order by b.created_at desc limit 1;end if;
  room=coalesce(room,'papa');
 end if;
 insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
  values(room,'玩雪',case when p.kind='streamer' then '__admin__' else p.owner_id end,'system',2,said,'snow:'||target) returning id into made;
 update papa_snow_people s set told_at=now() where s.id=target;
 return made;
end $$;

-- 滿 10 分鐘了：把記著的一個一個發掉。一個出錯不拖累別人，那個 10 分鐘後再試。
create or replace function public.papa_snow_tell_due() returns integer
language plpgsql volatile security definer set search_path=public as $$
declare r record;done integer:=0;
begin
 for r in select s.id from papa_snow_people s where s.tell_at<=now() order by s.tell_at limit 50 for no key update skip locked loop
  begin
   if papa_snow_tell(r.id) is not null then done=done+1;end if;
  exception when others then
   raise warning 'papa_snow_tell_due %: %',r.id,sqlerrm;
   update papa_snow_people s set tell_at=now()+interval '10 minutes' where s.id=r.id;
  end;
 end loop;
 return done;
end $$;

-- 砸雪球：規則、扣法都沒變，只多了「記下這幾塊是誰砸的、要不要發通知」。
create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;lost integer:=0;chipped jsonb;nxt jsonb;old jsonb;gone integer:=0;fell integer:=0;small integer:=0;all_n integer;all_kg integer;due timestamptz;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 -- 先鎖雪人再記是誰砸的：好幾個人同時砸同一個也不會互相卡住。
 perform 1 from papa_snow_people p where p.id=target for no key update;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg into total,old,all_n,all_kg;
 -- 被砸的總次數每滿 500 下掉一塊（兩顆以上掉最高那顆；只剩一顆就變小，太小就不見），公斤一起扣。
 lost=floor(total/500.0)::int-floor((total-times)/500.0)::int;
 if lost>0 and old is not null and old->>'h'='1' then
  -- 用到「幫我堆一個」的雪人：一被砸掉就整個不見，公斤全部扣掉。
  chipped=null;fell=1;gone=round(papa_snow_ball_kg(old))::int;
  update papa_snow_people p set work=null,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+1,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;
 elsif lost>0 and old is not null then chipped=old;
  for i in 1..lost loop nxt=papa_snow_chip(chipped,1);exit when nxt is not distinct from chipped;if nxt is not null and papa_snow_balls(nxt)=papa_snow_balls(chipped) then small=small+1;end if;chipped=nxt;fell=fell+1;exit when chipped is null;end loop;
  if fell>0 then gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
   update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;end if;end if;
 -- 掉了雪就記下來；10 分鐘內沒發過就現在發。通知出錯不影響砸雪球，鬧鐘會再補發。
 if fell>0 then
  begin
   update papa_snow_hits h set owe_n=h.owe_n+h.n-h.used_n,used_n=h.n where h.to_id=target and h.n>h.used_n;
   update papa_snow_people p set tell_n=p.tell_n+fell,tell_small=p.tell_small+small,tell_kg=p.tell_kg+gone,tell_gone=chipped is null,
    tell_at=coalesce(p.tell_at,greatest(now(),p.told_at+interval '10 minutes')) where p.id=target returning p.tell_at into due;
   if due<=now() then begin perform papa_snow_tell(target);exception when others then raise warning 'papa_snow_tell %: %',target,sqlerrm;end;end if;
  exception when others then raise warning 'papa_snow_hit notice %: %',target,sqlerrm;end;
 end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'w',case when fell>0 then chipped end,'gone',fell>0 and chipped is null);
end $$;

-- 他回來補雪存檔了：還沒說的那幾塊不用再說。
create or replace function public.papa_snow_tell_seen() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 new.tell_n=0;new.tell_small=0;new.tell_kg=0;new.tell_gone=false;new.tell_at=null;
 update papa_snow_hits h set owe_n=0 where h.to_id=new.id and h.owe_n>0;
 return new;
end $$;
drop trigger if exists papa_snow_tell_seen_t on public.papa_snow_people;
create trigger papa_snow_tell_seen_t before update of last_save on public.papa_snow_people for each row
 when (new.last_save is distinct from old.last_save and old.tell_at is not null) execute function public.papa_snow_tell_seen();

-- 記著的要在滿 10 分鐘那一分鐘發：跟推播、準備時間、排定廣播共用同一個鬧鐘。
create or replace function public.papa_snow_tell_watch() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare armed timestamptz;
begin
 begin
  select ring_at into armed from papa_due_alarm where id;
  if armed is null or armed<=clock_timestamp()+interval '3 seconds' or armed>papa_due_minute(new.tell_at) then perform papa_due_rearm(new.tell_at);end if;
 exception when others then raise warning 'papa_snow_tell watch: %',sqlerrm;end;
 return null;
end $$;
drop trigger if exists papa_snow_tell_watch_t on public.papa_snow_people;
create constraint trigger papa_snow_tell_watch_t after update of tell_at on public.papa_snow_people deferrable initially deferred for each row
 when (new.tell_at is not null and new.tell_at is distinct from old.tell_at) execute function public.papa_snow_tell_watch();

create or replace function public.papa_due_next() returns timestamptz language sql volatile security definer set search_path=public,pg_temp as $$
 select least(
  (select min(send_at) from papa_broadcasts where status='scheduled'),
  (select min(available_at) from papa_push_jobs where status='pending'),
  (select min(tell_at) from papa_snow_people where tell_at is not null),
  (select min(data->>'preparationEndsAt') from papa_v2_entities where kind='queue' and data->>'status'='waiting' and data->>'preparationEndsAt' is not null
    and coalesce(data->>'readyAt','')='' and coalesce(data->>'archived_at','')='' and coalesce(data->>'voided_at','')=''
    and coalesce(data->>'awaitingAcknowledgment','false')<>'true' and coalesce(data->>'awaitingPreparation','false')<>'true')::timestamptz)
$$;

-- 下面兩支是共用的，只加玩雪那一句，其他一個字都不動；內容跟預期不一樣就整個不做。
do $mig$
declare d text;a text;b text;
begin
 -- 鬧鐘響的時候：先把記著的雪人通知發掉，再叫推播送。
 d=pg_get_functiondef('public.papa_due_tick()'::regprocedure);
 if position('papa_snow_tell_due' in d)=0 then
  a=' begin'||chr(10)||'  if exists(select 1 from papa_push_jobs where status=''pending''';
  b=' begin'||chr(10)||'  if exists(select 1 from papa_snow_people where tell_at<=now()) then perform papa_snow_tell_due();end if;'||chr(10)||' exception when others then raise warning ''papa_due snow: %'',sqlerrm;end;'||chr(10)||a;
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'papa_due_tick 跟預期不一樣，沒改';end if;
  execute replace(d,a,b);
 end if;
 -- 雪人通知是給堆的那個人的：別的主播的不複製給總裁；怕怕自己的（papa）照樣複製，總裁登入也收得到。
 d=pg_get_functiondef('public.papa_notice_wakeup()'::regprocedure);
 if position('snow:%' in d)=0 then
  a='and coalesce(NEW.entity_id,'''') not like ''host:%'' then';
  b='and coalesce(NEW.entity_id,'''') not like ''host:%'' and (NEW.streamer_id=''papa'' or coalesce(NEW.entity_id,'''') not like ''snow:%'') then';
  if (length(d)-length(replace(d,a,'')))/length(a)<>1 then raise exception 'papa_notice_wakeup 跟預期不一樣，沒改';end if;
  execute replace(d,a,b);
 end if;
end $mig$;

revoke all on function public.papa_snow_tell(bigint),public.papa_snow_tell_due(),public.papa_snow_tell_seen(),public.papa_snow_tell_watch() from public,anon,authenticated;
grant execute on function public.papa_snow_tell(bigint),public.papa_snow_tell_due() to service_role;
