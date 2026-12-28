-- 還原成挑玩家最近待的主播頁（不看有沒有開通），跟 202612280017 一樣。
create or replace function public.papa_snow_tell(target bigint) returns uuid
language plpgsql volatile security definer set search_path=public as $$
declare p papa_snow_people;names text[];many integer;who text;said text;room text;made uuid;balls integer;
begin
 select * into p from papa_snow_people s where s.id=target for no key update;
 if not found then return null;end if;
 select count(*)::int,array_agg(x.name order by x.owe_n desc,x.last_at desc,x.from_id) into many,names from (
  select h.from_id,h.owe_n,h.last_at,left(coalesce(nullif(btrim(regexp_replace(papa_snow_own_name(h.from_id),'[[:cntrl:]]','','g')),''),'玩家'),20) name
  from papa_snow_hits h where h.to_id=target and h.owe_n>0) x;
 update papa_snow_hits h set owe_n=0 where h.to_id=target and h.owe_n>0;
 update papa_snow_people s set tell_n=0,tell_small=0,tell_mold=0,tell_kg=0,tell_gone=false,tell_at=null where s.id=target;
 -- 沒有東西要說，或雪人已經被總裁拿掉。
 if p.tell_n<=0 or p.work is null and not p.tell_gone then return null;end if;
 who=case when coalesce(many,0)=0 then '有人' when many=1 then names[1] when many=2 then names[1]||'和'||names[2] else names[1]||'、'||names[2]||'等 '||many||' 人' end;
 balls=p.tell_n-p.tell_mold;
 said=case when p.tell_gone then '⛄ 你的雪人被'||who||'砸到整個不見了，'||case when p.tell_kg>0 then '少了 '||p.tell_kg||' 公斤，' else '' end||'請趕快來重新堆一個！'
  when balls<=0 then '⛄ '||who||'把你的雪人砸掉 '||p.tell_mold||' 個壓的形狀，請趕快來補雪！'
  else '⛄ '||who||'把你的雪人'||case when p.tell_small>=balls then '砸小了，少了 '||p.tell_kg||' 公斤' else '砸掉 '||balls||' 塊雪球、'||p.tell_kg||' 公斤' end
   ||case when p.tell_mold>0 then '，還掉了 '||p.tell_mold||' 個壓的形狀' else '' end||'，請趕快來補雪！' end;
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
