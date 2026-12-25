-- 共同曲庫自動核對（12.26-CAT.1）：主播加歌或改歌，系統自己查、自己放；查不出來的才請總裁看一眼。
--
-- 歌本一存檔：
--   same     歌名、歌手、版本都跟曲庫一樣 → 直接接上，不用查
--   version  歌名、歌手一樣，只是 DJ 版、現場版 → 放在同一首底下
--   skip／off 沒有歌名或歌手的、總裁從曲庫拿掉過的 → 不放進曲庫（主播歌本照樣能用）
--   其他     排進 papa_catalog_checks。伺服器拿歌名和歌手去公開音樂資料庫查一次（免費、不用 AI），
--            歌名、歌手、歌手類型都對 → 自己加進曲庫；可能打錯、查不到 → 留給總裁看一眼，不會自己加。
-- 歌手不同就是兩首歌（梁靜茹和棉子的《勇氣》），不猜翻唱。
-- 安全：上線前的歌全部上鎖（origin 空白），自動的部分改不了、停不掉、刪不掉，只能動自己加的（origin='auto'）和正在存的那一首。
-- 流量：沒有新歌就不查；不改 papa_v2_revision，不會讓大家的畫面重新讀資料。
-- 回滾：ops/catalog-auto-check-rollback-20261226.sql；上線前的樣子存在 papa_release_backups（12.26-CAT.1-before）

-- 先備份：歌、版本、誰接到哪一首、每一筆的決定
insert into papa_release_backups(release,snapshot) select '12.26-CAT.1-before',jsonb_build_object(
 'families',(select coalesce(jsonb_agg(jsonb_build_array(id,title,active) order by id),'[]') from papa_catalog_families),
 'variants',(select coalesce(jsonb_agg(jsonb_build_array(id,family_id,title,artist,language_id,language_text,performer_type_id,performer_type_text,version_label,version_kind,active) order by id),'[]') from papa_catalog_variants),
 'links',(select coalesce(jsonb_agg(jsonb_build_array(streamer_id,song_id,variant_id,source_hash) order by streamer_id,song_id),'[]') from papa_catalog_song_links),
 'candidates',(select coalesce(jsonb_agg(jsonb_build_array(id,status,reviewed_by,source_hash) order by id),'[]') from papa_catalog_candidates),
 'aliases',(select coalesce(jsonb_agg(jsonb_build_array(alias,canonical) order by alias),'[]') from papa_catalog_artist_aliases)) on conflict(release) do nothing;

alter table papa_catalog_variants add column if not exists origin text not null default '';
create index if not exists papa_catalog_variant_artist_key on papa_catalog_variants(papa_catalog_normalize(artist)) where active;
create index if not exists papa_catalog_variant_off_key on papa_catalog_variants(papa_catalog_normalize(title)) where not active;
create index if not exists papa_catalog_candidate_auto on papa_catalog_candidates(reviewed_at desc,id desc) where reviewed_by like 'auto:%';

-- 要核對的歌：queued 等著查、look 請總裁看一眼、done 看完了。candidate_id＝主播新加的；variant_id＝曲庫本來就有的。
create table if not exists papa_catalog_checks(
 id uuid primary key default gen_random_uuid(),
 candidate_id uuid unique references papa_catalog_candidates(id) on delete cascade,
 variant_id uuid unique references papa_catalog_variants(id) on delete cascade,
 state text not null default 'queued' check(state in ('queued','look','done')),
 source_hash text not null default '',
 tries smallint not null default 0,
 not_before timestamptz not null default now(),
 found jsonb not null default '{}',
 outcome text not null default '',
 decided_by text not null default '',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default clock_timestamp(),
 check((candidate_id is null)<>(variant_id is null))
);
alter table papa_catalog_checks enable row level security;
revoke all on papa_catalog_checks from public,anon,authenticated;
grant select,insert,update,delete on papa_catalog_checks to service_role;
create index if not exists papa_catalog_check_open on papa_catalog_checks(state,not_before,created_at) where state<>'done';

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
-- 歌手的錯字和別名換成正式名稱；沒有要換的就照主播寫的，一個字都不動
create or replace function papa_catalog_artist_canonical(value text) returns text language sql stable set search_path=public as $$
 select case when bool_or(a.canonical is not null) then string_agg(coalesce(a.canonical,trim(x.p)),'/' order by x.n) else trim(coalesce(value,'')) end
 from regexp_split_to_table(coalesce(value,''),'[／/、,，&＆+＋]') with ordinality x(p,n)
 left join papa_catalog_artist_aliases a on papa_catalog_normalize(a.alias)=papa_catalog_normalize(x.p) where papa_catalog_normalize(x.p)<>'';
$$;
-- 版本欄看得懂嗎：DJ版、現場版、粵語版、可愛版…都懂；寫人名、寫一句話的不懂，要請總裁看
create or replace function papa_catalog_version_clear(label text) returns boolean language sql immutable set search_path=public as $$
 select papa_catalog_version_key(label) not like 'x:%' or length(trim(label))<=12 and papa_catalog_normalize(label) ~ '(版|版本|ver|version|remix|mix|cover|live|伴奏|合唱|對唱|獨唱|男聲|女聲|童聲|加速|慢速|國語|華語|中文|粵語|廣東話|台語|閩南語|客語|日文|日語|英文|英語|韓文|韓語)$';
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

-- ── 上鎖：自動整理的時候，只能動系統自己加的歌、和正在存的那一首 ──
-- 就算程式哪天寫錯，資料庫也會擋下來，那一首就先放著，原本的歌一個字都不會變。
create or replace function papa_catalog_auto_lock() returns trigger language plpgsql security definer set search_path=public as $$
declare doing text=coalesce(current_setting('papa.catalog_auto',true),'');
begin
 if doing<>'' then
  if tg_table_name='papa_catalog_variants' then if old.origin<>'auto' then raise exception 'CATALOG_AUTO_LOCKED';end if;
  elsif tg_table_name='papa_catalog_families' then if exists(select 1 from papa_catalog_variants v where v.family_id=old.id and v.origin<>'auto') then raise exception 'CATALOG_AUTO_LOCKED';end if;
  elsif tg_op<>'INSERT' and old.streamer_id||'|'||old.song_id<>doing or tg_op<>'DELETE' and new.streamer_id||'|'||new.song_id<>doing then raise exception 'CATALOG_AUTO_LOCKED';end if;
 end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;
