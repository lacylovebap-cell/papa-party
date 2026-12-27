// 12.26-FATE.1 抽歌的那張卡（樣式 .qd-* 在 queue-plus.css）：骰子在左邊滾、歌名一直換，停下來跳出歌名和小標籤。
// 後台「新增待播」和首頁「今天聽什麼？」共用同一套。歌在按下去的時候就決定好了，骰子只是動畫。
import {diceHtml,rollFace,ROLL_MS} from './dice-cat.js?v=12.28-DICE.4';
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const DRAW_ASKS=['抽到這首，要嗎？','這首好不好喵？','就決定是這首？'],FRESH_MS=700;
// 小標籤：[樣式, 文字]
export const noteChips=notes=>notes.map(([tone,text])=>'<i class="is-'+tone+'">'+h(text)+'</i>').join('');
let seq=0;
// from＝上一次停在哪一面，滾起來才接得上；still＝不要動畫，直接出結果。names 是滾動時閃過的歌名。
export function startDraw({songId,names=[],from=1,still=false,random=Math.random}){
 return {key:++seq,songId,names,from,face:rollFace(random),ask:DRAW_ASKS[Math.floor(random()*DRAW_ASKS.length)],rolling:!still,start:Date.now(),at:still?Date.now():0};
}
export const drawFresh=draw=>!draw.rolling&&Date.now()-(draw.at||0)<FRESH_MS;
export const drawCardClass=draw=>'qd-card'+(draw.rolling?' is-rolling':'')+(drawFresh(draw)?' is-fresh':'');
const sparks=(marks,since)=>'<span class="qd-sparks" aria-hidden="true" style="--since:-'+since+'ms">'+marks.map((mark,i)=>'<i style="--n:'+i+'">'+mark+'</i>').join('')+'</span>';
// 滾到一半被重畫，動畫會從剛剛那裡接著滾（--dicecat-since），不會從頭來。
export function drawCardInner(draw,{title,by='',chips='',note='',actions='',actionsClass='qd-act'}){
 const rolling=draw.rolling,fresh=drawFresh(draw),cat=draw.face===1&&!rolling;
 return '<div class="qd-stage"'+(rolling?' style="--dicecat-since:-'+(Date.now()-draw.start)+'ms"':'')+'><span class="qd-shadow"></span>'+diceHtml({face:draw.face,from:rolling?draw.from:0,happy:cat,cls:fresh?'is-landed':''})+(fresh?sparks(cat?['♥','✦','♥','✦','♥']:['✦','✧','✦','✧','✦'],Date.now()-draw.at):'')+'</div>'
  +'<div class="qd-t"><small class="qd-cap">'+(rolling?'骰子滾滾滾…':h(draw.ask))+'</small><b class="qd-name"'+(rolling?' aria-hidden="true"':'')+'>'+h(rolling?draw.names[0]||'？？？':title)+'</b><small class="qd-by">'+(rolling||!by?'&nbsp;':h(by))+'</small>'+(chips&&!rolling?'<small class="qa-sub">'+chips+'</small>':'')+(note&&!rolling?'<p class="qd-note">'+note+'</p>':'')+'</div>'
  +'<div class="'+actionsClass+'">'+actions+'</div>';
}
// 滾的時候歌名一直換，越滾越慢；滾完叫 done。alive 變 false（重抽、換人、離開）就停，不會亂蓋別的畫面。
export function runDraw(draw,{window=globalThis,alive=()=>true,name=()=>null,done=()=>{}}){
 let at=0;const shuffle=()=>{if(!alive()||!draw.rolling)return;const el=name();if(el&&draw.names.length)el.textContent=draw.names[at++%draw.names.length];window.setTimeout(shuffle,60+at*7);};shuffle();
 window.setTimeout(()=>{if(!alive())return;draw.rolling=false;draw.at=Date.now();done();},ROLL_MS);
}
