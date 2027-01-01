// 1.01-SHARE.108 打卡表：自己打的字留著、金牌只問一次、沒排麥序收到歌會問
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {mergeSheet as m} from '../src/host-checkin.js';
const sheet=(o={})=>['打卡日期：1/1(五)','主持姓名：玫瑰(0)','主持時段：'+(o.t||'19-20'),'本檔收益：'+(o.rev||''),'','麥序：','',...(o.on||['小魚1(2)','阿明1(0)']),'','/','未排檔：'+(o.un||''),'','全麥：'+(o.full||''),'金牌：'+(o.gold||''),'冠廳：'+(o.hall||''),'刷卡：','辦卡：','活動：'+(o.ev||'')].join('\n');
const put=(s,a,b)=>{assert.ok(s.includes(a),a);return s.replace(a,b);},line=(s,k)=>s.split('\n').find(x=>x.startsWith(k));
test('打在冠廳後面，按全麥、現點變了都還在，其他行跟著更新',()=>{
 const a=sheet(),mine=put(a,'冠廳：','冠廳：阿寶'),now=sheet({full:'玫瑰全麥+2波',on:['小魚2(4)','阿明2(0)'],t:'19-21'});
 const r=m(a,mine,now);assert.equal(r,put(now,'冠廳：','冠廳：阿寶'));
});
test('沒有打過字、或系統沒變，就是原樣',()=>{const a=sheet();assert.equal(m(a,a,sheet({ev:'x'})),sheet({ev:'x'}));const b=put(a,'刷卡：','刷卡：2萬');assert.equal(m(a,b,a),b);});
test('打在同一行：新的數字＋她的字都在',()=>{
 const a=sheet(),now=sheet({full:'玫瑰全麥+1波',on:['小魚2(4)','阿明1(0)'],ev:'甲骰3',un:'風間駿(3)'});
 assert.equal(line(m(a,put(a,'小魚1(2)','小魚1(2)晚到20分'),now),'小魚'),'小魚2(4)晚到20分');
 assert.equal(line(m(a,put(a,'小魚1(2)','小魚1(3)晚到'),now),'小魚'),'小魚2(4)晚到');
 assert.equal(line(m(a,put(a,'活動：','活動：小寶抽獎'),now),'活動'),'活動：甲骰3、小寶抽獎');
 assert.equal(line(m(a,put(a,'未排檔：','未排檔：阿華(2)'),now),'未排檔'),'未排檔：風間駿(3)、阿華(2)');
 assert.equal(line(m(a,put(a,'全麥：','全麥：小葵幫唱'),now),'全麥'),'全麥：玫瑰全麥+1波、小葵幫唱');
});
test('只改數字：系統那一行後來有新的就用新的，不會兩邊各算一次',()=>{
 const a=sheet(),b=put(a,'小魚1(2)','小魚1(3)');
 assert.equal(line(m(a,b,sheet({full:'玫瑰全麥+1波'})),'小魚'),'小魚1(3)');
 assert.equal(line(m(a,b,sheet({on:['小魚1(4)','阿明1(0)']})),'小魚'),'小魚1(4)');
 assert.equal(line(m(a,put(a,'全麥：','全麥：全麥+1波'),sheet({full:'玫瑰全麥+1波'})),'全麥'),'全麥：玫瑰全麥+1波');
 assert.equal(line(m(a,put(a,'本檔收益：','本檔收益：3000'),sheet({rev:'3500'})),'本檔收益'),'本檔收益：3500');
});
test('加主播、移主播、她自己加的行、她刪掉的行',()=>{
 const a=sheet(),mine=put(put(a,'阿明1(0)','阿明1(0)\n臨時來賓1(1)'),'辦卡：\n',''),now=sheet({on:['小魚1(2)','阿明1(0)','新人1(1)']});
 const r=m(a,mine,now).split('\n');assert.deepEqual(r.slice(7,11),['小魚1(2)','阿明1(0)','新人1(1)','臨時來賓1(1)']);assert.ok(!r.some(x=>x.startsWith('辦卡')));
 const gone=m(a,put(a,'阿明1(0)','阿明1(0)'),sheet({on:['小魚1(2)']}));assert.ok(!gone.includes('阿明'));
 const cut=put(a,'\n阿明1(0)','');assert.ok(!m(a,cut,sheet({on:['小魚2(2)','阿明2(0)']})).includes('阿明'));assert.ok(m(a,cut,sheet({on:['小魚1(2)','阿明1(1)']})).includes('阿明1(1)'));
 assert.ok(m(sheet({on:[]}),put(sheet({on:[]}),'冠廳：','冠廳：x'),sheet()).includes('麥序：\n\n小魚1(2)\n阿明1(0)\n\n/'));
});
test('換順序、名字重疊（樹兒／樹兒二號）也對得上',()=>{
 const a=sheet({on:['樹兒1(1)','樹兒二號1(0)']}),mine=sheet({on:['樹兒二號1(0)','樹兒1(1)請假']}),r=m(a,mine,sheet({on:['樹兒2(3)','樹兒二號2(1)']})).split('\n');
 assert.deepEqual(r.slice(7,9),['樹兒二號2(1)','樹兒2(3)請假']);
});
test('亂數 20000 次：沒動過的行永遠等於系統最新的、打的字不會不見、行數不亂',()=>{
 let x=7;const R=n=>(x=(x*1103515245+12345)&0x7fffffff)%n;
 for(let i=0;i<20000;i++){
  const mk=()=>sheet({on:['甲','乙','丙','丁'].filter(()=>R(4)).map(n=>n+(1+R(3))+'('+R(5)+')'),full:R(2)?'玫瑰全麥+'+(1+R(5))+'波':'',gold:R(2)?'甲+'+(1+R(3)):'',ev:R(3)?'':'骰子'+R(6)}),a=mk(),b=mk(),L=a.split('\n'),k=['冠廳：','刷卡：','辦卡：'][R(3)],mine=L.map(l=>l===k?k+'我打的字':l).join('\n');
  const r=m(a,mine,b),w=b.split('\n').map(l=>l===k?k+'我打的字':l).join('\n');assert.equal(r,w);assert.equal(m(b,m(a,mine,b),b),r);
 }
});
const page=fs.readFileSync('src/host-page.js','utf8');
test('看板接好：存的時候帶當時系統的樣子、重畫前先存、金牌算問過了',()=>{
 assert.match(page,/if \(ckBox && !\(soft === true && ckBox\.isConnected\)\) ckSave\(\);/);
 assert.match(page,/m\.gold_asked = Math\.max\(0, \(m\.gold_asked \|\| 0\) \+ d\)/);
<<<<<<< HEAD
 for(const f of ['host.html','sm/host/index.html'])assert.match(fs.readFileSync(f,'utf8'),/host-page\.js\?v=1\.2-SHOW\.1/);
=======
 for(const f of ['host.html','sm/host/index.html'])assert.match(fs.readFileSync(f,'utf8'),/host-page\.js\?v=1\.2-FAST\.2/);
>>>>>>> origin/main
});
