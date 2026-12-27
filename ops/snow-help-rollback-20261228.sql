-- 退回 SNOW.6：存檔不留 h、砸的時候不看 h（回到 SNOW.5 的存檔、SNOW.4 的砸）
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
  -- 被砸過（掉過雪）：只能比現在多出這次新堆的，不能把砸掉的補回來。
  if coalesce(person.lost_n,0)>0 and papa_snow_ball_kg(new_work)>papa_snow_ball_kg(person.work)+add_kg+2 then
   return papa_snow_card(who,who)||jsonb_build_object('stale',true);
  end if;
  used=case when person.day=today then person.day_made else 0 end;allow=least(add_made,greatest(0,200-used));
  weight=case when add_made=0 then least(add_kg,2000) when allow=0 then 0 else least(add_kg,allow*1000+2000) end;
  update papa_snow_people p set work=jsonb_build_object('v',3,'p',new_work->'p'),words=said,work_no=p.work_no+case when p.work is distinct from jsonb_build_object('v',3,'p',new_work->'p') then 1 else 0 end,
   made=p.made+allow,kg=p.kg+weight,day=today,day_made=used+allow,saved_at=now(),last_save=save_id where p.id=who;
 end if;
 return papa_snow_card(who,who);
end $$;
create or replace function public.papa_snow_hit(requested_space text,actor jsonb,target bigint,times integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;total integer;mine integer;lost integer:=0;chipped jsonb;nxt jsonb;old jsonb;gone integer:=0;fell integer:=0;all_n integer;all_kg integer;
begin
 if times is null or times not between 1 and 60 then raise exception 'SNOW_INPUT_INVALID';end if;
 if not exists(select 1 from papa_snow_people p where p.id=target and p.space_id=requested_space and p.work is not null) then raise exception 'SNOW_PERSON_MISSING';end if;
 who=papa_snow_person(requested_space,actor);if who=target then raise exception 'SNOW_OWN';end if;
 insert into papa_snow_hits as h(to_id,from_id,n) values(target,who,times) on conflict(to_id,from_id) do update set n=h.n+excluded.n,last_at=now() returning h.n into mine;
 update papa_snow_people p set hits=p.hits+times where p.id=target returning p.hits,p.work,p.lost_n,p.lost_kg into total,old,all_n,all_kg;
 -- 被砸的總次數每滿 500 下掉一塊（兩顆以上掉最高那顆；只剩一顆就變小，太小就不見），公斤一起扣。
 lost=floor(total/500.0)::int-floor((total-times)/500.0)::int;
 if lost>0 and old is not null then chipped=old;
  for i in 1..lost loop nxt=papa_snow_chip(chipped,1);exit when nxt is not distinct from chipped;chipped=nxt;fell=fell+1;exit when chipped is null;end loop;
  if fell>0 then gone=round(papa_snow_ball_kg(old)-papa_snow_ball_kg(chipped))::int;
   update papa_snow_people p set work=chipped,kg=greatest(0,p.kg-gone),lost_n=p.lost_n+fell,lost_kg=p.lost_kg+gone where p.id=target returning p.lost_n,p.lost_kg into all_n,all_kg;end if;end if;
 return jsonb_build_object('id',target,'hits',total,'mine',mine,'lost',fell,'kg_lost',gone,'lost_n',all_n,'lost_kg',all_kg,'w',case when fell>0 then chipped end,'gone',fell>0 and chipped is null);
end $$;
