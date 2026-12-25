-- 12.25-GAME.1 阿碧遊戲屋「歌歌躲貓貓」：出題、小魚帳本、週榜。
-- 只新增兩張表與函式；不改歌曲、點歌、提歌、存歌的任何資料。只有 service_role（Edge Function）能用。
create table public.papa_game_rounds(
 id uuid primary key default gen_random_uuid(),
 space_id text not null references public.papa_spaces(id),
 owner_kind text not null check(owner_kind in ('player','streamer')),
 account_id uuid not null references public.papa_accounts(id),
 streamer_id text,
 game text not null check(game in ('sneak','who','image')),
 mode text not null default '' check(mode in ('','easy','hard')),
 questions smallint not null check(questions between 1 and 10),
 max_score smallint not null check(max_score between 0 and 140),
 score smallint check(score between 0 and 140),
 awarded smallint check(awarded between 0 and 140),
 created_at timestamptz not null default now(),
 finished_at timestamptz
);
create index papa_game_rounds_owner_idx on public.papa_game_rounds(account_id,space_id,owner_kind,created_at desc);
-- 小魚帳本：餘額＝加總。以後做兌換時寫負數即可。
create table public.papa_game_fish(
 id bigint generated always as identity primary key,
 space_id text not null references public.papa_spaces(id),
 owner_kind text not null check(owner_kind in ('player','streamer')),
 account_id uuid not null references public.papa_accounts(id),
 streamer_id text,
 amount integer not null check(amount<>0 and amount between -100000 and 100000),
 reason text not null check(length(reason) between 1 and 40),
 round_id uuid unique,
 created_at timestamptz not null default now()
);
create index papa_game_fish_owner_idx on public.papa_game_fish(account_id,space_id,owner_kind,created_at);
create index papa_game_fish_week_idx on public.papa_game_fish(space_id,owner_kind,created_at) where reason='round';
alter table public.papa_game_rounds enable row level security;
alter table public.papa_game_fish enable row level security;
revoke all on public.papa_game_rounds,public.papa_game_fish from public,anon,authenticated;
grant select,insert,update,delete on public.papa_game_rounds,public.papa_game_fish to service_role;

-- 身分：玩家比照「最愛」的檢查（帳號、舊玩家綁定、成員資格）；主播端帳號只能拿主播的小魚。
create function public.papa_game_actor(requested_space text,actor jsonb) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare subject uuid;player text;
begin
 if requested_space is distinct from 'space-001' or not exists(select 1 from papa_spaces where id=requested_space and status='active')
  or jsonb_typeof(actor) is distinct from 'object' or actor->>'role' is null or actor->>'role' not in ('player','streamer_admin','super_admin')
 then raise exception 'GAME_ACTOR_INVALID';end if;
 begin subject=(actor->>'account_id')::uuid;
 exception when invalid_text_representation then raise exception 'GAME_ACTOR_INVALID';end;
 if subject is null or not exists(select 1 from papa_accounts where id=subject and disabled_at is null)
 then raise exception 'GAME_ACTOR_INVALID';end if;
 if actor->>'role'='player' then
  player=nullif(actor->>'player_id','');
  if player is null or not exists(select 1 from papa_account_legacy_players binding
    join papa_v2_entities profile on profile.kind='players' and profile.id=binding.legacy_player_id
     and profile.data->>'playerId'=binding.legacy_player_id
    join papa_space_memberships membership on membership.account_id=binding.account_id
     and membership.space_id=requested_space and membership.role='player' and membership.status='active'
    where binding.account_id=subject and binding.legacy_player_id=player)
  then raise exception 'GAME_ACTOR_INVALID';end if;
  return jsonb_build_object('kind','player','account',subject,'player',player,'streamer',null);
 end if;
 return jsonb_build_object('kind','streamer','account',subject,'player',null,'streamer',nullif(actor->>'streamer_id',''));
end $$;

-- 歌名／歌手比對用的鍵：全形轉半形、去空白與標點；歌名再去掉括號後面的版本字樣。
create function public.papa_game_clean(value text) returns text language sql immutable set search_path=public as $$
 select regexp_replace(lower(normalize(coalesce(value,''),NFKC)),
  '[[:space:][:punct:]　·・‧•、。「」『』《》〈〉【】〔〕～—–…♪♫★☆♥♡“”‘’]+','','g')
