-- 1.01-GAME.10 小遊戲答案修正（怕怕 2027-01-01：非你莫屬、一直很安靜等幾首「出自哪部作品」答案不對）。
--  1. 一首歌出自好幾部作品時全部記下來（work_also），別的那幾部不會再被當成錯的選項。
--  2. 改答案一律走 papa_game_fact_fix：改前、改後、來源都留著（papa_catalog_game_fact_log），papa_game_fact_undo 一句就還原。
--     作品、年份沒有兩個以上的來源不給改。歌名遮字（masks）由資料庫自己算，新歌不用再跑外面的程式。
--  3. 貓掌遮字：同樣的字換順序也是一首歌的，不出題（以前只有打翻字卡有擋）。
-- 不動歌曲、點歌、分數、小魚。畫面沒有改。
-- 回滾：ops/game-fact-fix-rollback-20270101.sql

-- 改之前整份留底（1,802 首）。
create table if not exists archive.papa_catalog_game_facts_20270101 as table public.papa_catalog_game_facts;

alter table public.papa_catalog_game_facts add column if not exists work_also text[] not null default '{}';

create table public.papa_catalog_game_fact_log(
 id bigint generated always as identity primary key,
 variant_id uuid not null references public.papa_catalog_variants(id) on delete cascade,
 report_id uuid,                     -- 有人回報才改的，記是哪一筆
 before jsonb,after jsonb not null,  -- 整列；before 空的＝這首本來沒有題目資料
 reason text not null default '' check(length(reason)<=300),
 sources text[] not null default '{}',
 created_at timestamptz not null default now(),
 undone_at timestamptz
);
create index papa_catalog_game_fact_log_variant_idx on public.papa_catalog_game_fact_log(variant_id,id desc);
alter table public.papa_catalog_game_fact_log enable row level security;
revoke all on public.papa_catalog_game_fact_log from public,anon,authenticated;
grant select,insert,update on public.papa_catalog_game_fact_log to service_role;

-- 貓掌遮字要遮哪幾個字（從 0 算）：遮掉以後，同樣長度的歌名裡只對得上這一首；先遮實在的字，最多給三種。
create function public.papa_game_masks(base text,titles text[]) returns text[]
language plpgsql stable set search_path=public as $$
declare n int=length(base);want int;chars text[]=regexp_split_to_array(base,'');same text[];found text[]='{}';best numeric;score numeric;pat text;pos text;hidden text;k int;s int;i int;
begin
 if base !~ '^[一-鿿]{2,9}$' then return '{}';end if;
 want=(array[0,1,1,2,2,3,3,4,4])[n];
 select coalesce(array_agg(t),'{}') into same from unnest(titles) t where length(t)=n and t<>base;
 for k in reverse want..1 loop
  best=null;
  for s in 1..(1<<n)-1 loop
   pat='';pos='';hidden='';
   for i in 0..n-1 loop
    if (s>>i)&1=1 then pat=pat||'_';pos=pos||i::text;hidden=hidden||chars[i+1];else pat=pat||chars[i+1];end if;
   end loop;
   continue when length(pos)<>k or exists(select 1 from unnest(same) t where t like pat);
   -- 「的、了、我」這種字盡量不遮；遮掉的字別的地方還看得到也太簡單。
   score=(select count(*) from regexp_split_to_table(hidden,'') c where strpos('的了是我你他她在不一有就都和與也很',c)>0)
    +case when exists(select 1 from regexp_split_to_table(hidden,'') c where strpos(pat,c)>0) then 1.5 else 0 end;
   if best is null or score<best then best=score;found=array[pos];elsif score=best then found=found||pos;end if;
  end loop;
  if best is not null then return array(select f from unnest(found) f order by md5(base||f) limit 3);end if;
 end loop;
 return '{}';
end $$;

-- 這句話有沒有講到歌名（兩個字以上連在一起就算）。
create function public.papa_game_tells_title(line text,title_key text) returns boolean
language sql immutable set search_path=public as $$
 select case when length(title_key)<2 then strpos(papa_game_clean(line),title_key)>0
  else exists(select 1 from generate_series(1,length(title_key)-1) i where strpos(papa_game_clean(line),substr(title_key,i,2))>0) end
