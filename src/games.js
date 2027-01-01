// 12.25-GAME.3 阿碧遊戲屋「歌歌躲貓貓」：小浮窗（可縮成泡泡），9 種玩法。
// 每一題答完都列出誰會唱，直接加入愛聽、提歌、現點；出題與小魚記帳在伺服器（gameHome／gameStart／gameFinish），愛聽、提歌、現點、許願沿用原本的接口與規則。
// 12.25-DICE.1 多一個「阿碧骰子」（dice-game.js），不出題、不記小魚。
// 12.26-GAME.6 變難：字卡、遮字混進無關的字，越後面遮越多；emoji、哪部戲的歌第 4 題起 6 選 1，選項都很像；誰比較早改成四首選最早的「誰最早」。
//  歌名接龍、歌名找東西看字就能答，拿掉（伺服器還會出，舊頁面玩到一半不會壞）。
// 12.28-GAME.8 小魚變難賺：答對一題 1 條、連中 5 題和 10 題各多 1 條；提示花罐子裡的 10 條（伺服器扣，gameHint）；不設每天上限。
//  分數改成 100 分制（十題全對 100 分），只用來顯示和給稱號。
// 12.29-BOARD.1 小魚榜名字直接顯示：預設公開，自己可以在榜下面換成匿名（gameName），玩家和主播都一樣。
// 12.29-MUSEUM.1 多一個「歷史博物館」（museum.js）：下架的遊戲、玩雪的作品和紀錄；進去才載。
// 1.01-GAME.11 看答案的時候多一顆很小的「答案怪怪的？」（gameReport）：選哪裡怪、想說可以多說一句。那一題先不出，阿碧查好才回來；不通知誰。
import {diceHtml} from './dice-cat.js?v=12.28-DICE.4';
import {createDiceGame} from './dice-game.js?v=12.28-DICE.4';
import {createMuseum} from './museum.js?v=12.31-MUSEUM.8';
import {snowSeason} from './fun-fx.js?v=12.28-SNOW.1';
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asset=path=>new URL('../assets/'+path,import.meta.url).href;
const FACE=asset('abi/face.webp'),BLINK=asset('abi/face-blink.webp'),sticker=name=>asset('stickers/'+name+'.webp');
// 圖示、名字、選單上的短說明、開始前的玩法說明。
const GAMES={
 image:['🌙','意象猜歌','看提示詞猜','看提示詞，猜是哪一首歌'],
 emoji:['🧩','emoji 猜歌','看圖猜歌名','看 emoji 排出來的圖，猜是哪一首歌'],
 cat:['🐱','阿碧說','聽阿碧一句話','阿碧說一句話，猜是在說哪一首歌'],
 mask:['🐾','貓掌遮字','把字補回去','歌名被貓掌遮住，越後面遮越多，挑對的字補回去'],
 cards:['🃏','打翻字卡','挑對字再排好','字卡打翻了，還混進無關的字，挑出對的排回去'],
 sneak:['🙈','偷藏了沒','在不在歌本裡','猜這首歌在不在這位主播的歌本裡'],
 who:['🏠','歌歌找主人','哪位主播有',''],
 work:['🎬','哪部戲的歌','戲劇電影動畫','看歌名，猜它出自哪部戲、電影、動畫或遊戲'],
 year:['⏳','誰最早','四首比年份','四首歌，猜哪一首最早出，越後面年份越接近']
};
// 1.01-EASY.1 打開先看到最多人玩的四種，其他的在「其他玩法」裡（按一下就展開，這次打開都記得）；博物館變成一行小字。
const FRONT=['mask','cat','emoji','work'];
const SHELVES=[['猜歌名',['image','emoji','cat','mask','cards']],['誰的歌本',['sneak','who']],['動動腦',['work','year']]];
// 選一個（value＝第幾個選項）、把字排進格子（value＝排出來的歌名，最多試三次）。
const OPTION=new Set(['image','emoji','cat','work','year']),TILE=new Set(['mask','cards']),TRIES=3;
const PAW='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="12" cy="16.5" rx="6" ry="5"/><circle cx="4.4" cy="10.8" r="2.6"/><circle cx="9" cy="6" r="2.8"/><circle cx="15" cy="6" r="2.8"/><circle cx="19.6" cy="10.8" r="2.6"/></svg>';
const ear=side=>'<svg class="gm-ear gm-ear-'+side+'" viewBox="0 0 54 29" aria-hidden="true"><path d="M2 28 L21 6 Q27 -1 33 6 L52 28"/><path d="M15 26 L24 14 Q27 11 30 14 L39 26 Z"/></svg>';
// 答案怪怪的：哪裡怪（reason 給伺服器），偷藏了沒只有兩個答案，不問「別的也對」。
const ODD=[['answer',()=>'答案不對'],['options',game=>game==='who'?'別的主播也有':TILE.has(game)?'別的排法也對':'別的選項也對'],['unclear',()=>'題目看不懂'],['name',()=>'歌名或歌手寫錯']];
export const oddReasons=game=>ODD.filter(([id])=>id!=='options'||game!=='sneak').map(([id,label])=>[id,label(game)]);
const ODD_SAID={held:'收到了，這題先不出，阿碧去查喵',noted:'收到了，阿碧再看一次喵',again:'這題你說過了，阿碧還在查喵',checked:'這題阿碧查過了，答案沒錯喵'};
// 他看到的選項一起帶過去，查的時候才知道哪裡怪。
export const oddShown=(game,q)=>game==='year'?(q.opts||[]).map((t,i)=>[t,q.by?.[i],q.yrs?.[i]].filter(Boolean).join('｜')):q.opts||(q.x?.length?['混進的字：'+q.x.join('')]:[]);
const RETRY_QUOTE=/資料剛更新/,CHANGED=/資料剛更新|價格已變更|歌曲資料已更新/;
const pick=list=>list[Math.random()*list.length|0];
const shuffle=list=>{const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};

export const ownerIds=q=>[...new Set((q?.own||[]).map(o=>o.r))];
export function isRight(game,mode,q,value){
 if(game==='sneak')return value===!!q.in;
 if(OPTION.has(game))return value===q.key;
 if(TILE.has(game))return value===q.b;
 const owners=ownerIds(q);
 return mode==='hard'?Array.isArray(value)&&value.length===owners.length&&value.every(id=>owners.includes(id)):owners.includes(value);
}
// 遮字、字卡：要補哪幾格（holes）、下面放哪些字（tiles）。無關的字由伺服器挑（q.x），不會剛好排出另一首歌。
export function tilesFor(game,q){
 const word=[...q.b],holes=game==='cards'?word.map((_,i)=>i):[...q.mk].map(Number),need=holes.map(i=>word[i]),answer=need.join(''),all=[...need,...(q.x||[])];
 let tiles=shuffle(all);for(let n=0;n<9&&need.length>1&&tiles.join('').includes(answer);n++)tiles=shuffle(all);   // 答案不要一開始就連在一起
 return {holes,tiles};
}
export const spell=(q,holes,chars)=>{const word=[...q.b];holes.forEach((at,k)=>{word[at]=chars[k]??'';});return word.join('');};
// 答對一題 1 條；連中第 5、第 10 題各多 1 條（一局 10 題最多 12 條，伺服器的上限照同一套算）。提示另外花罐子裡的小魚，不影響這裡。
export const HINT_COST=10;
export const gain=streak=>1+(streak>0&&streak%5===0?1:0);
// 分數：答對幾成，十題全對 100 分。
export const points=(right,total)=>total?Math.round(right/total*100):0;
export const rankName=score=>score>=100?'阿碧認證歌本王':score>=70?'喵喵大偵探':score>=40?'見習小貓':'剛睡醒的小貓';

