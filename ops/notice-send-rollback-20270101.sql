-- 退回「發通知」（202701010010_notice_send.sql）。先把 party-api 退回上一版，再跑這支。
-- 已經發過的公告、私訊、已讀都留著；新加的欄位也留著（拿掉會丟資料），只把程式改回去。
-- 還沒到時間的定時公告會變成取消，不會突然發出去。
update public.papa_announcements set status='cancelled' where status='later';
-- 舊程式看不懂「不留」的和取消的：標成下架，才不會跑出來。
update public.papa_announcements set removed_at=coalesce(removed_at,now()) where status<>'sent' or not keep;
do $mig$
declare d text;
begin
 d=pg_get_functiondef('public.papa_due_next()'::regprocedure);
 execute replace(d,chr(10)||'  (select min(send_at) from papa_announcements where status=''later''),'||chr(10)||'  (select min(available_at) from papa_notice_board_jobs where status=''pending''),','');
 d=pg_get_functiondef('public.papa_due_tick()'::regprocedure);
 execute replace(d,'  if exists(select 1 from papa_announcements where status=''later'' and send_at<=now()) then perform papa_notice_release();end if;'||chr(10)||' exception when others then raise warning ''papa_due notice: %'',sqlerrm;end;'||chr(10)||' begin'||chr(10)
  ||'  if exists(select 1 from papa_push_jobs where status=''pending'' and available_at<=now()) or exists(select 1 from papa_notice_board_jobs where status=''pending'' and available_at<=now()) then',
  '  if exists(select 1 from papa_push_jobs where status=''pending'' and available_at<=now()) then');
 d=pg_get_functiondef('public.papa_notice_wakeup()'::regprocedure);
 execute replace(d,' coalesce(NEW.entity_id,'''') not like ''ann:%'' and','');
 if position('papa_notice_release' in pg_get_functiondef('public.papa_due_tick()'::regprocedure))>0 or position('papa_notice_board_jobs' in pg_get_functiondef('public.papa_due_next()'::regprocedure))>0 then raise exception '共用的鬧鐘沒改回來，先不要退';end if;
end $mig$;
drop trigger if exists papa_due_notice on public.papa_announcements;
drop trigger if exists papa_due_board on public.papa_notice_board_jobs;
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
drop function if exists public.papa_notice_send(jsonb),public.papa_notice_open(text),public.papa_notice_count(text,text,text[],boolean),public.papa_notice_result(uuid),public.papa_notice_readers(uuid),
 public.papa_notice_release(uuid),public.papa_notice_deliver(uuid,text,text),public.papa_notice_board_claim(),public.papa_notice_watch(),public.papa_notice_devices(text[]),public.papa_notice_people(text,text,text[]),public.papa_notice_hosts();
drop table if exists public.papa_notice_board_jobs;
-- 舊的「發公告」還會用到 papa_announcement_create：留著補欄位的那一版，不影響舊程式。
