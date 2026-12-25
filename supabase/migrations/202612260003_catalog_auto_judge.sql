-- 共同曲庫自動整理（12.26-CAT.1）：主播加歌或改歌的當下就決定接到哪裡，不用總裁一筆一筆審。
--  same    曲庫已經有 → 接上
--  version 同一位歌手的別的版本、cover 主播寫了原唱是誰的翻唱 → 放在同一首底下
--  fix     主播把自己這首的錯字改好 → 曲庫跟著改
--  new     曲庫沒有、或只是歌名一樣但歌手不同 → 直接加進曲庫，自己一首
--  skip    沒有歌名或歌手的；off 總裁從曲庫拿掉過的 → 不放進曲庫（主播歌本照樣能用）
--  wait    歌手可能是藝名或打錯字、歌名只差一個字等看不準的 → 排給 AI；AI 也不確定就先當成不同的歌
-- AI 接在現有的「新歌自動分析」上：同一個排程、同一把 Gemini 免費金鑰、額度用完就停到隔天，不會改用付費。
-- 只寫曲庫的資料，不動主播歌本上的字；不改 papa_v2_revision，不會讓大家的畫面重新讀資料。
-- 回滾：ops/catalog-auto-judge-rollback-20261226.sql

alter table papa_catalog_variants add column if not exists origin text not null default '';
create index if not exists papa_catalog_variant_artist_key on papa_catalog_variants(papa_catalog_normalize(artist)) where active;
create index if not exists papa_catalog_variant_off_key on papa_catalog_variants(papa_catalog_normalize(title)) where not active;
create index if not exists papa_catalog_candidate_auto on papa_catalog_candidates(reviewed_at desc,id desc) where reviewed_by like 'auto:%';

-- 看不準、等 AI 的歌。ask 是要拿去問的內容（歌名、歌手、版本、可能是同一首的有哪些）。
create table if not exists papa_catalog_ai_jobs(
 candidate_id uuid primary key references papa_catalog_candidates(id) on delete cascade,
 ask jsonb not null default '{}'::jsonb,attempts int not null default 0,claimed_at timestamptz,last_error text not null default '',created_at timestamptz not null default now()
);
alter table papa_catalog_ai_jobs enable row level security;
revoke all on papa_catalog_ai_jobs from anon,authenticated;

-- ── 看懂主播填的東西 ──
-- 版本的寫法統一：原版／翻唱／DJ／現場／改編，其他照原字比（可愛版＝可愛）
create or replace function papa_catalog_version_key(label text,kind text default '') returns text language sql immutable set search_path=public as $$
 select case
  when t in ('','original','原版','原唱','原唱版','正版','其他','無') then 'original'
  when t ~ '翻唱|cover' then 'cover' when t ~ 'dj' then 'dj' when t ~ 'live|現場|现场' then 'live' when t ~ 'remix|改編|改编|adapt' then 'remix'
  else 'x:'||regexp_replace(papa_catalog_normalize(t),'(版本|版|version|ver)$','') end
 from (select regexp_replace(lower(coalesce(nullif(trim(label),''),kind,'')),'[[:space:]_-]','','g') t) s;
$$;
-- 歌手拆開、別名和錯字換成正式名稱，順序不同也算一樣（周杰倫/費玉清＝費玉清、周杰倫）
create or replace function papa_catalog_artist_set(value text) returns text[] language sql stable set search_path=public as $$
 select coalesce(array_agg(distinct coalesce(papa_catalog_normalize(a.canonical),x.k)),'{}')
 from (select papa_catalog_normalize(p) k from regexp_split_to_table(coalesce(value,''),'[／/、,，&＆+＋]|[[:space:]]+(?:feat|ft)\.?[[:space:]]+','i') p) x
 left join papa_catalog_artist_aliases a on papa_catalog_normalize(a.alias)=x.k where x.k<>'';
$$;
-- 只差一個字（多一個、少一個、換一個）；不到 3 個字的不比，免得「秘密」「祕密花園」這種亂猜
create or replace function papa_catalog_one_char_apart(a text,b text) returns boolean language sql immutable set search_path=public as $$
 select length(a)>=3 and length(b)>=3 and a<>b and case
  when length(a)=length(b) then (select count(*)=1 from generate_series(1,length(a)) i where substr(a,i,1)<>substr(b,i,1))
  when length(a)=length(b)+1 then exists(select 1 from generate_series(1,length(a)) i where left(a,i-1)||substr(a,i+1)=b)
  when length(b)=length(a)+1 then exists(select 1 from generate_series(1,length(b)) i where left(b,i-1)||substr(b,i+1)=a)
  else false end;
$$;
-- 語言、演唱類型換成曲庫選單裡的名稱；看不懂或「其他」就回空白
create or replace function papa_catalog_language_name(value text) returns text language sql stable set search_path=public as $$
 select coalesce((select name from papa_catalog_languages where active and id<>'other' and name=case trim(coalesce(value,'')) when '國語' then '華語' when '中文' then '華語' when '英文' then '英語' when '日文' then '日語' when '韓文' then '韓語' when '廣東話' then '粵語' when '閩南語' then '台語' else trim(coalesce(value,'')) end),'');
$$;
create or replace function papa_catalog_performer_name(value text) returns text language sql stable set search_path=public as $$
 select coalesce((select name from papa_catalog_performer_types where active and id<>'other' and name=case trim(coalesce(value,'')) when '團體' then '團體／樂團' when '樂團' then '團體／樂團' when '合唱團' then '團體／樂團' when '男' then '男歌手' when '女' then '女歌手' else trim(coalesce(value,'')) end),'');
$$;
-- 這位歌手在曲庫裡大多是哪一類（男歌手／女歌手／團體…）
create or replace function papa_catalog_performer_of(artist_text text) returns text language sql stable set search_path=public as $$
 select coalesce((select n from (select papa_catalog_performer_name(coalesce(p.name,v.performer_type_text)) n from papa_catalog_variants v left join papa_catalog_performer_types p on p.id=v.performer_type_id
  where v.active and papa_catalog_normalize(v.artist)=papa_catalog_normalize(coalesce(artist_text,''))) x where n<>'' group by n order by count(*) desc,n limit 1),'');
