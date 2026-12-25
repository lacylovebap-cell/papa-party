-- 回滾 202612260002_game_board_together.sql：本週小魚榜還原成主播、玩家分開兩張（各前 5 名）。前端不用退，標題會照舊寫「本週小魚榜」。
create or replace function public.papa_game_home(requested_space text,actor jsonb)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;board jsonb;rooms jsonb;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';
 select coalesce(jsonb_agg(jsonb_build_object('id',r.streamer_id,'slug',r.slug,'name',r.name,'status',r.status) order by r.room_no),'[]'::jsonb)
  into rooms from papa_game_rooms(requested_space) r;
 with sums as (
  select f.account_id,sum(f.amount) fish,(array_agg(f.streamer_id order by f.created_at desc))[1] streamer_id
  from papa_game_fish f where f.space_id=requested_space and f.owner_kind=kind and f.reason='round'
   and f.created_at>=(date_trunc('week',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei')
  group by f.account_id
 ),named as (
  select sums.account_id,sums.fish,
   case when kind='player' then (
     select left(coalesce(nullif(btrim(profile.data->>'name'),''),'玩'),1)||'○○'
     from papa_account_legacy_players binding join papa_v2_entities profile on profile.kind='players' and profile.id=binding.legacy_player_id
     where binding.account_id=sums.account_id and not coalesce((profile.data->>'test')::boolean,false)
      and not coalesce((profile.data->>'archived')::boolean,false) limit 1)
    else coalesce((select r.name from papa_game_rooms(requested_space) r where r.streamer_id=sums.streamer_id),'主播') end name
  from sums
 ),ranked as (
  select account_id,fish,name,row_number() over(order by fish desc,account_id) place from named where name is not null or account_id=subject
 )
 select coalesce(jsonb_agg(jsonb_build_object('place',place,'name',coalesce(name,''),'fish',fish,'me',account_id=subject) order by place),'[]'::jsonb)
  into board from ranked where place<=5 or account_id=subject;
 return jsonb_build_object('wallet',papa_game_wallet(requested_space,kind,subject),'rooms',rooms,'board',board,'kind',kind);
end $$;
