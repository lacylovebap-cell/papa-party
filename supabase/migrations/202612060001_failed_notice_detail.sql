-- 提歌額度已滿通知：主播端要看到是哪位玩家、想點哪首，之後可以唱給他聽。
create or replace function public.papa_failed_notice()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare source_name text;player_name text;song text;
begin
 if NEW.action<>'request_failed' then return NEW;end if;
 select coalesce(r->>'display_name','主播') into source_name from papa_v2_entities e cross join lateral jsonb_array_elements(e.data->'streamers') r where e.kind='meta' and r->>'id'=NEW.streamer_id;
 source_name=coalesce(source_name,'主播');
 select nullif(data->>'name','') into player_name from papa_v2_entities where kind='players' and id=NEW.actor_player_id limit 1;
 if player_name is null then select nullif(data->>'name','') into player_name from papa_space_player_profiles where player_id=NEW.actor_player_id and space_id=NEW.space_id limit 1;end if;
 player_name=left(coalesce(player_name,'玩家'),30);
 song=left(coalesce(nullif(NEW.after_data->'songSnapshot'->>'title',''),nullif(NEW.after_data->>'title',''),(select data->>'title' from papa_v2_entities where kind='songs' and id=NEW.entity_id limit 1),'歌曲'),60);
 insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id)
 values(NEW.streamer_id,source_name,'__admin__','failed',1,source_name||'｜'||player_name||' 想提《'||song||'》，但本小時提歌額度已滿，記得之後唱給他聽',NEW.entity_id),
 (NEW.streamer_id,source_name,NEW.actor_player_id,'failed',1,source_name||'｜《'||song||'》本小時提歌已滿，可改用現點',NEW.entity_id);
 return NEW;
end $function$;
