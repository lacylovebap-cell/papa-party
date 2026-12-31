-- 1.01-SHARE.107 主持看板：現點自己打數字改得動（怕怕 1/1：樹兒按太多，直接打數字改不回來，長按才行）。
-- 原因：這個函式一次只收加 1 或減 1，打 13→3 只會變 12。現在帶 p_value（0–999）就直接改成那個數字；後台 host-board 本來就會帶過來，不用重新部署。
-- 加減 1、金牌 +10、提歌、忙碌、備注都沒變；PA Party 主播（系統算的）照舊改不到。回滾：ops/host-live-set-rollback-20270101.sql

CREATE OR REPLACE FUNCTION public.papa_host_hourly_act(p_space text, p_hour timestamp with time zone, p_subject text, p_act text, p_value text, p_delta integer, p_level integer, p_yes boolean)
 RETURNS papa_host_hourly
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r papa_host_hourly; auto boolean := p_subject not like 'ext:%' and p_subject not like 'host:%'; d int := greatest(-1, least(1, coalesce(p_delta,0)));
  v int := case when p_act='live' and p_value ~ '^[0-9]{1,3}$' then p_value::int end;
begin
  insert into papa_host_hourly(space_id,hour,subject) values (p_space,p_hour,p_subject) on conflict do nothing;
  if p_act='pull' then
    update papa_host_hourly set pulls=greatest(0,least(2,coalesce(p_value::int,0))), updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='live' then
    -- 有給數字（打數字）＝直接改成那個數字；沒給＝加 1／減 1（照舊）。改小之後，金牌問過幾次也跟著退，之後真的滿 10 首才會再問
    update papa_host_hourly set
      live=case when auto then live when v is not null then v else greatest(0, live+d) end,
      gold_asked=case when auto or v is null then gold_asked else least(gold_asked, greatest(gold, v/10)) end,
      updated_at=now()
    where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='gold' then
    update papa_host_hourly set
      gold=greatest(0, gold+d),
      gold_asked=case when d<0 and gold<=0 then gold_asked else greatest(0, gold_asked+d) end,
      live=case when auto or (d<0 and gold<=0) then live else greatest(0, live+10*d) end,
      updated_at=now()
    where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='goldAnswer' then
    update papa_host_hourly set
      gold=gold+case when p_level>gold_asked and p_yes then 1 else 0 end,
      gold_asked=greatest(gold_asked, least(50, coalesce(p_level,0))), updated_at=now()
    where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='busy' then
    update papa_host_hourly set busy=coalesce(p_value::boolean,false), updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='note' then
    update papa_host_hourly set note=left(coalesce(p_value,''),120), updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  end if;
  return r;
end $function$;

revoke all on function public.papa_host_hourly_act(text,timestamp with time zone,text,text,text,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.papa_host_hourly_act(text,timestamp with time zone,text,text,text,integer,integer,boolean) to service_role;
