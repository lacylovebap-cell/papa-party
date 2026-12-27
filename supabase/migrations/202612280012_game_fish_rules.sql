-- 12.28-GAME.8 小魚新規則（怕怕 12/28）：答對一題 1 條、連中 5 題和 10 題各多 1 條、一局最多 12 條；
-- 提示要花罐子裡的 10 條（伺服器扣，不夠就不能用）；拿掉每天 300 條的上限。已經存的小魚一條都不動。
-- 只改遊戲的函式和小魚帳本的唯一條件；不動歌曲、點歌、提歌、存歌的資料。

-- 同一局原本只能有一筆帳（結算）；現在同一局還會有「買提示」的帳，改成同一局、同一個原因只能一筆。
alter table public.papa_game_fish drop constraint if exists papa_game_fish_round_id_key;
create unique index if not exists papa_game_fish_round_reason_key on public.papa_game_fish(round_id,reason) where round_id is not null;

-- 小魚罐：balance＝全部加總（買提示是負數）；today＝今天玩遊戲賺到的；不再有上限（cap 留著給舊頁面，一律 null）。
create or replace function public.papa_game_wallet(requested_space text,kind text,subject uuid) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('balance',coalesce(sum(amount),0),
  'today',coalesce(sum(amount) filter (where reason='round'
   and created_at>=(date_trunc('day',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei')),0),
  'cap',null,'hintCost',10)
 from papa_game_fish where account_id=subject and space_id=requested_space and owner_kind=kind
$$;

-- 出題：一局的上限改成「題數＋每 5 題 1 條加成」（10 題＝12 條）。
create or replace function public.papa_game_round_start(requested_space text,actor jsonb,game text,mode text default '',target text default '')
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;player text;rid uuid;picked jsonb;rooms jsonb;questions jsonb;n int;in_count int;pool papa_game_song[];
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';player=who->>'player';
 mode=coalesce(mode,'');target=coalesce(target,'');
 if game is null or game not in ('sneak','who','image','emoji','cat','mask','cards','chain','find','work','year') or mode not in ('','easy','hard') or length(target)>80
  or game='who' and mode='' or game<>'who' and mode<>'' or game='who' and target<>'' or game='sneak' and target=''
 then raise exception 'GAME_INPUT_INVALID';end if;
 if game='sneak' and kind<>'player' then raise exception 'GAME_PLAYER_ONLY';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.streamer_id,'slug',r.slug,'name',r.name,'status',r.status) order by r.room_no),'[]'::jsonb)
  into rooms from papa_game_rooms(requested_space) r;
 if target<>'' and not exists(select 1 from jsonb_array_elements(rooms) r where r->>'id'=target)
 then raise exception 'GAME_ROOM_INVALID';end if;
 if (select count(*) from papa_game_rounds r where r.account_id=subject and r.space_id=requested_space and r.owner_kind=kind
  and r.created_at>now()-interval '1 day')>=200 then raise exception 'GAME_ROUND_LIMIT';end if;
 select array_agg(row(p.streamer_id,p.room_no,p.song_id,p.title,p.artist,p.title_key,p.artist_key,p.variant_id,p.cost,p.short_mode,p.pair_ids)::papa_game_song)
  into pool from papa_game_pool(requested_space) p;

 -- picked：[{tk,ak,x,o}] 依出題順序。
 if game='sneak' then
  select least(7,greatest(3,count(*) filter (where random()<0.5)))::int into in_count from generate_series(1,10);
  with songs as materialized(select title_key,artist_key,bool_or(streamer_id=target) mine from unnest(pool) group by title_key,artist_key),
  has as (select distinct title_key from unnest(pool) where streamer_id=target),
  inside as (select title_key,artist_key from songs where mine order by random() limit in_count),
  outside as (select title_key,artist_key from songs where not mine and not exists(select 1 from has where has.title_key=songs.title_key)
   order by random() limit 10-in_count)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked
  from (select * from inside union all select * from outside) x;
 elsif game='who' then
  with songs as materialized(select title_key,artist_key,count(*) owners,min(streamer_id) solo from unnest(pool) group by title_key,artist_key),
  titles as (select title_key,count(distinct streamer_id) owners from unnest(pool) group by title_key),
  fit as (select songs.title_key,songs.artist_key,songs.solo from songs join titles using(title_key)
   where titles.owners=songs.owners and case when mode='easy' then songs.owners=1 else songs.owners between 2 and 4 end),
  sized as (select solo,count(*) size from fit group by solo),
  -- 簡單模式：每位主播被抽到的機會一樣，不讓歌最多的人一直出現。
  ranked as (select fit.title_key,fit.artist_key,
    case when mode='easy' then -ln(random()+1e-12)*sized.size else random() end weight
   from fit left join sized on sized.solo=fit.solo),
  chosen as (select title_key,artist_key from ranked order by weight limit 10)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked from chosen;
 else picked=papa_game_pick(pool,game,target);
 end if;
 if coalesce(jsonb_array_length(picked),0)<1 then raise exception 'GAME_NOT_ENOUGH_SONGS';end if;

 with ask as (
  select ordinality::int seat,value->>'tk' tk,value->>'ak' ak,coalesce(value->'x','{}'::jsonb) x,value->'o' o from jsonb_array_elements(picked) with ordinality
 ),favs as (select f.streamer_id,f.song_id from papa_song_favorites f
  where kind='player' and f.account_id=subject and f.space_id=requested_space and f.player_id=player and f.is_favorite
 ),need as (select tk,ak from ask union select o->>'tk',o->>'ak' from ask where o is not null
 ),owned as (
  select need.tk,need.ak,(array_agg(p.title order by p.room_no))[1] title,(array_agg(p.artist order by p.room_no))[1] artist,array_agg(p.streamer_id) ids,
   jsonb_agg(jsonb_build_object('r',p.streamer_id,'id',p.song_id,'t',p.title,'a',p.artist,'c',p.cost,'m',p.short_mode,
     'p',case when p.cost=0.5 then coalesce((select jsonb_agg(jsonb_build_object('id',o.song_id,'t',o.title,'a',o.artist) order by pair.ordinality)
        from jsonb_array_elements_text(p.pair_ids) with ordinality pair
        join unnest(pool) o on o.streamer_id=p.streamer_id and o.song_id=pair.value),'[]'::jsonb) else '[]'::jsonb end,
     'f',exists(select 1 from favs where favs.streamer_id=p.streamer_id and favs.song_id=p.song_id)) order by p.room_no) list
  from need join unnest(pool) p on p.title_key=need.tk and p.artist_key=need.ak group by need.tk,need.ak
 )
 select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('t',mine.title,'a',mine.artist,'own',mine.list,'in',case when game='sneak' then target=any(mine.ids) end)||ask.x
   ||case when other.tk is null then '{}'::jsonb else jsonb_build_object('other',jsonb_build_object('t',other.title,'a',other.artist,'own',other.list)) end) order by ask.seat)
  into questions from ask join owned mine on mine.tk=ask.tk and mine.ak=ask.ak left join owned other on other.tk=ask.o->>'tk' and other.ak=ask.o->>'ak';

 n=coalesce(jsonb_array_length(questions),0);
 if n<1 then raise exception 'GAME_NOT_ENOUGH_SONGS';end if;
 insert into papa_game_rounds(space_id,owner_kind,account_id,streamer_id,game,mode,questions,max_score)
  values(requested_space,kind,subject,who->>'streamer',game,mode,n,n+n/5) returning id into rid;
 return jsonb_build_object('round',rid,'game',game,'mode',mode,'target',target,'rooms',rooms,'questions',questions,
  'wallet',papa_game_wallet(requested_space,kind,subject));
