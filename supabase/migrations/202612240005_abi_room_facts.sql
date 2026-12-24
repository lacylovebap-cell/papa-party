-- 12.24-ABI.6 小阿碧簡單問答：「歌本有幾首」「最近新學了什麼」「最常被點哪首」一次查完。
-- 只回傳看得到的歌的歌名、歌手和次數（不含歌詞、備註、玩家資料）。只有 service_role 能用。
create or replace function public.papa_abi_room_facts(requested_space text,room text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
 if requested_space is null or room is null or length(room)>80 then raise exception 'ABI_ROOM_INVALID';end if;
 return (
  with song as (
   select s.id,s.data from papa_v2_entities s
   where s.kind='songs' and s.space_id=requested_space and s.data->>'streamer_id'=room
    and coalesce(btrim(s.data->>'title'),'')<>''
    and not coalesce((s.data->>'hidden')::boolean,false) and not coalesce((s.data->>'deleted')::boolean,false)
    and s.data->'active' is distinct from 'false'::jsonb and s.data->'available' is distinct from 'false'::jsonb
    and s.data->'disabled' is distinct from 'true'::jsonb
  ),fresh as (
   select id,data->>'title' title,coalesce(data->>'artist','') artist from song
   where data->'new'='true'::jsonb or (jsonb_typeof(data->'tags')='array' and data->'tags' ? '新練')
   order by nullif(data->>'newPracticeAt','') desc nulls last,data->>'created_at' desc nulls last limit 6
  ),sung as (
   select coalesce(i->>'songId',q.data->>'songId') sid
   from papa_v2_entities q
   left join lateral jsonb_array_elements(case when jsonb_typeof(q.data->'items')='array' and jsonb_array_length(q.data->'items')>0 then q.data->'items' end) i on true
   where q.kind='queue' and q.space_id=requested_space and q.data->>'streamer_id'=room and q.data->>'status'='completed'
    and coalesce(q.data->>'test','false')<>'true'
    and coalesce(q.data->>'completedAt',q.data->>'created_at',q.data->>'at')>=to_char(now()-interval '30 days','YYYY-MM-DD')
  ),top as (
   select s.id,s.data->>'title' title,coalesce(s.data->>'artist','') artist,count(*) n
   from sung join song s on s.id=sung.sid group by s.id,2,3 order by n desc,2 limit 5
  )
  select jsonb_build_object(
   'songs',(select count(*) from song),
   'fresh',coalesce((select jsonb_agg(jsonb_build_object('songId',id,'title',title,'artist',artist)) from fresh),'[]'::jsonb),
   'top',coalesce((select jsonb_agg(jsonb_build_object('songId',id,'title',title,'artist',artist,'n',n) order by n desc,title) from top),'[]'::jsonb))
 );
end $$;
revoke all on function public.papa_abi_room_facts(text,text) from public,anon,authenticated;
grant execute on function public.papa_abi_room_facts(text,text) to service_role;
