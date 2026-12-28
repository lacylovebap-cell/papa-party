-- 退回 12.29-BOARD.1 小魚榜名字（202612290003_game_board_names.sql）：玩家名字又只露第一個字。
-- 先把網站、party-api 退回舊版再跑這個。誰選過匿名的紀錄（papa_game_names）留著，之後重上不用大家再選一次。
drop function if exists public.papa_game_name_set(text,jsonb,boolean);
create or replace function public.papa_game_home(requested_space text,actor jsonb)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;board jsonb;rooms jsonb;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';
 select coalesce(jsonb_agg(jsonb_build_object('id',r.streamer_id,'slug',r.slug,'name',r.name,'status',r.status) order by r.room_no),'[]'::jsonb)
  into rooms from papa_game_rooms(requested_space) r;
 with sums as (
  select f.owner_kind,f.account_id,sum(f.amount) fish,(array_agg(f.streamer_id order by f.created_at desc))[1] streamer_id
  from papa_game_fish f where f.space_id=requested_space and f.reason='round'
   and f.created_at>=(date_trunc('week',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei')
  group by f.owner_kind,f.account_id
 ),named as (
  select sums.owner_kind,sums.account_id,sums.fish,sums.owner_kind=kind and sums.account_id=subject me,
   case when sums.owner_kind='player' then (
     select left(coalesce(nullif(btrim(profile.data->>'name'),''),'玩'),1)||'○○'
     from papa_account_legacy_players binding join papa_v2_entities profile on profile.kind='players' and profile.id=binding.legacy_player_id
     where binding.account_id=sums.account_id and not coalesce((profile.data->>'test')::boolean,false)
      and not coalesce((profile.data->>'archived')::boolean,false) limit 1)
    else coalesce((select r.name from papa_game_rooms(requested_space) r where r.streamer_id=sums.streamer_id),'主播') end name
  from sums
 ),ranked as (
  select owner_kind,fish,name,me,row_number() over(order by fish desc,owner_kind desc,account_id) place from named where name is not null or me
 )
 select coalesce(jsonb_agg(jsonb_build_object('place',place,'kind',owner_kind,'name',coalesce(name,''),'fish',fish,'me',me) order by place),'[]'::jsonb)
  into board from ranked where place<=10 or me;
 return jsonb_build_object('wallet',papa_game_wallet(requested_space,kind,subject),'rooms',rooms,'board',board,'kind',kind);
end $$;
revoke all on function public.papa_game_home(text,jsonb) from public,anon,authenticated;
grant execute on function public.papa_game_home(text,jsonb) to service_role;
drop function if exists public.papa_game_mask_name(text,text);
drop function if exists public.papa_game_real_name(text,uuid,text);
