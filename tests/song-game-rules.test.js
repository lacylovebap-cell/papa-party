import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {isRight,gain,tilesFor,spell,points,rankName,HINT_COST} from '../src/games.js';

const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('遮字、字卡：要用的字和無關的字全部都在，答案不會一開始就連在一起',()=>{
 const mask={b:'愛上一個不回家的人',mk:'0156',x:['夜','風','想','天']},cards={b:'甜蜜蜜',x:['夜','風','想']};
 for(let n=0;n<200;n++){
  const m=tilesFor('mask',mask);
  assert.deepEqual(m.holes,[0,1,5,6]);assert.deepEqual([...m.tiles].sort(),[...'愛上回家夜風想天'].sort());assert.ok(!m.tiles.join('').includes('愛上回家'));
  const c=tilesFor('cards',cards);
  assert.deepEqual(c.holes,[0,1,2]);assert.deepEqual([...c.tiles].sort(),[...'甜蜜蜜夜風想'].sort());assert.ok(!c.tiles.join('').includes('甜蜜蜜'));
  // 伺服器沒給無關的字，還是玩得起來。
  assert.deepEqual([...tilesFor('cards',{b:'甜蜜蜜'}).tiles].sort(),[...'甜蜜蜜'].sort());assert.deepEqual(tilesFor('mask',{b:'月牙灣',mk:'1'}).tiles,['牙']);
 }
});

test('排好的字拼回歌名才算對；選項題看第幾個；答對一題 1 條、連中 5 題多 1 條',()=>{
 const q={b:'月牙灣',mk:'02'};
 assert.equal(spell(q,[0,2],['月','灣']),'月牙灣');assert.equal(spell(q,[0,2],['灣','月']),'灣牙月');assert.equal(spell(q,[0,2],['月']),'月牙');
 for(const game of ['mask','cards']){assert.equal(isRight(game,'',q,'月牙灣'),true);assert.equal(isRight(game,'',q,'灣牙月'),false);assert.equal(isRight(game,'',q,''),false,'看答案不算對');}
 for(const game of ['image','emoji','cat','work','year']){assert.equal(isRight(game,'',{key:0},0),true);assert.equal(isRight(game,'',{key:0},1),false);}
 assert.equal(isRight('sneak','',{in:true},true),true);assert.equal(isRight('who','hard',{own:[{r:'a'},{r:'b'}]},['b','a']),true);
 assert.deepEqual([1,2,3,4,5,6,9,10,11].map(gain),[1,1,1,1,2,1,1,2,1]);
 assert.equal(HINT_COST,10);
 assert.deepEqual([points(10,10),points(7,10),points(0,10),points(3,0)],[100,70,0,0]);
 assert.deepEqual([100,70,40,39].map(rankName),['阿碧認證歌本王','喵喵大偵探','見習小貓','剛睡醒的小貓']);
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
 // 一局 10 題全對最多 12 條；資料庫的上限（題數＋每 5 題 1 條）要容得下。
 let best=0;for(let streak=1;streak<=10;streak++)best+=gain(streak);assert.equal(best,12);
 assert.match(read('supabase/migrations/202612280012_game_fish_rules.sql'),/n\+n\/5\) returning id/);
});