$$;
-- 有人（不是系統）動過這個版本：總裁改過、選過，就不自動收掉、不自動改字
create or replace function papa_catalog_human_touched(chosen uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from papa_catalog_audit a where a.variant_id=chosen and a.actor_id<>'system');
$$;
-- 跟這首可能是同一首的：同歌名的，加上同歌手、歌名只差一個字的；最多 5 首
create or replace function papa_catalog_look_alikes(title_text text,artist_text text) returns setof papa_catalog_variants language sql stable security definer set search_path=public as $$
 select v.* from papa_catalog_variants v join papa_catalog_families f on f.id=v.family_id and f.active
 where v.active and (papa_catalog_normalize(v.title)=papa_catalog_normalize(title_text)
  or papa_catalog_normalize(artist_text)<>'' and papa_catalog_normalize(v.artist)=papa_catalog_normalize(artist_text) and papa_catalog_one_char_apart(papa_catalog_normalize(v.title),papa_catalog_normalize(title_text)))
 order by (papa_catalog_normalize(v.title)=papa_catalog_normalize(title_text)) desc,v.created_at limit 5;
$$;

-- ── 系統自己建、後來沒人用的版本就收掉（停用，不是刪除）──
-- 例如主播打錯字又改回來。有人動過、有共同歌詞、還有主播在用的都不收。
create or replace function papa_catalog_tidy_variant(chosen uuid) returns boolean language plpgsql security definer set search_path=public as $$
begin
 update papa_catalog_variants v set active=false,updated_at=clock_timestamp() where v.id=chosen and v.active and v.origin='auto' and not papa_catalog_human_touched(v.id)
  and not exists(select 1 from papa_catalog_song_links l join papa_v2_entities e on e.kind='songs' and e.id=l.song_id where l.variant_id=v.id)
  and not exists(select 1 from papa_catalog_lyric_revisions r where r.variant_id=v.id and r.active);
 if not found then return false;end if;
 update papa_catalog_families f set active=false,updated_at=clock_timestamp() where f.id=(select family_id from papa_catalog_variants where id=chosen)
  and f.active and not exists(select 1 from papa_catalog_variants v where v.family_id=f.id and v.active);
 return true;
end $$;
create or replace function papa_catalog_link_moved() returns trigger language plpgsql security definer set search_path=public as $$
begin
 begin perform papa_catalog_tidy_variant(old.variant_id);exception when others then null;end;
 return null;
end $$;
drop trigger if exists papa_catalog_link_moved_t on papa_catalog_song_links;
create trigger papa_catalog_link_moved_t after update of variant_id on papa_catalog_song_links for each row when (old.variant_id is distinct from new.variant_id) execute function papa_catalog_link_moved();
drop trigger if exists papa_catalog_link_gone_t on papa_catalog_song_links;
create trigger papa_catalog_link_gone_t after delete on papa_catalog_song_links for each row execute function papa_catalog_link_moved();

-- ── 判斷 ──
-- 同歌名不代表同一首（梁靜茹和棉子的《勇氣》是兩首歌）：歌手不同就分開放，不猜是不是翻唱；主播自己寫了原唱是誰，才放到原唱底下。
-- AI 只看「是不是同一位歌手的同一首，只是寫法不同」。answer 是 AI 的答案：{"work":"same|different|unsure","variantId":"哪一首","right":"new|old","labelSinger":"","performer":""}
create or replace function papa_catalog_auto_judge(chosen uuid,answer jsonb default null) returns text
language plpgsql security definer set search_path=public as $$
declare
 c papa_catalog_candidates;hit papa_catalog_variants;song jsonb;m text[];peers uuid[];
 title_value text;artist_value text;label text;language_value text;performer text;key text;vkey text;
 singers text[];typed text[];singer text;linked uuid;target uuid;family uuid;rule text;person boolean=false;known boolean;options jsonb;
 letters constant text='[A-Za-zÀ-ɏḀ-ỿ0-9㐀-鿿豈-﫿ㄅ-ㄯぁ-んァ-ヶ가-힣ก-๛Ѐ-ӿ]';
