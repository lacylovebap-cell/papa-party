-- 回滾 202612260001_draw_sung_at.sql：骰到歌時不再回「上次唱的時間」，其他不變。
create or replace function public.papa_draw_avoid(p_room text,p_record text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
 if coalesce(p_room,'')='' or length(p_room)>80 or length(coalesce(p_record,''))>120 then raise exception 'DRAW_AVOID_INVALID';end if;
 delete from papa_song_draws where drawn_at<now()-interval '3 days';
 if p_record is not null and p_record<>'' then
  insert into papa_song_draws(room,song_id) values(p_room,p_record) on conflict(room,song_id) do update set drawn_at=now();
  return jsonb_build_object('recorded',true);
 end if;
 return jsonb_build_object(
  'avoid',coalesce((select jsonb_agg(distinct id) from (
   select song_id id from papa_song_draws where room=p_room and drawn_at>=now()-interval '3 days'
   union
   select data->>'songId' from papa_v2_entities where kind='queue' and data->>'streamer_id'=p_room and coalesce(data->>'songId','')<>''
    and coalesce(data->>'status','')<>'cancelled'
    and coalesce(data->>'created_at',data->>'at')>=to_char(now()-interval '14 days','YYYY-MM-DD')
  ) t),'[]'::jsonb),
  'block',coalesce((select jsonb_agg(distinct data->>'songId') from papa_v2_entities where kind='queue' and data->>'streamer_id'=p_room and coalesce(data->>'songId','')<>''
    and coalesce(data->>'status','')<>'cancelled'
    and coalesce(data->>'created_at',data->>'at')>=to_char(now() at time zone 'utc'-interval '3 days','YYYY-MM-DD"T"HH24:MI:SS')),'[]'::jsonb));
end $$;
