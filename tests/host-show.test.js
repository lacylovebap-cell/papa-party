import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PARTS,SHOW,showAt,showOn,showText,spanText,createShow} from '../src/host-show.js';
const T=(d,t)=>Date.parse('2027-01-0'+d+'T'+t+'+08:00'),page=fs.readFileSync('src/host-page.js','utf8');
test('1/2 活動：每一段開始前一秒、整點、結束前都對',()=>{
 const want=[['19:59:59',-1,1],['20:00:00',0,15],['20:14:59',0,1],['20:15:00',1,50],['21:04:59',1,1],['21:05:00',2,50],['21:55:00',3,10],['22:04:59',3,1],['22:05:00',4,50],['22:54:59',4,1],['22:55:00',5,null],['23:59:59',5,null]];
 for(const [t,i,left] of want){const s=showAt(T(2,t));assert.equal(s.i,i,t);assert.equal(s.left,left,t);}
 assert.equal(showAt(T(3,'00:00:00')).i,5);assert.equal(showAt(T(3,'02:59:59')).i,5);
 PARTS.forEach((p,i)=>p.min&&assert.equal((PARTS[i+1].from-p.from)/6e4,p.min,p.name));
 assert.equal(spanText(75),'1 小時 15 分');
});
test('1/3 凌晨 3 點自己收掉，只叫一次；時鐘亂掉不會出錯',()=>{
 assert.equal(showOn(T(3,'02:59:59')),true);assert.equal(showOn(T(3,'03:00:00')),false);assert.equal(SHOW.end,T(3,'03:00:00'));
 let now=T(3,'02:59:59'),n=0;globalThis.document={querySelectorAll:()=>[]};
 try{const s=createShow({onEnd:()=>n++,now:()=>now,every:0});s.tick();assert.equal(n,0);now+=1000;s.tick();s.tick();assert.equal(n,1);assert.equal(s.on(),false);now=NaN;assert.doesNotThrow(()=>s.tick());}finally{delete globalThis.document;}
});
test('流程跟怕怕給的表一樣；投稿已截止不放表單網址',()=>{
 const t=showText();for(const x of ['3麥 風間、4麥 米雪、5麥 玫瑰、6麥 怕怕','3麥 烈子、4麥 樹兒、5麥 涼茶、6麥 眠眠','3麥 不點、4麥 菜菜、5麥 鈴鈴、6麥 小葵','主持：烈子','輔助：樹兒、風間','歌手參與活動 5R/1小'])assert.ok(t.includes(x),x);
 assert.doesNotMatch(t,/http|forms/);
});
test('看板：收掉以後停在這個分頁的人回記事本，其他分頁不動',()=>{
 assert.match(page,/if \(tab === 'show' && !showing\) \{ tab = 'pad'/);assert.match(page,/if \(tab === 'show'\) return tabs \+ show\.html\(\)/);
 assert.ok(page.indexOf('data-tab="show"')<page.indexOf('data-tab="event"'));
});