drop trigger if exists papa_catalog_auto_lock_t on papa_catalog_variants;
create trigger papa_catalog_auto_lock_t before update or delete on papa_catalog_variants for each row execute function papa_catalog_auto_lock();
drop trigger if exists papa_catalog_auto_lock_t on papa_catalog_families;
create trigger papa_catalog_auto_lock_t before update or delete on papa_catalog_families for each row execute function papa_catalog_auto_lock();
drop trigger if exists papa_catalog_auto_lock_t on papa_catalog_song_links;
create trigger papa_catalog_auto_lock_t before insert or update or delete on papa_catalog_song_links for each row execute function papa_catalog_auto_lock();

-- ── 系統自己建、後來沒人用的版本就收掉（停用，不是刪除）──
-- 例如主播打錯字又改回來。有人動過、有共同歌詞、還有主播在用的都不收。
create or replace function papa_catalog_tidy_variant(chosen uuid) returns boolean language plpgsql security definer set search_path=public as $$
begin
 update papa_catalog_variants v set active=false,updated_at=clock_timestamp() where v.id=chosen and v.active and v.origin='auto' and not papa_catalog_human_touched(v.id)
  and not exists(select 1 from papa_catalog_song_links l join papa_v2_entities e on e.kind='songs' and e.id=l.song_id where l.variant_id=v.id)
  and not exists(select 1 from papa_catalog_lyric_revisions r where r.variant_id=v.id and r.active);
 if not found then return false;end if;
 update papa_catalog_families f set active=false,updated_at=clock_timestamp() where f.id=(select family_id from papa_catalog_variants where id=chosen)
  and f.active and not exists(select 1 from papa_catalog_variants v where v.family_id=f.id and (v.active or v.origin<>'auto'));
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

-- ── 判斷：這首該怎麼放（只看、不動資料）──
create or replace function papa_catalog_auto_plan(c papa_catalog_candidates) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare
 hit papa_catalog_variants;song jsonb;m text[];peers uuid[];
 title_value text=trim(coalesce(c.edited_metadata->>'title',c.title));artist_value text=papa_catalog_artist_canonical(coalesce(c.edited_metadata->>'artist',c.artist));label text=trim(coalesce(c.edited_metadata->>'versionLabel',c.version_label,''));
 language_value text=papa_catalog_language_name(coalesce(c.edited_metadata->>'language',c.language_text));performer text=papa_catalog_performer_name(coalesce(c.edited_metadata->>'performerType',c.performer_type_text));
 key text;vkey text;singers text[]=papa_catalog_artist_set(coalesce(c.edited_metadata->>'artist',c.artist));singer text;cover_singers text[];original text;linked uuid;target uuid;family uuid;rule text;
 letters constant text='[A-Za-zÀ-ɏḀ-ỿ0-9㐀-鿿豈-﫿ㄅ-ㄯぁ-んァ-ヶ가-힣ก-๛Ѐ-ӿ]';
