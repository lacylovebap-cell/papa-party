-- 1.01-GAME.11 遊戲裡的「答案怪怪的」（怕怕 2027-01-01：「回報是回報給你，不要回報給我」）。
--  玩家、主播看答案時都能按：選哪裡怪，可以多寫一句。不通知任何人，只記在這張表，阿碧定時查。
--  被報的那一題（同一種玩法＋同一首歌）馬上先不出，查完才回來；查過沒錯、資料也沒再改過的，不會再因為回報停掉。
--  同一個人同一題只收一次，一天最多 10 題。玩家寫的字只是線索，不會被當成指令。
-- 不動分數、小魚、歌本；玩家看到的「誰會唱」照舊是全部的歌。
-- 回滾：ops/game-report-rollback-20270101.sql
create table public.papa_game_reports(
 id uuid primary key default gen_random_uuid(),
 space_id text not null references public.papa_spaces(id),
 owner_kind text not null check(owner_kind in ('player','streamer')),
 account_id uuid not null references public.papa_accounts(id),
 streamer_id text,
 round_id uuid,
 game text not null,
 title_key text not null,artist_key text not null,
 title text not null,artist text not null default '',
 variant_id uuid,
 reason text not null check(reason in ('answer','options','unclear','name')),   -- 答案不對、別的選項也對、題目看不懂、歌名或歌手寫錯
 note text not null default '' check(length(note)<=60),
 shown jsonb not null default '{}',   -- 他看到的選項，只當線索
 status text not null default 'new' check(status in ('new','fixed','fine','stopped')),   -- 待查、改好了、查過沒錯、先不出
 hold boolean not null default true,
 result text not null default '' check(length(result)<=300),
 sources text[] not null default '{}',
 created_at timestamptz not null default now(),
 closed_at timestamptz
);
create index papa_game_reports_open_idx on public.papa_game_reports(space_id,game,title_key,artist_key) where status in ('new','stopped');
create index papa_game_reports_owner_idx on public.papa_game_reports(account_id,space_id,owner_kind,created_at desc);
alter table public.papa_game_reports enable row level security;
revoke all on public.papa_game_reports from public,anon,authenticated;
grant select,insert,update,delete on public.papa_game_reports to service_role;

-- 現在先不出的題：還在查的，和查了決定先不出的。
create function public.papa_game_held(requested_space text,requested_game text) returns table(title_key text,artist_key text)
language sql stable security definer set search_path=public as $$
 select distinct r.title_key,r.artist_key from papa_game_reports r
 where r.space_id=requested_space and r.game=requested_game and (r.status='stopped' or r.status='new' and r.hold)
$$;

-- 回報一題。玩的那一局要是自己的、三天內的；歌要真的在歌本裡。
create function public.papa_game_report(requested_space text,actor jsonb,requested_round uuid,song_title text,song_artist text,why text,said text default '',saw jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;played text;song record;clean text;checked timestamptz;touched timestamptz;
begin
 who=papa_game_actor(requested_space,actor);subject=(who->>'account')::uuid;kind=who->>'kind';
 clean=btrim(regexp_replace(coalesce(said,''),'[[:cntrl:]]+',' ','g'));
 if why is null or why not in ('answer','options','unclear','name') or coalesce(song_title,'')='' or length(clean)>60
  or jsonb_typeof(coalesce(saw,'{}')) <> 'object' or length(coalesce(saw,'{}')::text)>1200 then raise exception 'GAME_INPUT_INVALID';end if;
 select r.game into played from papa_game_rounds r where r.id=requested_round and r.space_id=requested_space and r.account_id=subject and r.owner_kind=kind
  and r.created_at>now()-interval '3 days';
 if played is null then raise exception 'GAME_ROUND_MISSING';end if;
 select p.title_key,p.artist_key,p.title,p.artist,p.variant_id into song from papa_game_pool(requested_space) p
  where p.title_key=papa_game_title_key(song_title) and p.artist_key=papa_game_clean(song_artist) order by p.room_no limit 1;
 if not found then raise exception 'GAME_INPUT_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('papa_game_report|'||subject::text||'|'||kind,0));
 if exists(select 1 from papa_game_reports r where r.space_id=requested_space and r.account_id=subject and r.owner_kind=kind and r.game=played
  and r.title_key=song.title_key and r.artist_key=song.artist_key and r.status in ('new','stopped')) then return jsonb_build_object('ok',true,'state','again');end if;
 -- 查過沒錯，題目資料之後也沒改過：同一個人不再收；別人可以再說，但不會因此停掉。
 select max(r.closed_at) into checked from papa_game_reports r where r.space_id=requested_space and r.game=played and r.title_key=song.title_key and r.artist_key=song.artist_key and r.status='fine';
 select max(f.updated_at) into touched from papa_catalog_game_facts f where f.title_key=song.title_key;
 if checked is not null and touched>checked then checked=null;end if;
 if checked is not null and exists(select 1 from papa_game_reports r where r.space_id=requested_space and r.account_id=subject and r.owner_kind=kind and r.game=played
  and r.title_key=song.title_key and r.artist_key=song.artist_key and r.status='fine') then return jsonb_build_object('ok',true,'state','checked');end if;
 if (select count(*) from papa_game_reports r where r.account_id=subject and r.space_id=requested_space and r.owner_kind=kind and r.created_at>now()-interval '1 day')>=10
 then raise exception 'GAME_REPORT_LIMIT';end if;
 insert into papa_game_reports(space_id,owner_kind,account_id,streamer_id,round_id,game,title_key,artist_key,title,artist,variant_id,reason,note,shown,hold)
  values(requested_space,kind,subject,who->>'streamer',requested_round,played,song.title_key,song.artist_key,song.title,song.artist,song.variant_id,why,clean,coalesce(saw,'{}'),checked is null);
 return jsonb_build_object('ok',true,'state',case when checked is null then 'held' else 'noted' end);
end $$;

-- 給定時查證用：還沒查的回報，同一題併成一筆，連現在的題目資料一起列出來。
create function public.papa_game_report_todo() returns jsonb
language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(x order by x->>'first_at'),'[]'::jsonb) from (
  select jsonb_build_object('report',(array_agg(r.id order by r.created_at))[1],'game',r.game,'title',(array_agg(r.title order by r.created_at desc))[1],'artist',(array_agg(r.artist order by r.created_at desc))[1],
   'variant_id',(array_agg(r.variant_id order by r.created_at desc) filter(where r.variant_id is not null))[1],'people',count(*),'held',bool_or(r.hold),'first_at',min(r.created_at),
   'says',jsonb_agg(jsonb_build_object('who',r.owner_kind,'reason',r.reason,'note',r.note,'shown',r.shown) order by r.created_at),
   'facts',(select jsonb_agg(to_jsonb(f)-'decoys'-'head'-'tail') from papa_catalog_game_facts f where f.title_key=r.title_key),
   'before',(select jsonb_agg(jsonb_build_object('status',o.status,'result',o.result,'at',o.closed_at) order by o.closed_at desc) from papa_game_reports o where o.game=r.game and o.title_key=r.title_key and o.artist_key=r.artist_key and o.status<>'new')) x
  from papa_game_reports r where r.status='new' group by r.game,r.title_key,r.artist_key) y
