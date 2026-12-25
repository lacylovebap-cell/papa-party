-- 共同曲庫（12.26-CAT.2）：「正在核對 N 首新歌」只算主播新加的；曲庫原本的歌另外算（oldQueued），整批核對時才不會寫成有一千多首新歌。
-- 只改這個數字怎麼算，不動任何歌。回滾：重跑 202612260003 裡的 papa_catalog_auto_summary。
create or replace function papa_catalog_auto_summary() returns jsonb language sql stable security definer set search_path=public as $$
 select x.j||jsonb_build_object('look',(select count(*) from papa_catalog_checks_open() where candidate_id is not null),'old',(select count(*) from papa_catalog_checks_open() where variant_id is not null),
  'queued',(select count(*) from papa_catalog_checks where state='queued' and candidate_id is not null),'oldQueued',(select count(*) from papa_catalog_checks where state='queued' and variant_id is not null),
  'issues',(select count(*) from papa_catalog_issue_reports where status='pending'))
 from (select jsonb_build_object('total',count(*) filter(where r not in ('same','exact')),'same',count(*) filter(where r in ('same','exact'))) j
 from (select substr(reviewed_by,6) r from papa_catalog_candidates where reviewed_by like 'auto:%' and reviewed_by<>'auto:gone' and reviewed_at>now()-interval '30 days') y) x;
$$;
