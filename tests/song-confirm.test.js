import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nearName,sortSong,sortSongs,needType,sayText} from '../src/song-confirm-core.js';
import {lookCard} from '../src/catalog-home.js';

const row=(id,title,artist,kind,options=[],extra={})=>({id,songId:'s-'+id,title,artist,performerType:'男歌手',found:{kind,options:options.map(([t,a,i])=>({title:t,artist:a,...(i?{id:i}:{})}))},...extra});

test('歌手只差一個字：算明顯打錯，同一個錯字的好幾首併成一張',()=>{
 const r=sortSongs([row(1,'Me and You','周信哲','singer',[['Me and You','周興哲']]),row(2,'Take my time','周信哲','singer',[['Take my time','周興哲']])]);
 assert.equal(r.cards.length,1);assert.equal(r.asks,2);assert.equal(r.cards[0].kind,'singer');assert.equal(r.cards[0].sure,true);assert.equal(r.cards[0].rows.length,2);
});
test('歌名只差一個字：問歌名；多了年份不算打錯',()=>{
 const s=sortSong(row(1,'霧鴨','一隻白羊','title',[['霧鴉','一隻白羊']]));assert.equal(s.kind,'title');assert.equal(s.sure,true);
 assert.equal(sortSong(row(2,'想念','某某','title',[['想念2024','某某']])).group,'rest');
});
test('名字只差一點、但不能確定的，兩個寫法都列出來讓主播選',()=>{
 const s=sortSong(row(1,'可是你知道嗎','Jocelyn','singer',[['可是你知道嗎','Jocelyn 9.4.0']]));assert.equal(s.group,'ask');assert.equal(s.sure,false);
 assert.equal(nearName('周杰倫','林俊傑'),false);assert.equal(nearName('周杰倫','周杰倫'),false);
});
test('查不到、或查到別人唱過的，不當成打錯字',()=>{
 for(const r of [row(1,'7710','好樂無荒&尹露浠','none'),row(2,'煙雨行舟','倫桑','others',[['煙雨行舟','司南']])])assert.equal(sortSong(r).group,'rest');
});
test('別的主播也有同一首、歌手寫法不一樣：先問主播；兩邊都說自己對，才輪到總裁決定',()=>{
 const r=row(1,'這是你期盼的長大嗎','張齊山','others',[['這是你期盼的長大嗎','ZQS','v1']]);assert.equal(sortSong(r).kind,'person');
 const card=lookCard({...r,streamerName:'甲',found:{kind:'clash',other:{artist:'ZQS',who:'乙'}}});
 assert.deepEqual(card.choices.map(c=>c.decision),['theirs','mine','apart']);assert.equal(card.keep,null);assert.match(card.why,/甲寫「張齊山」，乙寫「ZQS」/);
});
test('歌手類型：沒換歌手、主播也沒選過才問',()=>{
 assert.equal(needType({artist:'林寶馨',performerType:''},false),true);assert.equal(needType({artist:'林寶馨',performerType:'女歌手'},false),false);assert.equal(needType({artist:'甲/乙',performerType:''},false),false);
});
test('阿碧只講一句，沒有要確認的就不講',()=>{
 assert.match(sayText({asks:9,rest:32}),/^9 首歌好像打錯字/);assert.match(sayText({asks:0,rest:3}),/^3 首歌查不到/);assert.equal(sayText({asks:0,rest:0}),'');
});
test('不在背景一直查：登入後台問一次；玩家不會下載待確認那一頁',()=>{
 const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8'),page=fs.readFileSync(new URL('../src/song-confirm.js',import.meta.url),'utf8');
 assert.doesNotMatch(page,/setInterval/);assert.equal(app.split("op:'songConfirmCount'").length,2);
 const fn=app.slice(app.indexOf('function syncSongConfirm('),app.indexOf('function tellSongConfirm('));assert.match(fn,/!isAdmin\(\)/);assert.match(fn,/confirmFor===key/);assert.doesNotMatch(fn,/setInterval|setTimeout/);
 assert.doesNotMatch(app,/^import .*song-confirm\.js/m);
});
