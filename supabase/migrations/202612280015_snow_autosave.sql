-- 12.28-SNOW.8 玩雪：強制存檔。
-- 1. 存檔：前端把「幫我堆一個」剛堆、還沒存過的雪球多帶一個 1（第 6 格）。這些不算排行榜，但被砸過的人重新堆時要算「新堆的」，不然會被當成把砸掉的補回來而擋住。看完就拿掉，不存進作品。
-- 2. 自己的雪人多回傳 save（最後一次存檔的編號）：App 被滑掉、沒等到回答時，下次打開拿來對帳，不會同一次算兩次。別人看到的是 null。
-- 不動任何人的雪人資料。回滾：ops/snow-autosave-rollback-20261228.sql
create or replace function public.papa_snow_card(target bigint,viewer bigint,shown_name text default null,shown_slug text default null) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('id',p.id,'kind',p.kind,'name',coalesce(shown_name,papa_snow_own_name(p.id),'玩家'),'slug',shown_slug,'w',p.work,'words',p.words,
  'made',p.made,'kg',p.kg,'likes',p.likes,'hits',p.hits,'lost_n',p.lost_n,'lost_kg',p.lost_kg,'at',p.saved_at,'me',p.id=viewer,'save',case when p.id=viewer then p.last_save end,
  'liked',viewer is not null and exists(select 1 from papa_snow_likes l where l.to_id=p.id and l.work_no=p.work_no and l.from_id=viewer))
 from papa_snow_people p where p.id=target
$$;
create or replace function public.papa_snow_save(requested_space text,actor jsonb,save_id uuid,new_work jsonb,new_words text,add_made integer,add_kg integer) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare who bigint;person papa_snow_people;today date:=(now() at time zone 'Asia/Taipei')::date;used integer;allow integer;weight integer;said text:=btrim(coalesce(new_words,''));nw jsonb;parts jsonb;help numeric;
begin
 if save_id is null or jsonb_typeof(new_work) is distinct from 'object' or new_work->>'v' is distinct from '3' or jsonb_typeof(new_work->'p') is distinct from 'array'
  or jsonb_array_length(new_work->'p') not between 1 and 300 or octet_length(new_work::text)>40000 or char_length(said)>10 or said ~ '[[:cntrl:]]'
  or add_made is null or add_made not between 0 and 12 or add_kg is null or add_kg not between 0 and 60000 then raise exception 'SNOW_INPUT_INVALID';end if;
 -- 剛用「幫我堆一個」堆的雪球（第 6 格是 1）：算幾公斤，然後把記號拿掉。
 select jsonb_agg(case when jsonb_typeof(e)='array' and e->>0='b' then e-5 else e end order by i),
  coalesce(sum(case when jsonb_typeof(e)='array' and e->>0='b' and e->>5='1' then pi()*((e->>4)::numeric)^2/100 else 0 end),0)
  into parts,help from jsonb_array_elements(new_work->'p') with ordinality x(e,i);
 -- h：裡面有「幫我堆一個」的雪。
 nw=jsonb_build_object('v',3,'p',parts)||case when new_work->>'h'='1' then '{"h":1}'::jsonb else '{}'::jsonb end;
 who=papa_snow_person(requested_space,actor);
 select * into person from papa_snow_people p where p.id=who for no key update;
 if person.last_save is distinct from save_id then
  -- 被砸過（掉過雪）：只能比現在多出這次新堆的（自己堆的＋剛幫忙堆的），不能把砸掉的補回來。
  if coalesce(person.lost_n,0)>0 and papa_snow_ball_kg(nw)>papa_snow_ball_kg(person.work)+add_kg+(case when nw->>'h'='1' then least(help,2000) else 0 end)+2 then
   return papa_snow_card(who,who)||jsonb_build_object('stale',true);
  end if;
  used=case when person.day=today then person.day_made else 0 end;allow=least(add_made,greatest(0,200-used));
  weight=case when add_made=0 then least(add_kg,2000) when allow=0 then 0 else least(add_kg,allow*1000+2000) end;
  update papa_snow_people p set work=nw,words=said,work_no=p.work_no+case when p.work is distinct from nw then 1 else 0 end,
   made=p.made+allow,kg=p.kg+weight,day=today,day_made=used+allow,saved_at=now(),last_save=save_id where p.id=who;
 end if;
 return papa_snow_card(who,who);
end $$;
