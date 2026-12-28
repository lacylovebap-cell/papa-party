-- 退回 12.29-MUSEUM.1 歷史博物館（202612290013_game_museum.sql）。
-- 先把網站、party-api 退回舊版再跑這個。只拿掉一個讀取用的函式，沒有任何資料會變。
drop function if exists public.papa_game_museum(text,jsonb);
