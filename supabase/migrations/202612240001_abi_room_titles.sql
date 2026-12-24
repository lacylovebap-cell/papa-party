-- 12.24-ABI.4 小阿碧聽得懂同音字／打錯字的歌名：只回傳看得到的歌的歌名與歌手（不含歌詞、備註），給後端比對讀音用。只有 service_role 能用。
create or replace function public.papa_abi_room_titles(requested_space text,rooms text[])
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
 if requested_space is null or rooms is null or cardinality(rooms) not between 1 and 20 or array_position(rooms,null) is not null then raise exception 'ABI_ROOMS_INVALID';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('room',t.room,'title',t.title,'artist',t.artist)) from (
  select distinct song.data->>'streamer_id' room,btrim(song.data->>'title') title,coalesce(song.data->>'artist','') artist
  from papa_v2_entities song
  where song.kind='songs' and song.space_id=requested_space and song.data->>'streamer_id'=any(rooms)
   and coalesce(btrim(song.data->>'title'),'')<>''
   and not coalesce((song.data->>'hidden')::boolean,false) and not coalesce((song.data->>'deleted')::boolean,false)
   and song.data->'active' is distinct from 'false'::jsonb and song.data->'available' is distinct from 'false'::jsonb
   and song.data->'disabled' is distinct from 'true'::jsonb
  limit 8000) t),'[]'::jsonb);
end $$;
revoke all on function public.papa_abi_room_titles(text,text[]) from public,anon,authenticated;
grant execute on function public.papa_abi_room_titles(text,text[]) to service_role;
