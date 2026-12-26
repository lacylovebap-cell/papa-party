-- 12.26-GOLD.1 金牌綁學歌：綁一首歌會動到主播設定（待練區放在裡面），操作紀錄照「改設定」的做法只記差異，不要每次存兩份整包設定。
-- 其他規則都在程式（src/gold-learn.js、src/core.js 的 goldSong），資料表不用改。
-- 回滾：把下面的 'goldSong' 拿掉再跑一次。
create or replace function public.papa_event_zz_diff() returns trigger
language plpgsql set search_path=public as $$
begin
 if new.entity_kind in ('meta','settings') and new.action in ('settings','tag','goldSong') and new.before_data is not null and new.after_data is not null and not (new.after_data ? '_diff') then
  new.after_data := jsonb_build_object('_diff', coalesce(papa_json_diff(new.before_data,new.after_data),'{}'::jsonb), '_noChange', papa_json_diff(new.before_data,new.after_data) is null);
  new.before_data := jsonb_build_object('_diff', true);
 end if;
 return new;
end $$;