// 骰子的樣式平常是 app.js 一開始就載好的。頁面開著很久沒重整時，舊的 app.js 會配到新的這個檔案，少了那份樣式，骰子會整個看不見；沒有（或沒載成功）就自己補上。
// 要認版本號：舊頁面載過的是舊版骰子樣式（名稱不一樣），那份在也要補上新的。
const DICE_CSS='dice-cat.css?v=12.28-DICE.4';
export function ensureDiceStyle(document){
 if(document.querySelector('link[href*="'+DICE_CSS+'"]')?.sheet)return false;
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./'+DICE_CSS,import.meta.url).href;document.head.append(css);return true;
}
export function createGames({document,api,toast,context,revision,refresh,songSelection,liveFeeText,onFavorite=()=>{},onWish=async()=>{},onRequested=()=>{},snowOpen=()=>snowSeason()}){
 const win=document.defaultView||globalThis;
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./games.css?v=1.01-EASY.1',import.meta.url).href;
 const styled=Promise.race([new Promise(done=>{style.onload=done;style.onerror=done;}),new Promise(done=>win.setTimeout(done,2500))]);
 document.head.append(style);
 ensureDiceStyle(document);
 const rooms=document.createElement('link');rooms.rel='stylesheet';rooms.href=new URL('./museum.css?v=12.31-MUSEUM.8',import.meta.url).href;document.head.append(rooms);
 const dialog=document.createElement('dialog');dialog.className='gm-dialog';dialog.id='gm-dialog';dialog.setAttribute('aria-label','阿碧遊戲屋');
 dialog.innerHTML='<div class="gm-win"><header class="gm-head"><img class="gm-face" alt="阿碧"><h2 class="gm-title"></h2><span class="gm-wallet" title="小魚罐"></span><button type="button" class="gm-ic" data-gm="min" aria-label="縮小成泡泡">—</button><button type="button" class="gm-ic" data-gm="close" aria-label="關閉">✕</button></header><div class="gm-body"></div><div class="gm-layer"></div><div class="gm-toast" role="status"></div></div>';
 const bubble=document.createElement('button');bubble.type='button';bubble.className='gm-bubble';bubble.id='gm-bubble';bubble.hidden=true;bubble.setAttribute('aria-label','回到小遊戲');bubble.innerHTML='<img alt=""><span></span>';
 document.body.append(dialog,bubble);
 const $=selector=>dialog.querySelector(selector),body=$('.gm-body'),layer=$('.gm-layer');
 const blank=(identity='',kind='player')=>({identity,kind,screen:'hub',others:false,game:'who',mode:'easy',target:'',wallet:null,rooms:[],board:[],me:null,naming:false,homeLoading:false,roundLoading:false,error:'',round:null,i:0,score:0,streak:0,best:0,log:[],picked:null,ok:false,gain:0,react:'cat-zan',anim:false,sel:[],cut:[],hint:false,holes:[],tiles:[],fill:[],miss:0,given:-1,bad:false,shake:false,gave:false,more:false,save:null,favs:{},asked:{},wished:{},busy:{},box:null,odd:null,odds:{}});
 let S=blank(),session=0,roundId=0,noteTimer=0,armTimer=0,blinkTimer=0,intent='';
 const dice=createDiceGame({window:win});
 const museum=createMuseum({document,sticker,face:FACE,snowOpen,kind:()=>S.kind,call:payload=>call(payload),note:(...a)=>note(...a),
  games:()=>[...SHELVES.flatMap(([,ids])=>ids).map(id=>({id,icon:GAMES[id][0],name:GAMES[id][1],how:GAMES[id][3]||'看歌名，猜哪幾位主播的歌本裡有。'})),{id:'dice',icon:'🎲',name:'阿碧骰子',how:'選 1、3、5 顆一起骰，加總點數，骰到阿碧算 1 點。'}]});

 /* ── 身分：玩家用玩家登入、主播端用主播登入；換帳號就整個重來 ── */
 const identityOf=kind=>{const c=context();return kind+'|'+(kind==='manager'?c.managerIdentity:c.playerIdentity);};
 const current=()=>S.identity===identityOf(S.kind);
 async function call(payload){
  if(!current())throw Error('登入身分換了，請重新打開小遊戲');
  return api({...payload,...(S.kind==='manager'?{management:true}:{playerSession:true})});
 }
 // 重新讀一次最新資料（分頁在背景時讀取會暫停，最多等 5 秒，不讓畫面卡住）。
 const sync=()=>Promise.race([Promise.resolve().then(refresh).catch(()=>{}),new Promise(done=>win.setTimeout(done,5000))]);

 /* ── 視窗、泡泡 ── */
 function startBlink(){stopBlink();if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;blinkTimer=win.setInterval(()=>{const face=$('.gm-face');face.src=BLINK;win.setTimeout(()=>{face.src=FACE;},180);},4200);}
 function stopBlink(){win.clearInterval(blinkTimer);blinkTimer=0;}
 function show(){
  intent='';bubble.hidden=true;$('.gm-face').src=FACE;
  if(!dialog.open){try{dialog.showModal();}catch{dialog.setAttribute('open','');}}
  dialog.classList.remove('gm-enter');void dialog.offsetWidth;dialog.classList.add('gm-enter');
  startBlink();paint(true);
 }
 function hide(how){
  intent=how;S.box=null;layer.innerHTML='';stopBlink();
  if(dialog.open)dialog.close();
  if(how==='min'){bubble.hidden=false;bubble.querySelector('img').src=FACE;paintBubble();return;}
  bubble.hidden=true;
  // 玩到一半關掉：這一局留著，下次打開接著玩。
  if(S.screen!=='play'){S.screen='hub';S.wallet=null;}
 }
 async function open(kind){
  const c=context();
  // 試用畫面沒有連線，只有阿碧骰子能玩。
  if(c.demo){if(S.identity!=='demo')S=blank('demo');S.screen='dice';await styled;return show();}
  if(kind==='auto')kind=c.player?'player':c.manager?'manager':'player';
  if(kind==='player'&&!c.player){toast('先登入玩家帳號，小魚才會幫你存起來');return c.login();}
  if(kind==='manager'&&!c.manager)return toast('請先登入主播帳號');
  const identity=identityOf(kind);
  if(S.identity!==identity){session++;roundId++;S=blank(identity,kind);museum.reset();}
  await styled;
  show();
  if(!S.wallet&&!S.homeLoading&&S.screen!=='play')await loadHome();
 }
 function restore(){
  if(current()||S.identity==='demo')return show();
  hide('close');session++;roundId++;S=blank();toast('登入身分換了，請重新打開小遊戲');
 }

 /* ── 讀資料、出題、結算 ── */
 async function loadHome(){
  const mine=session;S.homeLoading=true;S.error='';paint();
  try{const r=await call({op:'gameHome'});if(mine!==session)return;S.wallet=r.wallet;S.rooms=r.rooms||[];S.board=r.board||[];S.me=r.me||null;}
  catch(error){if(mine!==session)return;S.error=error.message||'讀取失敗';}
  S.homeLoading=false;paint();
 }
 async function start(){
  const mine=++roundId;
  Object.assign(S,{screen:'play',round:null,i:0,score:0,streak:0,best:0,log:[],picked:null,sel:[],cut:[],hint:false,more:false,save:null,box:null,odd:null,odds:{},error:'',roundLoading:true});
  paint(true);
  try{
   const r=await call({op:'gameStart',game:S.game,mode:S.game==='who'?S.mode:'',target:S.game==='who'?'':S.target});
   if(mine!==roundId)return;
   if(!r?.questions?.length)throw Error('這次沒有出到題目，換一個試試');
   S.round=r;S.rooms=r.rooms||S.rooms;S.wallet=r.wallet;S.favs={};
   for(const o of allOwners(r))S.favs[o.r+':'+o.id]=!!o.f;
   prep();
  }catch(error){if(mine!==roundId)return;S.screen='setup';S.error=error.message||'出題失敗';}
  S.roundLoading=false;paint(true);
 }
 // 中途換遊戲：已經拿到的小魚照記（伺服器同一局只收一次）。
 function leave(){
  const round=S.round,score=S.score,playing=S.screen==='play';
  roundId++;S.round=null;S.roundLoading=false;S.score=0;S.log=[];S.box=null;
  if(!playing||!round||score<=0)return Promise.resolve();
  const mine=session;
  return call({op:'gameFinish',round:round.round,score}).then(r=>{if(mine===session&&r?.wallet){S.wallet=r.wallet;paint();}}).catch(()=>{if(mine===session)note('cat-wuwu','剛剛那局的小魚沒記到');});
 }
 // 榜上的名字換公開／匿名：伺服器記好才換，沒記到就維持原樣。
 async function setName(hidden){
  if(!S.me||S.naming||S.me.hidden===hidden)return;
  const mine=session;S.naming=true;paint();
  try{const r=await call({op:'gameName',hidden});if(mine!==session)return;if(!r?.me)throw Error('名字沒換成，再試一次');S.board=r.board||[];S.me=r.me;note('cat-shoudao',r.me.hidden?'換成匿名了，榜上寫「'+r.me.mask+'」':'名字公開了，大家看得到你');}
  catch(error){if(mine!==session)return;note('cat-wuwu',error.message||'名字沒換成，再試一次');}
  S.naming=false;paint();
 }
 const question=()=>S.round?.questions?.[S.i];
 // 這一局所有「誰會唱」（誰比較早一題有兩首，兩首都算）。
 const allOwners=round=>(round?.questions||[]).flatMap(q=>q.own||[]);
 function prep(){
  Object.assign(S,{sel:[],cut:[],hint:false,holes:[],tiles:[],fill:[],miss:0,given:-1,bad:false,shake:false,gave:false,arm:'',buying:''});
  if(!TILE.has(S.game)||!question())return;
  Object.assign(S,tilesFor(S.game,question()));S.fill=S.holes.map(()=>null);
 }
 function judge(value){
  const q=question();if(!q||S.picked!==null)return;
  const ok=isRight(S.game,S.mode,q,value);
  S.picked=value;S.ok=ok;
  if(ok){S.streak++;S.best=Math.max(S.best,S.streak);S.gain=gain(S.streak);S.score+=S.gain;}
  else{S.streak=0;S.gain=0;}
  S.react=pick(ok?['cat-zan','cat-wa']:['cat-wuwu','cat-buyao']);S.anim=true;
  S.log.push({q,ok,i:S.i});paint();reveal();
 }
 /* 遮字、字卡：點下面的字放進格子，點格子拿回來；放滿就對答案，不對可以再排。 */
 const emptied=()=>S.fill.map((tile,k)=>k===S.given?tile:null);
 function putTile(n){
  if(S.picked!==null||S.fill.includes(n))return;
  if(!S.fill.includes(null))S.fill=emptied();
  const at=S.fill.indexOf(null);if(at<0)return;
  S.fill[at]=n;settle(true);
 }
 function settle(counts){
  const q=question();S.bad=false;
  if(S.fill.includes(null))return paint();
  const word=spell(q,S.holes,S.fill.map(n=>S.tiles[n]));
  if(word===q.b)return judge(word);
  if(counts&&++S.miss>=TRIES)return judge(word);
  S.bad=true;S.shake=counts;paint();
 }
 function takeBack(k){if(S.picked!==null||k===S.given||S.fill[k]==null)return;S.fill[k]=null;S.bad=false;paint();}
 function placeOne(){
  if(S.picked!==null||S.given>=0)return;
  const word=[...question().b],k=S.holes.findIndex((at,i)=>S.tiles[S.fill[i]]!==word[at]);if(k<0)return;
  const want=word[S.holes[k]];
  let tile=S.tiles.findIndex((c,n)=>c===want&&!S.fill.includes(n));
  if(tile<0)tile=S.fill.find((n,i)=>i>k&&n!==null&&S.tiles[n]===want);
  if(tile==null)return;
  S.fill=S.fill.map((n,i)=>i===k?tile:n===tile?null:n);S.given=k;settle(false);
 }
 // 買提示：第一下先問，第二下才請伺服器扣 10 條；扣到了才給提示。同一題同一種提示伺服器只扣一次。
 const giveHint={hint:()=>{S.hint=true;},cut:()=>{const q=question();S.cut=shuffle((q.opts||[]).map((_,i)=>i).filter(i=>i!==q.key)).slice(0,2);},place:()=>placeOne()};
 async function buyHint(act){
  if(!giveHint[act]||S.picked!==null||S.buying||!S.round)return;
  if(S.arm!==act){S.arm=act;paint();win.clearTimeout(armTimer);armTimer=win.setTimeout(()=>{if(S.arm===act){S.arm='';paint();}},4000);return;}
  win.clearTimeout(armTimer);S.arm='';S.buying=act;paint();
  const mine=roundId,seat=S.i;
  try{
   const r=await call({op:'gameHint',round:S.round.round,seat,hint:act});
   if(mine!==roundId||seat!==S.i)return;
   if(r?.wallet)S.wallet=r.wallet;S.buying='';
   giveHint[act]();
   if(act!=='place')paint();
  }catch(error){
   if(mine!==roundId)return;
   S.buying='';paint();note('cat-wuwu',error.message||'提示沒買到，再試一次');
  }
 }
 function reveal(){
  const fb=$('.gm-fb');if(!fb||!body.scrollTo)return;
  const want=fb.offsetTop+fb.offsetHeight-body.clientHeight+10;
  if(want>body.scrollTop)body.scrollTo({top:Math.min(want,fb.offsetTop-10),behavior:'smooth'});
 }
 function next(){
  if(S.picked===null||!S.round)return;
  if(S.i+1>=S.round.questions.length)return finish();
  S.i++;S.picked=null;S.odd=null;prep();paint(true);
 }
 async function finish(){
  const mine=roundId,round=S.round,score=S.score;if(!round)return;
  S.screen='result';S.save={state:'saving'};S.anim=true;S.odd=null;paint(true);
  try{
   const r=await call({op:'gameFinish',round:round.round,score});if(mine!==roundId)return;
   S.wallet=r.wallet;S.save={state:'done',awarded:r.awarded};paint();
   const home=await call({op:'gameHome'}).catch(()=>null);if(mine!==roundId||!home)return;
   S.wallet=home.wallet;S.board=home.board||[];S.me=home.me||null;
  }catch(error){if(mine!==roundId)return;S.save={state:'error',message:error.message||'小魚還沒記到'};}
  paint();
 }

 // 答案怪怪的：送出以後那一題就地變成一句話，不跳視窗、不影響這一局的分數。
 async function sendOdd(){
  const odd=S.odd,q=S.round?.questions?.[odd?.i];if(!q||!odd.why||odd.busy)return;
  const mine=roundId;odd.busy=true;paint();
  try{
   const r=await call({op:'gameReport',round:S.round.round,title:q.t,artist:q.a||'',reason:odd.why,note:odd.say.trim(),shown:oddShown(S.game,q)});if(mine!==roundId)return;
   S.odds[odd.i]=ODD_SAID[r?.state]||ODD_SAID.noted;if(S.odd===odd)S.odd=null;
  }catch(error){if(mine!==roundId)return;odd.busy=false;note('cat-wuwu',error.message||'沒送出去，再試一次');}
  paint();
 }

 /* ── 愛聽、許願、點歌提歌（全部在遊戲裡完成） ── */
 const roomById=id=>S.rooms.find(r=>r.id===id);
 const roomName=id=>roomById(id)?.name||'主播';
 async function favorite(roomId,songId){
  const room=roomById(roomId),key=roomId+':'+songId;if(!room||S.busy['f'+key])return;
  const next=!S.favs[key],mine=session;S.busy['f'+key]=true;paint();
  try{
   const r=await call({op:'favoriteSet',streamer:room.slug,songId,favorite:next});if(mine!==session)return;
   S.favs[key]=r?.favorite??next;onFavorite(room,songId);
   note(next?'cat-thanks':'cat-wuwu',next?'加入愛聽了（'+room.name+'）':'從愛聽拿掉了（'+room.name+'）');
  }catch(error){if(mine!==session)return;note('cat-wuwu',error.message||'愛聽更新失敗');}
  delete S.busy['f'+key];paint();
 }
 const wishKey=(roomId,q)=>'w'+roomId+':'+q.t+'\u0000'+q.a;
 async function wish(roomId,index){
  const room=roomById(roomId),q=S.round?.questions?.[index];if(!room||!q||!current())return;
  const key=wishKey(roomId,q);if(S.wished[key]||S.busy[key])return;
  const mine=session;S.busy[key]=true;paint();
  try{await onWish(room,{title:q.t.slice(0,80),artist:q.a.slice(0,60)});if(mine!==session)return;S.wished[key]=true;note('cat-jiayou','丟進 '+room.name+' 的許願池了');}
  catch(error){if(mine!==session)return;note('cat-wuwu',error.message||'許願失敗');}
  delete S.busy[key];paint();
 }
 function jobFor(box){
  const o=box.owner,pair=box.pair?[o,...(o.p||[])].find(p=>p.id===box.pair):null;
  // source 用一般點歌（和歌單點歌一樣計算熱門／常聽，不算骰子自帶）。
  return {streamer:box.room.slug,rows:[{songId:o.id,expectedSong:songSelection({title:o.t,artist:o.a}),...(pair?{expectedPair:songSelection({title:pair.t,artist:pair.a})}:{}),kind:box.kind,source:'manual',pairSongId:box.pair,giftConfirmed:true,...(box.note?{requestNote:box.note}:{})}]};
 }
 async function askQuote(box){
  const r=await call({op:'requestBatchQuote',revision:revision(),jobs:[jobFor(box)]}),item=r?.results?.[0];
  if(!item?.ok||!Array.isArray(item.quotes)||item.quotes.length!==1)throw Error(item?.error||'無法確認點歌金額');
  const q=item.quotes[0];
  if(!Number.isFinite(q.creditCost)||q.creditCost<=0||q.kind==='live'&&(!Number.isFinite(q.price)||!Number.isFinite(q.double)))throw Error('點歌金額資料不正確');
  return item.quotes;
 }
 async function quoteBox(box){
  if(Number(box.owner.c)===.5&&!box.pair){box.quotes=null;return updateBox();}
  const ticket=++box.ticket;box.busy=true;box.error='';box.quotes=null;updateBox();
  let quotes=null,error='';
  try{try{quotes=await askQuote(box);}catch(first){if(!RETRY_QUOTE.test(first.message))throw first;await sync();quotes=await askQuote(box);}}
  catch(failure){error=failure.message||'讀取失敗';}
  if(S.box!==box||ticket!==box.ticket)return;
  box.quotes=quotes;box.error=error;box.busy=false;updateBox();
 }
 function openBox(kind,roomId,songId){
  const room=roomById(roomId),owner=allOwners(S.round).find(o=>o.r===roomId&&o.id===songId);
  if(!room||!owner)return note('cat-wuwu','這首剛剛更新了，換一首試試');
  if(room.status==='paused')return note('cat-en',room.name+' 暫停點歌中');
  S.box={kind,room,owner,key:roomId+':'+songId,pair:'',quotes:null,error:'',busy:false,sending:false,note:'',ticket:0};
  paintLayer();return quoteBox(S.box);
 }
 function closeBox(){if(S.box?.sending)return;S.box=null;paintLayer();paint();}
 function paintLayer(){
  const box=S.box;if(!box){layer.innerHTML='';return;}
  const o=box.owner,live=box.kind==='live';
  const pair=Number(o.c)===.5?'<label class="gm-field">這首是半首，想怎麼唱？<select data-gm-pair><option value="">請選擇：唱兩次或搭配半首歌</option>'+(o.m!=='pair'?'<option value="'+h(o.id)+'">本首唱兩次（1 首）</option>':'')+(o.p||[]).map(p=>'<option value="'+h(p.id)+'">搭配 '+h(p.t)+'</option>').join('')+'</select></label>':'';
  layer.innerHTML='<div class="gm-veil" data-gm="boxClose"></div><div class="gm-sheet" role="dialog" aria-modal="true" aria-label="'+(live?'確認現點':'確認提歌')+'"><h3>'+(live?'🎁 確認現點':'🎤 確認提歌')+'</h3><div class="gm-to">'+avatar(box.room.id)+'送到 '+h(box.room.name)+' 的待播</div><div class="gm-song gm-sm">'+h(o.t)+'</div><div class="gm-by">'+h(o.a)+'</div>'+pair+'<div class="gm-cost" role="status"></div><label class="gm-field">想說的話（選填，最多 30 字）<input data-gm-note maxlength="30" autocomplete="off"></label><div class="gm-row"><button type="button" class="gm-b" data-gm="boxClose">取消</button><button type="button" class="gm-b gm-go" data-gm="send">'+(live?'送出現點':'送出提歌')+'</button></div></div>';
  updateBox();
 }
 function updateBox(){
  const box=S.box,cost=layer.querySelector('.gm-cost'),send=layer.querySelector('[data-gm="send"]');if(!box||!cost||!send)return;
  const q=box.quotes?.[0],half=Number(box.owner.c)===.5&&!box.pair;
  const price=q?(q.kind==='live'?liveFeeText({price:q.price,double:q.double,fees:q.fees||{units:q.creditCost,singer:q.price,host:q.double,hall:q.double}})+'（不占提歌名額）':'使用 '+q.creditCost+' 首存歌及提歌額度'):'';
  cost.textContent=box.sending?'送出中…':box.busy?'正在確認…':half?'先選好怎麼唱，就能看到'+(box.kind==='live'?'價格':'要幾首'):[box.error,price].filter(Boolean).join('\n');
  cost.classList.toggle('gm-warn',!!box.error&&!box.sending&&!box.busy);
  send.disabled=box.busy||box.sending||!q;
 }
 async function send(){
  const box=S.box;if(!box||box.busy||box.sending||!box.quotes)return;
  box.note=(layer.querySelector('[data-gm-note]')?.value||'').trim().slice(0,30);
  box.sending=true;box.error='';updateBox();
  const done=(face,message)=>{S.asked[box.kind+':'+box.key]=true;if(S.box===box){S.box=null;paintLayer();}paint();note(face,message);};
  const unsure=()=>{done('cat-en','結果待確認，請先查看待播，避免重複送出');onRequested();};
  let job=null;
  try{
   await sync();
   job=jobFor(box);job.expectedQuotes=box.quotes;
   const r=await call({op:'requestsBatch',revision:revision(),jobs:[job]}),out=r?.results?.[0];
   if(!out||out.unknown)return unsure();
   if(!out.ok)throw Error(out.error||'未送出');
   done('cat-shoudao','已向 '+box.room.name+(box.kind==='live'?' 現點':' 提歌')+'，繼續玩～');
   // 重新讀一次，頁首「排隊中」浮窗（含別的主播的歌）馬上跟著更新。
   sync().then(onRequested);
  }catch(error){
   if(error.outcomeUnknown)return unsure();
   const message=error.message||'送出失敗';
   // 和歌單點歌一樣：本小時額度滿時記一筆「想提但沒提到」。
   if(box.kind==='saved'&&job&&/本小時真的滿|提歌額度不足/.test(message)){const row=job.rows[0];call({op:'failedRequest',streamer:box.room.slug,songId:row.songId,expectedSong:row.expectedSong,...(row.expectedPair?{expectedPair:row.expectedPair}:{}),pairSongId:row.pairSongId}).catch(()=>{});}
   box.sending=false;
   if(S.box!==box)return;
   if(CHANGED.test(message)){await quoteBox(box);if(S.box===box&&!box.error){box.error='剛剛資料有更新，看一下再按一次';updateBox();}return;}
   box.error=message;updateBox();
  }
 }

 /* ── 畫面 ── */
 function note(face,text){
  if(!dialog.open)return toast(text);
  const el=$('.gm-toast');el.innerHTML='<img src="'+sticker(face)+'" alt=""><span>'+h(text)+'</span>';el.classList.add('gm-on');
  win.clearTimeout(noteTimer);noteTimer=win.setTimeout(()=>el.classList.remove('gm-on'),2600);
 }
 // 玩的時候只顯示罐子裡存好的（提示從這裡扣）；這局賺的另外寫「本場 ＋N」，結算完才收進罐子。
 const shownWallet=()=>S.wallet?S.wallet.balance+(S.save?.state==='saving'&&S.screen==='result'?S.score:0):null;
 function paintBubble(){bubble.querySelector('span').textContent=S.screen==='dice'?'🎲':'🐟 '+(shownWallet()??'…');}
 const markOf=el=>el?.dataset?.gm&&dialog.contains(el)?[el.dataset.gm,el.dataset.v||'',el.dataset.r||'',el.dataset.kind||''].join('|'):'';
 function paint(top=false){
  paintBubble();
  if(!dialog.open)return;
  const focus=markOf(document.activeElement),keep=body.scrollTop,typing=document.activeElement?.matches?.('[data-gm-odd]')?document.activeElement.selectionEnd:-1;
  $('.gm-title').textContent=S.screen==='hub'?'阿碧遊戲屋':S.screen==='dice'?'阿碧骰子':S.screen==='museum'?museum.title():GAMES[S.game][1];
  $('.gm-wallet').textContent='🐟 '+(shownWallet()??'…');$('.gm-wallet').hidden=S.identity==='demo';
  // 骰子頁自己畫自己的：正在滾的時候小魚數字更新，不會打斷動畫。
  if(S.screen==='dice'){if(!body.querySelector('.dg-tray')){dice.mount(body);body.scrollTop=0;}return;}
  if(S.screen==='museum'){if(top||!museum.mounted){museum.mount(body);body.scrollTop=0;}return;}
  body.innerHTML=S.screen==='hub'?hubHtml():S.screen==='setup'?setupHtml():S.screen==='play'?playHtml():resultHtml();
  S.anim=false;S.shake=false;body.scrollTop=top?0:keep;
  if(typing>=0&&!S.box){const field=body.querySelector('[data-gm-odd]');field?.focus({preventScroll:true});field?.setSelectionRange?.(typing,typing);}
  if(focus&&!S.box)[...body.querySelectorAll('[data-gm]')].find(el=>markOf(el)===focus&&!el.disabled)?.focus({preventScroll:true});
 }
 const avatar=id=>{const at=Math.max(0,S.rooms.findIndex(r=>r.id===id));return '<span class="gm-av gm-av'+at%6+'" aria-hidden="true">'+h([...roomName(id)][0]||'♪')+'</span>';};
 // 自己在榜上的名字：公開（預設）或匿名。伺服器還沒回 me（舊版）、或測試玩家（不上榜）就不出現。
 function nameHtml(){
  if(!S.me?.name)return '';
  const one=(hidden,label)=>'<button type="button" class="gm-b gm-mini" data-gm="name" data-v="'+(hidden?1:0)+'" aria-pressed="'+(S.me.hidden===hidden)+'" aria-disabled="'+S.naming+'">'+label+'</button>';
  return '<div class="gm-name"><span>我的名字<small>大家看到的是「'+h(S.me.hidden?S.me.mask:S.me.name)+'」</small></span><div role="group" aria-label="我在小魚榜上的名字">'+one(false,'公開')+one(true,'匿名')+'</div></div>';
 }
 function boardHtml(){
  if(!S.wallet)return '';
  // 主播和玩家排在同一張；主播名字後面標「主播」，自己那一列寫「（你）」。
  const name=r=>(r.name?h(r.name):'')+(r.kind==='streamer'?'<small class="gm-tag">主播</small>':'')+(r.me?r.name?'（你）':'你':'');
  const rows=S.board.map(r=>'<li class="'+(r.me?'gm-me':'')+'"><span>'+(['🥇','🥈','🥉'][r.place-1]||h(r.place)+'.')+' '+name(r)+'</span><span>🐟 '+h(r.fish)+'</span></li>').join('');
  return '<section class="gm-panel gm-board"><h3>本週小魚榜</h3>'+(rows?'<ol>'+rows+'</ol>':'<p class="gm-cap">這週還沒有人上榜，快來搶第一 🐾</p>')+nameHtml()+'</section>';
 }
 function hubHtml(){
  if(S.error&&!S.wallet)return '<p class="gm-error" role="alert">'+h(S.error)+'</p><button type="button" class="gm-b gm-go gm-full" data-gm="reload">再試一次</button>';
  const tile=id=>'<button type="button" class="gm-b gm-tile" data-gm="game" data-v="'+id+'"><i aria-hidden="true">'+GAMES[id][0]+'</i><span>'+GAMES[id][1]+'<small>'+GAMES[id][2]+'</small></span></button>';
  const others=SHELVES.flatMap(([,ids])=>ids).filter(id=>!FRONT.includes(id)&&(id!=='sneak'||S.kind==='player'));
  return '<p class="gm-lead">歌歌躲貓貓・'+(S.wallet?'今天賺了 '+h(S.wallet.today)+' 🐟</p><p class="gm-fine gm-rule">答對一題 1 條，連中 5 題多 1 條；提示一次花 '+HINT_COST+' 條':'讀取中…')+'</p><div class="gm-shelf">'+FRONT.map(tile).join('')+'</div><button type="button" class="gm-b gm-others" data-gm="others" aria-expanded="'+S.others+'">其他玩法<small>'+(others.length+1)+' 種</small><i aria-hidden="true">'+(S.others?'⌃':'⌄')+'</i></button>'
   +(S.others?'<div class="gm-shelf">'+others.map(tile).join('')+'<button type="button" class="gm-b gm-tile" data-gm="dice"><i aria-hidden="true">'+diceHtml()+'</i><span>阿碧骰子<small>選 1、3、5 顆一起骰</small></span></button></div>':'')
   +'<p class="gm-walk"><button type="button" class="gm-back" data-gm="museum">🏛️ 歷史博物館</button></p>'+boardHtml();
 }
 function setupHtml(){
  const back='<button type="button" class="gm-back" data-gm="hub">← 換遊戲</button>';
  const error=S.error?'<p class="gm-error" role="alert">'+h(S.error)+'</p>':'';
  if(S.game==='who')return back+'<p class="gm-ask-big">要玩哪一種？</p>'+error+'<div class="gm-pick"><button type="button" class="gm-b gm-lvl" data-gm="pick" data-v="easy"><i aria-hidden="true">🐣</i>簡單<small>單選：這首只有 1 位主播有</small></button><button type="button" class="gm-b gm-lvl" data-gm="pick" data-v="hard"><i aria-hidden="true">🔥</i>進階<small>多選：2～4 位有，會告訴你幾位</small></button></div><p class="gm-fine">選好就開始</p>';
  const rooms=S.rooms.map(r=>'<button type="button" class="gm-b" data-gm="pick" data-v="'+h(r.id)+'">'+avatar(r.id)+'<span>'+h(r.name)+'</span></button>').join('');
  const none=S.wallet&&!S.rooms.length?'<p class="gm-cap">目前還沒有可以出題的歌本</p>':'';
  const all=S.game!=='sneak'?'<button type="button" class="gm-b gm-all" data-gm="pick" data-v="">🎲 全部主播</button>':'';
  return back+'<p class="gm-ask-big">'+(S.game==='sneak'?'想翻誰的歌本？':'歌要從哪裡出？')+'</p><p class="gm-cap gm-how">'+GAMES[S.game][3]+'</p>'+error+none+'<div class="gm-pick gm-rooms">'+all+rooms+'</div><p class="gm-fine">選好就開始</p>';
 }
 function paws(now){
  const total=S.round?.questions.length||S.log.length;
  return '<div class="gm-paws" role="img" aria-label="答對 '+S.log.filter(r=>r.ok).length+' 題，已答 '+S.log.length+'／'+total+' 題">'+Array.from({length:total},(_,i)=>{const r=S.log[i];return '<span class="'+(r?(r.ok?'gm-hit':'gm-miss'):i===now?'gm-now':'')+'">'+PAW+'</span>';}).join('')+'</div>';
 }
 const settingLabel=()=>S.game==='sneak'?'翻 '+roomName(S.target)+' 的歌本':S.game==='who'?(S.mode==='hard'?'進階・多選':'簡單・單選'):S.target?roomName(S.target)+' 的歌':'全部主播';
 function playHtml(){
  if(S.roundLoading||!S.round)return '<div class="gm-loading"><img src="'+sticker('cat-jiayou')+'" alt=""><p>阿碧翻歌本中…</p><button type="button" class="gm-back" data-gm="setup">取消</button></div>';
  return '<div class="gm-sub"><button type="button" class="gm-back" data-gm="hub">← 換遊戲</button><span>'+h(settingLabel())+'</span><button type="button" class="gm-back" data-gm="setup">'+(S.game==='sneak'?'換一本':S.game==='who'?'換玩法':'換來源')+'</button></div><div class="gm-top">'+paws(S.i)+'<span class="gm-score">'+(S.streak>1?'🔥'+S.streak+'　':'')+'本場 ＋'+S.score+'🐟</span></div>'+questionHtml()+feedbackHtml();
 }
 function questionHtml(){
  const q=question(),done=S.picked!==null,owners=ownerIds(q);
  const song='<div class="gm-song">'+h(q.t)+'</div><div class="gm-by">'+h(q.a)+'</div>';
  const mark=(right,mine)=>!done?'':right?'gm-right':mine?'gm-wrong':'';
  const answer=(value,label,cls)=>'<button type="button" class="gm-b '+cls+'" data-gm="answer" data-v="'+h(value)+'" '+(done?'disabled':'')+'>'+label+'</button>';
  let content,answers='';
  if(S.game==='sneak'){
   content=song+'<p class="gm-ask">'+h(roomName(S.target))+'的歌本裡，有偷藏這首嗎？</p>';
   answers='<div class="gm-ans gm-halves">'+answer('1','😼 有偷藏！',mark(!!q.in,S.picked===true))+answer('0','🙅 沒有喔',mark(!q.in,S.picked===false))+'</div>';
  }else if(S.game==='who'){
   const many=S.mode==='hard';
   content=song+(many?'<p class="gm-ask">這首有 <em>'+owners.length+'</em> 位主播有，請選 '+owners.length+' 位</p>':'<p class="gm-ask">這首只有 <em>1</em> 位主播有，是誰呢？</p>');
   answers='<div class="gm-ans gm-who">'+S.rooms.map(r=>{
    const right=owners.includes(r.id),face=avatar(r.id)+'<span>'+h(r.name)+'</span>';
    if(!many)return answer(r.id,face,mark(right,S.picked===r.id));
    const chosen=(done?S.picked:S.sel).includes(r.id);
    return '<button type="button" class="gm-b '+(done?mark(right,chosen):chosen?'gm-picked':'')+'" data-gm="toggle" data-v="'+h(r.id)+'" aria-pressed="'+chosen+'" '+(done?'disabled':'')+'>'+face+'</button>';
   }).join('')+'</div>';
   if(many&&!done)answers+='<button type="button" class="gm-b gm-go gm-full" data-gm="submit" '+(S.sel.length===owners.length?'':'disabled')+'>就選這幾位！（'+S.sel.length+'／'+owners.length+'）</button>';
  }else if(TILE.has(S.game)){
   content='<p class="gm-ask">'+(S.game==='mask'?'被貓掌遮住的是哪幾個字？':'字卡打翻了，把歌名排回去')+(q.x?.length?'<small>混進 '+q.x.length+' 個無關的字</small>':'')+'</p>';
   answers=slotsHtml(q,done)+(done?'':tilesHtml()+hintsHtml(q));
  }else{
   content=clueHtml(q);
   answers='<div class="gm-ans gm-halves">'+(q.opts||[]).map((title,i)=>{
    const label=S.game==='year'?'<span>'+h(title)+'<small>'+h(q.by?.[i])+(done?'<b>'+h(q.yrs?.[i])+' 年</b>':'')+'</small></span>':h(title);
    return S.cut.includes(i)?'<button type="button" class="gm-b gm-cut" disabled>'+label+'</button>':answer(i,label,mark(i===q.key,S.picked===i));
   }).join('')+'</div>'+(done?'':hintsHtml(q));
  }
  return '<section class="gm-panel gm-card">'+ear('l')+ear('r')+content+answers+'</section>';
 }
 // 選一個的題目：上面的線索每種玩法不一樣，下面的選項都一樣。
 function clueHtml(q){
  const ask=text=>'<p class="gm-ask">'+text+'</p>';
  if(S.game==='image')return '<div class="gm-clues">'+(q.img||[]).map(w=>'<span>'+h(w)+'</span>').join('')+'</div><div class="gm-by">'+h([...(q.moods||[]),q.tempo].filter(Boolean).join('・'))+'</div>'+ask('猜猜是哪一首？');
  if(S.game==='emoji')return '<div class="gm-emo">'+h(q.em)+'</div>'+ask('猜猜是哪一首？');
  if(S.game==='cat')return '<div class="gm-say"><img src="'+FACE+'" alt="阿碧"><p>'+h(q.say)+'</p></div>'+ask('阿碧在說哪一首？');
  if(S.game==='work')return '<div class="gm-song">'+h(q.t)+'</div>'+ask('這首歌出自哪一部？');
  return '<p class="gm-ask gm-pre">哪一首最早出？</p><div class="gm-by">看歌手這個版本的年份</div>';
 }
 function slotsHtml(q,done){
  const word=[...q.b];
  return '<div class="gm-slots'+(word.length>6?' gm-many':'')+(S.bad?' gm-bad':'')+(S.shake?' gm-shake':'')+'">'+word.map((c,at)=>{
   const k=S.holes.indexOf(at),tile=S.fill[k],fixed=S.given===k;
   if(k<0)return '<span class="gm-slot">'+h(c)+'</span>';
   if(done)return '<span class="gm-slot gm-hole '+(S.ok?'gm-right':'gm-wrong')+'">'+h(c)+'</span>';
   return '<button type="button" class="gm-slot gm-hole'+(tile==null?'':' gm-in')+(fixed?' gm-right':'')+'" data-gm="slot" data-v="'+k+'" aria-label="第 '+(at+1)+' 個字，'+(tile==null?'還沒放':h(S.tiles[tile])+(fixed?'':'，按一下拿回來'))+'">'+(tile==null?PAW:h(S.tiles[tile]))+'</button>';
  }).join('')+'</div>';
 }
 // 字卡最多兩排；放上去的先變淡，位置不動。
 function tilesHtml(){
  const wide=S.tiles.length>5?Math.ceil(S.tiles.length/2):S.tiles.length,tiles=S.tiles.map((c,n)=>'<button type="button" class="gm-b" data-gm="tile" data-v="'+n+'" aria-disabled="'+S.fill.includes(n)+'">'+h(c)+'</button>');
  return [tiles.slice(0,wide),tiles.slice(wide)].filter(row=>row.length).map(row=>'<div class="gm-tiles">'+row.join('')+'</div>').join('')
   +(S.miss?'<p class="gm-hint" role="status">不是這樣喵，還可以試 '+(TRIES-S.miss)+' 次</p>':'');
 }
 // 提示每個花罐子裡的 10🐟（按第一下先問，再按一次才扣）；罐子不夠就不能按。看答案算沒答對，重排不用錢。
 function hintsHtml(q){
  const have=S.wallet?.balance??0,short=have<HINT_COST;
  const one=(act,used,label)=>{
   if(used)return '<button type="button" class="gm-hint-btn" disabled>'+label+'</button>';
   if(S.buying===act)return '<button type="button" class="gm-hint-btn" disabled>'+label+' <small>扣小魚中…</small></button>';
   if(short)return '<button type="button" class="gm-hint-btn gm-short" disabled title="罐子裡有 '+h(have)+' 條">'+label+' <small>要 '+HINT_COST+'🐟</small></button>';
   return '<button type="button" class="gm-hint-btn'+(S.arm===act?' gm-arm':'')+'" data-gm="buy" data-v="'+act+'">'+(S.arm===act?'再按一次，花 '+HINT_COST+'🐟':label+' <small>'+HINT_COST+'🐟</small>')+'</button>';
  },free=(act,label)=>'<button type="button" class="gm-hint-btn gm-free" data-gm="'+act+'">'+label+'</button>';
  const more=S.game==='cat'&&q.hint,tile=TILE.has(S.game),list=[];
  if(S.game!=='year')list.push(one('hint',S.hint,more?'💡 再說一句':'💡 誰唱的'));
  if(tile){if(S.holes.length>1)list.push(one('place',S.given>=0,'✏️ 先放一個字'));if(S.game==='cards')list.push(free('wipe','↺ 重排'));list.push(free('giveup','看答案'));}
  else if((q.opts||[]).length>2)list.push(one('cut',S.cut.length,'✂️ 刪掉兩個'));
  const tip=list.length&&short&&!S.hint&&!S.cut.length&&S.given<0?'<p class="gm-fine">提示一次 '+HINT_COST+' 條小魚，罐子裡有 '+h(have)+' 條，多答對幾題再來買喵</p>':'';
  return (list.length?'<div class="gm-hints">'+list.join('')+'</div>'+tip:'')+(S.hint?'<p class="gm-hint">'+(more?'「'+h(q.hint)+'」':'這首的歌手：'+h(q.a||'不詳'))+'</p>':'');
 }
 // 會唱的主播一位一列；偷藏了沒把剛剛問的那位排最前面，沒有的話給許願。
 function ownersHtml(q,index){
  const first=S.game==='sneak'?S.target:'',rows=[...(q.own||[])].sort((a,b)=>(b.r===first)-(a.r===first));
  return '<ul class="gm-owners">'+(S.game==='sneak'&&!q.in?missingRow(first,q,index):'')+rows.map(ownerRow).join('')+'</ul>';
 }
 function ownerRow(o){
  const name=roomName(o.r),key=o.r+':'+o.id,faved=!!S.favs[key],paused=roomById(o.r)?.status==='paused';
  const data='data-r="'+h(o.r)+'" data-v="'+h(o.id)+'"';
  const ask=(kind,label,sent)=>'<button type="button" class="gm-b gm-mini" data-gm="ask" '+data+' data-kind="'+kind+'" '+(paused||S.asked[kind+':'+key]?'disabled':'')+'>'+(S.asked[kind+':'+key]?sent:label)+'</button>';
  return '<li>'+avatar(o.r)+'<span class="gm-nm">'+h(name)+(paused?'<small>暫停點歌中</small>':'')+'</span><button type="button" class="gm-b gm-mini gm-heart" data-gm="fav" '+data+' aria-pressed="'+faved+'" aria-label="'+h(name+(faved?'：從愛聽拿掉':'：加入愛聽'))+'" '+(S.busy['f'+key]?'disabled':'')+'><i aria-hidden="true">'+(faved?'♥':'♡')+'</i>愛聽</button>'+ask('saved','提歌','已提 ✓')+ask('live','現點','已點 ✓')+'</li>';
 }
 function missingRow(id,q,index){
  const key=wishKey(id,q),done=S.wished[key];
  return '<li>'+avatar(id)+'<span class="gm-nm">'+h(roomName(id))+'<small>歌本裡還沒有這首</small></span>'+(q.a?'<button type="button" class="gm-b gm-mini" data-gm="wish" data-r="'+h(id)+'" data-v="'+index+'" '+(done||S.busy[key]?'disabled':'')+'>'+(done?'許願了 ✓':'🌠 許願')+'</button>':'')+'</li>';
 }
 const chipsHtml=q=>'<div class="gm-has">'+ownerIds(q).map(id=>'<span>'+avatar(id)+h(roomName(id))+'</span>').join('')+'</div>';
 // 誰會唱：玩家每一位都能直接加愛聽、提歌、現點；主播端只看名單。
 const singersHtml=(q,index)=>S.kind==='player'?ownersHtml(q,index):chipsHtml(q);
 // 很小的一顆，按了才在原地打開；一次只開一題。
 function oddHtml(index){
  if(S.odds[index])return '<p class="gm-odd-said" role="status">'+h(S.odds[index])+'</p>';
  const odd=S.odd?.i===index?S.odd:null,open='<button type="button" class="gm-odd" data-gm="odd" data-v="'+index+'" aria-expanded="'+!!odd+'">答案怪怪的？</button>';
  if(!odd)return open;
  return open+'<div class="gm-odd-box"><div class="gm-odd-why" role="group" aria-label="哪裡怪怪的">'+oddReasons(S.game).map(([id,label])=>'<button type="button" class="gm-b gm-mini" data-gm="oddWhy" data-v="'+id+'" aria-pressed="'+(odd.why===id)+'">'+label+'</button>').join('')
   +'</div><div class="gm-odd-say"><input type="text" data-gm-odd maxlength="40" autocomplete="off" enterkeyhint="send" placeholder="想多說一句也可以" aria-label="想多說一句也可以，不一定要寫" value="'+h(odd.say)+'"><button type="button" class="gm-b gm-mini gm-go" data-gm="oddSend" '+(odd.why&&!odd.busy?'':'disabled')+'>'+(odd.busy?'送出中…':'送出')+'</button></div></div>';
 }
 function feedbackHtml(){
  if(S.picked===null)return '';
  const q=question(),owners=ownerIds(q),title='《'+h(q.t)+'》',by='<div class="gm-by">'+h(q.a)+'</div>';
  const info=S.game==='sneak'?h(roomName(S.target))+(q.in?'的歌本有這首！':'的歌本沒有這首喔')
   :S.game==='who'?'有這首的是 '+owners.map(id=>'<span class="gm-nb">'+h(roomName(id))+'</span>').join('、')
   :S.game==='work'?title+'是《'+h(q.work.n)+'》的'+h(q.work.u||'歌')
   :S.game==='year'?title+'最早，是 '+h(q.yrs[q.key])+' 年'
   :'答案是'+title+by;
  const quip=q.say&&S.game!=='cat'?'<p class="gm-quip">阿碧：'+h(q.say)+'</p>':'';
  const singers=S.kind!=='player'&&S.game==='who'?'':'<h3 class="gm-sing">🎤 誰會唱'+(S.kind==='player'?'<small>想聽就直接按，遊戲不會中斷</small>':'')+'</h3>'+singersHtml(q,S.i);
  return '<section class="gm-panel gm-fb"><div class="gm-verdict"><img class="'+(S.anim?'gm-pop':'')+'" src="'+sticker(S.react)+'" alt=""><div><h3 class="'+(S.ok?'gm-ok':'gm-no')+'">'+(S.ok?'答對啦！＋'+S.gain+'🐟':S.gave?'答案在這裡喵':'差一點點～')+'</h3>'+info+quip+oddHtml(S.i)+'</div></div>'+singers+'<div class="gm-foot"><button type="button" class="gm-b gm-go gm-full" data-gm="next">'+(S.i+1>=S.round.questions.length?'看成績':'下一題')+' →</button></div></section>';
 }
 function resultHtml(){
  const right=S.log.filter(r=>r.ok).length,total=S.round?.questions.length||S.log.length,state=S.save?.state,grade=points(right,total);
  const saved=state==='done'?'<p class="gm-cap">'+(S.save.awarded<S.score?'這局答得太快，記 '+h(S.save.awarded)+' 條，':'小魚收進罐子了，')+'現在有 '+h(S.wallet.balance)+' 條</p>'
   :state==='error'?'<p class="gm-error" role="alert">'+h(S.save.message)+'</p><button type="button" class="gm-b" data-gm="resave">再記一次小魚</button>'
   :'<p class="gm-cap">小魚記帳中…</p>';
  // 答對、沒答對的歌都列出來，玩完還是能找誰會唱、加愛聽、提歌、現點。
  const seen=new Set(),fresh=x=>{const key=x.t+'\u0000'+x.a;return !seen.has(key)&&!!seen.add(key);};
  const list=ok=>S.log.filter(r=>r.ok===ok&&fresh(r.q)).map(r=>'<li><div class="gm-song gm-sm">'+h(r.q.t)+'</div><div class="gm-by">'+h(r.q.a)+'</div>'+singersHtml(r.q,r.i)+oddHtml(r.i)+'</li>');
  const lost=list(false),hit=list(true);
  return '<section class="gm-panel gm-card gm-done">'+ear('l')+ear('r')+'<img class="'+(S.anim?'gm-pop':'')+'" src="'+sticker(grade>=70?'cat-zan':'cat-jiayou')+'" alt="" width="120"><div class="gm-big">＋'+(state==='done'?S.save.awarded:S.score)+' 🐟</div><div>'+grade+' 分・'+rankName(grade)+'</div><div class="gm-by">答對 '+right+'／'+total+' 題・最多連中 '+S.best+' 題</div>'+saved+paws(-1)+'</section><div class="gm-row"><button type="button" class="gm-b" data-gm="hub">換遊戲</button><button type="button" class="gm-b gm-go" data-gm="again" '+(state==='saving'?'disabled':'')+'>再玩一場</button></div>'+(lost.length?'<section class="gm-panel gm-fb"><h3>溜走的歌歌</h3><ul class="gm-lost">'+lost.join('')+'</ul></section>':'')
   +(hit.length?'<section class="gm-panel gm-fb"><button type="button" class="gm-b gm-fold" data-gm="more" aria-expanded="'+S.more+'">抓到的歌歌・'+hit.length+' 首<span aria-hidden="true">'+(S.more?'▴':'▾')+'</span></button>'+(S.more?'<ul class="gm-lost">'+hit.join('')+'</ul>':'')+'</section>':'')+boardHtml();
 }

 /* ── 操作（用 data-gm，不和網站的 data-act 混在一起） ── */
 const acts={
  min:()=>hide('min'),
  close:()=>hide('close'),
  reload:()=>loadHome(),
  others:()=>{S.others=!S.others;paint();},
  dice:()=>{S.screen='dice';S.error='';paint(true);},
  museum:()=>{museum.reset();S.screen='museum';S.error='';paint(true);},
  mu:data=>{const done=museum.act(data);$('.gm-title').textContent=museum.title();return done;},
  diceRoll:()=>dice.roll(),
  diceCount:({v})=>dice.setCount(Number(v)),
  diceSound:()=>dice.toggleSound(),
  hub:()=>{if(S.identity==='demo')return note('cat-en','試用畫面只有阿碧骰子能玩');const saved=leave();S.screen='hub';S.error='';paint(true);return saved.then(loadHome);},
  game:({v})=>{S.game=v;S.screen='setup';S.error='';paint(true);},
  setup:()=>{leave();S.screen='setup';S.error='';paint(true);},
  pick:({v})=>{if(S.game==='who')S.mode=v;else S.target=v;return start();},
  again:()=>start(),
  answer:({v})=>judge(S.game==='sneak'?v==='1':OPTION.has(S.game)?Number(v):v),
  toggle:({v})=>{const count=ownerIds(question()).length;if(S.sel.includes(v))S.sel=S.sel.filter(id=>id!==v);else if(S.sel.length<count)S.sel.push(v);else return note('cat-en','這題只要選 '+count+' 位喔');paint();},
  submit:()=>{if(S.sel.length===ownerIds(question()).length)judge(S.sel.slice());},
  buy:({v})=>buyHint(v),
  tile:({v})=>putTile(Number(v)),
  slot:({v})=>takeBack(Number(v)),
  wipe:()=>{S.fill=emptied();S.bad=false;paint();},
  giveup:()=>{S.gave=true;judge('');},
  more:()=>{S.more=!S.more;paint();},
  name:({v})=>setName(v==='1'),
  next:()=>next(),
  odd:({v})=>{const i=Number(v);S.odd=S.odd?.i===i?null:{i,why:'',say:'',busy:false};paint();},
  oddWhy:({v})=>{if(S.odd&&!S.odd.busy){S.odd.why=v;paint();}},
  oddSend:()=>sendOdd(),
  resave:()=>finish(),
  fav:({r,v})=>favorite(r,v),
  ask:({kind,r,v})=>openBox(kind,r,v),
  wish:({r,v})=>wish(r,Number(v)),
  boxClose:()=>closeBox(),
  send:()=>send()
 };
 let pressed=false;
 dialog.addEventListener('pointerdown',e=>{pressed=e.target===dialog;});
 dialog.addEventListener('click',e=>{
  if(e.target===dialog){if(pressed)S.box?closeBox():hide('min');return;}
  const b=e.target.closest('[data-gm]');if(!b||b.disabled)return;
  acts[b.dataset.gm]?.(b.dataset);
 });
 dialog.addEventListener('change',e=>{if(e.target.matches('[data-gm-pair]')&&S.box){S.box.pair=e.target.value;quoteBox(S.box);}});
 dialog.addEventListener('input',e=>{if(e.target.matches('[data-gm-odd]')&&S.odd)S.odd.say=e.target.value;});
 dialog.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-gm-odd]')&&!e.isComposing){e.preventDefault();sendOdd();}});
 dialog.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-gm-note]')&&!e.isComposing){e.preventDefault();send();}});
 dialog.addEventListener('submit',e=>{const form=e.target.closest('[data-mu=pager]');if(form){e.preventDefault();museum.submit(form);}});
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(S.box)closeBox();else hide('min');});
 dialog.addEventListener('close',()=>{if(!intent&&!dialog.open)hide('min');intent='';});
 bubble.addEventListener('click',restore);
 return {open,restore,close:()=>hide('close')};
}