begin
 perform pg_advisory_xact_lock(hashtext('papa_catalog_judge'));
 select * into c from papa_catalog_candidates where id=chosen for update;
 if not found then return null;end if;
 select data into song from papa_v2_entities where kind='songs' and id=c.song_id and data->>'streamer_id'=c.streamer_id;
 -- 已經決定過、或歌剛剛又改了（改的那次會自己再判斷）→ 這次不用做
 if c.status<>'pending' or song is not null and papa_catalog_source_hash(song)<>c.source_hash then delete from papa_catalog_ai_jobs where candidate_id=c.id;return null;end if;
 select l.variant_id into linked from papa_catalog_song_links l where l.streamer_id=c.streamer_id and l.song_id=c.song_id;
 title_value=trim(coalesce(c.edited_metadata->>'title',c.title));artist_value=trim(coalesce(c.edited_metadata->>'artist',c.artist));label=trim(coalesce(c.edited_metadata->>'versionLabel',c.version_label,''));
 language_value=papa_catalog_language_name(coalesce(c.edited_metadata->>'language',c.language_text));
 performer=papa_catalog_performer_name(coalesce(c.edited_metadata->>'performerType',c.performer_type_text));

 -- 歌已經刪掉、只打符號、測試用的：不進曲庫
 if song is null or title_value !~ letters or artist_value !~ letters or papa_catalog_normalize(title_value) ~ '^(測試|test|測試歌曲)[0-9]*$' then rule='skip';end if;

 if rule is null then
  typed=papa_catalog_artist_set(artist_value);
  -- 歌名後面括號寫的就是歌手（勇氣(棉子)）→ 去掉
  m=regexp_match(title_value,'^(.+?)[[:space:]]*[（(【〈<\[]([^()（）【】〈〉<>\[\]]+)[）)】〉>\]]$');
  if m is not null and papa_catalog_artist_set(m[2])<@typed and papa_catalog_artist_set(m[2])<>'{}' then title_value=trim(m[1]);end if;
  -- 版本寫在歌名裡（毒藥DJ版、尊嘟假嘟(可愛版)）：曲庫有這首才拆開
  if label='' then
   m=regexp_match(title_value,'^(.+?)[[:space:]]*[（(【〈<\[]([^()（）【】〈〉<>\[\]]{1,12}(?:版|remix|live|dj|cover|翻唱|原唱|現場))[）)】〉>\]]$','i');
   if m is null then m=regexp_match(title_value,'^(.{2,}?)[[:space:]]*((?:dj|remix|live|現場|翻唱)[^()（）[:space:]]{0,4})$','i');end if;
   if m is not null and exists(select 1 from papa_catalog_variants v where v.active and papa_catalog_normalize(v.title)=papa_catalog_normalize(m[1])) then title_value=trim(m[1]);label=trim(m[2]);end if;
  end if;
  -- 版本填的是人名（張碧晨、張碧晨版、張碧晨翻唱）→ 是她翻唱的
  if label<>'' and (papa_catalog_version_key(label) like 'x:%' or papa_catalog_version_key(label)='cover') then
   singer=regexp_replace(label,'(翻唱版|翻唱|cover|的?版本|版)$','','i');
   if singer='' then singer=null;
   elsif answer->>'labelSinger' is not null and trim(answer->>'labelSinger')<>'' then singer=trim(answer->>'labelSinger');
   else
    select v.artist into singer from papa_catalog_variants v where v.active and papa_catalog_normalize(v.artist)=papa_catalog_normalize(singer) and papa_catalog_normalize(singer)<>'' limit 1;
    -- 曲庫沒這位歌手，字面也看不出是版本名稱 → 可能是人名，問 AI
    if not found then singer=null;person=label !~* '(版|翻唱|cover|ver|mix|acoustic|unplugged|demo|remaster|唱|伴奏|男生|女生|男聲|女聲|鋼琴|吉他|國語|華語|粵語|台語|中文|英文|日文|韓文|純音樂|改)' and length(label) between 2 and 12;end if;
   end if;
   if singer is not null then label='翻唱';if papa_catalog_artist_set(singer)<>typed then artist_value=singer;performer='';end if;end if;
  end if;
  key=papa_catalog_normalize(title_value);vkey=papa_catalog_version_key(label);singers=papa_catalog_artist_set(artist_value);
  select array_agg(v.id) into peers from papa_catalog_variants v join papa_catalog_families f on f.id=v.family_id and f.active where v.active and papa_catalog_normalize(v.title)=key;
  if peers is null then person=false;end if;

  -- 同歌名、同一位歌手（或一起唱的只寫了其中幾位），版本也對得上 → 就是這首。原本接著的優先。
  if peers is not null and not (person and answer is null) then
   select v.* into hit from papa_catalog_variants v cross join lateral (select papa_catalog_artist_set(v.artist) s,papa_catalog_version_key(v.version_label,v.version_kind) k) x
    where v.id=any(peers) and (x.s=singers or x.s<>'{}' and singers<>'{}' and (x.s@>singers or x.s<@singers)) and (x.k=vkey or x.k in ('original','cover') and vkey in ('original','cover'))
    order by (v.id=linked) desc nulls last,(x.s=singers) desc,(x.k=vkey) desc,(papa_catalog_language_name(v.language_text)=language_value) desc,(select count(*) from papa_catalog_song_links l where l.variant_id=v.id) desc,v.created_at limit 1;
   if found then target=hit.id;family=hit.family_id;rule='same';end if;
  end if;
  -- 以前有人打過一模一樣的字，已經決定過接到哪一首（包含總裁合併、改過的）→ 照舊
  if rule is null and answer is null then
   select v.* into hit from papa_catalog_candidates p join papa_catalog_song_links l on l.streamer_id=p.streamer_id and l.song_id=p.song_id and l.source_hash=p.source_hash
    join papa_catalog_variants v on v.id=l.variant_id and v.active join papa_catalog_families f on f.id=v.family_id and f.active
    where p.title_key=c.title_key and p.artist_key=c.artist_key and p.status='approved' and p.id<>c.id and papa_catalog_version_key(p.version_label)=papa_catalog_version_key(c.version_label)
    group by v.id order by count(*) desc,v.id limit 1;
   if found then target=hit.id;family=hit.family_id;rule='same';end if;
  end if;
  -- 同一位歌手、別的版本，或原本填的歌手對得上、版本是別人翻唱 → 同一首底下多一個版本
  if rule is null and peers is not null and not (person and answer is null) then
   select v.family_id,case when x.s@>singers or x.s<@singers then 'version' else 'cover' end into family,rule
    from papa_catalog_variants v cross join lateral (select papa_catalog_artist_set(v.artist) s) x
    where v.id=any(peers) and x.s<>'{}' and (singers<>'{}' and (x.s@>singers or x.s<@singers) or typed<>'{}' and (x.s@>typed or x.s<@typed)) order by (x.s=typed) desc,(x.s=singers) desc,v.created_at limit 1;
  end if;
  -- 主播加歌時自己選了「同一首，我的版本不同」
  if rule is null and c.preferred_family is not null and exists(select 1 from papa_catalog_families where id=c.preferred_family and active) then
   family=c.preferred_family;rule=case when vkey in ('original','cover') then 'cover' else 'version' end;
  end if;
  -- 主播把自己這首的錯字改好（曲庫那筆只有這位主播在用、總裁沒動過）→ 曲庫跟著改，不多出一首
  if rule is null and linked is not null and not papa_catalog_human_touched(linked)
   and not exists(select 1 from papa_catalog_song_links l join papa_v2_entities e on e.kind='songs' and e.id=l.song_id where l.variant_id=linked and l.song_id<>c.song_id) then
   select v.* into hit from papa_catalog_variants v where v.id=linked and v.active and (papa_catalog_one_char_apart(papa_catalog_normalize(v.title),key) and papa_catalog_artist_set(v.artist)=singers
    or papa_catalog_normalize(v.title)=key and papa_catalog_one_char_apart(papa_catalog_normalize(v.artist),papa_catalog_normalize(artist_value)));
   if found then
    update papa_catalog_variants set title=title_value,artist=artist_value,updated_at=clock_timestamp() where id=linked;
    update papa_catalog_families f set title=title_value,updated_at=clock_timestamp() where f.id=hit.family_id and (select count(*) from papa_catalog_variants v where v.family_id=f.id and v.active)=1;
    insert into papa_catalog_audit(actor_id,action,candidate_ids,family_id,variant_id,details) values('system','update_variant',array[c.id],hit.family_id,linked,
     jsonb_build_object('auto','fix','title',title_value,'before',jsonb_build_object('title',hit.title,'artist',hit.artist),'after',jsonb_build_object('title',title_value,'artist',artist_value)));
    target=linked;family=hit.family_id;rule='fix';
   end if;
  end if;

  -- 剩下看不準的才問 AI，答完再回來這裡：歌手的名字曲庫沒見過（可能是藝名、英文名、打錯字）、同一位歌手歌名只差一個字、版本欄像人名。
  -- 歌手在曲庫有別的歌、名字也一樣寫 → 就是另一位歌手，不用問
  if rule is null then
   known=exists(select 1 from papa_catalog_variants v where v.active and papa_catalog_normalize(v.artist)=papa_catalog_normalize(artist_value) and papa_catalog_normalize(v.title)<>key);
   select jsonb_agg(v.id) into options from papa_catalog_look_alikes(title_value,artist_value) v where person or not known or papa_catalog_normalize(v.artist)=papa_catalog_normalize(artist_value);
   if options is not null and answer is null then
    insert into papa_catalog_ai_jobs(candidate_id,ask) values(c.id,jsonb_build_object('title',title_value,'artist',artist_value,'version',label,'language',language_value,'options',options))
     on conflict(candidate_id) do update set ask=excluded.ask,attempts=0,claimed_at=null,last_error='',created_at=now();
    return 'wait';
   end if;
   if options is not null and answer->>'work'='same' then
    select v.* into hit from papa_catalog_variants v where v.active and v.id::text=answer->>'variantId' and options ? v.id::text;
    if found then
     -- 同一位歌手，只是歌名或人名寫法不同 → 用曲庫的寫法
     family=hit.family_id;artist_value=hit.artist;singers=papa_catalog_artist_set(hit.artist);
     select v.id into target from papa_catalog_variants v where v.family_id=family and v.active and papa_catalog_artist_set(v.artist)=singers
      and (papa_catalog_version_key(v.version_label,v.version_kind)=vkey or papa_catalog_version_key(v.version_label,v.version_kind) in ('original','cover') and vkey in ('original','cover')) order by (v.id=hit.id) desc,v.created_at limit 1;
     rule=case when target is not null then 'same' else 'version' end;
    end if;
   end if;
  end if;
  if rule is null then rule='new';end if;
  -- 總裁停用過的同一首，不會自己跑回來
  if target is null and exists(select 1 from papa_catalog_variants v where not v.active and papa_catalog_normalize(v.title)=key and papa_catalog_artist_set(v.artist)=singers
   and papa_catalog_version_key(v.version_label,v.version_kind)=vkey and (v.origin<>'auto' or papa_catalog_human_touched(v.id))) then rule='off';end if;
 end if;

 delete from papa_catalog_ai_jobs where candidate_id=c.id;
 if rule in ('skip','off') then
  delete from papa_catalog_song_links where streamer_id=c.streamer_id and song_id=c.song_id;
  update papa_catalog_candidates set status='removed',reviewed_by='auto:'||case when song is null then 'gone' else rule end,reviewed_at=now(),review_group=null,updated_at=now() where id=c.id;
  return rule;
 end if;

 if target is null then
  if family is null then insert into papa_catalog_families(title) values(left(title_value,300)) returning id into family;
  else
   -- 同一首的別的版本：歌名照曲庫的；語言多半一樣（主播常留預設的華語），除非版本就寫著別的語言
   select f.title into title_value from papa_catalog_families f where f.id=family;
   if label !~ '國語|華語|中文|粵|廣東|台語|閩南|日語|日文|英文|英語|韓' then
    select coalesce(nullif(papa_catalog_language_name(v.language_text),''),language_value) into language_value from papa_catalog_variants v where v.family_id=family and v.active order by v.created_at limit 1;
   end if;
  end if;
  if rule='cover' and label='' then label='翻唱';end if;
  performer=coalesce(nullif(papa_catalog_performer_of(artist_value),''),nullif(performer,''),papa_catalog_performer_name(answer->>'performer'),'');
  insert into papa_catalog_variants(family_id,title,artist,language_id,language_text,performer_type_id,performer_type_text,version_label,origin)
  values(family,title_value,left(artist_value,300),(select id from papa_catalog_languages where name=language_value),coalesce(language_value,''),
   (select id from papa_catalog_performer_types where name=performer),performer,left(label,120),'auto') returning id into target;
 end if;

 insert into papa_catalog_song_links(streamer_id,song_id,variant_id,source_hash) values(c.streamer_id,c.song_id,target,c.source_hash)
  on conflict(streamer_id,song_id) do update set variant_id=excluded.variant_id,source_hash=excluded.source_hash,linked_at=now();
 insert into papa_catalog_lyric_selections(streamer_id,song_id,variant_id,mode,body)
  values(c.streamer_id,c.song_id,target,case when trim(coalesce(song->>'lyrics',''))<>'' then 'own' else 'shared' end,nullif(song->>'lyrics',''))
  on conflict(streamer_id,song_id) do update set variant_id=excluded.variant_id;
 update papa_catalog_candidates set status='approved',reviewed_by='auto:'||case when answer->>'work'='unsure' and rule='new' then 'unsure' else rule end,reviewed_at=now(),review_group=null,updated_at=now() where id=c.id;
 -- 歌名只差一個字、AI 說主播這次打的才對 → 曲庫的錯字一起改正（總裁親手改過歌名的不動）
 if rule='same' and answer->>'right'='new' and not exists(select 1 from papa_catalog_audit a where a.variant_id=target and a.action='update_variant' and a.actor_id<>'system') then
  select * into hit from papa_catalog_variants where id=target;
  if papa_catalog_one_char_apart(papa_catalog_normalize(hit.title),key) then
   update papa_catalog_variants set title=title_value,updated_at=clock_timestamp() where family_id=family and active and title=hit.title;
   update papa_catalog_families set title=title_value,updated_at=clock_timestamp() where id=family and title=hit.title;
   insert into papa_catalog_audit(actor_id,action,candidate_ids,family_id,variant_id,details) values('system','update_variant',array[c.id],family,target,
    jsonb_build_object('auto','fix','title',title_value,'before',jsonb_build_object('title',hit.title),'after',jsonb_build_object('title',title_value)));
   update papa_catalog_candidates set reviewed_by='auto:fix' where id=c.id;rule='fix';
  end if;
 end if;
 -- 曲庫真的多了東西才記一筆；接到現有的不記，紀錄才不會越積越多
 if rule in ('new','version','cover') then
  insert into papa_catalog_audit(actor_id,action,candidate_ids,family_id,variant_id,details)
  values('system',case when rule='new' then 'approve_new' else 'create_variant' end,array[c.id],family,target,jsonb_strip_nulls(jsonb_build_object('count',1,'title',title_value,'versionLabel',label,'auto',rule,'ai',answer)));
 end if;
 return rule;
