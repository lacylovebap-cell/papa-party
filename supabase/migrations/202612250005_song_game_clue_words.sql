-- 12.25-GAME.3 意象猜歌的提示詞更嚴格：只要出現在歌名裡就不拿來提示，一個字的也算（「今夜有雨」不再提示「雨」）。
-- 只換這一個函式；權限維持只有 service_role。
create or replace function public.papa_game_clue_words(words text[],title_key text) returns text[]
language sql immutable set search_path=public as $$
 select coalesce(array_agg(w order by n),'{}') from (
  select w,min(n) n from unnest(words) with ordinality x(w,n)
  where papa_game_clean(w)<>'' and strpos(papa_game_clean(w),title_key)=0 and strpos(title_key,papa_game_clean(w))=0
  group by w) y
$$;
