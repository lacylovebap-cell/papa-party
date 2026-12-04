-- 12.05-ART.1 歌手記憶：同一位歌手的不同寫法／錯字 → 正式名稱（以維基百科為準）。
create table if not exists public.papa_catalog_artist_aliases(alias text primary key, canonical text not null, note text, created_at timestamptz not null default now());
alter table public.papa_catalog_artist_aliases enable row level security;
revoke all on public.papa_catalog_artist_aliases from anon, authenticated;
insert into public.papa_catalog_artist_aliases(alias,canonical,note) values
 ('張紹涵','張韶涵','錯字'),('瘐澄慶','庾澄慶','錯字'),('郭書搖','郭書瑤','錯字'),('鞠靖禕','鞠婧禕','錯字'),
 ('aMEI張惠妹','張惠妹','別名'),('aMEI','張惠妹','別名'),('阿妹','張惠妹','別名'),('阿密特','張惠妹','別名'),
 ('F.I.R','飛兒樂團','別名'),('F.I.R.','飛兒樂團','別名'),('F.I.R飛兒樂團','飛兒樂團','別名'),('F.I.R.飛兒樂團','飛兒樂團','別名'),('飛兒樂團F.I.R','飛兒樂團','別名'),
 ('李千娜','李千那','改名'),('吳克羣','吳克群','異體字'),('一只白羊','一隻白羊','簡繁'),('Selina','任家萱','別名'),('哈林','庾澄慶','別名')
on conflict (alias) do nothing;