end $$;

-- ── 歌本一存檔就判斷。判斷出錯也不會影響主播存歌 ──
create or replace function papa_catalog_index_song() returns trigger language plpgsql security definer set search_path=public as $$
declare old_row papa_catalog_candidates;fresh papa_catalog_candidates;kept papa_catalog_variants;digest text;doing text;language_value text;performer text;
begin
 if NEW.kind<>'songs' or coalesce(NEW.data->>'streamer_id','')='' then return NEW;end if;
 digest=papa_catalog_source_hash(NEW.data);
 begin
  select * into old_row from papa_catalog_candidates where streamer_id=NEW.data->>'streamer_id' and song_id=NEW.id;
  if found and old_row.source_hash=digest then return NEW;end if;
  insert into papa_catalog_candidates(streamer_id,song_id,source_hash,source_revision,title,artist,language_text,performer_type_text,version_label,title_key,artist_key)
  values(NEW.data->>'streamer_id',NEW.id,digest,coalesce((select revision from papa_v2_revision where id=1),0),
   coalesce(NEW.data->>'title',''),coalesce(NEW.data->>'artist',''),coalesce(NEW.data->>'cat',''),coalesce(NEW.data->>'artistType',''),coalesce(NEW.data->>'version',''),
   papa_catalog_normalize(coalesce(NEW.data->>'title','')),papa_catalog_normalize(coalesce(NEW.data->>'artist','')))
  on conflict(streamer_id,song_id) do update set source_hash=excluded.source_hash,source_revision=excluded.source_revision,title=excluded.title,artist=excluded.artist,
   language_text=excluded.language_text,performer_type_text=excluded.performer_type_text,version_label=excluded.version_label,title_key=excluded.title_key,artist_key=excluded.artist_key,
   status='pending',reviewed_by=null,reviewed_at=null,updated_at=now()
  returning * into fresh;
 exception when others then return NEW;
 end;
 begin
  -- 從曲庫加入、總裁改曲庫資料同步下來的，那邊自己會接好，這裡不用再判斷
  doing=coalesce(nullif(current_setting('papa.actor_context',true),'')::jsonb->>'action','');
  if doing in ('catalog_batch_add','catalog_master_sync') then return NEW;end if;
  -- 歌名、歌手、版本都沒改（只改了語言或演唱類型）→ 照原本接的，不推翻之前的決定
  if old_row.status='approved' and old_row.title_key=fresh.title_key and old_row.artist_key=fresh.artist_key and papa_catalog_normalize(old_row.version_label)=papa_catalog_normalize(fresh.version_label) then
   update papa_catalog_song_links l set source_hash=digest where l.streamer_id=fresh.streamer_id and l.song_id=fresh.song_id and l.source_hash=old_row.source_hash
    and exists(select 1 from papa_catalog_variants v join papa_catalog_families f on f.id=v.family_id and f.active where v.id=l.variant_id and v.active);
   if found then
    update papa_catalog_candidates set status='approved',reviewed_by=old_row.reviewed_by,reviewed_at=old_row.reviewed_at,review_group=null where id=fresh.id;
    -- 只有這位主播在用的，曲庫跟著改；別的主播也在用就不動
    select v.* into kept from papa_catalog_variants v join papa_catalog_song_links l on l.variant_id=v.id where l.streamer_id=fresh.streamer_id and l.song_id=fresh.song_id;
    if not exists(select 1 from papa_catalog_song_links l join papa_v2_entities e on e.kind='songs' and e.id=l.song_id where l.variant_id=kept.id and l.song_id<>fresh.song_id) then
     language_value=case when old_row.language_text<>fresh.language_text then papa_catalog_language_name(fresh.language_text) else '' end;
     performer=case when old_row.performer_type_text<>fresh.performer_type_text then papa_catalog_performer_name(fresh.performer_type_text) else '' end;
     if language_value<>'' then update papa_catalog_variants set language_id=(select id from papa_catalog_languages where name=language_value),language_text=language_value,updated_at=clock_timestamp() where id=kept.id;end if;
     if performer<>'' then update papa_catalog_variants set performer_type_id=(select id from papa_catalog_performer_types where name=performer),performer_type_text=performer,updated_at=clock_timestamp() where id=kept.id;end if;
    end if;
    return NEW;
   end if;
  end if;
  perform papa_catalog_auto_judge(fresh.id);
 exception when others then null;
 end;
 return NEW;
