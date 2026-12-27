-- 12.28-SNOW.3 玩雪：被砸每滿 500 下掉一顆雪球（原本 1000），照每個雪人被砸的總次數算，現在已經被砸的直接補掉。
-- 記下每個人總共掉了幾顆、扣了幾公斤，雪人上面用小字顯示。拿掉 SNOW.2 的「從上線那時開始算」（drop_base）。
-- 回滾：ops/snow-500-rollback-20261228.sql（掉的雪球不會長回來）
alter table public.papa_snow_people add column lost_n integer not null default 0 check(lost_n>=0);
alter table public.papa_snow_people add column lost_kg integer not null default 0 check(lost_kg>=0);
create function public.papa_snow_balls(w jsonb) returns integer
language sql immutable set search_path=public as $$
 select count(*)::int from jsonb_array_elements(coalesce(w->'p','[]'::jsonb)) e where e->>0='b'
$$;
revoke all on function public.papa_snow_balls(jsonb) from public,anon,authenticated;
grant execute on function public.papa_snow_balls(jsonb) to service_role;
-- 現在已經被砸的：照總次數一次補掉（例如 1000 下＝掉 2 顆）。SNOW.2 已經照 1000 下掉過的算進去，不重複掉。
with due as (select p.id,p.work old,floor((p.hits-p.drop_base)/1000.0)::int before,
  papa_snow_chip(p.work,greatest(0,floor(p.hits/500.0)::int-floor((p.hits-p.drop_base)/1000.0)::int)) new
 from public.papa_snow_people p where p.work is not null and p.hits>=500)
update public.papa_snow_people p set work=due.new,
 kg=greatest(0,p.kg-round(papa_snow_ball_kg(due.old)-papa_snow_ball_kg(due.new))::int),
 lost_n=due.before+papa_snow_balls(due.old)-papa_snow_balls(due.new),
 lost_kg=round(papa_snow_ball_kg(due.old)-papa_snow_ball_kg(due.new))::int
from due where p.id=due.id;
create or replace function public.papa_snow_save(requested_space text,actor jsonb,save_id uuid,new_work jsonb,new_words text,add_made integer,add_kg integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;person papa_snow_people;today date:=(now() at time zone 'Asia/Taipei')::date;used integer;allow integer;weight integer;said text:=btrim(coalesce(new_words,''));
begin
 if save_id is null or jsonb_typeof(new_work) is distinct from 'object' or new_work->>'v' is distinct from '3' or jsonb_typeof(new_work->'p') is distinct from 'array'
  or jsonb_array_length(new_work->'p') not between 1 and 300 or octet_length(new_work::text)>40000 or char_length(said)>10 or said ~ '[[:cntrl:]]'
  or add_made is null or add_made not between 0 and 12 or add_kg is null or add_kg not between 0 and 60000 then raise exception 'SNOW_INPUT_INVALID';end if;
 who=papa_snow_person(requested_space,actor);
 select * into person from papa_snow_people p where p.id=who for no key update;
 if person.last_save is distinct from save_id then
  used=case when person.day=today then person.day_made else 0 end;allow=least(add_made,greatest(0,200-used));
  weight=case when add_made=0 then least(add_kg,2000) when allow=0 then 0 else least(add_kg,allow*1000+2000) end;
  update papa_snow_people p set work=jsonb_build_object('v',3,'p',new_work->'p'),words=said,work_no=p.work_no+case when p.work is distinct from jsonb_build_object('v',3,'p',new_work->'p') then 1 else 0 end,
   made=p.made+allow,kg=p.kg+weight,day=today,day_made=used+allow,saved_at=now(),last_save=save_id where p.id=who;
 end if;
 return papa_snow_card(who,who);
end $$;
create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'lost_n',p.lost_n,'lost_kg',p.lost_kg,'at',p.saved_at,'me',p.id=viewer,
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p where p.id=target
$$;
create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;lost integer:=0;chipped jsonb;old jsonb;gone integer:=0;fell integer:=0;all_n integer;all_kg integer;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg into total,old,all_n,all_kg;
 -- 被砸的總次數每滿 500 下掉一顆雪球（換新作品也照總次數算），公斤一起扣，堆的人要自己補回來。
 lost=floor(total/500.0)::int-floor((total-times)/500.0)::int;
 if lost>0 and old is not null then chipped=papa_snow_chip(old,lost);
  fell=papa_snow_balls(old)-papa_snow_balls(chipped);gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
  if fell>0 then update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;else chipped=null;gone=0;end if;end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'w',chipped);
end $$;
alter table public.papa_snow_people drop column drop_base;
