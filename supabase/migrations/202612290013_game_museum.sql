-- 12.29-MUSEUM.1 歷史博物館（怕怕 2026-12-29）：每一款遊戲有誰玩完過、玩了幾場、最高分。
-- 只讀 papa_game_rounds，沒有新的表，也不改任何紀錄；開博物館裡的遊戲頁才會問一次。
-- 名字跟小魚榜同一套：照本人選的公開／匿名，測試與封存的玩家不列。每款最多 20 位＋自己，total 是全部幾位。
-- 回滾：ops/game-museum-rollback-20261229.sql。
create function public.papa_game_museum(requested_space text,actor jsonb)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;games jsonb;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';
 with sums as (
  select r.game,r.owner_kind,r.account_id,count(*)::int rounds,max(r.score) best
  from papa_game_rounds r where r.space_id=requested_space and r.finished_at is not null group by r.game,r.owner_kind,r.account_id
 ),owners as (
  select r.owner_kind,r.account_id,(array_agg(r.streamer_id order by r.created_at desc))[1] streamer_id
  from papa_game_rounds r where r.space_id=requested_space and r.finished_at is not null group by r.owner_kind,r.account_id
 ),named as materialized (
  select owners.owner_kind,owners.account_id,
   case when coalesce(choice.hidden,false) then papa_game_mask_name(owners.owner_kind,shown.name) else shown.name end name
  from owners cross join lateral (select papa_game_real_name(owners.owner_kind,owners.account_id,owners.streamer_id) name) shown
  left join papa_game_names choice on choice.space_id=requested_space and choice.owner_kind=owners.owner_kind and choice.account_id=owners.account_id
 ),ranked as (
  select sums.game,sums.owner_kind,named.name,sums.rounds,sums.best,sums.owner_kind=kind and sums.account_id=subject me,
   row_number() over(partition by sums.game order by sums.rounds desc,sums.best desc,sums.owner_kind desc,sums.account_id) place,
   count(*) over(partition by sums.game) total
  from sums join named on named.owner_kind=sums.owner_kind and named.account_id=sums.account_id where named.name is not null
 ),listed as (
  select ranked.game,max(ranked.total)::int total,
   jsonb_agg(jsonb_build_object('name',ranked.name,'kind',ranked.owner_kind,'rounds',ranked.rounds,'best',ranked.best,'me',ranked.me) order by ranked.place) people
  from ranked where ranked.place<=20 or ranked.me group by ranked.game
 )
 select coalesce(jsonb_agg(jsonb_build_object('game',listed.game,'total',listed.total,'people',listed.people) order by listed.game),'[]'::jsonb) into games from listed;
 return jsonb_build_object('games',games);
end $$;
revoke all on function public.papa_game_museum(text,jsonb) from public,anon,authenticated;
grant execute on function public.papa_game_museum(text,jsonb) to service_role;