end $$;

-- 不用審了，「有 N 首新歌待審核」的通知就不再發
drop trigger if exists papa_catalog_pending_notice_t on papa_catalog_candidates;

-- ── AI 判斷：接在現有的新歌自動分析（每 20 分鐘、有事才叫）──
create or replace function papa_catalog_ai_due() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from papa_catalog_ai_jobs where claimed_at is null or claimed_at<now()-interval '10 minutes');
$$;
create or replace function papa_song_analysis_due() returns boolean language sql stable security definer set search_path=public as $$
 select coalesce((select paused_until is null or paused_until<=now() from papa_song_analysis_state where id=1),true)
  and (papa_catalog_ai_due()
   or (select count(*) from papa_song_analysis_jobs where status='done' and finished_at>=date_trunc('day',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei')<40
    and exists(select 1 from papa_catalog_variants v where v.active and not exists(select 1 from papa_catalog_moods m where m.variant_id=v.id)
     and not exists(select 1 from papa_song_analysis_jobs j where j.variant_id=v.id and (j.status in ('done','failed') or j.status='working' and j.claimed_at>now()-interval '10 minutes'))));
$$;
-- 領幾題去問：附上曲庫裡可能是同一首的有哪些。試 3 次都沒有答案的，先當成不同的歌，不會一直卡著。
create or replace function papa_catalog_ai_claim(p_limit int default 5) returns jsonb
language plpgsql security definer set search_path=public as $$
declare picked jsonb;tired uuid;
begin
 perform pg_advisory_xact_lock(hashtext('papa_catalog_ai'));
 if exists(select 1 from papa_song_analysis_state where id=1 and paused_until>now()) then return '[]'::jsonb;end if;
 for tired in select candidate_id from papa_catalog_ai_jobs where attempts>=3 and (claimed_at is null or claimed_at<now()-interval '10 minutes') order by created_at limit 20 loop
  perform papa_catalog_auto_judge(tired,'{"work":"unsure"}'::jsonb);
 end loop;
 with j as (select candidate_id from papa_catalog_ai_jobs where claimed_at is null or claimed_at<now()-interval '10 minutes' order by created_at limit least(greatest(p_limit,1),8)),
 u as (update papa_catalog_ai_jobs x set claimed_at=now(),attempts=x.attempts+1 from j where x.candidate_id=j.candidate_id returning x.candidate_id,x.ask,x.created_at)
 select coalesce(jsonb_agg(jsonb_build_object('candidateId',u.candidate_id,'title',u.ask->>'title','artist',u.ask->>'artist','version',u.ask->>'version','language',u.ask->>'language',
  'options',(select coalesce(jsonb_agg(jsonb_build_object('variantId',v.id,'title',v.title,'artist',v.artist,'version',v.version_label,'language',v.language_text) order by o.n),'[]')
   from jsonb_array_elements_text(coalesce(u.ask->'options','[]')) with ordinality o(id,n) join papa_catalog_variants v on v.id::text=o.id and v.active)) order by u.created_at),'[]') into picked from u;
 return picked;
end $$;
-- 沒問成：額度用完 → 放回去、跟新歌分析一起停到隔天；其他錯 → 放回去，下一輪再問
create or replace function papa_catalog_ai_fail(p_ids uuid[],p_error text,p_quota boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
 update papa_catalog_ai_jobs set claimed_at=null,attempts=case when p_quota then greatest(0,attempts-1) else attempts end,last_error=left(coalesce(p_error,''),200) where candidate_id=any(p_ids);
 if p_quota then
  update papa_song_analysis_state set paused_until=((date_trunc('day',now() at time zone 'America/Los_Angeles')+interval '1 day 5 minutes') at time zone 'America/Los_Angeles') where id=1;
 end if;
end $$;
-- AI 分析新歌時順便看：男女歌手、語言。空白的補上；AI 有把握才蓋掉主播填的；總裁改過的不動。
create or replace function papa_catalog_ai_fill(p_variant uuid,p_performer text,p_language text,p_sure boolean) returns void
language plpgsql security definer set search_path=public as $$
declare performer text=papa_catalog_performer_name(p_performer);language_value text=papa_catalog_language_name(p_language);v papa_catalog_variants;
begin
 select * into v from papa_catalog_variants where id=p_variant and active for update;
 if not found or papa_catalog_human_touched(p_variant) then return;end if;
 if performer<>'' and performer is distinct from v.performer_type_text and (papa_catalog_performer_name(v.performer_type_text)='' or p_sure and v.origin='auto') then
  update papa_catalog_variants set performer_type_id=(select id from papa_catalog_performer_types where name=performer),performer_type_text=performer,updated_at=clock_timestamp() where id=v.id;end if;
 if language_value<>'' and language_value is distinct from v.language_text and (papa_catalog_language_name(v.language_text)='' or p_sure and v.origin='auto') then
  update papa_catalog_variants set language_id=(select id from papa_catalog_languages where name=language_value),language_text=language_value,updated_at=clock_timestamp() where id=v.id;end if;
end $$;
-- 原本的領取和存結果：只加兩處（每日上限剛好用完時不出錯、存完順便補男女歌手和語言）
create or replace function papa_song_analysis_claim(p_limit int default 3) returns jsonb
language plpgsql security definer set search_path=public as $$
declare picked jsonb;left_today int;
begin
 perform pg_advisory_xact_lock(hashtext('papa_song_analysis'));
 if not papa_song_analysis_due() then return '[]'::jsonb;end if;
 left_today=40-(select count(*) from papa_song_analysis_jobs where status='done' and finished_at>=date_trunc('day',now() at time zone 'Asia/Taipei') at time zone 'Asia/Taipei');
 with c as (
  select v.id from papa_catalog_variants v
  where v.active and not exists(select 1 from papa_catalog_moods m where m.variant_id=v.id)
   and not exists(select 1 from papa_song_analysis_jobs j where j.variant_id=v.id and (j.status in ('done','failed') or j.status='working' and j.claimed_at>now()-interval '10 minutes'))
  order by v.created_at limit greatest(0,least(greatest(p_limit,1),5,left_today))),
 ins as (insert into papa_song_analysis_jobs(variant_id,status,claimed_at) select id,'working',now() from c
  on conflict(variant_id) do update set status='working',claimed_at=now() returning variant_id)
 select coalesce(jsonb_agg(jsonb_build_object('variantId',v.id,'title',v.title,'artist',v.artist,'language',coalesce(nullif(v.language_text,''),v.language_id,''),'version',coalesce(v.version_label,''),
   'lyrics',coalesce((select r.body from papa_catalog_lyric_revisions r where r.variant_id=v.id and r.active and trim(r.body)<>'' order by r.revision desc limit 1),''))),'[]')
  into picked from papa_catalog_variants v where v.id in (select variant_id from ins);
 update papa_song_analysis_state set last_run=now() where id=1;
 return picked;
end $$;
create or replace function papa_song_analysis_finish(p_variant uuid,p jsonb) returns boolean
language plpgsql security definer set search_path=public as $$
declare ok boolean;
begin
 insert into papa_catalog_moods(variant_id,theme,moods,tempo,energy,valence,vibes,scenes,genres,images,reliable,energy_unsure,caution,batch,story,feel,synonyms,tips,tips_source,confidence,status)
 values(p_variant,left(coalesce(p->>'theme',''),80),coalesce(p->'moods','{}'),left(coalesce(p->>'tempo',''),10),coalesce((p->>'energy')::smallint,3),coalesce((p->>'valence')::smallint,0),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'vibes','[]')) x),'{}'),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'scenes','[]')) x),'{}'),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'genres','[]')) x),'{}'),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'images','[]')) x),'{}'),
  coalesce((p->>'reliable')::boolean,false),false,left(coalesce(p->>'caution',''),120),'AI自動-'||to_char(now() at time zone 'Asia/Taipei','YYYY-MM-DD'),
  left(coalesce(p->>'story',''),300),coalesce(p->'feel','{}'),
  coalesce((select array_agg(left(x,12)) from jsonb_array_elements_text(coalesce(p->'synonyms','[]')) x),'{}'),
  left(coalesce(p->>'tips',''),300),case when coalesce(p->>'tips','')<>'' then 'AI' else '' end,left(coalesce(p->>'confidence','中'),2),coalesce(p->>'status','partial'))
 on conflict(variant_id) do nothing;
 ok=found;
 update papa_song_analysis_jobs set status='done',finished_at=now(),last_error='' where variant_id=p_variant;
 if ok then perform papa_catalog_ai_fill(p_variant,p->>'performer',p->>'language',coalesce((p->>'sure')::boolean,false));end if;
 return ok;