$$;

-- 改一首歌的題目資料。patch 只放要改的欄位，例：{"work_name":"東方茱麗葉","work_use":"片尾曲"}。這首本來沒有資料就新增。
create function public.papa_game_fact_fix(target uuid,patch jsonb,why text,came_from text[] default '{}',report uuid default null) returns bigint
language plpgsql security definer set search_path=public as $$
declare song record;old_row papa_catalog_game_facts%rowtype;new_row papa_catalog_game_facts%rowtype;had boolean;log_id bigint;bad text;
begin
 select v.id,v.title,papa_game_title_key(v.title) key,btrim(regexp_replace(normalize(v.title,NFKC),'[(\[【].*$','')) base into song from papa_catalog_variants v where v.id=target;
 if not found then raise exception 'GAME_FACT_SONG_MISSING';end if;
 select string_agg(k,',') into bad from jsonb_object_keys(patch) k
  where k not in ('emoji','cat_line','clues','hint','level','year','tags','maybe_tags','masks','work_kind','work_name','work_use','work_also');
 if bad is not null or patch='{}'::jsonb then raise exception 'GAME_FACT_FIELD_INVALID %',coalesce(bad,'');end if;
 if coalesce(btrim(why),'')='' then raise exception 'GAME_FACT_REASON_NEEDED';end if;
 -- 作品和年份是有標準答案的：要兩個以上對得上的來源。拿掉答案（改成空的）不用。
 if (coalesce(patch->>'work_name','')<>'' or patch->>'year' is not null or jsonb_array_length(coalesce(patch->'work_also','[]'))>0)
  and (select count(distinct btrim(c)) from unnest(came_from) c where btrim(c)<>'')<2 then raise exception 'GAME_FACT_SOURCES_NEEDED';end if;
 select * into old_row from papa_catalog_game_facts f where f.variant_id=target for update;
 had=found;
 if not had then
  old_row.variant_id=target;old_row.emoji='';old_row.cat_line='';old_row.clues='{}';old_row.hint='';old_row.level=2;old_row.tags='{}';old_row.maybe_tags='{}';
  old_row.masks='{}';old_row.head='';old_row.tail='';old_row.work_kind='';old_row.work_name='';old_row.work_use='';old_row.work_also='{}';old_row.decoys='{}';
 end if;
 new_row=jsonb_populate_record(old_row,patch);
 if new_row.work_name='' then new_row.work_kind='';new_row.work_use='';new_row.work_also='{}';
 elsif new_row.work_kind='' then raise exception 'GAME_FACT_FIELD_INVALID work_kind';end if;
 if papa_game_tells_title(new_row.cat_line,song.key) and patch ? 'cat_line' or papa_game_tells_title(new_row.hint,song.key) and patch ? 'hint'
 then raise exception 'GAME_FACT_TELLS_TITLE %',song.title;end if;
 if not patch ? 'masks' and (not had or old_row.title_key is distinct from song.key) then
  new_row.masks=papa_game_masks(song.base,array(select distinct btrim(regexp_replace(normalize(v.title,NFKC),'[(\[【].*$','')) from papa_catalog_variants v where v.active));
 end if;
 new_row.title_key=song.key;new_row.updated_at=now();
 insert into papa_catalog_game_facts select new_row.*
 on conflict(variant_id) do update set title_key=excluded.title_key,emoji=excluded.emoji,cat_line=excluded.cat_line,clues=excluded.clues,hint=excluded.hint,
  level=excluded.level,year=excluded.year,tags=excluded.tags,maybe_tags=excluded.maybe_tags,masks=excluded.masks,work_kind=excluded.work_kind,
  work_name=excluded.work_name,work_use=excluded.work_use,work_also=excluded.work_also,updated_at=excluded.updated_at;
 insert into papa_catalog_game_fact_log(variant_id,report_id,before,after,reason,sources)
  values(target,report,case when had then to_jsonb(old_row) end,to_jsonb(new_row),btrim(why),array(select btrim(c) from unnest(came_from) c where btrim(c)<>'')) returning id into log_id;
 return log_id;
end $$;

