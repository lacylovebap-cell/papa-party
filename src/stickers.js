// 12.05-STICKER.1 PA Party 吉祥物「阿碧」專屬貼圖（公用）。圖檔放在 GitHub Pages（assets/stickers），不經過 Supabase，不吃資料庫流量。
// 傳送時訊息內容是「[貼圖:名稱]」純文字：舊版畫面、收件匣預覽、推播都看得懂；新版畫面顯示成圖片。
export const STICKERS=[
 ['jiayou','加油'],['zan','讚'],['shoudao','收到'],['nihao','你好'],['wa','哇'],['no','NO'],['ok','OK'],['en','嗯'],
 ['wuwu','嗚嗚'],['wanan','晚安'],['zaima','在嗎'],['xinku','辛苦了'],['hello','哈囉'],['buyao','不要啦'],['bye','掰掰'],['thanks','謝謝'],
].map(([slug,name])=>({slug,name,url:new URL('../assets/stickers/cat-'+slug+'.webp?v=1',import.meta.url).href}));
const byName=new Map(STICKERS.map(s=>[s.name,s]));
export const stickerToken=s=>'[貼圖:'+s.name+']';
export function stickerFromBody(body){const m=/^\[貼圖:([^\]\n]{1,10})\]$/.exec(String(body||'').trim());return m?byName.get(m[1])||null:null;}
