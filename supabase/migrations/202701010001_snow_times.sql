-- 12.31-SNOW.21 玩雪（怕怕 1/1）：生前的樣貌不寫「第 1 版、第 2 版」，改寫幾點堆好、幾點被誰砸光、幾點又重新堆好。
-- 總覽多給 built＝那一個最後一次堆好的時間（papa_snow_past.saved_at，本來就有記）；現在這一個的也給。其他都沒變，party-api 不用重新部署。
-- 樣子一張都不刪：papa_snow_past 沒有動。回滾：ops/snow-times-rollback-20270101.sql（只是不給時間，畫面會寫不知道幾點）。

create or replace function public.papa_snow_hitters(requested_space text,actor jsonb,target bigint,requested_page integer) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare viewer bigint;answer jsonb;size constant integer:=10;
begin
 viewer=papa_snow_seen(requested_space,actor);
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space) then raise exception 'SNOW_PERSON_MISSING';end if;
 if requested_page>90000 then
  with old as materialized(select x.*,row_number() over(order by x.gone_at,x.id) v,count(*) over() c from papa_snow_past x where x.person_id=target and not x.hidden),
  names as materialized(select * from papa_snow_names(requested_space))
  select jsonb_build_object('id',p.id,'hits',p.hits,'made',p.made,'built',p.saved_at,'was',case when requested_page=100000 then p.whole end,'w',case when requested_page=100000 then p.work end,'gone',p.work is null and p.gone_at is not null,
   'list',case when requested_page=100000 then (select coalesce(jsonb_agg(jsonb_build_object('v',o.v,'built',o.saved_at,'at',o.gone_at,'by',(select n.name from names n where n.person_id=o.by_id),'words',o.words,'has',o.work is not null,'swap',o.swapped) order by o.v),'[]'::jsonb) from old o) end,
   'look',(select jsonb_build_object('v',o.v,'w',o.work,'now',o.stood) from old o where o.v=case when requested_page<100000 then requested_page-90000 when p.whole is null then o.c end),
   'total',0,'pages',1,'page',1,'rows','[]'::jsonb) into answer from papa_snow_people p where p.id=target;
  return answer;
 end if;
 with line as materialized(
  select h.from_id,h.n,h.last_at,p.kind,p.work is not null has_work,coalesce(n.name,case when h.from_id=viewer then papa_snow_own_name(h.from_id) end,'玩家') name,n.person_id is not null known,
   row_number() over(order by h.n desc,h.last_at desc,h.from_id) place
  from papa_snow_hits h join papa_snow_people p on p.id=h.from_id left join papa_snow_names(requested_space) n on n.person_id=h.from_id where h.to_id=target
 ),info as (select count(*)::int total,greatest(1,ceil(count(*)/size::numeric)::int) pages from line),
 spot as (select total,pages,least(pages,greatest(1,coalesce(requested_page,1))) page from info)
 select jsonb_build_object('total',spot.total,'pages',spot.pages,'page',spot.page,'hits',(select p.hits from papa_snow_people p where p.id=target),
  'rows',coalesce((select jsonb_agg(jsonb_build_object('place',l.place,'id',l.from_id,'kind',l.kind,'name',l.name,'n',l.n,'show',l.has_work and l.known,'me',l.from_id is not distinct from viewer) order by l.place)
   from line l where l.place>(spot.page-1)*size and l.place<=spot.page*size),'[]'::jsonb)) into answer from spot;
 return answer;
end $$;
