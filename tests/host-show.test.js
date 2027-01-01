import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PARTS,SHOW,OPS,fresh,readPlan,timeline,showAt,showOn,showText,spanText,createShow} from '../src/host-show.js';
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
test('改流程：對調、改名、空麥、分鐘、換順序，套在別人剛改過的那份上面也對',()=>{
 const g=(p,k)=>p.parts.find(x=>x.k===k),A={k:'g1',i:0,name:'風間'},B={k:'g3',i:3,name:'小葵'};
 let p=OPS.swap(A,B)(fresh());assert.equal(g(p,'g1').team[0],'小葵');assert.equal(g(p,'g3').team[3],'風間');assert.equal(p.note,'風間 和 小葵 對調');
 // 別人先把風間換到 4麥：還是認風間這個人
 p=OPS.swap(A,B)(OPS.swap(A,{k:'g1',i:1,name:'米雪'})(fresh()));assert.deepEqual(g(p,'g1').team,['米雪','小葵','玫瑰','怕怕']);assert.equal(g(p,'g3').team[3],'風間');
 assert.equal(OPS.swap(A,B)(OPS.rename(A,'小明')(fresh())),null); // 人已經被換掉了：不硬改
 p=OPS.rename(A,'烈子')(fresh());assert.equal(g(p,'g1').team[0],'烈子');assert.equal(g(p,'g2').team[0],'風間');
 p=OPS.rename(A,'')(fresh());assert.equal(g(p,'g1').team[0],'');assert.match(showText(timeline(p)),/3麥 空麥/);
 p=OPS.mins('g1',5)(fresh());assert.deepEqual(timeline(p).map(x=>x.t),['20:00','20:15','21:10','22:00','22:10','23:00']);assert.equal(OPS.mins('game',-5)(OPS.mins('game',-5)(fresh())),null);
 p=OPS.move('g3','g2',false)(fresh());assert.deepEqual(timeline(p).map(x=>x.t+x.name),['20:00開場','20:15第一組','21:05第三組','21:55第二組','22:45中場遊戲','22:55閉幕式']);
 assert.equal(OPS.move('g1','open',false)(fresh()),null);assert.equal(OPS.move('g1','end',true)(fresh()),null);assert.equal(OPS.move('g2','g1',true)(fresh()),null);
 const was=fresh(),now=OPS.mins('g1',5)(fresh());assert.equal(g(OPS.back(was,JSON.stringify(now.parts))(JSON.parse(JSON.stringify(now))),'g1').min,50);assert.equal(OPS.back(was,JSON.stringify(now.parts))(OPS.mins('g2',5)(now)),null);
});
test('後台拿來的流程壞掉就用原本的，不會弄壞看板',()=>{
 for(const x of ['','{}','null','{"parts":[]}','{"parts":[{"k":"x"}]}',JSON.stringify({parts:fresh().parts.slice(1)}),JSON.stringify({parts:[...fresh().parts].reverse()})])assert.equal(readPlan(x),null);
 const p=readPlan(JSON.stringify({...fresh(),parts:fresh().parts.map(x=>({...x,min:1e9,team:[{},'一二三四五六七八九十十一']}))}));assert.equal(p.parts[1].min,180);assert.equal([...p.parts[1].team[1]].length,10);assert.equal(p.parts[1].team.length,4);assert.ok(!p.parts[5].min);
});
test('後台：存的時候要帶看到的是哪一版，3 點以後不讀不寫；看板、後台的時間一樣',()=>{
 const s=fs.readFileSync('supabase/functions/host-board/index.ts','utf8');assert.match(s,/b\.op === "show"/);assert.match(s,/eq\("host", SHOW_KEY\)\.eq\("updated_at", cur\.updated_at\)/);
 assert.equal(Date.parse(/SHOW_END = Date\.parse\("([^"]+)"\)/.exec(s)[1]),SHOW.end);assert.match(page,/data: \(\) => board\?\.show/);
});
test('看板：收掉以後停在這個分頁的人回記事本，其他分頁不動',()=>{
 assert.match(page,/if \(tab === 'show' && !showing\) \{ tab = 'pad'/);assert.match(page,/if \(tab === 'show'\) return tabs \+ show\.html\(\)/);
 assert.ok(page.indexOf('data-tab="show"')<page.indexOf('data-tab="event"'));
});
