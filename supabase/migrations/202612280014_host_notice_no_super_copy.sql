-- 12.28-HOST.28 主持通知改用 system 類型（entity_id 'host:' 開頭）讓舊版推播程式也會跳。
-- 主持通知是給該主播自己的，不另外複製一份給總管理員；怕怕（papa）的總裁登入由 host-push 自己發一份。
CREATE OR REPLACE FUNCTION public.papa_notice_wakeup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ch text;pref_room text;peer record;
begin
 pref_room=case when NEW.recipient='__super__' then '__global__' else NEW.streamer_id end;
 insert into papa_notice_preferences(streamer_id,recipient) values(pref_room,NEW.recipient) on conflict do nothing;
 select topic into ch from papa_notice_preferences where streamer_id=pref_room and recipient=NEW.recipient;
 begin perform realtime.send('{}'::jsonb,'changed','papa-notice:'||ch,false);exception when others then null;end;
 if NEW.type='achievement' and left(NEW.recipient,2)<>'__' then
  for peer in select distinct topic from papa_notice_preferences where recipient=NEW.recipient and topic is not null and topic<>ch loop
   begin perform realtime.send('{}'::jsonb,'changed','papa-notice:'||peer.topic,false);exception when others then null;end;
  end loop;
 end if;
 if TG_OP='INSERT' then
  insert into papa_push_jobs(notice_id,subscription_id) select NEW.id,id from papa_push_subscriptions where streamer_id=pref_room and recipient=NEW.recipient;
  if left(NEW.recipient,2)<>'__' then
   insert into papa_push_jobs(notice_id,subscription_id)
   select distinct on (s.endpoint) NEW.id,s.id from papa_push_subscriptions s
    join papa_space_streamers other on other.streamer_id=s.streamer_id and other.deleted_at is null
    join papa_space_streamers here on here.streamer_id=NEW.streamer_id and here.space_id=other.space_id
   where s.recipient=NEW.recipient and s.streamer_id<>pref_room
    and not exists(select 1 from papa_push_subscriptions same where same.streamer_id=pref_room and same.recipient=NEW.recipient and same.endpoint=s.endpoint)
   order by s.endpoint,s.created_at desc;
  end if;
  -- 主持通知（type=host，或 entity_id 'host:' 開頭）是給該主播自己的，不另外複製一份給總管理員
  if NEW.recipient='__admin__' and NEW.type<>'host' and coalesce(NEW.entity_id,'') not like 'host:%' then
   insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id,created_at) values(NEW.streamer_id,NEW.streamer_name,'__super__',NEW.type,NEW.level,NEW.body,NEW.entity_id,NEW.created_at);
  end if;
 end if;
 return NEW;
end $function$;
