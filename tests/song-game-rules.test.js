import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {isRight,gain,tilesFor,spell} from '../src/games.js';

const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('遮字、字卡：該有的字都在，煙霧彈不含歌名裡的字，字卡不會一開始就排好',()=>{
 const round=[{b:'愛上一個不回家的人',mk:'0156'},{b:'月亮代表我的心'},{b:'甜蜜蜜'},{b:'NONONO'},{}];
 for(let n=0;n<200;n++){
  const {holes,tiles}=tilesFor('mask',round[0],round);
  assert.deepEqual(holes,[0,1,5,6]);assert.equal(tiles.length,8);
  for(const c of '愛上回家')assert.ok(tiles.includes(c),c);
  assert.equal(tiles.filter(c=>round[0].b.includes(c)).length,4,'其他字都不在歌名裡');
  const cards=tilesFor('cards',{b:'甜蜜蜜'},round);
  assert.deepEqual(cards.holes,[0,1,2]);assert.deepEqual([...cards.tiles].sort(),[...'甜蜜蜜'].sort());assert.notEqual(cards.tiles.join(''),'甜蜜蜜');
  // 打翻字卡：伺服器給的無關的字（x）全部混進去，歌名的字一個都不會少，也不會一開始就連在一起。
  const mixed=tilesFor('cards',{b:'甜蜜蜜',x:['夜','風','想']},round);
  assert.deepEqual(mixed.holes,[0,1,2]);assert.deepEqual([...mixed.tiles].sort(),[...'甜蜜蜜夜風想'].sort());assert.ok(!mixed.tiles.join('').includes('甜蜜蜜'));
 }
 // 整局只有一題也有字可以挑。
 const alone=tilesFor('mask',{b:'月牙灣',mk:'1'},[{b:'月牙灣',mk:'1'}]);
 assert.equal(alone.tiles.length,6);assert.ok(alone.tiles.includes('牙'));
 assert.equal(new Set(alone.tiles).size,6);
});

test('排好的字拼回歌名才算對；選項題看第幾個；提示和排錯各少 3',()=>{
 const q={b:'月牙灣',mk:'02'};
 assert.equal(spell(q,[0,2],['月','灣']),'月牙灣');assert.equal(spell(q,[0,2],['灣','月']),'灣牙月');assert.equal(spell(q,[0,2],['月']),'月牙');
 for(const game of ['mask','cards']){assert.equal(isRight(game,'',q,'月牙灣'),true);assert.equal(isRight(game,'',q,'灣牙月'),false);assert.equal(isRight(game,'',q,''),false,'看答案不算對');}
 for(const game of ['image','emoji','cat','work','year']){assert.equal(isRight(game,'',{key:0},0),true);assert.equal(isRight(game,'',{key:0},1),false);}
 assert.equal(isRight('sneak','',{in:true},true),true);assert.equal(isRight('who','hard',{own:[{r:'a'},{r:'b'}]},['b','a']),true);
 assert.deepEqual([gain(1,0),gain(1,1),gain(1,2),gain(1,3),gain(1,4),gain(3,0),gain(3,4)],[10,7,4,1,0,15,5]);
});

test('畫面、伺服器、資料庫認得的玩法一樣，伺服器的上限容得下滿分',()=>{
 const server=[...read('supabase/functions/party-api/game-api.js').match(/const GAMES=new Set\(\[(.*?)\]\)/)[1].matchAll(/'(\w+)'/g)].map(m=>m[1]).sort();
 const sql=read('supabase/migrations/202612250004_song_game_more.sql'),listed=text=>[...text.matchAll(/'(\w+)'/g)].map(m=>m[1]).sort();
 assert.deepEqual(listed(sql.match(/check\(game in \((.*?)\)\)/)[1]),server);
 assert.deepEqual(listed(sql.match(/game not in \((.*?)\)/)[1]),server);
 const ui=read('src/games.js'),shelves=listed(ui.match(/const SHELVES=(.*);/)[1]);
 // 歌名接龍、歌名找東西看字就能答，12/26 從選單拿掉；伺服器還認得，開著舊頁面的人玩到一半不會壞。
 const retired=['chain','find'];
 assert.deepEqual(shelves,server.filter(id=>!retired.includes(id)),'其他玩法在選單上都找得到');
 for(const id of shelves)assert.match(ui,new RegExp('\\n '+id+':\\['));
 assert.doesNotMatch(ui,/歌名接龍',|歌名找東西',|S\.game==='(?:chain|find)'/);
 let best=0;for(let streak=1;streak<=10;streak++)best+=gain(streak,0);assert.equal(best,10*10+8*5);
});