begin
 select data into song from papa_v2_entities where kind='songs' and id=c.song_id and data->>'streamer_id'=c.streamer_id;
 -- 歌剛剛又改了：改的那次會自己再判斷一次，這次不用做
 if song is not null and papa_catalog_source_hash(song)<>c.source_hash then return null;end if;
 select l.variant_id into linked from papa_catalog_song_links l where l.streamer_id=c.streamer_id and l.song_id=c.song_id;

 -- 歌已經刪掉、只打符號、測試用的：不進曲庫
 if song is null or title_value !~ letters or artist_value !~ letters or papa_catalog_normalize(title_value) ~ '^(測試|test|測試歌曲)[0-9]*$' then return jsonb_build_object('rule','skip','gone',song is null);end if;

 -- 歌手欄寫「蔡恩雨（cover 某某）」→ 歌手是蔡恩雨、版本是翻唱
 m=regexp_match(artist_value,'^(.+?)[[:space:]]*[（(][[:space:]]*(?:cover|翻唱)[^（()）]*[）)]$','i');
 if m is not null then artist_value=trim(m[1]);singers=papa_catalog_artist_set(artist_value);if label='' then label='翻唱';end if;end if;
 -- 歌名後面括號寫的就是歌手（知足（五月天））→ 去掉
 m=regexp_match(title_value,'^(.+?)[[:space:]]*[（(【〈<\[]([^()（）【】〈〉<>\[\]]+)[）)】〉>\]]$');
 if m is not null and papa_catalog_artist_set(m[2])<>'{}' and papa_catalog_artist_set(m[2])<@singers then title_value=trim(m[1]);end if;
 -- 版本寫在歌名裡（毒藥DJ版）→ 搬到版本欄，歌名才找得到
 if label='' then
  m=regexp_match(title_value,'^(.+?)[[:space:]]*[（(【〈<\[]([^()（）【】〈〉<>\[\]]{1,12}(?:版|remix|live|dj|cover|翻唱|原唱|現場))[）)】〉>\]]$','i');
  if m is null then m=regexp_match(title_value,'^(.{2,}?)[[:space:]]*[-－—]?[[:space:]]*((?:dj|remix|live|現場|翻唱)[^()（）[:space:]]{0,4})$','i');end if;
  if m is not null then title_value=trim(m[1]);label=trim(m[2]);end if;
 end if;
 key=papa_catalog_normalize(title_value);
 select array_agg(v.id) into peers from papa_catalog_variants v join papa_catalog_families f on f.id=v.family_id and f.active where v.active and papa_catalog_normalize(v.title)=key;
 -- 版本欄寫的是一位歌手（張碧晨、張碧晨版、張碧晨翻唱），歌手欄寫的是曲庫這首的原唱 → 是這位歌手翻唱的
 if label<>'' and (papa_catalog_version_key(label) like 'x:%' or papa_catalog_version_key(label)='cover') then
  select v.artist into singer from papa_catalog_variants v where v.active and papa_catalog_normalize(v.artist)=papa_catalog_normalize(regexp_replace(label,'(翻唱版|翻唱|cover|的?版本|版)$','','i')) and papa_catalog_normalize(v.artist)<>'' limit 1;
  cover_singers=papa_catalog_artist_set(singer);
  if cover_singers=singers then label='';
  elsif cover_singers<>'{}' then
   select v.family_id into family from papa_catalog_variants v where v.id=any(peers) and papa_catalog_artist_set(v.artist)&&singers order by (papa_catalog_artist_set(v.artist)=singers) desc,v.created_at limit 1;
   if family is not null then rule='cover';original=artist_value;artist_value=singer;singers=cover_singers;label='翻唱';performer='';end if;
  end if;
 end if;
 vkey=papa_catalog_version_key(label);

 -- 歌名、歌手、版本都一樣 → 就是這首（一起唱的，主播只寫其中一位也算）。原本接著的優先。
 select v.* into hit from papa_catalog_variants v cross join lateral (select papa_catalog_artist_set(v.artist) s,papa_catalog_version_key(v.version_label,v.version_kind) k) x
  where v.id=any(peers) and singers<>'{}' and x.s@>singers and (x.k=vkey or x.k in ('original','cover') and vkey in ('original','cover'))
  order by (v.id=linked) desc nulls last,(x.s=singers) desc,(x.k=vkey) desc,(papa_catalog_language_name(v.language_text)=language_value) desc,(select count(*) from papa_catalog_song_links l where l.variant_id=v.id) desc,v.created_at limit 1;
 if found then target=hit.id;family=hit.family_id;rule='same';end if;
 -- 以前有人打過一模一樣的字，總裁已經決定過是哪一首（版本也一樣）→ 照舊
 if target is null then
  select v.* into hit from papa_catalog_candidates p join papa_catalog_song_links l on l.streamer_id=p.streamer_id and l.song_id=p.song_id and l.source_hash=p.source_hash
   join papa_catalog_variants v on v.id=l.variant_id and v.active join papa_catalog_families f on f.id=v.family_id and f.active
   cross join lateral (select papa_catalog_version_key(v.version_label,v.version_kind) k) x
   where p.title_key=c.title_key and p.artist_key=c.artist_key and p.status='approved' and p.id<>c.id and papa_catalog_version_key(p.version_label)=papa_catalog_version_key(c.version_label) and c.edited_metadata='{}'
    and (x.k=vkey or x.k in ('original','cover') and vkey in ('original','cover'))
   group by v.id order by count(*) desc,v.id limit 1;
  if found then target=hit.id;family=hit.family_id;rule='same';end if;
 end if;
 -- 總裁合併過的那一筆 → 接到當時留下的那首
 if target is null then
  select w.* into hit from papa_catalog_variants gone join papa_catalog_audit a on a.action='confirm_same' and a.details->'variantIds' ? gone.id::text join papa_catalog_variants w on w.id=a.variant_id and w.active and w.id<>gone.id
   where not gone.active and papa_catalog_normalize(gone.title)=key and papa_catalog_artist_set(gone.artist)=singers and papa_catalog_version_key(gone.version_label,gone.version_kind)=vkey order by a.created_at desc limit 1;
  if found then target=hit.id;family=hit.family_id;rule='same';end if;
 end if;
 if target is not null then return jsonb_build_object('rule','same','variantId',target,'familyId',family,'title',title_value,'artist',artist_value,'label',label);end if;
 -- 總裁從曲庫拿掉過的同一首，不會自己跑回來
 if exists(select 1 from papa_catalog_variants v where not v.active and papa_catalog_normalize(v.title)=key and papa_catalog_artist_set(v.artist)=singers
  and papa_catalog_version_key(v.version_label,v.version_kind)=vkey and (v.origin<>'auto' or papa_catalog_human_touched(v.id))) then return jsonb_build_object('rule','off');end if;

 -- 歌名、歌手一樣，版本不同（或多了一起唱的人）→ 同一首底下多一個版本
 if rule is null then
  select v.family_id into family from papa_catalog_variants v where v.id=any(peers) and papa_catalog_artist_set(v.artist)&&singers and (papa_catalog_artist_set(v.artist)@>singers or papa_catalog_artist_set(v.artist)<@singers) order by (papa_catalog_artist_set(v.artist)=singers) desc,v.created_at limit 1;
  if found then rule='version';end if;
 end if;
 -- 主播加歌時自己按了「我的版本不同」→ 放到他選的那首底下
 if rule is null and c.preferred_family is not null and exists(select 1 from papa_catalog_families where id=c.preferred_family and active) then
  family=c.preferred_family;rule=case when vkey in ('original','cover') then 'cover' else 'version' end;
 end if;
 return jsonb_build_object('rule',coalesce(rule,'new'),'familyId',family,'title',title_value,'artist',artist_value,'original',coalesce(original,''),'label',label,'language',language_value,'performer',performer,
  -- 歌手曲庫早就有這首、版本也看得懂：不用再查
  'known',coalesce(rule,'')='version' and papa_catalog_version_clear(label) and exists(select 1 from papa_catalog_variants v where v.id=any(peers) and papa_catalog_artist_set(v.artist)@>singers));
end $$;

-- ── 照上面的判斷放好 ──
create or replace function papa_catalog_auto_apply(c papa_catalog_candidates,plan jsonb,actor text) returns uuid
language plpgsql security definer set search_path=public as $$
declare song jsonb;rule text=plan->>'rule';target uuid=(plan->>'variantId')::uuid;family uuid=(plan->>'familyId')::uuid;title_value text=plan->>'title';artist_value text=plan->>'artist';label text=coalesce(plan->>'label','');
 language_value text=coalesce(plan->>'language','');performer text;auto boolean=actor='system';mark text=case when actor='system' then 'auto:'||(plan->>'rule') else actor end;
begin
 if rule in ('skip','off') then
  delete from papa_catalog_song_links where streamer_id=c.streamer_id and song_id=c.song_id;
  update papa_catalog_candidates set status='removed',reviewed_by=case when (plan->>'gone')::boolean then 'auto:gone' else mark end,reviewed_at=now(),review_group=null,updated_at=clock_timestamp() where id=c.id;
  return null;
 end if;
 select data into song from papa_v2_entities where kind='songs' and id=c.song_id and data->>'streamer_id'=c.streamer_id;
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
  -- 總裁親手選的類型照她的；系統自己放的，先看這位歌手在曲庫是哪一類
  performer=case when auto then coalesce(nullif(papa_catalog_performer_of(artist_value),''),plan->>'performer','') else coalesce(nullif(plan->>'performer',''),papa_catalog_performer_of(artist_value),'') end;
  insert into papa_catalog_variants(family_id,title,artist,language_id,language_text,performer_type_id,performer_type_text,version_label,origin)
  values(family,title_value,left(artist_value,300),(select id from papa_catalog_languages where name=language_value),coalesce(language_value,''),
   (select id from papa_catalog_performer_types where name=performer),performer,left(label,120),case when auto then 'auto' else '' end) returning id into target;
 end if;

 insert into papa_catalog_song_links(streamer_id,song_id,variant_id,source_hash) values(c.streamer_id,c.song_id,target,c.source_hash)
  on conflict(streamer_id,song_id) do update set variant_id=excluded.variant_id,source_hash=excluded.source_hash,linked_at=now();
 insert into papa_catalog_lyric_selections(streamer_id,song_id,variant_id,mode,body)
  values(c.streamer_id,c.song_id,target,case when trim(coalesce(song->>'lyrics',''))<>'' then 'own' else 'shared' end,nullif(song->>'lyrics',''))
  on conflict(streamer_id,song_id) do update set variant_id=excluded.variant_id;
 update papa_catalog_candidates set status='approved',reviewed_by=mark,reviewed_at=now(),review_group=null,updated_at=clock_timestamp() where id=c.id;
 -- 曲庫真的多了東西才記一筆；接到現有的不記，紀錄才不會越積越多
 if rule<>'same' then
  insert into papa_catalog_audit(actor_id,action,candidate_ids,family_id,variant_id,details)
  values(actor,case when rule='new' then 'approve_new' else 'create_variant' end,array[c.id],family,target,jsonb_strip_nulls(jsonb_build_object('count',1,'title',title_value,'versionLabel',label,'auto',case when auto then rule end)));
 end if;
 return target;
