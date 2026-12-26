-- 回滾 202612260008_game_harder.sql：出題回到變難以前。前端要一起退回（誰最早變回兩首，新畫面的字會對不上）。
create or replace function public.papa_game_pick(pool public.papa_game_song[],game text,target text) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare picked jsonb;
begin
 if game in ('image','emoji','cat','mask','cards') then
  with songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,p.variant_id,m.tempo,m.moods,
    m.images||coalesce(f.clues,'{}') words,btrim(regexp_replace(normalize(p.title,NFKC),'[(\[【].*$','')) base,
    coalesce(f.level,2) level,coalesce(f.decoys,'{}') decoys,
    case when f.title_key=p.title_key then f.emoji else '' end emoji,
    case when f.title_key=p.title_key and m.status<>'partial' then f.cat_line else '' end say,
    case when f.title_key=p.title_key then f.hint else '' end hint,
    case when f.title_key=p.title_key then f.masks else '{}' end masks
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
      when 'cards' then not exists(select 1 from songs o where o.title_key<>ready.title_key and length(o.base)=length(ready.base)
       and translate(o.base,ready.base,'')='' and translate(ready.base,o.base,'')='') else true end
     order by luck limit 10) r
  ),wrong as (
   select c.seat,o.title from chosen c cross join lateral (
    select s.title from songs s
    where game in ('image','emoji','cat') and s.title_key<>c.title_key
     and strpos(s.title_key,c.title_key)=0 and strpos(c.title_key,s.title_key)=0 and (s.emoji='' or s.emoji<>c.emoji)
    order by (s.words&&c.words),case when s.variant_id=any(c.decoys) then 0 when s.tempo=c.tempo then 1 else 2 end,random() limit 3) o
  ),options as (
   select seat,jsonb_agg(title order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,title,true answer,random() shuffle from chosen union all select seat,title,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(
    jsonb_build_object('t',c.title,'a',c.artist,'say',nullif(c.say,''))||case game
     when 'image' then jsonb_build_object('img',to_jsonb(c.clues[1:4]),'tempo',c.tempo,'moods',coalesce((select jsonb_agg(e.key order by e.value desc,e.key)
       from jsonb_each_text(c.moods) e where e.value ~ '^[0-9]+$' and e.value::int>=3),'[]'::jsonb))
     when 'emoji' then jsonb_build_object('em',c.emoji)
     when 'cat' then jsonb_build_object('hint',nullif(c.hint,''))
     when 'mask' then jsonb_build_object('b',c.base,'mk',c.masks[1+floor(random()*cardinality(c.masks))::int])
     else jsonb_build_object('b',c.base) end
    ||case when game in ('image','emoji','cat') then jsonb_build_object('opts',o.opts,'key',o.key) else '{}'::jsonb end)) order by c.seat)
   into picked from chosen c join options o using(seat) where game in ('mask','cards') or jsonb_array_length(o.opts)>=2;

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
   select distinct on (f.work_name) p.title_key,p.artist_key,p.title,p.artist,f.work_kind,f.work_name,f.work_use,f.level,
    case when m.status<>'partial' then f.cat_line else '' end say
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key and f.work_name<>''
   where target='' or p.streamer_id=target
   order by f.work_name,random()
  ),works as materialized(select distinct work_name,work_kind from papa_catalog_game_facts where work_name<>''
  ),chosen as materialized(
   select s.*,(row_number() over(order by s.level,random()))::int seat from (select * from songs order by -ln(random()+1e-12)/(4-level) limit 10) s
  ),wrong as (
   select c.seat,o.work_name from chosen c cross join lateral (
    select w.work_name from works w where w.work_name<>c.work_name order by w.work_kind<>c.work_kind,random() limit 3) o
  ),options as (
   select seat,jsonb_agg('《'||work_name||'》' order by shuffle) opts,array_position(array_agg(answer order by shuffle),true)-1 key
   from (select seat,work_name,true answer,random() shuffle from chosen union all select seat,work_name,false,random() from wrong) x group by seat
  )
  select jsonb_agg(jsonb_build_object('tk',c.title_key,'ak',c.artist_key,'x',jsonb_strip_nulls(jsonb_build_object(
    't',c.title,'a',c.artist,'say',nullif(c.say,''),'work',jsonb_build_object('n',c.work_name,'k',c.work_kind,'u',c.work_use),'opts',o.opts,'key',o.key))) order by c.seat)
   into picked from chosen c join options o using(seat) where jsonb_array_length(o.opts)>=2;

 elsif game='year' then
  -- 兩首至少差三年；答案是比較早的那首，另一首也帶「誰會唱」。
  with songs as materialized(
   select distinct on (p.title_key) p.title_key,p.artist_key,p.title,p.artist,f.year,f.level,
    case when m.status<>'partial' then f.cat_line else '' end say
   from unnest(pool) p join papa_catalog_moods m on m.variant_id=p.variant_id and m.caution=''
   join papa_catalog_game_facts f on f.variant_id=p.variant_id and f.title_key=p.title_key and f.year is not null
   where target='' or p.streamer_id=target
   order by p.title_key,random()
  ),firsts as materialized(
   select s.*,(row_number() over(order by s.level,random()))::int seat from (select * from songs order by -ln(random()+1e-12)/(4-level) limit 10) s
  ),pairs as materialized(
   select f.seat,case when f.year<s.year then to_jsonb(f) else to_jsonb(s) end a,case when f.year<s.year then to_jsonb(s) else to_jsonb(f) end b,random()<0.5 flip
   from firsts f cross join lateral (
    select * from songs s where abs(s.year-f.year)>=3 and strpos(s.title_key,f.title_key)=0 and strpos(f.title_key,s.title_key)=0
    order by -ln(random()+1e-12)/(4-s.level) limit 1) s
  )
  select jsonb_agg(jsonb_build_object('tk',a->>'title_key','ak',a->>'artist_key','o',jsonb_build_object('tk',b->>'title_key','ak',b->>'artist_key'),
    'x',jsonb_strip_nulls(jsonb_build_object('t',a->>'title','a',a->>'artist','say',nullif(a->>'say',''),'key',flip::int,
     'opts',case when flip then jsonb_build_array(b->'title',a->'title') else jsonb_build_array(a->'title',b->'title') end,
     'by',case when flip then jsonb_build_array(b->'artist',a->'artist') else jsonb_build_array(a->'artist',b->'artist') end,
     'yrs',case when flip then jsonb_build_array(b->'year',a->'year') else jsonb_build_array(a->'year',b->'year') end))) order by seat)
   into picked from pairs;
 end if;
 return picked;
end $$;
drop function if exists public.papa_game_spare_chars(text[],text[],int[],text,int);
drop function if exists public.papa_game_can_spell(text,text);
drop function if exists public.papa_game_hide_more(text,text,int);