end $$;

-- 結算：分數還是前端回報，伺服器只收得到的範圍：
--  不超過「題數＋每 5 題 1 條」（舊頁面照舊算法回報也會被壓到這個數），
--  也不超過「開局到現在的秒數÷2」（一題至少要兩秒，擋掉一開局就直接回報滿分）。
create or replace function public.papa_game_round_finish(requested_space text,actor jsonb,requested_round uuid,final_score integer)
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;round_row papa_game_rounds%rowtype;award integer;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';
 perform pg_advisory_xact_lock(hashtextextended('papa_game:'||requested_space||':'||kind||':'||subject::text,0));
 select * into round_row from papa_game_rounds r where r.id=requested_round and r.space_id=requested_space
  and r.owner_kind=kind and r.account_id=subject for update;
 if not found then raise exception 'GAME_ROUND_MISSING';end if;
 if round_row.finished_at is null then
  -- 舊頁面可能照舊算法回報到 140，不擋下來，照新算法壓低就好。
  if final_score is null or final_score<0 or final_score>140 then raise exception 'GAME_SCORE_INVALID';end if;
  if round_row.created_at<now()-interval '1 day' then raise exception 'GAME_ROUND_EXPIRED';end if;
  award=greatest(0,least(final_score,round_row.questions+round_row.questions/5,
   floor(extract(epoch from now()-round_row.created_at)/2)::integer));
  if award>0 then
   insert into papa_game_fish(space_id,owner_kind,account_id,streamer_id,amount,reason,round_id)
    values(requested_space,kind,subject,round_row.streamer_id,award,'round',round_row.id);
  end if;
  update papa_game_rounds set score=least(final_score,award),awarded=award,finished_at=now() where id=round_row.id;
  round_row.score=least(final_score,award);round_row.awarded=award;
 end if;
 return jsonb_build_object('score',round_row.score,'awarded',round_row.awarded,'wallet',papa_game_wallet(requested_space,kind,subject));
