-- 退回 202701010002_host_live_set.sql：現點只收加 1／減 1（打數字又會改不動）。資料不受影響。
CREATE OR REPLACE FUNCTION public.papa_host_hourly_act(p_space text, p_hour timestamp with time zone, p_subject text, p_act text, p_value text, p_delta integer, p_level integer, p_yes boolean)
 RETURNS papa_host_hourly
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r papa_host_hourly; auto boolean := p_subject not like 'ext:%' and p_subject not like 'host:%'; d int := greatest(-1, least(1, coalesce(p_delta,0)));
begin
  insert into papa_host_hourly(space_id,hour,subject) values (p_space,p_hour,p_subject) on conflict do nothing;
  if p_act='pull' then
    update papa_host_hourly set pulls=greatest(0,least(2,coalesce(p_value::int,0))), updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
  elsif p_act='live' then
    update papa_host_hourly set live=case when auto then live else greatest(0, live+d) end, updated_at=now() where space_id=p_space and hour=p_hour and subject=p_subject returning * into r;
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