end $$;

-- ── 最近整理：系統最近自動整理了哪些歌，判斷錯了可以改 ──
-- 曲庫本來就有、直接接上的佔大多數，不用特別看，所以分開算（same）。
create or replace function papa_catalog_auto_summary() returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('total',count(*) filter(where r not in ('same','exact')),'same',count(*) filter(where r in ('same','exact')),'unsure',count(*) filter(where r='unsure'),
  'waiting',(select count(*) from papa_catalog_ai_jobs),'issues',(select count(*) from papa_catalog_issue_reports where status='pending'))
 from (select substr(reviewed_by,6) r from papa_catalog_candidates where reviewed_by like 'auto:%' and reviewed_by<>'auto:gone' and reviewed_at>now()-interval '30 days') x;
$$;
create or replace function papa_catalog_recent(page_limit int default 20,page_offset int default 0,only_kind text default '') returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare picked text[];rows_json jsonb;n int;
begin
 if page_limit is null or page_offset is null or page_limit<1 or page_limit>50 or page_offset<0 or page_offset>10000 or coalesce(only_kind,'') not in ('','same','unsure') then raise exception 'CATALOG_PAGE_LIMIT';end if;
 picked=case coalesce(only_kind,'') when 'same' then array['auto:same','auto:exact'] when 'unsure' then array['auto:unsure'] else array['auto:new','auto:unsure','auto:version','auto:cover','auto:fix','auto:skip','auto:off'] end;
 select count(*) into n from papa_catalog_candidates c where c.reviewed_by like 'auto:%' and c.reviewed_by=any(picked);
 select coalesce(jsonb_agg(row_json order by at desc,id desc),'[]') into rows_json from (
  select c.id,c.reviewed_at at,jsonb_strip_nulls(jsonb_build_object('id',c.id,'songId',c.song_id,'streamerId',c.streamer_id,'title',c.title,'artist',c.artist,'versionLabel',c.version_label,'language',c.language_text,'performerType',c.performer_type_text,
   'sourceHash',c.source_hash,'updatedAt',c.updated_at,'at',c.reviewed_at,'rule',substr(c.reviewed_by,6),
   'variant',case when v.id is not null then jsonb_build_object('variantId',v.id,'familyId',v.family_id,'title',v.title,'artist',v.artist,'versionLabel',v.version_label,'versionKind',v.version_kind,'language',coalesce(l.name,v.language_text),'performerType',coalesce(p.name,v.performer_type_text),'updatedAt',v.updated_at,
    'versions',(select count(*) from papa_catalog_variants x where x.family_id=v.family_id and x.active)) end,
   'beside',case when c.reviewed_by in ('auto:version','auto:cover') then (select jsonb_build_object('variantId',x.id,'title',x.title,'artist',x.artist,'versionLabel',x.version_label) from papa_catalog_variants x where x.family_id=v.family_id and x.active and x.id<>v.id order by x.created_at limit 1)
    when c.reviewed_by='auto:new' then (select jsonb_build_object('variantId',x.id,'title',x.title,'artist',x.artist,'versionLabel',x.version_label) from papa_catalog_variants x where x.active and x.family_id<>v.family_id and papa_catalog_normalize(x.title)=papa_catalog_normalize(v.title) order by x.created_at,x.id limit 1)
    when c.reviewed_by='auto:unsure' then (select jsonb_build_object('variantId',x.id,'title',x.title,'artist',x.artist,'versionLabel',x.version_label) from papa_catalog_look_alikes(c.title,c.artist) x where x.family_id is distinct from v.family_id limit 1) end)) row_json
  from papa_catalog_candidates c left join papa_catalog_song_links s on s.streamer_id=c.streamer_id and s.song_id=c.song_id and s.source_hash=c.source_hash
  left join papa_catalog_variants v on v.id=s.variant_id and v.active left join papa_catalog_languages l on l.id=v.language_id left join papa_catalog_performer_types p on p.id=v.performer_type_id
  where c.reviewed_by like 'auto:%' and c.reviewed_by=any(picked) order by c.reviewed_at desc,c.id desc limit page_limit offset page_offset) q;
 return jsonb_build_object('rows',rows_json,'total',n,'hasMore',page_offset+page_limit<n,'summary',papa_catalog_auto_summary());