$$;
create function public.papa_game_title_key(value text) returns text language sql immutable set search_path=public as $$
 select coalesce(nullif(papa_game_clean(regexp_replace(normalize(coalesce(value,''),NFKC),'[(\[【].*$','')),''),papa_game_clean(value))
$$;

-- 啟用中的主播（歌本至少 10 首可點的歌才出題）。
create function public.papa_game_rooms(requested_space text) returns table(streamer_id text,slug text,name text,status text,room_no bigint,songs bigint)
language sql stable security definer set search_path=public as $$
 with rooms as (
  select scope.streamer_id,coalesce(room.value->>'slug',scope.streamer_id) slug,
   coalesce(room.value->>'display_name',scope.streamer_id) name,
   case coalesce(settings.value->>'status','空閒中') when '空閒中' then 'idle' when '準備中' then 'preparing'
    when '忙碌中' then 'busy' else 'paused' end status,room.ordinality room_no
  from papa_v2_entities meta
  cross join lateral jsonb_array_elements(coalesce(meta.data->'streamers','[]'::jsonb)) with ordinality room
  join papa_space_streamers scope on scope.streamer_id=room.value->>'id' and scope.space_id=requested_space
  left join papa_v2_entities legacy on legacy.kind='settings' and legacy.id='1'
  cross join lateral (select coalesce(meta.data->'streamerSettings'->scope.streamer_id,
   case when requested_space='space-001' and scope.streamer_id='papa' then legacy.data end,'{}'::jsonb) value) settings
  where meta.kind='meta' and meta.id='1' and coalesce((room.value->>'active')::boolean,true)
 )
 select rooms.streamer_id,rooms.slug,rooms.name,rooms.status,rooms.room_no,count(song.id)
 from rooms join papa_v2_entities song on song.kind='songs' and song.space_id=requested_space and song.data->>'streamer_id'=rooms.streamer_id
  and not coalesce((song.data->>'hidden')::boolean,false) and not coalesce((song.data->>'deleted')::boolean,false)
  and song.data->'active' is distinct from 'false'::jsonb and song.data->'available' is distinct from 'false'::jsonb
  and song.data->'disabled' is distinct from 'true'::jsonb
 group by rooms.streamer_id,rooms.slug,rooms.name,rooms.status,rooms.room_no
 having count(song.id)>=10
$$;

-- 所有出題主播「可點」的歌（條件和點歌選單一樣）；同一位主播同名同歌手只算一首。
create function public.papa_game_pool(requested_space text) returns table(
 streamer_id text,room_no bigint,song_id text,title text,artist text,title_key text,artist_key text,
 variant_id uuid,cost numeric,short_mode text,pair_ids jsonb)
language sql stable security definer set search_path=public as $$
 with songs as (
  select room.streamer_id,room.room_no,song.id song_id,
   coalesce(variant.title,song.data->>'title','歌曲') title,coalesce(variant.artist,song.data->>'artist','') artist,
   variant.id variant_id,
   case when jsonb_typeof(song.data->'creditCost')='number' then (song.data->>'creditCost')::numeric else 1 end cost,
   coalesce(song.data->>'shortMode','repeat') short_mode,
   case when jsonb_typeof(song.data->'pairSongIds')='array' then song.data->'pairSongIds' else '[]'::jsonb end pair_ids,
   case when jsonb_typeof(song.data->'_order')='number' then (song.data->>'_order')::numeric else 0 end source_order
  from public.papa_game_rooms(requested_space) room
  join papa_v2_entities song on song.kind='songs' and song.space_id=requested_space and song.data->>'streamer_id'=room.streamer_id
  left join papa_catalog_song_links link on link.streamer_id=room.streamer_id and link.song_id=song.id
   and link.source_hash=papa_catalog_source_hash(song.data)
  left join papa_catalog_variants variant on variant.id=link.variant_id and variant.active
   and exists(select 1 from papa_catalog_families family where family.id=variant.family_id and family.active)
  where not coalesce((song.data->>'hidden')::boolean,false) and not coalesce((song.data->>'deleted')::boolean,false)
   and song.data->'active' is distinct from 'false'::jsonb and song.data->'available' is distinct from 'false'::jsonb
   and song.data->'disabled' is distinct from 'true'::jsonb
 ),keyed as (
  select songs.*,papa_game_title_key(songs.title) title_key,papa_game_clean(songs.artist) artist_key from songs
 )
 select distinct on (streamer_id,title_key,artist_key) streamer_id,room_no,song_id,title,artist,title_key,artist_key,variant_id,cost,short_mode,pair_ids
 from keyed where title_key<>''
 order by streamer_id,title_key,artist_key,source_order,song_id