end $$;

-- 買提示：這一局還沒結算、第幾題在範圍內、罐子裡至少 10 條才扣。同一題同一種提示只扣一次（重按、斷線重送都不會多扣）。
create function public.papa_game_hint(requested_space text,actor jsonb,requested_round uuid,seat integer,hint text)
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;round_row papa_game_rounds%rowtype;cost constant integer:=10;tag text;balance integer;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';
 if hint is null or hint not in ('hint','cut','place') or seat is null then raise exception 'GAME_INPUT_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('papa_game:'||requested_space||':'||kind||':'||subject::text,0));
 select * into round_row from papa_game_rounds r where r.id=requested_round and r.space_id=requested_space
  and r.owner_kind=kind and r.account_id=subject for update;
 if not found then raise exception 'GAME_ROUND_MISSING';end if;
 if seat<0 or seat>=round_row.questions then raise exception 'GAME_INPUT_INVALID';end if;
 tag='hint:'||seat||':'||hint;
 if exists(select 1 from papa_game_fish f where f.round_id=round_row.id and f.reason=tag) then
  return jsonb_build_object('spent',0,'wallet',papa_game_wallet(requested_space,kind,subject));
 end if;
 if round_row.finished_at is not null then raise exception 'GAME_ROUND_DONE';end if;
 if round_row.created_at<now()-interval '1 day' then raise exception 'GAME_ROUND_EXPIRED';end if;
 balance=(papa_game_wallet(requested_space,kind,subject)->>'balance')::integer;
 if balance<cost then raise exception 'GAME_FISH_SHORT';end if;
 insert into papa_game_fish(space_id,owner_kind,account_id,streamer_id,amount,reason,round_id)
  values(requested_space,kind,subject,round_row.streamer_id,-cost,tag,round_row.id);
 return jsonb_build_object('spent',cost,'wallet',papa_game_wallet(requested_space,kind,subject));
end $$;
revoke all on function public.papa_game_hint(text,jsonb,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.papa_game_hint(text,jsonb,uuid,integer,text) to service_role;
