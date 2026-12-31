import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createGames,oddReasons,oddShown} from '../src/games.js';
import {createGameApi,GAME_OPS,GAME_MESSAGES} from '../supabase/functions/party-api/game-api.js';
import {managerPermissionRequirement} from '../src/management-permissions.js';
import {trialAllows} from '../supabase/functions/party-api/streamer-level.js';

const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const wait=()=>new Promise(done=>setTimeout(done,0));

/* 很小的假網頁：只夠讓遊戲屋把畫面畫出來、按得到按鈕。 */
const VOID=new Set(['img','input','br','link']);
const plain=text=>text.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
class El{
 constructor(tag){this.tagName=tag;this.attrs={};this.kids=[];this.parent=null;this.on={};this.style={};this.scrollTop=0;this.offsetTop=0;this.offsetHeight=0;this.clientHeight=0;
  const el=this;this.classList={add:c=>{el.attrs.class=[...new Set([...el.names(),c])].join(' ');},remove:c=>{el.attrs.class=el.names().filter(n=>n!==c).join(' ');},contains:c=>el.names().includes(c)};
  this.dataset=new Proxy({},{get:(_,k)=>typeof k==='string'?el.attrs['data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())]:undefined});}
 names(){return (this.attrs.class||'').split(/\s+/).filter(Boolean);}
 get className(){return this.attrs.class||'';}set className(v){this.attrs.class=v;}
 get id(){return this.attrs.id||'';}set id(v){this.attrs.id=v;}
 get disabled(){return 'disabled' in this.attrs;}get value(){return this.typed??this.attrs.value??'';}set value(v){this.typed=v;}get hidden(){return !!this.gone;}set hidden(v){this.gone=v;}
 setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];}getAttribute(k){return this.attrs[k]??null;}
 append(...list){for(const k of list){k.parent=this;this.kids.push(k);k.onload?.();}}remove(){}
 addEventListener(type,fn){(this.on[type]||=[]).push(fn);}
 set innerHTML(html){this.kids=[];let at=this;for(const [,close,tag,attrs,text] of html.matchAll(/<(\/?)([a-z][\w-]*)((?:"[^"]*"|[^>"])*)>|([^<]+)/gi)){
  if(text!==undefined){at.kids.push(plain(text));continue;}
  if(close){at=at.parent||this;continue;}
  const el=new El(tag.toLowerCase());for(const [,k,v] of attrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g))el.attrs[k]=plain(v??'');
  el.parent=at;at.kids.push(el);if(!VOID.has(el.tagName)&&!/\/$/.test(attrs))at=el;}}
 set textContent(v){this.kids=[String(v)];}get textContent(){return this.kids.map(k=>typeof k==='string'?k:k.textContent).join('');}
 matches(selector){return selector.split(',').some(one=>{const parts=one.trim().split(/\s+/);let el=this;if(!el.fits(parts.pop()))return false;while(parts.length){const want=parts.pop();el=el.parent;while(el&&!el.fits(want))el=el.parent;if(!el)return false;}return true;});}
 fits(one){for(const [,k,q,v,cls,id,tag] of one.matchAll(/\[([\w-]+)(?:(\*?=)"?([^\]"]*)"?)?\]|\.([\w-]+)|#([\w-]+)|([a-z][\w-]*)/g)){
  if(tag&&this.tagName!==tag||cls&&!this.names().includes(cls)||id&&this.id!==id||k&&(!(k in this.attrs)||q==='='&&this.attrs[k]!==v||q==='*='&&!this.attrs[k].includes(v)))return false;}return true;}
 closest(selector){let el=this;while(el&&!el.matches(selector))el=el.parent;return el;}
 querySelectorAll(selector){return this.kids.flatMap(k=>typeof k==='string'?[]:[...(k.matches(selector)?[k]:[]),...k.querySelectorAll(selector)]);}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 contains(el){while(el&&el!==this)el=el.parent;return !!el;}
 focus(){page.activeElement=this;}setSelectionRange(a){this.selectionEnd=a;}scrollTo(){}scrollIntoView(){}
 showModal(){this.open=true;}close(){this.open=false;for(const fn of this.on.close||[])fn({});}
 fire(type,extra={}){const e={target:this,preventDefault(){},...extra};let el=this;while(el){for(const fn of el.on[type]||[])fn(e);el=el.parent;}}
}
let page;
function house({kind='player',answer=()=>({ok:true,state:'held'}),questions,game='work'}){
 const head=new El('head'),bodyEl=new El('body'),sent=[];
 page={head,body:bodyEl,activeElement:null,createElement:tag=>new El(tag),querySelector:()=>null,defaultView:{setTimeout:(fn,ms)=>setTimeout(fn,Math.min(ms,1)).unref?.(),clearTimeout(){},setInterval:()=>0,clearInterval(){},matchMedia:()=>({matches:true})}};
 const wallet={balance:30};
 const api=async b=>{sent.push(b);if(b.op==='gameHome')return {wallet,rooms:[{id:'papa',slug:'papa',name:'怕怕',status:'idle'},{id:'m',slug:'m',name:'米雪',status:'idle'}],board:[],me:null};
  if(b.op==='gameStart')return {round:'22222222-2222-4222-8222-222222222222',questions,rooms:[{id:'papa',slug:'papa',name:'怕怕',status:'idle'},{id:'m',slug:'m',name:'米雪',status:'idle'}],wallet};
  if(b.op==='gameFinish')return {wallet,awarded:b.score};if(b.op==='gameReport')return answer(b);throw Error('沒有這個');};
 const games=createGames({document:page,api,toast(){},revision:()=>0,refresh:async()=>{},songSelection:x=>x,liveFeeText:()=>'',context:()=>({demo:false,player:kind==='player',manager:kind!=='player',login(){},playerIdentity:'p',managerIdentity:'m'})});
 const dialog=bodyEl.querySelector('.gm-dialog'),find=(act,v)=>dialog.querySelectorAll('[data-gm]').find(b=>b.dataset.gm===act&&(v===undefined||b.dataset.v===v));
 const press=async(act,v)=>{const b=find(act,v);assert.ok(b,'找不到按鈕 '+act+' '+(v??''));if(!b.disabled)b.fire('click');await wait();await wait();};
 const text=()=>dialog.querySelector('.gm-body').textContent;
 return {games,sent,find,press,text,dialog,play:async()=>{await games.open(kind==='player'?'player':'manager');await press('game',game);await press('pick','');}};
}
const song=(t,a='歌手')=>({t,a,own:[{r:'papa',id:'S1'}],opts:['《甲》','《乙》','《丙》','《丁》'],key:1,work:{k:'戲劇',n:'乙',u:'片尾曲'}});