$$;

create function public.papa_game_wallet(requested_space text,kind text,subject uuid) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('balance',coalesce(sum(amount),0),
  'today',coalesce(sum(amount) filter (where reason='round'
   and created_at>=(date_trunc('day',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei')),0),
  'cap',300)
 from papa_game_fish where account_id=subject and space_id=requested_space and owner_kind=kind
$$;

-- 出一回合。question_count 固定 10；回傳題目、答案、各主播的歌（玩家多帶愛心狀態）。
create function public.papa_game_round_start(requested_space text,actor jsonb,game text,mode text default '',target text default '')
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;player text;rid uuid;picked jsonb;rooms jsonb;questions jsonb;n int;in_count int;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';player=who->>'player';
 mode=coalesce(mode,'');target=coalesce(target,'');
 if game is null or game not in ('sneak','who','image') or mode not in ('','easy','hard') or length(target)>80
  or game='who' and mode='' or game<>'who' and mode<>'' or game='who' and target<>'' or game='sneak' and target=''
 then raise exception 'GAME_INPUT_INVALID';end if;
 if game='sneak' and kind<>'player' then raise exception 'GAME_PLAYER_ONLY';end if;
 if target<>'' and not exists(select 1 from papa_game_rooms(requested_space) r where r.streamer_id=target)
 then raise exception 'GAME_ROOM_INVALID';end if;
 if (select count(*) from papa_game_rounds r where r.account_id=subject and r.space_id=requested_space and r.owner_kind=kind
  and r.created_at>now()-interval '1 day')>=200 then raise exception 'GAME_ROUND_LIMIT';end if;

 select coalesce(jsonb_agg(jsonb_build_object('id',r.streamer_id,'slug',r.slug,'name',r.name,'status',r.status) order by r.room_no),'[]'::jsonb)
  into rooms from papa_game_rooms(requested_space) r;

 -- picked：[{tk,ak}] 依出題順序。
 if game='sneak' then
  select least(7,greatest(3,count(*) filter (where random()<0.5)))::int into in_count from generate_series(1,10);
  with pool as materialized(select * from papa_game_pool(requested_space)),
  songs as (select title_key,artist_key,bool_or(streamer_id=target) mine from pool group by title_key,artist_key),
  has as (select distinct title_key from pool where streamer_id=target),
  inside as (select title_key,artist_key from songs where mine order by random() limit in_count),
  outside as (select title_key,artist_key from songs where not mine and not exists(select 1 from has where has.title_key=songs.title_key)
   order by random() limit 10-in_count)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked
  from (select * from inside union all select * from outside) x;
 elsif game='who' then
  with pool as materialized(select * from papa_game_pool(requested_space)),
  songs as (select title_key,artist_key,count(*) owners,min(streamer_id) solo from pool group by title_key,artist_key),
  titles as (select title_key,count(distinct streamer_id) owners from pool group by title_key),
  fit as (select songs.title_key,songs.artist_key,songs.solo from songs join titles using(title_key)
   where titles.owners=songs.owners and case when mode='easy' then songs.owners=1 else songs.owners between 2 and 4 end),
  sized as (select solo,count(*) size from fit group by solo),
  -- 簡單模式：每位主播被抽到的機會一樣，不讓歌最多的人一直出現。
  ranked as (select fit.title_key,fit.artist_key,
    case when mode='easy' then -ln(random()+1e-12)*sized.size else random() end weight
   from fit left join sized on sized.solo=fit.solo),
  chosen as (select title_key,artist_key from ranked order by weight limit 10)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked from chosen;
 else
  with pool as materialized(select * from papa_game_pool(requested_space)),
  clued as (
   select p.title_key,p.artist_key,bool_or(target='' or p.streamer_id=target) wanted
   from pool p join papa_catalog_moods m on m.variant_id=p.variant_id
   where m.caution='' and (select count(*) from unnest(m.images) w
     where not (length(p.title_key)>=2 and (strpos(papa_game_clean(w),p.title_key)>0
       or length(papa_game_clean(w))>=2 and strpos(p.title_key,papa_game_clean(w))>0)))>=3
   group by p.title_key,p.artist_key
  ),chosen as (select title_key,artist_key from clued where wanted order by random() limit 10)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked from chosen;
 end if;
 n=coalesce(jsonb_array_length(picked),0);
 if n<1 then raise exception 'GAME_NOT_ENOUGH_SONGS';end if;

 with pool as materialized(select * from papa_game_pool(requested_space)),
 ask as (select (ordinality)::int seat,value->>'tk' title_key,value->>'ak' artist_key from jsonb_array_elements(picked) with ordinality),
 favs as (select f.streamer_id,f.song_id from papa_song_favorites f
  where kind='player' and f.account_id=subject and f.space_id=requested_space and f.player_id=player and f.is_favorite),
 -- 意象題的圖卡與干擾選項
 clue as (
  select ask.seat,picks.title,picks.artist,picks.tempo,picks.images,picks.moods
  from ask cross join lateral (
   select p.title,p.artist,m.tempo,
    array(select w from unnest(m.images) w where not (length(p.title_key)>=2 and (strpos(papa_game_clean(w),p.title_key)>0
       or length(papa_game_clean(w))>=2 and strpos(p.title_key,papa_game_clean(w))>0)) limit 4) images,
    coalesce((select jsonb_agg(e.key order by e.value desc,e.key) from jsonb_each_text(m.moods) e where e.value ~ '^[0-9]+$' and e.value::int>=3),'[]'::jsonb) moods
   from pool p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   where p.title_key=ask.title_key and p.artist_key=ask.artist_key and (target='' or p.streamer_id=target)
    and (select count(*) from unnest(m.images) w where not (length(p.title_key)>=2 and (strpos(papa_game_clean(w),p.title_key)>0
       or length(papa_game_clean(w))>=2 and strpos(p.title_key,papa_game_clean(w))>0)))>=3
   order by p.room_no limit 1) picks
  where game='image'
 ),
 decoy_pool as (
  select distinct on (p.title_key) p.title_key,p.title,m.tempo from pool p join papa_catalog_moods m on m.variant_id=p.variant_id
  where game='image' and m.caution='' and (target='' or p.streamer_id=target)
  order by p.title_key,p.room_no
 ),
 options as (
  select seat,jsonb_agg(title order by shuffle) opts,(array_agg(is_answer order by shuffle)) marks
  from (
   select clue.seat,x.title,x.answer::int is_answer,random() shuffle from clue
   join ask using(seat) cross join lateral (
    select clue.title,true answer
    union all
    select d.title,false from (select d.title from decoy_pool d where d.title_key<>ask.title_key order by (d.tempo<>clue.tempo),random() limit 3) d
   ) x
  ) y group by seat
 ),
 built as (
  select ask.seat,jsonb_build_object(
    't',coalesce(clue.title,first.title),'a',coalesce(clue.artist,first.artist),
    'own',owners.list,
    'in',case when game='sneak' then exists(select 1 from pool p where p.title_key=ask.title_key and p.artist_key=ask.artist_key and p.streamer_id=target) end,
    'img',to_jsonb(clue.images),'moods',clue.moods,'tempo',clue.tempo,
    'opts',options.opts,'key',array_position(options.marks,1)-1) q
  from ask
  cross join lateral (select p.title,p.artist from pool p where p.title_key=ask.title_key and p.artist_key=ask.artist_key order by p.room_no limit 1) first
  cross join lateral (
   select jsonb_agg(jsonb_build_object('r',p.streamer_id,'id',p.song_id,'t',p.title,'a',p.artist,'c',p.cost,'m',p.short_mode,
     'p',case when p.cost=0.5 then coalesce((select jsonb_agg(jsonb_build_object('id',o.song_id,'t',o.title,'a',o.artist) order by pair.ordinality)
        from jsonb_array_elements_text(p.pair_ids) with ordinality pair
        join pool o on o.streamer_id=p.streamer_id and o.song_id=pair.value),'[]'::jsonb) else '[]'::jsonb end,
     'f',exists(select 1 from favs where favs.streamer_id=p.streamer_id and favs.song_id=p.song_id)) order by p.room_no) list
   from pool p where p.title_key=ask.title_key and p.artist_key=ask.artist_key) owners
  left join clue on clue.seat=ask.seat
  left join options on options.seat=ask.seat
 )
 select jsonb_agg(jsonb_strip_nulls(q) order by seat) into questions from built;

 n=coalesce(jsonb_array_length(questions),0);
 if n<1 then raise exception 'GAME_NOT_ENOUGH_SONGS';end if;
 insert into papa_game_rounds(space_id,owner_kind,account_id,streamer_id,game,mode,questions,max_score)
  values(requested_space,kind,subject,who->>'streamer',game,mode,n,n*10+greatest(n-2,0)*5) returning id into rid;
 return jsonb_build_object('round',rid,'game',game,'mode',mode,'target',target,'rooms',rooms,'questions',questions,
  'wallet',papa_game_wallet(requested_space,kind,subject));
end $$;

-- 結算：分數由前端回報，伺服器只收「這一回合可能拿到的範圍」並套每日上限；同一回合只入帳一次。
create function public.papa_game_round_finish(requested_space text,actor jsonb,requested_round uuid,final_score integer)
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;round_row papa_game_rounds%rowtype;today_total integer;award integer;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';
 perform pg_advisory_xact_lock(hashtextextended('papa_game:'||requested_space||':'||kind||':'||subject::text,0));
 select * into round_row from papa_game_rounds r where r.id=requested_round and r.space_id=requested_space
  and r.owner_kind=kind and r.account_id=subject for update;
 if not found then raise exception 'GAME_ROUND_MISSING';end if;
 if round_row.finished_at is null then
  if final_score is null or final_score<0 or final_score>round_row.max_score then raise exception 'GAME_SCORE_INVALID';end if;
  if round_row.created_at<now()-interval '1 day' then raise exception 'GAME_ROUND_EXPIRED';end if;
  today_total=(papa_game_wallet(requested_space,kind,subject)->>'today')::integer;
  award=least(final_score,greatest(0,300-today_total));
  if award>0 then
   insert into papa_game_fish(space_id,owner_kind,account_id,streamer_id,amount,reason,round_id)
    values(requested_space,kind,subject,round_row.streamer_id,award,'round',round_row.id);
  end if;
  update papa_game_rounds set score=final_score,awarded=award,finished_at=now() where id=round_row.id;
  round_row.score=final_score;round_row.awarded=award;
 end if;
 return jsonb_build_object('score',round_row.score,'awarded',round_row.awarded,'wallet',papa_game_wallet(requested_space,kind,subject));
end $$;

-- 首頁：小魚罐、可出題的主播、本週小魚榜（玩家名字只露第一個字；測試與封存玩家不上榜）。
create function public.papa_game_home(requested_space text,actor jsonb)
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

revoke all on function public.papa_game_actor(text,jsonb),public.papa_game_clean(text),public.papa_game_title_key(text),
 public.papa_game_rooms(text),public.papa_game_pool(text),public.papa_game_wallet(text,text,uuid),
 public.papa_game_round_start(text,jsonb,text,text,text),public.papa_game_round_finish(text,jsonb,uuid,integer),
 public.papa_game_home(text,jsonb) from public,anon,authenticated;
grant execute on function public.papa_game_actor(text,jsonb),public.papa_game_clean(text),public.papa_game_title_key(text),
 public.papa_game_rooms(text),public.papa_game_pool(text),public.papa_game_wallet(text,text,uuid),
 public.papa_game_round_start(text,jsonb,text,text,text),public.papa_game_round_finish(text,jsonb,uuid,integer),
 public.papa_game_home(text,jsonb) to service_role;
