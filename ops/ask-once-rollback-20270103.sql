-- 第三步「一次問完」（1.3-ONCE.1）怎麼退回。資料都不動。
-- 平常只要這一句就夠：後台一分鐘內全部回到原本一句一句問，不用換程式、大家不用重整。
update public.papa_room_copy_gate set ask_once=false;

-- 要整個拿掉（後台找不到這些功能也會自己走原本的路，先後順序沒關係）：
-- begin;
-- drop function if exists public.papa_front_door(jsonb),public.papa_notice_inbox_light(jsonb),public.papa_host_me(jsonb),public.papa_host_open(jsonb),public.papa_host_pack2(jsonb),public.papa_host_pack(jsonb),public.papa_ask_once_on();
-- alter table public.papa_room_copy_gate drop column if exists ask_once;
-- commit;
