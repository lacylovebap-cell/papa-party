import test from 'node:test';
import assert from 'node:assert/strict';
import {chars,applyTool,clearRange,reanchor,renderLyrics,legend,lyricHash} from '../src/practice-core.js';
import {zhuyin} from '../src/practice-zhuyin.js';
const body='晚風把信吹到我窗邊\n字跡淡得像昨天\n\n如果海能聽見',L=chars(body);
test('逐字標記：再按一次拿掉；游標標記在選取最後一字後面',()=>{
 let m=applyTool([],L,[2,4],{t:'hi'});assert.equal(m.filter(x=>x.t==='hi').length,2);
 m=applyTool(m,L,[2,4],{t:'hi'});assert.equal(m.length,0);
 m=applyTool([],L,[0,3],{t:'br'});assert.deepEqual(m.map(x=>[x.t,x.a]),[['br',2]]);
 assert.equal(applyTool(m,L,[0,3],{t:'br'}).length,0);
 assert.equal(applyTool([],L,[9,10],{t:'acc'}).length,0,'換行不標');
});
test('段落名在行首、區段唱法、螢光、清除',()=>{
 let m=applyTool([],L,[13,14],{t:'sec',x:'主歌'});assert.equal(m[0].a,10);
 m=applyTool(m,L,[11,14],{t:'way',x:'輕輕唱'});m=applyTool(m,L,[0,2],{t:'hl',s:'y'});
 assert.equal(clearRange(m,[0,20]).length,1,'清除不動段落名');
 const html=renderLyrics(body,m,{});assert.match(html,/<h4>主歌<\/h4><p[^>]*data-l="10"/);assert.match(html,/class="way" data-w="輕輕唱"/);assert.match(html,/hl-y/);
});
test('歌詞改過：標記跟著原本的字移動，找不到的回報數量',()=>{
 const m=applyTool(applyTool([],L,[3,4],{t:'acc'}),L,[19,20],{t:'hi'});
 const r=reanchor(m,'前奏\n'+body);assert.deepEqual(r.marks.map(x=>x.a),[6,22]);assert.equal(r.lost,0);
 const r2=reanchor(m,'全新的歌詞');assert.equal(r2.lost,2);
 assert.notEqual(lyricHash(body),lyricHash(body+'。'));
});
test('自訂標記與圖例、HTML 跳脫',()=>{
 const custom=[{id:'c1',label:'哭腔',icon:'💧',color:'#e66',place:'above'}];
 const m=applyTool([],L,[0,1],{t:'u',k:'c1'});
 assert.match(renderLyrics(body,m,{custom}),/💧/);assert.deepEqual(legend(m,custom).map(x=>x[1]),['哭腔']);
 assert.doesNotMatch(renderLyrics('<img src=x onerror=1>',[{t:'way',a:0,b:2,x:'"><script>'}],{}),/<img|<script/);
});
test('注音轉換',()=>{
 assert.equal(['xing2','de0','lv4','ju3','zhi1','yuan2','er2','qiong2','wo3','yi1'].map(zhuyin).join(' '),'ㄒㄧㄥˊ ˙ㄉㄜ ㄌㄩˋ ㄐㄩˇ ㄓ ㄩㄢˊ ㄦˊ ㄑㄩㄥˊ ㄨㄛˇ ㄧ');
});
