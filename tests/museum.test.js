import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {RETIRED,SNOW,killed,versionsOf} from '../src/museum.js';
import {GAME_OPS} from '../supabase/functions/party-api/game-api.js';
import * as snowWork from '../src/snow-work.js';
import * as snowField from '../src/snow-field.js';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const museum=read('src/museum.js'),games=read('src/games.js'),app=read('src/app.js');

test('歷史博物館：下架的遊戲不在選單上，還在玩的不會寫成下架',()=>{
 const shelf=/const SHELVES=\[(.*?)\];/s.exec(games)[1];
 for(const [id,x] of Object.entries(RETIRED)){assert.ok(!shelf.includes("'"+id+"'"),id);assert.ok(x.from<=x.to&&x.opts[x.key]&&x.name&&x.how,id);}
 assert.equal(SNOW.from,'2026-12-28');assert.equal(SNOW.to,'2027-01-31');
});

test('歷史博物館：把誰砸到不見寫成一句；每一個照順序，最後一個是現在的',()=>{
 assert.equal(killed([]),'');assert.equal(killed(undefined),'');
 assert.match(killed([{name:'甲',n:2},{name:'乙',n:1}]),/甲.*乙/);
 const p={id:1,w:{v:3,p:[]},gone:false,lost_n:2,words:'新的'},seen={was:{v:3,p:[]},list:[{v:1,at:'2026-12-28T13:10:00Z',by:'乙',words:'舊的',has:true}]};
 const list=versionsOf(p,seen);assert.deepEqual(list.map(x=>[x.v,x.no,!!x.gone,x.words]),[[1,1,true,'舊的'],[0,2,false,'新的']]);
 // 幾點堆好：以前的看那一筆，現在的看總覽，沒有就看名片。
 assert.deepEqual(versionsOf({...p,at:'2026-12-30T01:00:00Z'},{...seen,list:[{...seen.list[0],built:'2026-12-28T12:00:00Z'}]}).map(x=>x.built),['2026-12-28T12:00:00Z','2026-12-30T01:00:00Z']);
 // 被砸光還沒重堆：沒有「現在」這一個。
 assert.deepEqual(versionsOf({...p,w:null,gone:true},seen).map(x=>x.v),[1]);
 // 自己換掉的：照樣留一個，但不算被砸光。
 assert.deepEqual(versionsOf(p,{...seen,list:[...seen.list,{v:2,at:'2026-12-29T03:00:00Z',by:null,words:'換掉',has:true,swap:true}]}).map(x=>[x.v,x.gone,!!x.swap,x.by]),[[1,true,false,'乙'],[2,false,true,''],[0,false,false,undefined]]);
});

test('歷史博物館：只讀不改，畫雪人用玩雪同一份程式，名字和留言不當網頁塞進去',()=>{
 const ops=[...museum.matchAll(/op:'(\w+)'/g)].map(m=>m[1]);
 assert.deepEqual([...new Set(ops)].sort(),['gameMuseum','snowAll','snowHitters','snowRank'],'博物館只會讀這幾樣');
 assert.ok(GAME_OPS.has('gameMuseum'));
 // 版本號要跟玩雪一樣，不然同一個檔會下載兩次。
 const v=/snow-work\.js\?v=([\w.-]+)/.exec(read('src/snow.js'))[1];
 for(const f of ['snow-work','snow-field'])assert.equal(new RegExp(f+'\\.js\\?v=([\\w.-]+)').exec(museum)[1],v,f);
 for(const name of ['cleanWork','drawWork','fitWork','workBox','stack','packWork','drawGhost','kgOf','lifeOf'])assert.equal(typeof snowWork[name],'function',name);
 for(const name of ['scenery','stripGround'])assert.equal(typeof snowField[name],'function',name);
 for(const field of ['p.name','p.words','q.name','x.by'])assert.ok(!new RegExp("[+(]"+field.replace('.','\\.')+"\\+'<").test(museum),field);
 assert.ok(!/setInterval/.test(museum),'放著不會一直問伺服器');
});

test('歷史博物館：版本號一路接得起來，舊畫面會換新',()=>{
 const own=/MUSEUM\.\d+/.exec(museum)[0];
 assert.match(games,new RegExp("museum\\.js\\?v=[\\d.]+-"+own));assert.match(games,new RegExp("museum\\.css\\?v=[\\d.]+-"+own));
 assert.match(app,/games\.js\?v=[\w.-]+/);
 const page=/src\/app\.js\?v=([\w.-]+)/;assert.equal(page.exec(read('v2.html'))[1],page.exec(read('preview.html'))[1]);
 // 有頁碼的地方都有輸入框和「跳頁」。
 assert.match(museum,/data-mu="pager"/);assert.match(museum,/跳頁/);assert.match(games,/data-mu=pager/);
});