end $$;
-- 改這一筆：這首現在接到哪裡、曲庫有哪些可能是同一首的（打開才查）
create or replace function papa_catalog_redecide_options(chosen uuid) returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('row',jsonb_build_object('id',c.id,'songId',c.song_id,'streamerId',c.streamer_id,'title',c.title,'artist',c.artist,'versionLabel',c.version_label,'language',c.language_text,'performerType',c.performer_type_text,'updatedAt',c.updated_at),
  -- 現在這筆只有這位主播在用、也沒有別的版本：等於已經是單獨一首歌
  'alone',now_at.id is not null and not exists(select 1 from papa_catalog_variants f join papa_catalog_variants x on x.family_id=f.family_id and x.active and x.id<>f.id where f.id=now_at.id)
   and not exists(select 1 from papa_catalog_song_links l join papa_v2_entities e on e.kind='songs' and e.id=l.song_id where l.variant_id=now_at.id and l.song_id<>c.song_id),
  'items',(select coalesce(jsonb_agg(jsonb_build_object('variantId',v.id,'familyId',v.family_id,'title',v.title,'artist',v.artist,'versionLabel',v.version_label,'versionKind',v.version_kind,'language',coalesce(l.name,v.language_text),'performerType',coalesce(p.name,v.performer_type_text),'updatedAt',v.updated_at,'current',v.id=now_at.id)
    order by (v.id=now_at.id) desc,v.created_at),'[]')
   from papa_catalog_variants v left join papa_catalog_languages l on l.id=v.language_id left join papa_catalog_performer_types p on p.id=v.performer_type_id
   where v.active and (v.id=now_at.id or v.id in (select x.id from papa_catalog_look_alikes(c.title,c.artist) x)
    or v.family_id=(select f.family_id from papa_catalog_variants f where f.id=now_at.id))))
 from papa_catalog_candidates c left join lateral (select s.variant_id id from papa_catalog_song_links s where s.streamer_id=c.streamer_id and s.song_id=c.song_id and s.source_hash=c.source_hash) now_at on true where c.id=chosen;