for(const kind of ['player','manager'])test('答案怪怪的：'+(kind==='player'?'玩家':'主播')+'看答案才有，選了才能送，送完那一題就地說收到',async()=>{
 const h=house({kind,questions:[song('非你莫屬','TANK'),song('一直很安靜','阿桑')]});await h.play();
 assert.equal(h.find('odd'),undefined,'還沒答不會出現');
 await h.press('answer','0');
 assert.match(h.text(),/答案怪怪的？/);assert.equal(h.find('oddSend'),undefined,'平常只有一行小字');
 await h.press('odd','0');
 assert.deepEqual(h.dialog.querySelectorAll('[data-gm=oddWhy]').map(b=>b.textContent),['答案不對','別的選項也對','題目看不懂','歌名或歌手寫錯']);
 assert.equal(h.find('oddSend').disabled,true,'沒選哪裡怪不能送');
 const field=h.dialog.querySelector('[data-gm-odd]');field.value='應該是 "東方茱麗葉"<b>';field.fire('input');
 await h.press('oddWhy','answer');
 assert.equal(h.dialog.querySelector('[data-gm-odd]').value,'應該是 "東方茱麗葉"<b>','選的時候打好的字還在');
 assert.equal(h.find('oddWhy','answer').attrs['aria-pressed'],'true');
 await h.press('oddSend');
 const sent=h.sent.filter(b=>b.op==='gameReport');
 assert.deepEqual(sent.map(({management,playerSession,...b})=>b),[{op:'gameReport',round:'22222222-2222-4222-8222-222222222222',title:'非你莫屬',artist:'TANK',reason:'answer',note:'應該是 "東方茱麗葉"<b>',shown:['《甲》','《乙》','《丙》','《丁》']}]);
 assert.equal(sent[0][kind==='player'?'playerSession':'management'],true);
 assert.match(h.text(),/收到了，這題先不出，阿碧去查喵/);assert.equal(h.find('odd','0'),undefined,'同一題不能再按');
 // 下一題重新來；玩完的歌單也能按，剛剛報過的那首留著那句話。
 await h.press('next');assert.doesNotMatch(h.text(),/答案怪怪的|收到了，這題/);
 await h.press('answer','1');assert.ok(h.find('odd','1'));await h.press('next');
 assert.match(h.text(),/溜走的歌歌[\s\S]*收到了，這題先不出/);assert.equal(h.find('odd','1'),undefined);await h.press('more');assert.ok(h.find('odd','1'),'答對的歌打開來也能按');
 assert.deepEqual(h.sent.filter(b=>b.op==='gameFinish').map(b=>b.score),[1],'分數和小魚照舊');
});

