-- 12.11-DICE.2 骰子同步：同一位主播 14 天內點過／唱過的歌，加上任何人 3 天內骰到的歌，大家都先不骰。只有 service_role 能用。
create table if not exists public.papa_song_draws(room text not null,song_id text not null,drawn_at timestamptz not null default now(),primary key(room,song_id));
alter table public.papa_song_draws enable row level security;
revoke all on public.papa_song_draws from public,anon,authenticated;
grant select,insert,update,delete on public.papa_song_draws to service_role;
create or replace function public.papa_draw_avoid(p_room text,p_record text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
 if coalesce(p_room,'')='' or length(p_room)>80 or length(coalesce(p_record,''))>120 then raise exception 'DRAW_AVOID_INVALID';end if;
 delete from papa_song_draws where drawn_at<now()-interval '3 days';
 if p_record is not null and p_record<>'' then
  insert into papa_song_draws(room,song_id) values(p_room,p_record) on conflict(room,song_id) do update set drawn_at=now();
  return jsonb_build_object('recorded',true);
 end if;
 return jsonb_build_object('avoid',coalesce((select jsonb_agg(distinct id) from (
  select song_id id from papa_song_draws where room=p_room and drawn_at>=now()-interval '3 days'
  union
  select data->>'songId' from papa_v2_entities where kind='queue' and data->>'streamer_id'=p_room and coalesce(data->>'songId','')<>''
   and coalesce(data->>'status','')<>'cancelled'
   and coalesce(data->>'created_at',data->>'at')>=to_char(now()-interval '14 days','YYYY-MM-DD')
 ) t),'[]'::jsonb));
end $$;
revoke all on function public.papa_draw_avoid(text,text) from public,anon,authenticated;
grant execute on function public.papa_draw_avoid(text,text) to service_role;
-- 12.11-DICE.3：另外回傳 block＝3 天內點過／唱過的歌（完全不骰）；avoid（14 天內唱過＋3 天內骰過）只剩 2 成機率。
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