$$;
-- 總裁改掉系統的判斷：接到別首、改成別的版本、改成不同的歌。原本系統自動建的那筆沒人用就會收掉。
create or replace function papa_catalog_redecide(chosen uuid,expected_updated timestamptz,decision text,target_variant uuid,options jsonb,actor_id text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare c papa_catalog_candidates;result jsonb;
begin
 if coalesce(actor_id,'')='' or coalesce(decision,'') not in ('link_variant','independent','create_variant') or options is null or jsonb_typeof(options)<>'object' then raise exception 'CATALOG_REVIEW_INVALID';end if;
 perform 1 from papa_v2_revision where id=1 for update;
 select * into c from papa_catalog_candidates where id=chosen for update;
 if not found or c.updated_at is distinct from expected_updated or c.status not in ('approved','removed','pending') then raise exception 'CATALOG_SELECTION_STALE';end if;
 update papa_catalog_candidates set status='pending',reviewed_by=null,reviewed_at=null,updated_at=clock_timestamp() where id=chosen returning * into c;
 result=papa_catalog_review_page_submit(decision,array[chosen],jsonb_build_object(chosen::text,c.source_hash),jsonb_build_object(chosen::text,c.updated_at),actor_id,target_variant,options-'automatic');
 delete from papa_catalog_ai_jobs where candidate_id=chosen;
 return result;
end $$;

revoke all on function papa_catalog_version_key(text,text),papa_catalog_artist_set(text),papa_catalog_one_char_apart(text,text),papa_catalog_language_name(text),papa_catalog_performer_name(text),papa_catalog_performer_of(text),papa_catalog_human_touched(uuid),
 papa_catalog_look_alikes(text,text),papa_catalog_tidy_variant(uuid),papa_catalog_link_moved(),papa_catalog_auto_judge(uuid,jsonb),papa_catalog_ai_due(),papa_catalog_ai_claim(int),papa_catalog_ai_fail(uuid[],text,boolean),papa_catalog_ai_fill(uuid,text,text,boolean),
 papa_song_analysis_due(),papa_song_analysis_claim(int),papa_song_analysis_finish(uuid,jsonb),papa_catalog_auto_summary(),papa_catalog_recent(int,int,text),papa_catalog_redecide_options(uuid),papa_catalog_redecide(uuid,timestamptz,text,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function papa_catalog_version_key(text,text),papa_catalog_artist_set(text),papa_catalog_one_char_apart(text,text),papa_catalog_language_name(text),papa_catalog_performer_name(text),papa_catalog_performer_of(text),papa_catalog_human_touched(uuid),
 papa_catalog_look_alikes(text,text),papa_catalog_tidy_variant(uuid),papa_catalog_auto_judge(uuid,jsonb),papa_catalog_ai_due(),papa_catalog_ai_claim(int),papa_catalog_ai_fail(uuid[],text,boolean),papa_catalog_ai_fill(uuid,text,text,boolean),
 papa_song_analysis_due(),papa_song_analysis_claim(int),papa_song_analysis_finish(uuid,jsonb),papa_catalog_auto_summary(),papa_catalog_recent(int,int,text),papa_catalog_redecide_options(uuid),papa_catalog_redecide(uuid,timestamptz,text,uuid,jsonb,text) to service_role;