end $$;

-- 歌本一存檔先走這裡：曲庫有的直接接上；曲庫沒有的排隊核對，不會沒查過就加進去。
create or replace function papa_catalog_auto_judge(chosen uuid) returns text
language plpgsql security definer set search_path=public as $$
declare c papa_catalog_candidates;plan jsonb;
begin
 perform pg_advisory_xact_lock(hashtext('papa_catalog_judge'));
 select * into c from papa_catalog_candidates where id=chosen for update;
 if not found or c.status<>'pending' then return null;end if;
 plan=papa_catalog_auto_plan(c);if plan is null then return null;end if;
 if plan->>'rule' in ('same','skip','off') or (plan->>'known')::boolean then
  perform set_config('papa.catalog_auto',c.streamer_id||'|'||c.song_id,true);
  perform papa_catalog_auto_apply(c,plan,'system');
  perform set_config('papa.catalog_auto','',true);
  delete from papa_catalog_checks where candidate_id=c.id;
  return plan->>'rule';
 end if;
 insert into papa_catalog_checks(candidate_id,source_hash) values(c.id,c.source_hash)
  on conflict(candidate_id) do update set state='queued',source_hash=excluded.source_hash,tries=0,not_before=now(),found='{}',outcome='',decided_by='',updated_at=clock_timestamp();
 return 'check';
end $$;

-- ── 核對：伺服器來拿要查的歌、查完交回來 ──
-- 一起給：曲庫裡同歌名的、同歌手只差一個字的、跟這位歌手只差一個字的名字、歌手在曲庫是哪一類。這些不用連網就知道。
create or replace function papa_catalog_check_hints(title_text text,artist_text text,skip uuid default null) returns jsonb language sql stable security definer set search_path=public as $$
 with mine as (select distinct trim(p) name,papa_catalog_normalize(p) k from regexp_split_to_table(coalesce(artist_text,''),'[／/、,，&＆+＋]') p where papa_catalog_normalize(p)<>''),
 singers as (select distinct on (k) k,name from (select papa_catalog_normalize(p) k,trim(p) name,v.created_at from papa_catalog_variants v cross join lateral regexp_split_to_table(v.artist,'[／/、,，&＆+＋]') p where v.active and v.id is distinct from skip) x where k<>'' order by k,created_at)
 select jsonb_build_object(
  'rows',(select coalesce(jsonb_agg(jsonb_build_array(v.title,v.artist,v.id) order by v.created_at),'[]') from (select * from papa_catalog_look_alikes(title_text,artist_text) l where l.id is distinct from skip) v),
  'near',(select coalesce(jsonb_agg(distinct s.name),'[]') from mine join singers s on papa_catalog_one_char_apart(mine.k,s.k) where not exists(select 1 from singers x where x.k=mine.k)),
  'aka',(select coalesce(jsonb_object_agg(x.name,x.names),'{}') from (select mine.name,jsonb_agg(a.alias order by a.alias) names from mine join papa_catalog_artist_aliases a on papa_catalog_normalize(a.canonical)=mine.k and papa_catalog_normalize(a.alias)<>mine.k group by mine.name) x),
  'types',(select coalesce(jsonb_object_agg(mine.name,t.type),'{}') from mine cross join lateral (select papa_catalog_performer_of(mine.name) type) t where t.type<>''));
$$;
create or replace function papa_catalog_singer_types(names text[]) returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_object_agg(x.name,x.type),'{}') from (select n name,papa_catalog_performer_of(n) type from (select distinct unnest(names[1:20]) n) q) x where x.type<>'';
$$;
-- 最多拿幾首；拿了先鎖 10 分鐘，伺服器中途斷掉也會自己再排。
create or replace function papa_catalog_check_claim(max_rows int default 4,only_id uuid default null) returns jsonb language plpgsql security definer set search_path=public as $$
declare k papa_catalog_checks;c papa_catalog_candidates;v papa_catalog_variants;plan jsonb;out_rows jsonb='[]';
begin
 for k in select * from papa_catalog_checks where state='queued' and (only_id is null and not_before<=now() or id=only_id) order by candidate_id is null,not_before,created_at limit greatest(1,least(coalesce(max_rows,4),10)) for update skip locked loop
  if k.candidate_id is not null then
   select * into c from papa_catalog_candidates where id=k.candidate_id;
   if c.status<>'pending' or c.source_hash<>k.source_hash then delete from papa_catalog_checks where id=k.id;continue;end if;
   plan=papa_catalog_auto_plan(c);
   -- 等的時候曲庫剛好有了、或歌刪掉了：不用查
   if plan is null or plan->>'rule' in ('same','skip','off') then perform papa_catalog_auto_judge(c.id);continue;end if;
   plan=plan||jsonb_build_object('versionClear',plan->>'label'='' or papa_catalog_version_clear(plan->>'label'),'typed',jsonb_build_object('title',c.title,'artist',c.artist,'versionLabel',c.version_label));
  else
   select * into v from papa_catalog_variants where id=k.variant_id and active;
   if not found then delete from papa_catalog_checks where id=k.id;continue;end if;
   plan=jsonb_build_object('rule','library','title',v.title,'artist',v.artist,'label',v.version_label,'performer',papa_catalog_performer_name(v.performer_type_text),'language',papa_catalog_language_name(v.language_text),'versionClear',true);
  end if;
  update papa_catalog_checks set tries=tries+1,not_before=now()+interval '10 minutes',updated_at=clock_timestamp() where id=k.id;
  out_rows=out_rows||jsonb_build_array(plan||jsonb_build_object('id',k.id,'source',k.source_hash,'tries',k.tries+1,'hints',papa_catalog_check_hints(plan->>'title',plan->>'artist',k.variant_id)));
 end loop;
 return out_rows;
