-- 12.28-ALERT.1 PA Party 主持氣泡的通知（type=host）跟主持看板同一個規則：只有玩家自己點歌、提歌、取消才通知，
-- 主播／主持幫忙登記（onBehalf）的不通知、不推播（12/26 怕怕定的）。只改 papa_host_web_notify 開頭那一句判斷，其他不變。
-- 回滾：把 if 那句改回 if new.action in ('request','onBehalf','requestBatch') then
do $mig$
declare d text := pg_get_functiondef('public.papa_host_web_notify()'::regprocedure);
  a text := $q$if new.action in ('request','onBehalf','requestBatch') then$q$;
  b text := $q$if new.action in ('request','requestBatch') and coalesce(new.actor_role,'')='player' then$q$;
begin
  if position(a in d) = 0 then
    if position(b in d) > 0 then return; end if;
    raise exception 'papa_host_web_notify 跟預期不一樣，沒改';
  end if;
  execute replace(d, a, b);
end $mig$;
