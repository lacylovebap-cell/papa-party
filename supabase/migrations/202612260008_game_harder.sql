-- 12.26-GAME.6 小遊戲變難（怕怕 2026-12-26：看字就能答、大家都滿分的都要改難）。
--  打翻字卡：混進無關的字，前三題 3 個、中間 5 個、最後三題 7 個。
--  貓掌遮字：第 4 題起多遮 1 個字、第 8 題起多遮 2 個；一樣混進無關的字（4、5、6 個）。
--  emoji 猜歌：選項挑 emoji 或字很像的歌；第 4 題起 6 選 1。
--  哪部戲的歌：選項挑同一種作品、同一種曲風；第 4 題起 6 選 1。
--  誰最早（原本的誰比較早）：兩首改成四首選最早的，越後面年份越接近（前三題差 5 年以上，最後三題差 2～5 年）。
-- 意象猜歌、阿碧說、偷藏了沒、歌歌找主人沒動。歌名接龍、歌名找東西從選單拿掉，出題的程式留著（還開著舊頁面的人玩到一半不會壞）。
-- 舊的頁面照樣能玩這些題目：字多了、選項多了都是同一種畫面；誰最早多給一首（o）是給還沒更新的舊頁面用的。
-- 回滾：ops/game-harder-rollback-20261226.sql

-- 這些字卡拼不拼得出這個歌名（同一個字要用幾次，就要有幾張）。
create function public.papa_game_can_spell(tiles text,word text) returns boolean
language sql immutable set search_path=public as $$
 select translate(word,tiles,'')='' and not exists(select 1 from regexp_split_to_table(word,'') c group by c having count(*)>length(tiles)-length(replace(tiles,c,'')))
$$;

-- 貓掌多遮幾個字：原本遮的照舊，再隨機多遮 more 個；五個字以上至少留兩個字，短的至少留一個。
create function public.papa_game_hide_more(word text,mk text,more int) returns text
language sql volatile set search_path=public as $$
 select string_agg(i::text,'' order by i) from (
  select i from generate_series(0,length(word)-1) i order by strpos(mk,i::text)=0,random()
  limit greatest(length(mk),least(length(mk)+more,length(word)-case when length(word)>=5 then 2 else 1 end))) x
$$;

-- 挑幾個無關的字：從所有歌名用過的字（chars，counts＝用過幾次）裡抽，先抽常見的（5 次以上），才會猶豫；歌名本來就有的字不要。
-- 加進去以後如果能排出另一首一樣長的歌名，就換一個字，免得排對了還算錯。
create function public.papa_game_spare_chars(bases text[],chars text[],counts int[],base text,many int) returns text[]
language plpgsql volatile set search_path=public as $$
declare spare text[]='{}';same text[];c text;
begin
 select coalesce(array_agg(b),'{}') into same from unnest(bases) b where b<>base and length(b)=length(base);
 for c in select ch from unnest(chars,counts) x(ch,n) where strpos(base,ch)=0 order by n>=5 desc,-ln(random()+1e-12)/power(n,0.7) limit 60 loop
  exit when cardinality(spare)>=many;
  if not exists(select 1 from unnest(same) o where papa_game_can_spell(base||array_to_string(spare,'')||c,o)) then spare=spare||c;end if;
 end loop;
 return spare;
end $$;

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
      -- 同樣的字換個順序也是一首歌（聽說你／聽你說）就不拿來排字卡，免得排對了還算錯。
      when 'cards' then not exists(select 1 from unnest(bases) o where o<>ready.base and length(o)=length(ready.base) and papa_game_can_spell(ready.base,o)) else true end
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
   select s.*,(row_number() over(order by s.level,random()))::int seat from (select * from songs order by -ln(random()+1e-12)/(4-level) limit 10) s
  ),wrong as (
   select c.seat,o.work_name from chosen c cross join lateral (
    -- 同一種作品、都是古風或都不是、都是英文歌或都不是，再看氣氛曲風像不像；第一集第二集這種名字包在一起的不要。
    select w.work_name from works w where strpos(w.work_name,c.work_name)=0 and strpos(c.work_name,w.work_name)=0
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

revoke all on function public.papa_game_can_spell(text,text),public.papa_game_hide_more(text,text,int),public.papa_game_spare_chars(text[],text[],int[],text,int),public.papa_game_pick(public.papa_game_song[],text,text) from public,anon,authenticated;
grant execute on function public.papa_game_pick(public.papa_game_song[],text,text) to service_role;