end $$;
-- 交回結果。ok＝歌名、歌手、類型都查到而且一樣 → 自己加；不 ok → 留給總裁，曲庫一個字都不動。
create or replace function papa_catalog_check_save(check_id uuid,source text,ok boolean,fields jsonb,found_data jsonb,official_title text default '') returns text language plpgsql security definer set search_path=public as $$
declare k papa_catalog_checks;c papa_catalog_candidates;plan jsonb;other jsonb;
begin
 perform pg_advisory_xact_lock(hashtext('papa_catalog_judge'));
 select * into k from papa_catalog_checks where id=check_id for update;
 -- 查的時候歌又改了：這次的答案不算，已經重新排隊了
 if not found or k.state<>'queued' or k.source_hash<>coalesce(source,'') then return 'stale';end if;
 if coalesce(ok,false) and k.candidate_id is not null then
  select * into c from papa_catalog_candidates where id=k.candidate_id for update;
  if not found or c.status<>'pending' or c.source_hash<>k.source_hash then delete from papa_catalog_checks where id=k.id;return 'stale';end if;
  c.edited_metadata=coalesce(c.edited_metadata,'{}')||coalesce(fields,'{}');
  plan=papa_catalog_auto_plan(c);if plan is null then return 'stale';end if;
  -- 只是繁簡或數字寫法不同（愛情三十六計／愛情36計）：正式寫法的那首曲庫已經有了，就接到那首，不多出一首
  if plan->>'rule'<>'same' and trim(coalesce(official_title,''))<>'' then
   c.edited_metadata=c.edited_metadata||jsonb_build_object('title',left(trim(official_title),300));other=papa_catalog_auto_plan(c);
   if other->>'rule'='same' then plan=other;end if;
  end if;
  perform set_config('papa.catalog_auto',c.streamer_id||'|'||c.song_id,true);
  perform papa_catalog_auto_apply(c,plan,'system');
  perform set_config('papa.catalog_auto','',true);
 end if;
 update papa_catalog_checks set state=case when coalesce(ok,false) then 'done' else 'look' end,outcome=case when coalesce(ok,false) then 'passed' else '' end,found=coalesce(found_data,'{}'),updated_at=clock_timestamp() where id=k.id;
 return case when coalesce(ok,false) then 'passed' else 'look' end;
end $$;
-- 資料庫暫時連不上：等一下再查，越等越久；一整天都查不到就交給總裁看。
create or replace function papa_catalog_check_later(check_id uuid,note text) returns text language plpgsql security definer set search_path=public as $$
declare k papa_catalog_checks;
begin
 select * into k from papa_catalog_checks where id=check_id and state='queued' for update;if not found then return 'stale';end if;
 -- 曲庫本來就有的歌查不了就算了，不拿出來問
 if k.tries>=8 and k.variant_id is not null then update papa_catalog_checks set state='done',outcome='skipped',updated_at=clock_timestamp() where id=k.id;return 'skipped';end if;
 if k.tries>=8 then update papa_catalog_checks set state='look',found=jsonb_build_object('kind','offline','note',left(coalesce(note,''),80)),updated_at=clock_timestamp() where id=k.id;return 'look';end if;
 update papa_catalog_checks set not_before=now()+make_interval(mins=>least(360,5*power(2,k.tries)::int)),found=jsonb_build_object('note',left(coalesce(note,''),80)),updated_at=clock_timestamp() where id=k.id;
 return 'later';
end $$;
create or replace function papa_catalog_check_due() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from papa_catalog_checks where state='queued' and not_before<=now()); $$;

-- ── 要總裁看一眼的 ──
-- 還需要看的：歌還在、還沒有人處理過；曲庫舊歌的話，還在曲庫、查完之後沒有人改過。別的地方先處理掉的，這裡自己就不見。
create or replace function papa_catalog_checks_open() returns setof papa_catalog_checks language sql stable security definer set search_path=public as $$
 select k.* from papa_catalog_checks k where k.state='look' and case when k.variant_id is null
  then exists(select 1 from papa_catalog_candidates c join papa_v2_entities e on e.kind='songs' and e.id=c.song_id and e.data->>'streamer_id'=c.streamer_id where c.id=k.candidate_id and c.status='pending' and c.source_hash=k.source_hash)
  else exists(select 1 from papa_catalog_variants v where v.id=k.variant_id and v.active and v.updated_at<=k.updated_at) end;
$$;
-- only_library：false 主播新加的；true 曲庫本來就有的（整批核對時找到怪怪的）。分開看，新歌才不會被淹沒。
create or replace function papa_catalog_check_page(page_limit int default 10,page_offset int default 0,only_library boolean default false) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare rows_json jsonb;n int;
begin
 if page_limit is null or page_offset is null or page_limit<1 or page_limit>50 or page_offset<0 or page_offset>10000 then raise exception 'CATALOG_PAGE_LIMIT';end if;
 select count(*) into n from papa_catalog_checks_open() where (variant_id is not null)=coalesce(only_library,false);
 select coalesce(jsonb_agg(row_json order by created_at desc,id),'[]') into rows_json from (
  select k.id,k.created_at,jsonb_strip_nulls(jsonb_build_object('id',k.id,'kind',case when k.variant_id is null then 'song' else 'library' end,'updatedAt',k.updated_at,'at',k.created_at,
   'title',coalesce(c.title,v.title),'artist',coalesce(c.artist,v.artist),'versionLabel',coalesce(c.version_label,v.version_label),'language',coalesce(c.language_text,v.language_text),'performerType',coalesce(c.performer_type_text,v.performer_type_text),
   'streamerId',c.streamer_id,'streamerCount',case when v.id is not null then (select count(distinct l.streamer_id) from papa_catalog_song_links l where l.variant_id=v.id) end,'found',k.found)) row_json
  from papa_catalog_checks_open() k left join papa_catalog_candidates c on c.id=k.candidate_id left join papa_catalog_variants v on v.id=k.variant_id
  where (k.variant_id is not null)=coalesce(only_library,false) order by k.created_at desc,k.id limit page_limit offset page_offset) q;
 -- stuck：伺服器查過但連不上的，她打開頁面時可以用手機代查
 return jsonb_build_object('rows',rows_json,'total',n,'hasMore',page_offset+page_limit<n,'summary',papa_catalog_auto_summary(),
  'stuck',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'artist',x.artist) order by x.created_at),'[]') from (select k.id,c.title,papa_catalog_artist_canonical(c.artist) artist,k.created_at from papa_catalog_checks k join papa_catalog_candidates c on c.id=k.candidate_id where k.state='queued' and k.tries>0 and k.not_before>now() and k.updated_at<now()-interval '90 seconds' order by k.created_at limit 5) x));
