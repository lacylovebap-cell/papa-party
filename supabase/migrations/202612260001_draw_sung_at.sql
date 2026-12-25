-- 12.26-FATE.1 首頁抽歌要看得到「幾天前唱過」：記錄骰到這首時，順便回這位主播 14 天內最後一次唱完的時間（只有時間，沒有是誰點的）。
-- 不用另外連線；走 papa_room_song 索引，一次只查一首。其他規則和 202612110003 完全一樣。
create or replace function public.papa_draw_avoid(p_room text,p_record text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
 if coalesce(p_room,'')='' or length(p_room)>80 or length(coalesce(p_record,''))>120 then raise exception 'DRAW_AVOID_INVALID';end if;
 delete from papa_song_draws where drawn_at<now()-interval '3 days';
 if p_record is not null and p_record<>'' then
  insert into papa_song_draws(room,song_id) values(p_room,p_record) on conflict(room,song_id) do update set drawn_at=now();
  return jsonb_strip_nulls(jsonb_build_object('recorded',true,'sungAt',(select max(coalesce(data->>'completedAt',data->>'at')) from papa_v2_entities
   where data->>'streamer_id'=p_room and data->>'songId'=p_record and kind='queue' and data->>'status'='completed'
    and coalesce(data->>'completedAt',data->>'at')>=to_char(now() at time zone 'utc'-interval '14 days','YYYY-MM-DD"T"HH24:MI:SS'))));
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
revoke all on function public.papa_draw_avoid(text,text) from public,anon,authenticated;
grant execute on function public.papa_draw_avoid(text,text) to service_role;