-- 還原某一次修改（只還原最後一次，免得蓋掉後面又改過的）。
create function public.papa_game_fact_undo(log_id bigint) returns uuid
language plpgsql security definer set search_path=public as $$
declare log papa_catalog_game_fact_log%rowtype;old_row papa_catalog_game_facts%rowtype;
begin
 select * into log from papa_catalog_game_fact_log l where l.id=log_id and l.undone_at is null for update;
 if not found then raise exception 'GAME_FACT_LOG_MISSING';end if;
 if exists(select 1 from papa_catalog_game_fact_log l where l.variant_id=log.variant_id and l.id>log.id and l.undone_at is null) then raise exception 'GAME_FACT_CHANGED_AGAIN';end if;
 delete from papa_catalog_game_facts f where f.variant_id=log.variant_id;
 if log.before is not null then
  old_row=jsonb_populate_record(null::papa_catalog_game_facts,log.before);
  insert into papa_catalog_game_facts select old_row.*;
 end if;
 update papa_catalog_game_fact_log l set undone_at=now() where l.id=log.id;
 return log.variant_id;
end $$;

-- 還沒有題目的歌（新歌），和歌名改過、要重寫的歌；只列在歌本裡的。
create function public.papa_game_fact_todo() returns table(variant_id uuid,title text,artist text,streamers text[],state text)
language sql stable security definer set search_path=public as $$
 select v.id,v.title,v.artist,array_agg(distinct p.streamer_id),case when f.variant_id is null then '沒有資料' else '歌名改過' end
 from papa_game_pool('space-001') p join papa_catalog_variants v on v.id=p.variant_id left join papa_catalog_game_facts f on f.variant_id=v.id
 where f.variant_id is null or f.title_key<>papa_game_title_key(v.title) group by v.id,v.title,v.artist,f.variant_id order by v.title
$$;

