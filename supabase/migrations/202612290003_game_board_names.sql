-- 12.29-BOARD.1 小魚榜名字直接顯示（怕怕 2026-12-28）：玩家、主播同一張榜，名字預設公開；自己按了「匿名」才遮住，隨時可以改回來。
-- 只有榜互通：每個人的小魚、紀錄照舊各算各的；測試與封存玩家照舊不上榜。
-- 主播：歌本還沒放歌（不到 10 首）、還沒開通（active=false、trial=true）的也寫名字；停用的照舊只寫「主播」。
-- 出題用的主播名單（papa_game_rooms）沒有動，還沒開通的主播不會出現在題目裡。
-- 回滾：ops/game-board-names-rollback-20261229.sql。

-- 只有按過按鈕的人才有一筆；沒有＝公開。同一個帳號的玩家身分和主播身分分開記。
create table public.papa_game_names(
 space_id text not null references public.papa_spaces(id),
 owner_kind text not null check(owner_kind in ('player','streamer')),
 account_id uuid not null references public.papa_accounts(id),
 hidden boolean not null,
 updated_at timestamptz not null default now(),
 primary key(space_id,owner_kind,account_id)
);
alter table public.papa_game_names enable row level security;
revoke all on public.papa_game_names from public,anon,authenticated;
grant select,insert,update,delete on public.papa_game_names to service_role;

-- 榜上的名字。不能上榜的（測試、封存玩家）回 null；主播一定有字。
create function public.papa_game_real_name(kind text,subject uuid,requested_streamer text) returns text
language sql stable security definer set search_path=public as $$
 select case when kind='player' then (
   select coalesce(nullif(btrim(profile.data->>'name'),''),'玩家')
   from papa_account_legacy_players binding join papa_v2_entities profile on profile.kind='players' and profile.id=binding.legacy_player_id
   where binding.account_id=subject and not coalesce((profile.data->>'test')::boolean,false)
    and not coalesce((profile.data->>'archived')::boolean,false) order by binding.legacy_player_id limit 1)
  else coalesce((select nullif(btrim(room.value->>'display_name'),'')
   from papa_v2_entities meta cross join lateral jsonb_array_elements(coalesce(meta.data->'streamers','[]'::jsonb)) room
   where meta.kind='meta' and meta.id='1' and room.value->>'id'=requested_streamer
    and (coalesce((room.value->>'active')::boolean,true) or coalesce((room.value->>'trial')::boolean,false)) limit 1),'主播') end
$$;
-- 選匿名以後別人看到的：玩家照舊只露第一個字；主播人少，露第一個字等於說出是誰，整個不寫。
create function public.papa_game_mask_name(kind text,real_name text) returns text
language sql immutable set search_path=public as $$
 select case when real_name is null then null when kind='player' then left(real_name,1)||'○○' else '匿名' end
$$;

create or replace function public.papa_game_home(requested_space text,actor jsonb)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;board jsonb;rooms jsonb;real_name text;is_hidden boolean;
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
   case when coalesce(choice.hidden,false) then papa_game_mask_name(sums.owner_kind,shown.name) else shown.name end name
  from sums cross join lateral (select papa_game_real_name(sums.owner_kind,sums.account_id,sums.streamer_id) name) shown
  left join papa_game_names choice on choice.space_id=requested_space and choice.owner_kind=sums.owner_kind and choice.account_id=sums.account_id
 ),ranked as (
  select owner_kind,fish,name,me,row_number() over(order by fish desc,owner_kind desc,account_id) place from named where name is not null or me
 )
 select coalesce(jsonb_agg(jsonb_build_object('place',place,'kind',owner_kind,'name',coalesce(name,''),'fish',fish,'me',me) order by place),'[]'::jsonb)
  into board from ranked where place<=10 or me;
 -- 我自己的選擇：hidden＝現在是不是匿名；name／mask＝公開、匿名時別人看到的樣子（測試玩家不上榜，兩個都是空的）。
 select coalesce((select n.hidden from papa_game_names n where n.space_id=requested_space and n.owner_kind=kind and n.account_id=subject),false) into is_hidden;
 real_name=papa_game_real_name(kind,subject,who->>'streamer');
 return jsonb_build_object('wallet',papa_game_wallet(requested_space,kind,subject),'rooms',rooms,'board',board,'kind',kind,
  'me',jsonb_build_object('hidden',is_hidden,'name',coalesce(real_name,''),'mask',coalesce(papa_game_mask_name(kind,real_name),'')));
end $$;

-- 換公開／匿名：只改自己的，改完直接回最新的榜。
create function public.papa_game_name_set(requested_space text,actor jsonb,want_hidden boolean)
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;
begin
 who=papa_game_actor(requested_space,actor);
 if want_hidden is null then raise exception 'GAME_INPUT_INVALID';end if;
 insert into papa_game_names(space_id,owner_kind,account_id,hidden) values(requested_space,who->>'kind',(who->>'account')::uuid,want_hidden)
 on conflict(space_id,owner_kind,account_id) do update set hidden=excluded.hidden,updated_at=now() where papa_game_names.hidden<>excluded.hidden;
 return papa_game_home(requested_space,actor);
end $$;

revoke all on function public.papa_game_home(text,jsonb),public.papa_game_real_name(text,uuid,text),public.papa_game_mask_name(text,text),
 public.papa_game_name_set(text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.papa_game_home(text,jsonb),public.papa_game_real_name(text,uuid,text),public.papa_game_mask_name(text,text),
 public.papa_game_name_set(text,jsonb,boolean) to service_role;
