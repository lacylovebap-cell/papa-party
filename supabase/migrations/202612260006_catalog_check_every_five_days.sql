-- 共同曲庫核對的定時器：30 分鐘一次改成大約 5 天一次（怕怕決定，12/26）。台灣時間早上 5:17。
-- 新歌照樣是存檔那一刻就查，不受影響。定時器只負責補查 Apple 剛好連不上的；
-- 沒查完的歌，總裁打開共同曲庫、或又有人存新歌的時候也會接著查（party-api 12.26-CAT.8）。
-- 回滾：把下面的時間改回 '*/30 * * * *' 再跑一次。
select cron.schedule('papa-catalog-check','17 21 */5 * *','select public.papa_catalog_check_kick()');