$$;

-- 查完收掉：同一題的回報一起收。改好了（fixed）、查過沒錯（fine）→ 題目回來；先不出（stopped）→ 繼續停著。收錯了用 new 打開重查。
create function public.papa_game_report_close(report uuid,verdict text,said text,came_from text[] default '{}') returns int
language plpgsql security definer set search_path=public as $$
declare one papa_game_reports%rowtype;n int;
begin
 if verdict is null or verdict not in ('new','fixed','fine','stopped') or coalesce(btrim(said),'')='' then raise exception 'GAME_INPUT_INVALID';end if;
 select * into one from papa_game_reports r where r.id=report;
 if not found then raise exception 'GAME_REPORT_MISSING';end if;
 if verdict='new' then
  update papa_game_reports r set status='new',closed_at=null,result=btrim(said) where r.space_id=one.space_id and r.game=one.game and r.title_key=one.title_key and r.artist_key=one.artist_key
   and r.status=one.status and r.closed_at is not distinct from one.closed_at;
 else
  update papa_game_reports r set status=verdict,closed_at=now(),result=btrim(said),sources=array(select btrim(c) from unnest(came_from) c where btrim(c)<>'')
   where r.space_id=one.space_id and r.game=one.game and r.title_key=one.title_key and r.artist_key=one.artist_key and r.status in ('new','stopped');
 end if;
 get diagnostics n=row_count;return n;
end $$;

-- 開一局：只多了「還在查的題先不出」，其他照 202612280012。
create or replace function public.papa_game_round_start(requested_space text,actor jsonb,game text,mode text default '',target text default '')
returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare who jsonb;subject uuid;kind text;player text;rid uuid;picked jsonb;rooms jsonb;questions jsonb;n int;in_count int;pool papa_game_song[];asking papa_game_song[];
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
 -- 有人回報、還在查的題先不出；誰會唱、在不在歌本裡照舊看全部的歌。
 select array_agg(p) into asking from unnest(pool) p
  where not exists(select 1 from papa_game_held(requested_space,papa_game_round_start.game) held where held.title_key=p.title_key and held.artist_key=p.artist_key);

 -- picked：[{tk,ak,x,o}] 依出題順序。
 if game='sneak' then
  select least(7,greatest(3,count(*) filter (where random()<0.5)))::int into in_count from generate_series(1,10);
  with songs as materialized(select title_key,artist_key,bool_or(streamer_id=target) mine from unnest(asking) group by title_key,artist_key),
  has as (select distinct title_key from unnest(pool) where streamer_id=target),
  inside as (select title_key,artist_key from songs where mine order by random() limit in_count),
  outside as (select title_key,artist_key from songs where not mine and not exists(select 1 from has where has.title_key=songs.title_key)
   order by random() limit 10-in_count)
  select jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by random()) into picked
  from (select * from inside union all select * from outside) x;
 elsif game='who' then
  with songs as materialized(select title_key,artist_key,count(*) owners,min(streamer_id) solo from unnest(asking) group by title_key,artist_key),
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
 else picked=papa_game_pick(asking,game,target);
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

revoke all on function public.papa_game_held(text,text),public.papa_game_report(text,jsonb,uuid,text,text,text,text,jsonb),public.papa_game_report_todo(),
 public.papa_game_report_close(uuid,text,text,text[]) from public,anon,authenticated;
grant execute on function public.papa_game_held(text,text),public.papa_game_report(text,jsonb,uuid,text,text,text,text,jsonb),public.papa_game_report_todo(),
 public.papa_game_report_close(uuid,text,text,text[]) to service_role;