create or replace function public.papa_game_pick(pool public.papa_game_song[],game text,target text) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare picked jsonb;bases text[];chars text[];counts int[];
begin
 if game in ('image','emoji','cat','mask','cards') then
  if game in ('mask','cards') then
   select array_agg(distinct b) into bases from (select btrim(regexp_replace(normalize(p.title,NFKC),'[(\[【].*$','')) b from unnest(pool) p) x where b ~ '^[一-鿿]{2,9}$';
   select array_agg(ch),array_agg(n) into chars,counts from (select ch,count(*)::int n from unnest(bases) b cross join lateral regexp_split_to_table(b,'') ch group by ch) x;
  end if;
  with songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,p.variant_id,m.tempo,m.moods,
    m.images||coalesce(f.clues,'{}') words,btrim(regexp_replace(normalize(p.title,NFKC),'[(\[【].*$','')) base,
    coalesce(f.level,2) level,coalesce(f.decoys,'{}') decoys,
    case when f.title_key=p.title_key then f.emoji else '' end emoji,
    case when f.title_key=p.title_key and m.status<>'partial' then f.cat_line else '' end say,
    case when f.title_key=p.title_key then f.hint else '' end hint,
    case when f.title_key=p.title_key then f.masks else '{}' end masks,
    -- emoji 拆成一個一個，拿來找很像的歌（膚色、連接符號、變體符號不算）。
    case when game='emoji' and f.title_key=p.title_key then array(select distinct e from regexp_split_to_table(f.emoji,'') e where ascii(e) not in (65039,8205,8419) and ascii(e) not between 127995 and 127999) else '{}'::text[] end marks
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   left join papa_catalog_game_facts f on f.variant_id=p.variant_id
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),sampled as (
   select songs.*,-ln(random()+1e-12)/(4-level) luck from songs where case game
     when 'image' then cardinality(words)>=3 when 'emoji' then emoji<>'' when 'cat' then say<>'' when 'mask' then cardinality(masks)>0
     else base ~ '^[一-鿿]{3,8}$' and (select count(distinct c) from regexp_split_to_table(base,'') c)>=3 end
   order by luck limit case game when 'image' then 60 when 'cards' then 14 else 10 end
  ),ready as materialized(
   select sampled.*,case when game='image' then papa_game_clue_words(words,title_key) else '{}'::text[] end clues from sampled
  ),chosen as materialized(
   select r.*,(row_number() over(order by r.level,random()))::int seat
   from (select * from ready where case game when 'image' then cardinality(clues)>=3
      -- 同樣的字換個順序也是一首歌（聽說你／聽你說）就不拿來排字卡、遮字，免得排對了還算錯。
      when 'emoji' then true when 'cat' then true else not exists(select 1 from unnest(bases) o where o<>ready.base and length(o)=length(ready.base) and papa_game_can_spell(ready.base,o)) end
     order by luck limit 10) r
  ),wrong as (
   select c.seat,o.title from chosen c cross join lateral (
    select s.title from songs s
    where game in ('image','emoji','cat') and s.title_key<>c.title_key
     and strpos(s.title_key,c.title_key)=0 and strpos(c.title_key,s.title_key)=0 and (s.emoji='' or s.emoji<>c.emoji)
     and not (game='emoji' and c.marks<@s.marks)   -- 每個 emoji 都對得上的，等於兩個都對，不能拿來當錯的選項
    order by case when game='emoji' then -least((select count(*) from unnest(s.marks) e where e=any(c.marks)),2) else 0 end,
     case when game='emoji' then -least((select count(distinct x) from regexp_split_to_table(c.base,'') x where strpos(s.base,x)>0),2) else 0 end,
     game<>'emoji' and (s.words&&c.words),case when s.variant_id=any(c.decoys) then 0 when s.tempo=c.tempo then 1 else 2 end,random() limit case when game='emoji' and c.seat>3 then 5 else 3 end) o
  ),options as (
   select seat,jsonb_agg(title order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,title,true answer,random() shuffle from chosen union all select seat,title,false,random() from wrong) x group by seat
  ),hidden as materialized(
   select seat,papa_game_hide_more(base,masks[1+floor(random()*cardinality(masks))::int],case when seat<=3 then 0 when seat<=7 then 1 else 2 end) mk from chosen where game='mask'
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(
    jsonb_build_object('t',c.title,'a',c.artist,'say',nullif(c.say,''))||case game
     when 'image' then jsonb_build_object('img',to_jsonb(c.clues[1:4]),'tempo',c.tempo,'moods',coalesce((select jsonb_agg(e.key order by e.value desc,e.key)
       from jsonb_each_text(c.moods) e where e.value ~ '^[0-9]+$' and e.value::int>=3),'[]'::jsonb))
     when 'emoji' then jsonb_build_object('em',c.emoji)
     when 'cat' then jsonb_build_object('hint',nullif(c.hint,''))
     -- 混進無關的字，跟要用的字加起來最多 12 張，手機兩排放得下。
     when 'mask' then jsonb_build_object('b',c.base,'mk',h.mk,'x',to_jsonb(papa_game_spare_chars(bases,chars,counts,c.base,least(12-length(h.mk),case when c.seat<=3 then 4 when c.seat<=7 then 5 else 6 end))))
     else jsonb_build_object('b',c.base,'x',to_jsonb(papa_game_spare_chars(bases,chars,counts,c.base,least(12-length(c.base),case when c.seat<=3 then 3 when c.seat<=7 then 5 else 7 end)))) end
    ||case when game in ('image','emoji','cat') then jsonb_build_object('opts',o.opts,'key',o.key) else '{}'::jsonb end)) order by c.seat)
   into picked from chosen c join options o using(seat) left join hidden h using(seat) where game in ('mask','cards') or jsonb_array_length(o.opts)>=2;

 elsif game='chain' then
  -- 接龍：這題的答案就是下一題的題目；真的接不下去就換一首重新開始。
  with recursive songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,f.head,f.tail,f.level,
    case when m.status<>'partial' then f.cat_line else '' end say,btrim(regexp_replace(normalize(p.title,NFKC),'[(\[【].*$','')) base
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key and f.head<>'' and f.tail<>''
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),heads as (select head,count(*) n from songs group by head
  ),nodes as materialized(
   select songs.*,coalesce(heads.n,0)-(songs.head=songs.tail)::int nexts from songs left join heads on heads.head=songs.tail
  ),walk as (
   (select 0 n,nodes.*,false linked,array[title_key] used from nodes where nexts>0 order by -ln(random()+1e-12)/(4-level) limit 1)
   union all
   select w.n+1,s.*,s.head=w.tail,w.used||s.title_key from walk w cross join lateral (
    select * from nodes where not title_key=any(w.used) order by (head=w.tail) desc,(nexts>0) desc,-ln(random()+1e-12)/(4-level) limit 1) s
   where w.n<24
  ),steps as (
   select walk.*,lag(title) over by_n before_title,lag(artist) over by_n before_artist,lag(base) over by_n before_base,
    lag(tail) over by_n before_tail,lag(title_key) over by_n before_key from walk window by_n as (order by n)
  ),chosen as materialized(
   select l.*,(row_number() over(order by l.n))::int seat from (select * from steps where linked order by n limit 10) l
  ),wrong as (
   select c.seat,o.title from chosen c cross join lateral (
    select s.title from nodes s where s.title_key not in (c.title_key,c.before_key) and s.head<>c.before_tail and left(s.base,1)<>right(c.before_base,1)
    order by -ln(random()+1e-12)/(4-s.level) limit 3) o
  ),options as (
   select seat,jsonb_agg(title order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,title,true answer,random() shuffle from chosen union all select seat,title,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(jsonb_build_object(
    't',c.title,'a',c.artist,'say',nullif(c.say,''),'opts',o.opts,'key',o.key,
    'from',jsonb_build_object('t',c.before_title,'a',c.before_artist,'b',c.before_base)))) order by c.seat)
   into picked from chosen c join options o using(seat) where jsonb_array_length(o.opts)>=2;

 elsif game='find' then
  with songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,f.tags,f.maybe_tags,f.level,length(p.title_key) len,
    case when m.status<>'partial' then f.cat_line else '' end say
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),tagged as (
   select songs.*,tag,row_number() over(partition by tag order by -ln(random()+1e-12)/(4-level)) turn from songs cross join unnest(tags) tag
  ),once as (select distinct on (title_key) * from tagged order by title_key,turn,random()
  ),chosen as materialized(
   select o.*,(row_number() over(order by o.level,random()))::int seat from (select * from once order by turn,random() limit 10) o
  ),wrong as (
   select c.seat,o.title from chosen c cross join lateral (
    select s.title from songs s where s.title_key<>c.title_key and not c.tag=any(s.tags||s.maybe_tags)
    order by abs(s.len-c.len)>2,-ln(random()+1e-12)/(4-s.level) limit 3) o
  ),options as (
   select seat,jsonb_agg(title order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,title,true answer,random() shuffle from chosen union all select seat,title,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(jsonb_build_object(
    't',c.title,'a',c.artist,'say',nullif(c.say,''),'tag',c.tag,'opts',o.opts,'key',o.key))) order by c.seat)
   into picked from chosen c join options o using(seat) where jsonb_array_length(o.opts)>=2;

 elsif game='work' then
  with songs as materialized(
   select distinct on (f.work_name) p.title_key,p.artist_key,p.title,p.artist,f.work_kind,f.work_name,f.work_use,f.level,m.vibes,m.genres,p.title_key ~ '^[ -~]+$' latin,
    case when m.status<>'partial' then f.cat_line else '' end say
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key and f.work_name<>''
   where target='' or p.streamer_id=target
   order by f.work_name,random()
  ),works as materialized(
   select distinct on (f.work_name) f.work_name,f.work_kind,m.vibes,m.genres,f.title_key ~ '^[ -~]+$' latin from papa_catalog_game_facts f join papa_catalog_moods m using(variant_id) where f.work_name<>'' order by f.work_name,f.level
  ),chosen as materialized(
   -- 一首歌可能出自好幾部作品（work_also；別的歌手唱的版本也算），那些都是對的，不能拿來當錯的選項。
   select s.*,(row_number() over(order by s.level,random()))::int seat,
    array(select distinct a from papa_catalog_game_facts z cross join lateral unnest(z.work_also||z.work_name) a where z.title_key=s.title_key and a<>'') alsos
   from (select * from songs order by -ln(random()+1e-12)/(4-level) limit 10) s
  ),wrong as (
   select c.seat,o.work_name from chosen c cross join lateral (
    -- 同一種作品、都是古風或都不是、都是英文歌或都不是，再看氣氛曲風像不像；第一集第二集這種名字包在一起的不要。
    select w.work_name from works w where not exists(select 1 from unnest(c.alsos) a where strpos(a,w.work_name)>0 or strpos(w.work_name,a)>0)
    order by (w.work_kind=c.work_kind)::int*3+(w.latin=c.latin)::int*3+(('古風'=any(w.vibes))=('古風'=any(c.vibes)))::int*3+(w.vibes&&array_remove(array_remove(c.vibes,'影視'),'經典'))::int+(w.genres&&c.genres)::int+random()*1.5 desc
    limit case when c.seat>3 then 5 else 3 end) o
  ),options as (
   select seat,jsonb_agg('《'||work_name||'》' order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,work_name,true answer,random() shuffle from chosen union all select seat,work_name,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(jsonb_build_object(
    't',c.title,'a',c.artist,'say',nullif(c.say,''),'work',jsonb_build_object('n',c.work_name,'k',c.work_kind,'u',c.work_use),'opts',o.opts,'key',o.key))) order by c.seat)
   into picked from chosen c join options o using(seat) where jsonb_array_length(o.opts)>=2;

 elsif game='year' then
  -- 四首選最早的那首。其他三首晚 5～11 年（前三題）、3～7 年（中間）、2～5 年（最後三題），越後面越接近。
  with songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,f.year,f.level,
    case when m.status<>'partial' then f.cat_line else '' end say
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key and f.year is not null
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),firsts as materialized(
   select s.*,(row_number() over(order by s.level,random()))::int seat from (
    select songs.* from songs cross join lateral (select count(*) n from songs o where o.year>=songs.year+2) later
    where later.n>0 order by later.n>=3 desc,-ln(random()+1e-12)/(4-level) limit 10) s
  ),gaps as (select firsts.*,case when seat<=3 then 5 when seat<=7 then 3 else 2 end gap,case when seat<=3 then 11 when seat<=7 then 7 else 5 end most from firsts
  ),laters as materialized(
   select g.seat,s.title_key,s.artist_key,s.title,s.artist,s.year from gaps g cross join lateral (
    select * from songs o where o.year>=g.year+2 and strpos(o.title_key,g.title_key)=0 and strpos(g.title_key,o.title_key)=0
    order by o.year<g.year+g.gap,o.year>g.year+g.most,-ln(random()+1e-12)/(4-o.level) limit 3) s
  ),options as (
   select seat,jsonb_agg(title order by shuffle) opts,jsonb_agg(artist order by shuffle) singers,jsonb_agg(year order by shuffle) years,
    jsonb_agg(jsonb_build_object('tk',title_key,'ak',artist_key) order by shuffle) songs,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,title_key,artist_key,title,artist,year,true answer,random() shuffle from firsts union all select seat,title_key,artist_key,title,artist,year,false,random() from laters) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',f.title_key,'ak',f.artist_key,
    'o',o.songs->case when o.key=0 then 1 else 0 end,   -- 只給還沒更新的舊頁面用（它只認得前兩個選項的年份）
    'x',jsonb_strip_nulls(jsonb_build_object('t',f.title,'a',f.artist,'say',nullif(f.say,''),'key',o.key,'opts',o.opts,'by',o.singers,'yrs',o.years))) order by f.seat)
   into picked from firsts f join options o using(seat) where jsonb_array_length(o.opts)>=2;
 end if;
 return picked;
end $$;

revoke all on function public.papa_game_masks(text,text[]),public.papa_game_tells_title(text,text),public.papa_game_fact_fix(uuid,jsonb,text,text[],uuid),
 public.papa_game_fact_undo(bigint),public.papa_game_fact_todo(),public.papa_game_pick(public.papa_game_song[],text,text) from public,anon,authenticated;
grant execute on function public.papa_game_masks(text,text[]),public.papa_game_tells_title(text,text),public.papa_game_fact_fix(uuid,jsonb,text,text[],uuid),
 public.papa_game_fact_undo(bigint),public.papa_game_fact_todo(),public.papa_game_pick(public.papa_game_song[],text,text) to service_role;
