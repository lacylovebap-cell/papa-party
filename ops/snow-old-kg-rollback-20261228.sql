-- 把扣掉的舊公斤加回去（之後新堆的、被砸掉的都保留），可以重跑：加回去就把那筆記錄刪掉。
with back as (delete from public.papa_snow_kg_fix returning person_id,cut)
update public.papa_snow_people p set kg=p.kg+b.cut from back b where p.id=b.person_id;
drop table if exists public.papa_snow_kg_fix;
