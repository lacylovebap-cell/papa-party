-- 整頁一次讀齊的「指紋」改成不看資料排列順序。
-- 資料庫有時會用不同順序拿出同一批資料（樂樂的房間遇過），內容明明沒變，指紋卻不一樣，就白白整頁重抓一次。
-- 送出去的內容和順序都沒改，只改怎麼算「有沒有變」。退回方式跟 202701010003 同一份。
begin;
create or replace function public.papa_room_read(
 requested_room text,allowed_space text,quota_player text default null,
 viewer_player text default null,trim_history boolean default false,known_source text default null)
returns json language plpgsql stable security definer set search_path to 'public' set statement_timeout to '30s' as $function$
declare snap jsonb;room_id text;rows_text text;rows_mark text;extra text;metadata text;summary jsonb;pricing text;source text;recent text;
begin
 snap=case when quota_player is null then papa_v2_scoped_read_snapshot_in_space(requested_room,allowed_space)
  else papa_v2_scoped_read_snapshot_with_quota(requested_room,allowed_space,quota_player) end;
 select r->>'id' into room_id from jsonb_array_elements(papa_streamer_directory_in_space(allowed_space)) with ordinality entry(r,n)
  where r->>'id'=requested_room or r->>'slug'=requested_room order by n limit 1;
 if room_id is null then raise exception 'UNKNOWN_STREAMER_SPACE';end if;
 recent=to_char(now() at time zone 'UTC'-interval '3 days','YYYY-MM-DD');
 with sent as materialized(select e.n,'{"kind":'||to_jsonb(e.kind)::text||',"data":'||(case
   when e.kind='meta' then jsonb_set(e.data,'{streamerSettings}',case when e.data->'streamerSettings' ? room_id
     then jsonb_build_object(room_id,e.data->'streamerSettings'->room_id) else '{}'::jsonb end)
   when not trim_history or e.data->>'playerId'=viewer_player then e.data
   when e.kind='players' then e.data-array['ids','names','certification','note','password','birthday','welcomeAt','settings']
   when e.kind='ledger' then e.data-array['id','note','at','effective_at','created_at','updated_at','performance_id','settlement_id','source_transaction_id','allocation_id','reversal_id','correction_of','accounting_kind','queueId','learn','venue']
   when e.kind='queue' and e.data->>'status' in ('completed','cancelled','stored') and coalesce(e.data->>'updated_at',e.data->>'at','')<recent
     and greatest(e.data->>'at',e.data->>'acceptedAt',e.data->>'completedAt',e.data->>'effective_at',e.data->>'quota_effective_at',e.data->>'created_at')<recent
     and least(e.data->>'at',e.data->>'acceptedAt',e.data->>'completedAt',e.data->>'effective_at',e.data->>'quota_effective_at',e.data->>'created_at')>='2020'
    then (e.data-array['id','fees','completion_created_at','effective_at','acceptedAt','preparationStartedAt','preparationEndsAt','readyAt','created_at','updated_at','completedAt','at','achievement_tags','acknowledgedAt','performance_id','settlement_id','createdAt','quota_effective_at','quota_original_at','quota_decided_at','cancelledAt','cancel_settlement','preparationMinutes','loginId','title','artist','note','requestNote','source_transaction_id','allocation_id','consumed_storage_pool','crownId','price','venue','source','stage','awaitingAcknowledgment','awaitingPreparation','recordedAt','items'])
     ||case when jsonb_typeof(e.data->'items')='array' then jsonb_build_object('items',(select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('songId',i->'songId','performances',i->'performances')) order by k),'[]'::jsonb) from jsonb_array_elements(e.data->'items') with ordinality item(i,k)))
        when e.data ? 'items' then jsonb_build_object('items',e.data->'items') else '{}'::jsonb end
   else e.data end)::text||'}' t
  from (select x->>'kind' kind,x->'data' data,n from jsonb_array_elements(snap->'rows') with ordinality entry(x,n)) e)
 select '['||coalesce(string_agg(t,',' order by n),'')||']',coalesce(string_agg(t,',' order by t collate "C"),'') into rows_text,rows_mark from sent;
 extra=(snap-array['rows','revision'])::text;
 if trim_history then
  select coalesce(jsonb_agg(m-array['catalogStatus','catalogFamilyId','otherStreamerCount'] order by n),'[]'::jsonb)::text into metadata
   from jsonb_array_elements(papa_catalog_song_metadata_in_space(room_id)) with ordinality entry(m,n);
 else metadata=papa_catalog_song_metadata_in_space(room_id)::text;end if;
 summary=papa_accounting_summary(allowed_space,room_id,null);
 select p.value::text into pricing from papa_space_policies p where p.space_id=allowed_space and p.policy_key='pricing' limit 1;
 source=encode(sha256(convert_to(concat_ws(E'\n',rows_mark,extra,metadata,(summary-'revision')::text,coalesce(pricing,'')),'UTF8')),'hex');
 if known_source=source then
  return json_build_object('version',1,'revision',snap->'revision','source',source,'unchanged',true);
 end if;
 return ('{"version":1,"revision":'||(snap->'revision')::text||',"source":"'||source||'","unchanged":false,"snapshot":{"rows":'||rows_text
  ||',"extra":'||extra||'},"metadata":'||metadata||',"summary":'||summary::text||'}')::json;
end $function$;
notify pgrst,'reload schema';
commit;