end $$;
-- 主播歌本上這一首的字跟著改對（跟總裁改曲庫資料時用同一條路）；歌本裡已經有同名同歌手的就不改，免得變成兩首一樣的。
create or replace function papa_catalog_song_text(room text,song text,variant uuid,title_text text,artist_text text,actor_id text) returns boolean language plpgsql security definer set search_path=public as $$
declare data_now jsonb;rev bigint;room_space text;
begin
 select data into data_now from papa_v2_entities where kind='songs' and id=song and data->>'streamer_id'=room;
 if data_now is null or trim(coalesce(title_text,''))='' or trim(coalesce(artist_text,''))='' or data_now->>'title'=title_text and data_now->>'artist'=artist_text then return false;end if;
 if exists(select 1 from papa_v2_entities o where o.kind='songs' and o.id<>song and o.data->>'streamer_id'=room and papa_catalog_normalize(o.data->>'title')=papa_catalog_normalize(title_text) and papa_catalog_normalize(o.data->>'artist')=papa_catalog_normalize(artist_text)) then return false;end if;
 select space_id into room_space from papa_space_streamers where streamer_id=room;
 select revision into rev from papa_v2_revision where id=1;
 perform papa_room_admin_commit(rev,jsonb_build_array(jsonb_build_object('kind','songs','id',song,'data',jsonb_build_object('songId',song,'streamer_id',room,'title',title_text,'artist',artist_text))),'[]'::jsonb,
  jsonb_build_object('role','super_admin','action','catalog_master_sync','streamer_id',room,'space_id',room_space,'catalog_actor',actor_id,'variant_id',variant),'[]'::jsonb,room);
 update papa_catalog_candidates c set status='approved',reviewed_by=actor_id,reviewed_at=now(),updated_at=clock_timestamp() where c.streamer_id=room and c.song_id=song;
 update papa_catalog_song_links l set source_hash=c.source_hash from papa_catalog_candidates c where l.streamer_id=room and l.song_id=song and l.variant_id=variant and c.streamer_id=l.streamer_id and c.song_id=l.song_id;
 return true;
