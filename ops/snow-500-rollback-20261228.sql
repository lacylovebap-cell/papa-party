-- 回滾 202612280006_snow_500.sql：回到 SNOW.2（1000 下掉一顆、從上線那時開始算）。已經掉的雪球和扣掉的公斤不會長回來。
alter table public.papa_snow_people add column if not exists drop_base integer not null default 0;
update public.papa_snow_people set drop_base=hits;
create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'at',p.saved_at,'me',p.id=viewer,
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p where p.id=target
$$;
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
  update papa_snow_people p set work=jsonb_build_object('v',3,'p',new_work->'p'),words=said,work_no=p.work_no+case when p.work is distinct from jsonb_build_object('v',3,'p',new_work->'p') then 1 else 0 end,drop_base=case when p.work is distinct from jsonb_build_object('v',3,'p',new_work->'p') then p.hits else p.drop_base end,
   made=p.made+allow,kg=p.kg+weight,day=today,day_made=used+allow,saved_at=now(),last_save=save_id where p.id=who;
 end if;
 return papa_snow_card(who,who);
end $$;
create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;base integer;lost integer:=0;chipped jsonb;old jsonb;gone integer:=0;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.drop_base into total,base;
 -- 每被砸 1000 次掉一塊（從這個作品存好那時算起），堆的人要自己補回來。
 lost=floor((total-base)/1000.0)::int-floor((total-times-base)/1000.0)::int;
 -- 掉下來的雪球重量也從公斤扣掉（跟畫面上算法一樣：一顆＝半徑²×π÷100 公斤）。
 if lost>0 then select p.work into old from papa_snow_people p where p.id=target;chipped=papa_snow_chip(old,lost);
  gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
  if chipped is distinct from old then update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone) where p.id=target;else chipped=null;end if;end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',case when chipped is null then 0 else lost end,'kg_lost',case when chipped is null then 0 else gone end,'w',chipped);
end $$;
drop function if exists public.papa_snow_balls(jsonb);
alter table public.papa_snow_people drop column if exists lost_n;
alter table public.papa_snow_people drop column if exists lost_kg;