test('沒送出去可以再送，已經查過的會說查過了；再按一次小字就收起來',async()=>{
 let n=0;const h=house({questions:[song('夠愛')],answer:()=>{if(!n++)throw Error('今天報好多題了');return {ok:true,state:'checked'};}});await h.play();await h.press('answer','1');
 await h.press('odd','0');assert.ok(h.find('oddSend'));await h.press('odd','0');assert.equal(h.find('oddSend'),undefined);
 await h.press('odd','0');await h.press('oddWhy','unclear');await h.press('oddSend');
 assert.match(h.dialog.querySelector('.gm-toast').textContent,/今天報好多題了/);assert.equal(h.find('oddSend').disabled,false);
 await h.press('oddSend');assert.match(h.text(),/這題阿碧查過了，答案沒錯喵/);
});

test('每種玩法問的不一樣，看到的選項一起帶過去',()=>{
 assert.deepEqual(oddReasons('sneak').map(([id])=>id),['answer','unclear','name']);
 assert.equal(oddReasons('who')[1][1],'別的主播也有');assert.equal(oddReasons('mask')[1][1],'別的排法也對');assert.equal(oddReasons('year')[1][1],'別的選項也對');
 assert.deepEqual(oddShown('year',{opts:['甲','乙'],by:['A','B'],yrs:[2001,2002]}),['甲｜A｜2001','乙｜B｜2002']);
 assert.deepEqual(oddShown('cards',{x:['風','雨']}),['混進的字：風雨']);assert.deepEqual(oddShown('sneak',{in:true}),[]);
});

test('後台只收看得懂的回報，身分用伺服器驗過的',async()=>{
 const calls=[],api=createGameApi({api:async(p,body)=>{calls.push([p,body]);return {ok:true,state:'held'};}}),round='22222222-2222-4222-8222-222222222222',account='11111111-1111-4111-8111-111111111111',who={role:'player',accountId:account,playerId:'P1'};
 await api.handle(who,{op:'gameReport',round,title:'非你莫屬',artist:'TANK',reason:'answer',note:'不是這部',shown:['《甲》'],account_id:'x',hold:false});
 assert.deepEqual(calls[0],['/rest/v1/rpc/papa_game_report',{requested_space:'space-001',actor:{role:'player',account_id:account,player_id:'P1'},requested_round:round,song_title:'非你莫屬',song_artist:'TANK',why:'answer',said:'不是這部',saw:{opts:['《甲》']}}]);
 await api.handle(who,{op:'gameReport',round,title:'夠愛',reason:'name'});assert.deepEqual(calls[1][1].saw,{});assert.equal(calls[1][1].said,'');
 const good={round,title:'夠愛',artist:'',reason:'answer',note:'',shown:[]};
 for(const bad of [{round:'1'},{title:''},{title:'  '},{title:5},{title:'a'.repeat(201)},{artist:{}},{reason:'x'},{reason:null},{note:'字'.repeat(61)},{note:['a']},{shown:'a'},{shown:[1]},{shown:Array(7).fill('a')},{shown:['a'.repeat(151)]}])await assert.rejects(api.handle(who,{op:'gameReport',...good,...bad}),/遊戲資料不正確/);
 await assert.rejects(api.handle(null,{op:'gameReport',...good}),/請先登入/);
 assert.equal(calls.length,2);assert.ok(GAME_OPS.has('gameReport'));assert.match(GAME_MESSAGES.GAME_REPORT_LIMIT,/明天/);
 assert.equal(managerPermissionRequirement({op:'gameReport'}),null,'主播帳號都能回報');assert.equal(trialAllows({op:'gameReport'}),true,'還沒開通的主播也能玩、也能回報');
});

test('資料庫：同一人同一題只收一次、一天 10 題、被報的先不出，不碰分數和小魚，也不通知人',()=>{
 const sql=read('supabase/migrations/202701010011_game_report.sql'),report=sql.slice(sql.indexOf('create function public.papa_game_report('),sql.indexOf('create function public.papa_game_report_todo'));
 assert.match(report,/'state','again'/);assert.match(report,/>=10/);assert.match(report,/pg_advisory_xact_lock/);
 assert.doesNotMatch(report,/papa_game_fish|notif|push|papa_game_rounds set/i);
 assert.match(sql,/papa_game_pick\(asking,game,target\)/);assert.match(sql,/has as \(select distinct title_key from unnest\(pool\)/,'在不在歌本裡看全部的歌');
 assert.match(sql,/revoke all on public\.papa_game_reports from public,anon,authenticated/);
 assert.match(read('ops/game-report-rollback-20270101.sql'),/papa_game_pick\(pool,game,target\)/);
});