end $$;
-- 總裁決定：fields 是最後要用的歌名、歌手、版本、類型、語言（沒給的照原本）。action：save 加進曲庫（或改好）／leave 不放進曲庫（曲庫本來就有的＝沒錯，不用改）
create or replace function papa_catalog_check_decide(check_id uuid,expected_updated timestamptz,action text,fields jsonb,actor_id text) returns jsonb language plpgsql security definer set search_path=public as $$
declare k papa_catalog_checks;c papa_catalog_candidates;v papa_catalog_variants;twin papa_catalog_variants;plan jsonb;target uuid;typed_artist text;new_artist text;learned boolean=false;synced boolean=false;again int=0;result jsonb;meta jsonb=coalesce(fields,'{}');
begin
 if coalesce(actor_id,'')='' or action not in ('save','leave') or jsonb_typeof(meta)<>'object' or exists(select 1 from jsonb_each(meta) kv where kv.key not in ('title','artist','language','performerType','versionLabel') or jsonb_typeof(kv.value)<>'string' or length(kv.value #>> '{}')>300)
  or meta ? 'title' and trim(meta->>'title')='' or meta ? 'artist' and trim(meta->>'artist')='' then raise exception 'CATALOG_METADATA_INVALID';end if;
 perform 1 from papa_v2_revision where id=1 for update;
 perform pg_advisory_xact_lock(hashtext('papa_catalog_judge'));
 select * into k from papa_catalog_checks where id=check_id for update;
 if not found or k.state<>'look' or k.updated_at is distinct from expected_updated then raise exception 'CATALOG_SELECTION_STALE';end if;

 if k.variant_id is not null then
  select * into v from papa_catalog_variants where id=k.variant_id and active;if not found then raise exception 'CATALOG_SELECTION_STALE';end if;
  if action='save' and meta<>'{}' then
   meta=jsonb_build_object('title',coalesce(meta->>'title',v.title),'artist',coalesce(meta->>'artist',v.artist),'versionLabel',coalesce(meta->>'versionLabel',v.version_label))
    ||case when meta ? 'performerType' then jsonb_build_object('performerTypeId',(select id from papa_catalog_performer_types where name=meta->>'performerType')) else '{}'::jsonb end||case when meta ? 'language' then jsonb_build_object('languageId',(select id from papa_catalog_languages where name=meta->>'language')) else '{}'::jsonb end;
   -- 改好之後跟曲庫另一首一模一樣：併到那一首，不留兩筆
   select * into twin from papa_catalog_variants x where x.active and x.id<>v.id and papa_catalog_normalize(x.title)=papa_catalog_normalize(meta->>'title') and papa_catalog_artist_set(x.artist)=papa_catalog_artist_set(meta->>'artist') and papa_catalog_version_key(x.version_label,x.version_kind)=papa_catalog_version_key(meta->>'versionLabel',v.version_kind) order by x.created_at limit 1;
   if found then result=papa_catalog_merge_same_versions(array[v.id,twin.id],twin.id,jsonb_build_object(v.id::text,v.updated_at,twin.id::text,twin.updated_at),actor_id);target=twin.id;
   else result=papa_catalog_update_variant_synced(v.id,meta,null,v.updated_at,actor_id);target=v.id;end if;
  end if;
  update papa_catalog_checks set state='done',outcome=case when target is null then 'kept' else 'fixed' end,decided_by=actor_id,updated_at=clock_timestamp() where id=k.id;
  return jsonb_build_object('ok',true,'variantId',target,'merged',twin.id is not null);
 end if;

 select * into c from papa_catalog_candidates where id=k.candidate_id for update;
 if not found or c.status<>'pending' or c.source_hash<>k.source_hash then raise exception 'CATALOG_SELECTION_STALE';end if;
 if action='leave' then
  delete from papa_catalog_song_links where streamer_id=c.streamer_id and song_id=c.song_id;
  update papa_catalog_candidates set status='removed',reviewed_by=actor_id,reviewed_at=now(),updated_at=clock_timestamp() where id=c.id;
  update papa_catalog_checks set state='done',outcome='left',decided_by=actor_id,updated_at=clock_timestamp() where id=k.id;
  insert into papa_catalog_audit(actor_id,action,candidate_ids,details) values(actor_id,'candidate_left',array[c.id],jsonb_build_object('title',c.title,'artist',c.artist));
  return jsonb_build_object('ok',true,'left',true);
 end if;
 typed_artist=trim(c.artist);
 c.edited_metadata=coalesce(c.edited_metadata,'{}')||meta;
 update papa_catalog_candidates set edited_metadata=c.edited_metadata where id=c.id;
 plan=papa_catalog_auto_plan(c);
 -- 她說要放，就算以前拿掉過也放回去；歌剛好刪掉就不用放
 if plan->>'rule'='off' then plan=jsonb_build_object('rule','new','title',trim(coalesce(c.edited_metadata->>'title',c.title)),'artist',papa_catalog_artist_canonical(coalesce(c.edited_metadata->>'artist',c.artist)),'label',trim(coalesce(c.edited_metadata->>'versionLabel',c.version_label,'')),'language',papa_catalog_language_name(coalesce(c.edited_metadata->>'language',c.language_text)),'performer',papa_catalog_performer_name(coalesce(c.edited_metadata->>'performerType',c.performer_type_text)));end if;
 if plan is null or plan->>'rule'='skip' and (plan->>'gone')::boolean then raise exception 'CATALOG_SELECTION_STALE';end if;
 if plan->>'rule'='skip' then raise exception 'CATALOG_METADATA_INVALID';end if;
 target=papa_catalog_auto_apply(c,plan,actor_id);
 update papa_catalog_checks set state='done',outcome=case when meta ?| array['title','artist'] then 'fixed' else 'kept' end,decided_by=actor_id,updated_at=clock_timestamp() where id=k.id;
 select * into v from papa_catalog_variants where id=target;
 -- 改的是錯字：主播歌本上的字一起改好
 -- （歌本那邊剛好改不了也沒關係，曲庫照樣放好，畫面上看到的是曲庫的字）
 if meta ?| array['title','artist'] then begin synced=papa_catalog_song_text(c.streamer_id,c.song_id,target,v.title,v.artist,actor_id);exception when others then synced=false;end;end if;
 -- 歌手只差一個字、而且打的那個名字曲庫沒有這個人 → 記住這個錯字，下次自動改好，不用再問
 new_artist=v.artist;
 if meta ? 'artist' and papa_catalog_one_char_apart(papa_catalog_normalize(typed_artist),papa_catalog_normalize(new_artist)) and typed_artist !~ '[／/、,，&＆+＋]' and new_artist !~ '[／/、,，&＆+＋]'
  and not exists(select 1 from papa_catalog_variants x where x.active and papa_catalog_normalize(x.artist)=papa_catalog_normalize(typed_artist)) then
  insert into papa_catalog_artist_aliases(alias,canonical,note) values(typed_artist,new_artist,'錯字（總裁改過）') on conflict(alias) do nothing;learned=found;
 end if;
 -- 同一位歌手還有別首在等（同一個錯字、或只差不知道他是男是女）：重新核對一次，多半會自己過，不用再問
 update papa_catalog_checks x set state='queued',tries=0,not_before=now(),found='{}',updated_at=clock_timestamp() from papa_catalog_candidates p where x.state='look' and p.id=x.candidate_id and p.artist_key=papa_catalog_normalize(typed_artist) and (learned or x.found ? 'type' and coalesce(new_artist,'')<>'' and papa_catalog_normalize(new_artist)=papa_catalog_normalize(papa_catalog_artist_canonical(typed_artist)));
 get diagnostics again=row_count;
 return jsonb_build_object('ok',true,'variantId',target,'rule',plan->>'rule','synced',synced,'learned',learned,'again',again);
end $$;

-- ── 歌本一存檔就判斷。這裡出錯也不會影響主播存歌 ──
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
   edited_metadata='{}',status='pending',reviewed_by=null,reviewed_at=null,updated_at=now()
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
    -- 系統自己加的、只有這位主播在用的，語言曲庫跟著改；原本的歌、別的主播也在用的就不動
    select v.* into kept from papa_catalog_variants v join papa_catalog_song_links l on l.variant_id=v.id where l.streamer_id=fresh.streamer_id and l.song_id=fresh.song_id;
    if kept.origin='auto' and old_row.language_text<>fresh.language_text and not papa_catalog_human_touched(kept.id) and not exists(select 1 from papa_catalog_song_links l join papa_v2_entities e on e.kind='songs' and e.id=l.song_id where l.variant_id=kept.id and l.song_id<>fresh.song_id) then
     language_value=papa_catalog_language_name(fresh.language_text);
     if language_value<>'' then update papa_catalog_variants set language_id=(select id from papa_catalog_languages where name=language_value),language_text=language_value,updated_at=clock_timestamp() where id=kept.id;end if;
    end if;
    return NEW;
   end if;
  end if;
  perform papa_catalog_auto_judge(fresh.id);
 exception when others then null;
 end;
 return NEW;
end $$;

-- 以前每加一首就通知「有 N 首新歌待審核」。現在大多自己放好了，只有要她看的才通知一次。
drop trigger if exists papa_catalog_pending_notice_t on papa_catalog_candidates;
create or replace function papa_catalog_look_notice() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare n int;msg text;hit uuid;
begin
 begin
  if new.state<>'look' or new.candidate_id is null or tg_op='UPDATE' and old.state='look' then return null;end if;
  select count(*) into n from papa_catalog_checks_open() where candidate_id is not null;
  msg='共同曲庫有 '||n||' 首新歌要妳看一下';
  select id into hit from papa_notifications where recipient='__super__' and entity_id='catalog-review' and read_at is null order by created_at desc limit 1;
  if hit is not null then update papa_notifications set body=msg where id=hit;
  else insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body,entity_id,space_id) values('papa','共同曲庫','__super__','system',2,msg,'catalog-review','space-001');end if;
 exception when others then null;
 end;
 return null;
end $$;
drop trigger if exists papa_catalog_look_notice_t on papa_catalog_checks;
create trigger papa_catalog_look_notice_t after insert or update of state on papa_catalog_checks for each row execute function papa_catalog_look_notice();

-- ── 最近加進來的：系統自己核對、自己加的歌，覺得不對可以改 ──
-- 曲庫本來就有、直接接上的佔大多數，不用特別看，所以分開算（same）。
create or replace function papa_catalog_auto_summary() returns jsonb language sql stable security definer set search_path=public as $$
 select x.j||jsonb_build_object('look',(select count(*) from papa_catalog_checks_open() where candidate_id is not null),'old',(select count(*) from papa_catalog_checks_open() where variant_id is not null),'queued',(select count(*) from papa_catalog_checks where state='queued'),'issues',(select count(*) from papa_catalog_issue_reports where status='pending'))
 from (select jsonb_build_object('total',count(*) filter(where r not in ('same','exact')),'same',count(*) filter(where r in ('same','exact'))) j
 from (select substr(reviewed_by,6) r from papa_catalog_candidates where reviewed_by like 'auto:%' and reviewed_by<>'auto:gone' and reviewed_at>now()-interval '30 days') y) x;
$$;
create or replace function papa_catalog_recent(page_limit int default 20,page_offset int default 0,only_kind text default '') returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare picked text[];rows_json jsonb;n int;
begin
 if page_limit is null or page_offset is null or page_limit<1 or page_limit>50 or page_offset<0 or page_offset>10000 or coalesce(only_kind,'') not in ('','same') then raise exception 'CATALOG_PAGE_LIMIT';end if;
 picked=case coalesce(only_kind,'') when 'same' then array['auto:same','auto:exact'] else array['auto:new','auto:version','auto:cover','auto:skip','auto:off'] end;
 select count(*) into n from papa_catalog_candidates c where c.reviewed_by like 'auto:%' and c.reviewed_by=any(picked);
 select coalesce(jsonb_agg(row_json order by at desc,id desc),'[]') into rows_json from (
  select c.id,c.reviewed_at at,jsonb_strip_nulls(jsonb_build_object('id',c.id,'songId',c.song_id,'streamerId',c.streamer_id,'title',c.title,'artist',c.artist,'versionLabel',c.version_label,'language',c.language_text,'performerType',c.performer_type_text,
   'sourceHash',c.source_hash,'updatedAt',c.updated_at,'at',c.reviewed_at,'rule',substr(c.reviewed_by,6),'checked',case when exists(select 1 from papa_catalog_checks k where k.candidate_id=c.id and k.outcome='passed') then true end,
   'variant',case when v.id is not null then jsonb_build_object('variantId',v.id,'familyId',v.family_id,'title',v.title,'artist',v.artist,'versionLabel',v.version_label,'versionKind',v.version_kind,'language',coalesce(l.name,v.language_text),'performerType',coalesce(p.name,v.performer_type_text),'updatedAt',v.updated_at,
    'versions',(select count(*) from papa_catalog_variants x where x.family_id=v.family_id and x.active)) end,
   'beside',case when c.reviewed_by in ('auto:version','auto:cover') then (select jsonb_build_object('variantId',x.id,'title',x.title,'artist',x.artist,'versionLabel',x.version_label) from papa_catalog_variants x where x.family_id=v.family_id and x.active and x.id<>v.id order by x.created_at limit 1)
    when c.reviewed_by='auto:new' then (select jsonb_build_object('variantId',x.id,'title',x.title,'artist',x.artist,'versionLabel',x.version_label) from papa_catalog_variants x where x.active and x.family_id<>v.family_id and papa_catalog_normalize(x.title)=papa_catalog_normalize(v.title) order by x.created_at,x.id limit 1) end)) row_json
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
 return result;
end $$;


revoke all on function papa_catalog_version_key(text,text),papa_catalog_artist_set(text),papa_catalog_artist_canonical(text),papa_catalog_version_clear(text),papa_catalog_one_char_apart(text,text),papa_catalog_language_name(text),papa_catalog_performer_name(text),papa_catalog_performer_of(text),papa_catalog_human_touched(uuid),
 papa_catalog_look_alikes(text,text),papa_catalog_tidy_variant(uuid),papa_catalog_link_moved(),papa_catalog_auto_lock(),papa_catalog_auto_plan(papa_catalog_candidates),papa_catalog_auto_apply(papa_catalog_candidates,jsonb,text),papa_catalog_auto_judge(uuid),
 papa_catalog_check_hints(text,text,uuid),papa_catalog_singer_types(text[]),papa_catalog_check_claim(int,uuid),papa_catalog_check_save(uuid,text,boolean,jsonb,jsonb,text),papa_catalog_check_later(uuid,text),papa_catalog_check_due(),papa_catalog_checks_open(),papa_catalog_check_page(int,int,boolean),papa_catalog_song_text(text,text,uuid,text,text,text),papa_catalog_check_decide(uuid,timestamptz,text,jsonb,text),papa_catalog_look_notice(),
 papa_catalog_auto_summary(),papa_catalog_recent(int,int,text),papa_catalog_redecide_options(uuid),papa_catalog_redecide(uuid,timestamptz,text,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function papa_catalog_auto_judge(uuid),papa_catalog_singer_types(text[]),papa_catalog_check_claim(int,uuid),papa_catalog_check_save(uuid,text,boolean,jsonb,jsonb,text),papa_catalog_check_later(uuid,text),papa_catalog_check_due(),papa_catalog_check_page(int,int,boolean),papa_catalog_check_decide(uuid,timestamptz,text,jsonb,text),
 papa_catalog_auto_summary(),papa_catalog_recent(int,int,text),papa_catalog_redecide_options(uuid),papa_catalog_redecide(uuid,timestamptz,text,uuid,jsonb,text) to service_role;

-- 每分鐘看一眼有沒有要核對的；沒有就什麼都不做，不連伺服器、不花流量。
-- 上線時還在等審核的歌，照新的方式排隊核對
select papa_catalog_auto_judge(id) from papa_catalog_candidates where status='pending' order by created_at;

select cron.schedule('papa-catalog-check','* * * * *',$cron$
 select net.http_post(
  url:='https://zwhcgqwbtummydapuori.supabase.co/functions/v1/party-api',
  headers:='{"Content-Type":"application/json"}'::jsonb,
  body:=jsonb_build_object('op','catalogCheckWorker','secret',(select value->>'secret' from public.papa_notice_config where id='worker')),
  timeout_milliseconds:=120000
 ) where public.papa_catalog_check_due();
$cron$);
