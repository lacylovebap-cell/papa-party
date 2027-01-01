// 12.25-ADD.2 新增待播：選玩家、選歌按「加入」，歌直接排在下面，最後一次送出（最多 5 首，可以不同玩家）。
// 原本的功能都在：場域、新增歌曲、抽一首（可選標籤、自動算自帶）、提歌／現點、自帶、實際時間、備註、補登已完成、半首搭配、扣歌提示。
// 12.25-DICE.1 縮小：玩家和歌名放同一排（按玩家那格就是換人），最愛變一排小標籤，下面直接是清單。
//              抽一首：只放一顆阿碧骰子，按了滾一下，先秀出抽到哪首；按「加入」才排進清單，不要就「重抽」。
//              每一首：「補登」「自帶」直接打勾；「時間備註」按了展開，游標直接在備註，馬上可以打字。放不下時按鈕換到歌名下面，不擋歌名。
//              小註記：半首／占幾首、冠歌、待播已經有、最近唱過；玩家那格寫存歌「原本 → 加完剩幾首」。
import {LOVE_TOP} from './player-loves.js?v=12.25-FIND.1';
import {diceHtml,createDiceSound,ROLL_MS} from './dice-cat.js?v=12.28-DICE.4';
import {startDraw,runDraw,drawCardClass,drawCardInner,noteChips as chips} from './draw-card.js?v=12.28-DICE.4';
export const QUEUE_ADD_MAX=5;
export const queueAddUnits=item=>Number(item?.creditCost??1);
// 送出去的內容跟原本單首代播一模一樣，多首時整批一起送。
export function queueAddPayload(row,{venue,isoInput}){
 return {playerId:row.playerId,songId:row.songId,kind:row.kind,...(venue?{venue}:{}),pairSongId:row.pairSongId||'',at:isoInput(row.at),note:row.note||'',selfProvided:!!row.selfProvided,source:row.source||(row.selfProvided?'self':'manual'),completed:!!row.completed,giftConfirmed:true};
}
// 同一位玩家的歌排在一起，畫面上看到的順序就是送出的順序。
export function queueAddInsert(rows,row){let at=-1;rows.forEach((r,i)=>{if(r.playerId===row.playerId)at=i;});const next=[...rows];next.splice(at<0?rows.length:at+1,0,row);return next;}
const units=n=>String(Math.round(Number(n)*2)/2);
const taipeiDay=ms=>Math.floor((ms+28800000)/86400000);
function sungAgo(ms,now){const hours=(now-ms)/3600000,days=taipeiDay(now)-taipeiDay(ms);return hours<1?'剛剛':hours<12?Math.floor(hours)+' 小時前':days<1?'今天':days===1?'昨天':days+' 天前';}
// 加之前該知道的事：[樣式, 文字]。queue 是這位主播目前的待播和最近歷史。
export function queueAddNotes(item,{queue=[],crown=null,playerName=id=>id,now=Date.now()}={}){
 if(!item)return [];
 const cost=queueAddUnits(item),same=queue.filter(q=>q?.songId===item.songId),notes=[];
 if(cost===0.5)notes.push(['unit','半首']);else if(cost!==1)notes.push(['unit','占 '+units(cost)+' 首']);
 if(crown)notes.push(['crown','👑 '+playerName(crown.playerId)+'的冠歌']);
 if(same.some(q=>['pending','waiting'].includes(q.status)))notes.push(['warn','待播已經有這首']);
 const last=Math.max(0,...same.filter(q=>q.status==='completed').map(q=>Date.parse(q.completedAt||q.at)||0));
 if(last&&now>=last&&now-last<14*86400000)notes.push(['past',sungAgo(last,now)+'唱過']);
 return notes;
}
// 清單的「樣子」：這串沒變就不用重畫整列。備註、時間不算在內，打字的時候那一格才不會被換掉。
export const queueAddShape=(rows,{opened=null,solo=true,song=()=>null,ask=()=>''}={})=>JSON.stringify([solo,opened,rows.map(r=>{const item=song(r.songId);return [r.key,ask(r),r.playerId,r.kind,r.pairSongId,r.selfProvided,r.completed,item?.title,item?.creditCost];})]);
export function createQueueAdd(deps){
 const {document,h,button,modal,toast,select,playerOptions,songOptions,songLabel,artistLabel=s=>s.artist,song,playerName,playerIds=()=>'',fateTags,pick=()=>null,queue=()=>[],tagsOf=()=>[],venue,credits,quote,crown,clock,isoInput,send,loves,lovesPanel,prefetch=()=>{},pre=null}=deps;
 const $=x=>document.querySelector(x);
 const window=document.defaultView||globalThis,sound=createDiceSound({window});
 let view=null,seq=0;
 const active=()=>view&&view.form&&view.form===$('#modal-form')&&$('#dialog')?.open;
 const kinds=[['saved','提歌'],['live','現點']];
 const text=units;
 function open({songId='',draft=null,mark=null}={}){
  prefetch();pre?.load?.();
  const v=venue();
  view={rows:(draft?.rows||[]).slice(0,QUEUE_ADD_MAX).map(r=>({...r,key:++seq})),playerId:draft?.playerId||'',venue:['shengma','radio'].includes(draft?.venue)?draft.venue:v.current,opened:null,form:null,sheet:false,scroll:0,loveError:'',draw:null,face:1,hold:0,mark:mark||draft?.mark||null};
  modal('新增待播','<div class="qa" id="qa-main"><div class="qa-box"><div class="qa-find'+(v.radio?' is-wide':'')+'">'+select('playerId','玩家',playerOptions(),view.playerId)+'<button type="button" class="qa-who" id="qa-who" data-qa="next" hidden></button>'
   +select('songId','歌曲',songOptions(),'')+button(diceHtml(),'proxyDraw','','qd-btn','title="抽一首" aria-label="抽一首，會自動算自帶"')+'</div>'
   +'<div class="qd-card" id="qa-draw" aria-live="polite" hidden></div><div class="qa-favs" id="qa-top"></div>'
   +'<div class="qa-thin"><button type="button" class="qa-link" id="qa-tags-btn" data-qa="tags" aria-expanded="false" aria-controls="proxy-fate-category"></button><button type="button" class="qa-link" id="qa-sound" data-qa="sound"></button><button type="button" class="qa-link" id="qa-loves-link" data-qa="sheet" hidden></button>'+button('歌本沒有？新增','proxyNewSong','','qa-link qa-new')+'</div>'
   +'<div id="proxy-fate-category" class="proxy-draw-tags qa-tags" hidden><div class="chips">'+fateTags().map(t=>'<label><input type="checkbox" data-proxy-draw-tag value="'+h('tag:'+t)+'"> '+h(t)+'</label>').join('')+'</div><small>沒選＝全部都抽；多選要同時符合。</small></div></div>'
   +'<div class="qa-list" id="qa-cart"></div></div>'
   +'<div class="qa-sheet" id="qa-sheet" hidden><div class="qa-sheet-head"><button type="button" class="qa-ghost" data-qa="back">‹ 返回</button><h3 id="qa-sheet-title"></h3></div><div id="qa-loves"></div></div>',submit,'送出待播');
  view.form=$('#modal-form');view.form.classList.add('qa-form','pa-slim');if(view.mark&&pre)view.form.querySelector('#qa-main').insertAdjacentHTML('afterbegin','<p class="ps-from">'+pre.fromHtml(view.mark)+'</p>');view.form.dataset.queueAdd='1';
  for(const box of view.form.querySelectorAll('.entity-picker')){box.querySelector('label').classList.add('qa-label');const input=box.querySelector('[data-entity-query]');input.required=false;input.placeholder=box.dataset.entityKind==='playerId'?'玩家名稱或 ID':'歌名或歌手';}
  // 錯誤訊息固定在按鈕上方：清單再長、捲到哪裡，都看得到為什麼沒加進去。
  const error=$('#dialog-error'),foot=view.form.querySelector('.dialog-actions');if(error)foot?.before(error);
  foot?.insertAdjacentHTML('beforeend','<button type="button" class="qa-done" data-qa="back" id="qa-done"></button>');
  if(v.radio){const head=$('#dialog .dialog-head'),seg=document.createElement('div');seg.className='qa-seg qa-venue';seg.setAttribute('role','group');seg.setAttribute('aria-label','場域');seg.innerHTML=[['shengma','聲瑪'],['radio','電台']].map(([id,name])=>'<button type="button" data-qa-venue="'+id+'">'+name+'</button>').join('');head?.querySelector('h2')?.after(seg);seg.addEventListener('click',e=>{const b=e.target.closest('[data-qa-venue]');if(!b)return;view.venue=b.dataset.qaVenue;paint();});}
  view.form.addEventListener('click',e=>{if(Date.now()<view.hold){e.preventDefault();e.stopPropagation();}},true);view.form.addEventListener('click',onClick);view.form.addEventListener('change',onChange);view.form.addEventListener('input',onInput);
  if(songId)add(songId);
  if(view.playerId)void loadLoves(view.playerId);
  paint();
 }
 const picker=name=>view.form.querySelector('.entity-picker[data-entity-kind='+name+']');
 const hidden=name=>picker(name)?.querySelector('[type=hidden]')?.value||'';
 const query=()=>picker('songId')?.querySelector('[data-entity-query]')?.value.trim()||'';
 const has=(songId,playerId=view?.playerId)=>!!view?.rows.some(r=>r.songId===songId&&r.playerId===playerId);
 function clearPicker(name){const box=picker(name);if(!box)return;box.querySelector('[type=hidden]').value='';box.querySelector('[data-entity-query]').value='';box.querySelector('.entity-results').innerHTML='';}
 function add(songId,{draw=false}={}){
  const item=song(songId);if(!item)return false;
  if(view.rows.length>=QUEUE_ADD_MAX){toast('一次最多 '+QUEUE_ADD_MAX+' 首，先送出再加');return false;}
  if(has(songId)){toast('《'+item.title+'》已經在下面了');return false;}
  const last=view.rows.at(-1),row={key:++seq,songId,playerId:view.playerId,kind:last?.kind||(view.mark?.kind==='live'?'live':'saved'),pairSongId:'',selfProvided:draw,source:draw?'proxy_draw':'',at:'',note:'',completed:false};
  view.rows=queueAddInsert(view.rows,row);if(view.draw?.songId===songId)view.draw=null;clearError();return true;
 }
 function toggle(songId,playerId=view?.playerId){
  if(!active())return;const row=view.rows.find(r=>r.songId===songId&&r.playerId===playerId);
  if(row){view.rows=view.rows.filter(r=>r!==row);clearError();}else add(songId);
  paint();
 }
 // 搜尋結果點下去會先寫進選歌框；這裡接手排進清單，再把選歌框清空給下一首用。
 function sync(){
  if(!active())return;
  const playerId=hidden('playerId'),songId=hidden('songId');
  if(playerId&&playerId!==view.playerId)setPlayer(playerId);
  if(songId){
   const added=add(songId)&&view.rows.find(r=>r.songId===songId&&r.playerId===view.playerId);clearPicker('songId');picker('songId').querySelector('[data-entity-query]').blur();
   if(added)view.fresh={key:added.key,at:Date.now()};
   paint();if(added)$('#qa-cart [data-key="'+added.key+'"]')?.scrollIntoView?.({block:'nearest'});return;
  }
  paint();
 }
 // 搜到的歌進了下面的清單：捲到看得見的地方並亮一下（重畫時接著亮），不用另外跳提示。
 const freshness=row=>{const age=view.fresh?.key===row.key?Date.now()-view.fresh.at:9999;return age<1400?[' is-new',' style="animation-delay:-'+Math.max(0,age)+'ms"']:['',''];};
 function setPlayer(playerId){
  if(view.playerId&&view.playerId!==playerId)view.draw=null;// 換人了，上一位抽到還沒加的就收起來
  clearError();view.playerId=playerId;view.loveError='';if(!playerId)return;
  // 先選歌、後選玩家也可以：還沒有主人的歌都算這位玩家的。
  const orphans=view.rows.filter(r=>!r.playerId);if(orphans.length){let rows=view.rows.filter(r=>r.playerId);for(const row of orphans){row.playerId=playerId;rows=queueAddInsert(rows,row);}view.rows=rows;}
  void loadLoves(playerId);
 }
 const later=()=>setTimeout(sync,0);
 // 清單真的有改才清掉上次的錯誤，免得改好了還掛著舊訊息。
 const clearError=()=>{const error=$('#dialog-error');if(error?.textContent)error.textContent='';};
 async function loadLoves(playerId){let failed='';try{await loves.load(playerId);}catch(error){failed=error.message||'讀取失敗';}if(active()&&view.playerId===playerId){view.loveError=failed;paintTop();}}
 function rowState(row,used){
  const item=song(row.songId),c=crown(row.songId);let cost=queueAddUnits(item),problem='';
  if(!row.playerId)problem='請先選玩家';
  try{cost=quote(row.songId,row.pairSongId,row.playerId);}catch(error){problem=problem||error.message;}
  if(!problem&&row.kind==='saved'&&c&&c.playerId!==row.playerId)problem='這首是冠歌，請改現點 👑';
  if(!problem&&row.kind==='saved'){const pool=used.get(row.playerId)||0,left=credits(row.playerId,view.venue).left-pool;if(cost>left)problem='存歌不夠（剩 '+text(Math.max(0,left))+' 首）';used.set(row.playerId,pool+cost);}
  return {item,cost,problem};
 }
 // 內容一樣就不要重放：離開備註的那一刻會重畫，剛好按在上面的按鈕如果被換掉，那一下就白按了。
 const put=(el,html)=>{if(el.__qa!==html){el.__qa=html;el.innerHTML=html;}};
 const notesOf=item=>item?queueAddNotes(item,{queue:queue(),crown:crown(item.songId),playerName,now:Date.parse(clock())||Date.now()}):[];
 const badges=(row,s)=>chips([...notesOf(s.item),...(row.source==='proxy_draw'?[['dice','🎲 骰到的']]:[]),...(row.at?[['time',row.at.slice(5,16).replace('T',' ').replace('-','/')]]:[]),...(row.note?[['note',row.note]]:[])]);
 const isHalf=item=>queueAddUnits(item)===0.5,unpaired=(row,s)=>isHalf(s.item)&&!row.pairSongId&&!!row.playerId;
 const subHtml=(row,s)=>(s.problem&&!unpaired(row,s)?'<em>'+h(s.problem)+'</em>':'')+badges(row,s);
 // 主持先記過、還沒登記的（1.1-PRE）：每一首各問一筆，前一首說了「同一首」的那筆就不再拿來問。從某一筆點進來的，第一首就是那一筆，不用問
 function askFor(){
  const out=new Map(),taken=new Set();if(!pre)return out;
  view.rows.forEach((row,i)=>{if(!i&&view.mark){taken.add(view.mark.id);return;}const a=pre.ask(row,taken);if(!a)return;out.set(row.key,a);if(row.prePick&&row.preId!==a.near.id)row.prePick='';if(row.prePick!=='other')taken.add(a.near.id);});return out;
 }
 function rowHtml(row,s,ask){
  const half=isHalf(s.item),open=view.opened===row.key,sub=subHtml(row,s),[fresh,since]=freshness(row);
  const pairs=half?[['','請選：唱兩次或搭配半首'],...((s.item.shortMode||'repeat')!=='pair'?[[row.songId,'本首唱兩次（1 首）']]:[]),...(s.item.pairSongIds||[]).map(song).filter(Boolean).map(x=>[x.songId,'搭配：'+songLabel(x)])]:[];
  const tick=(field,name,hint)=>'<label class="qa-tick" title="'+hint+'"><input type="checkbox" data-qa-field="'+field+'" aria-label="'+hint+'"'+(row[field]?' checked':'')+'><span>'+name+'</span></label>';
  return '<article class="qa-row'+(open?' is-open':'')+(s.problem?' has-problem':'')+fresh+'" data-key="'+row.key+'"'+since+'><div class="qa-main"><b>'+h(s.item?.title||'歌曲已更新')+'</b><small class="qa-sub">'+sub+'</small></div>'
   +'<div class="qa-tools">'+tick('completed','補登','已經唱完，只是補登')+tick('selfProvided','自帶','自帶的歌：不列入熱門和常聽，一樣算額度')+'<div class="qa-seg" role="group" aria-label="使用方式">'+kinds.map(([id,name])=>'<button type="button" data-qa="kind" data-kind="'+id+'" aria-pressed="'+(row.kind===id)+'">'+name+'</button>').join('')+'</div><button type="button" class="qa-ghost qa-when'+(row.at||row.note?' is-set':'')+'" data-qa="more" aria-expanded="'+open+'">時間備註</button><button type="button" class="qa-ic" data-qa="drop" aria-label="移除" title="移除">✕</button></div>'
   +(ask?pre.askHtml(ask,s.item?.title||'',row.prePick||''):'')
   +(half?'<label class="qa-half'+(unpaired(row,s)?' is-todo':'')+'">怎麼唱<select data-qa-field="pairSongId">'+pairs.map(([id,name])=>'<option value="'+h(id)+'"'+(id===row.pairSongId?' selected':'')+'>'+h(name)+'</option>').join('')+'</select></label>':'')
   +(open?'<div class="qa-opts"><label>備註<input type="text" maxlength="1000" data-qa-field="note" value="'+h(row.note)+'" autocomplete="off" placeholder="直接打字"></label><label>時間<input type="datetime-local" data-qa-field="at" value="'+h(row.at)+'"></label>'
    +'<small class="muted">時間不填就是現在；補登的歌算在那個小時。</small></div>':'')+'</article>';
 }
 // 這次提歌一共占幾首（現點不算）；還沒選好、有問題的那一首自己會說，不算進來。
 function spends(){const used=new Map();for(const row of view.rows)rowState(row,used);return used;}
 function creditLine(id,used){
  const c=credits(id,view.venue),sum=used.get(id)||0,plain=!/[^\d.]/.test(c.text),more=sum-c.left;
  return '存歌 '+c.text+(sum?more>0?'，差 '+text(more)+' 首':plain?' → '+text(-more):'（用 '+text(sum)+'）':'')+(c.reserved?' · 保留 '+text(c.reserved):'');
 }
 function paintWho(used=spends()){
  const id=view.playerId,who=$('#qa-who');if(!who)return;picker('playerId').hidden=!!id;who.hidden=!id;if(!id)return;
  const name=playerName(id),ids=playerIds(id);who.title=name+(ids?'（'+ids+'）':'')+'：按一下換玩家';who.setAttribute('aria-label',name+'，'+creditLine(id,used)+'。按一下換玩家');
  put(who,'<span class="qa-t"><b>'+h(name)+'</b><small id="proxy-credits">'+(ids?'<span class="qa-id">'+h(ids)+' · </span>':'')+h(creditLine(id,used))+'</small></span><i class="qa-swap" aria-hidden="true">換人</i>');
 }
 const usable=x=>x&&!x.deleted&&!x.disabled&&x.active!==false&&x.available!==false;
 // 有最愛就一排小標籤；還沒有的話不佔一排，只在下面那條放一個小連結。
 function paintTop(){
  const box=$('#qa-top'),link=$('#qa-loves-link');if(!box||!active())return;const id=view.playerId,data=id?loves.get(id):null,favs=(data?.favs||[]).map(f=>song(f.songId)).filter(usable);
  const rows=(favs.length?favs:(data?.known.rows||[]).map(r=>song(r.songId)).filter(usable)).slice(0,LOVE_TOP),none=!!data&&!data.favs.length&&!data.known.total&&!data.unknown.total;
  link.hidden=!data||rows.length>0;link.textContent=(none?'記愛聽的歌':'愛聽的歌')+' ›';link.title=id?playerName(id)+'愛聽的歌':'';
  box.hidden=!id||!!query()||!rows.length&&!view.loveError;
  put(box,box.hidden?'':!rows.length?'<small>'+h(view.loveError)+'</small>':'<small>'+(favs.length?'♥ 最愛':'常點')+'</small>'+rows.map(x=>{const on=has(x.songId),cost=queueAddUnits(x);return '<button type="button" class="qa-fav'+(on?' is-in':'')+'" data-qa="fav" data-id="'+h(x.songId)+'" aria-pressed="'+on+'" title="'+h(x.title+' '+artistLabel(x))+'"><span>'+h(x.title)+'</span>'+(cost===1?'':'<em>'+(cost===0.5?'半首':'占 '+text(cost)+' 首')+'</em>')+'<i aria-hidden="true">'+(on?'✓':'＋')+'</i></button>';}).join('')+'<button type="button" class="qa-link" id="qa-more" data-qa="sheet">更多 ›</button>');
 }
 function paintThin(){
  const tags=chosenTags().map(t=>t.slice(4)),button=$('#qa-tags-btn'),panel=$('#proxy-fate-category'),on=sound.on(),voice=$('#qa-sound');if(!button||!panel)return;
  button.textContent=(panel.hidden?'▸ ':'▾ ')+(tags.length?'只抽 '+tags.join('＋'):'只抽某些標籤');button.classList.toggle('is-set',!!tags.length);button.setAttribute('aria-expanded',String(!panel.hidden));
  voice.textContent=on?'🔊':'🔇';voice.title='骰子音效：'+(on?'開':'關');voice.setAttribute('aria-label',voice.title);voice.setAttribute('aria-pressed',String(on));
 }
 /* ── 抽一首：抽到先看，要才加入 ── */
 const chosenTags=()=>[...($('#proxy-fate-category')?.querySelectorAll('[data-proxy-draw-tag]:checked')||[])].map(x=>x.value);
 const still=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 function roll(){
  if(!active()||view.draw?.rolling)return;
  if(view.rows.length>=QUEUE_ADD_MAX){toast('一次最多 '+QUEUE_ADD_MAX+' 首，先送出再加');return;}
  const tags=chosenTags();
  // 已經排在下面的不會再抽到。
  const got=pick({tags,skip:view.rows.map(r=>r.songId)});
  if(!got){toast(tags.length?'這些標籤沒有可以抽的歌，少選幾個試試':'目前沒有可以抽的歌');return;}
  const mine=view,draw=startDraw({songId:got.songId,names:got.names,from:view.draw?view.face:1,still:still()});
  clearPicker('songId');clearError();view.draw=draw;view.face=draw.face;sound.roll(draw.face===1?1:0,{ms:draw.rolling?ROLL_MS:0});
  paint();if(!draw.rolling)return;
  runDraw(draw,{window,alive:()=>view===mine&&view.draw===draw,name:()=>$('#qa-draw .qd-name'),done:()=>{if(active())paint();}});
 }
 // 加入後卡片就收起來，歌出現在下面的清單；畫面剛縮回去的一瞬間不吃點擊，連按兩下才不會按到別的。
 function take(){
  const draw=view.draw;if(!draw||draw.rolling||!add(draw.songId,{draw:true}))return paint();
  const row=view.rows.find(r=>r.songId===draw.songId&&r.playerId===view.playerId);view.fresh={key:row.key,at:Date.now()};view.hold=Date.now()+350;sound.done();paint();
  const el=$('#qa-cart [data-key="'+row.key+'"]');el?.scrollIntoView?.({block:'nearest'});if(el)window.__paHearts?.(el.querySelector('.qa-main b'));
 }
 // 只有換了一首、滾完才重畫，不然動畫會一直重來。
 function paintDraw(){
  const box=$('#qa-draw');if(!box)return;const draw=view.draw,item=draw?song(draw.songId):null;
  box.hidden=!item||!!query();if(!item){box.innerHTML='';box.dataset.state='';return;}
  const rolling=draw.rolling,state=draw.key+'|'+rolling;if(box.dataset.state===state)return;box.dataset.state=state;
  const loved=view.playerId&&loves.get(view.playerId)?.favs?.some(f=>f.songId===draw.songId);
  const about=rolling?'':chips([...(loved?[['love','♥ '+playerName(view.playerId)+'的最愛']]:[]),...notesOf(item),...tagsOf(item).slice(0,4).map(t=>['tag',t])]);
  const off=rolling?' disabled':'';box.className=drawCardClass(draw);
  box.innerHTML=drawCardInner(draw,{title:item.title,by:artistLabel(item),chips:about,actions:'<button type="button" class="qa-ghost" data-qa="roll"'+off+'>重抽</button><button type="button" class="lv-add" data-qa="take"'+off+'>加入</button>'});
 }
 function paintCart(){
  const box=$('#qa-cart');if(!box)return;const used=new Map(),n=view.rows.length,states=view.rows.map(row=>rowState(row,used)),solo=view.rows.every(r=>r.playerId===view.playerId);let last=null,html='';
  // 清單沒變就只更新小字：重畫會把正在打的備註整格換掉，點下去就打不了字。
  const asks=askFor(),shape=queueAddShape(view.rows,{opened:view.opened,solo,song,ask:r=>{const a=asks.get(r.key);return a?a.near.id+'|'+(r.prePick||'')+'|'+a.near.song+'|'+a.near.whom:'';}});if(box.dataset.shape===shape&&box.childElementCount){paintSubs();paintGo();return;}
  const typing=typingAt();box.dataset.shape=shape;
  view.rows.forEach((row,i)=>{if(!solo&&row.playerId!==last){last=row.playerId;const name=row.playerId?playerName(row.playerId):'還沒選玩家';html+='<div class="qa-group" data-player="'+h(row.playerId)+'"><b>'+h(name)+'</b><small></small></div>';}html+=rowHtml(row,states[i],asks.get(row.key));});
  box.hidden=!n;box.innerHTML=html;typing?.();
  paintSpend(used);
  paintGo();
 }
 function paintGo(){const n=view.rows.length,go=view.form.querySelector('.dialog-actions [type=submit]');if(go&&!go.classList.contains('is-busy')){go.textContent=n?'送出 '+n+' 首待播':'送出待播';go.classList.toggle('is-empty',!n);}}
 // 真的要重畫的時候，正在打的那一格接著打：記住是哪一首、哪一欄、游標在哪。
 function typingAt(){
  const el=document.activeElement,field=el?.dataset?.qaField,key=el?.closest?.('#qa-cart .qa-row')?.dataset.key;if(!field||!key||el.type==='checkbox')return null;
  const at=field==='note'?[el.selectionStart,el.selectionEnd]:null;
  return ()=>{const next=$('#qa-cart [data-key="'+key+'"] [data-qa-field="'+field+'"]');if(!next)return;next.focus({preventScroll:true});if(at)next.setSelectionRange(...at);};
 }
 function paintSpend(used){for(const el of document.querySelectorAll('#qa-cart .qa-group')){const id=el.dataset.player;el.querySelector('small').textContent=id?creditLine(id,used):'';}}
 function paint(){
  if(!active())return;
  for(const b of document.querySelectorAll('#dialog [data-qa-venue]'))b.setAttribute('aria-pressed',String(b.dataset.qaVenue===view.venue));
  paintWho();paintDraw();paintTop();paintThin();paintCart();paintSheet();
 }
 function paintSheet(){const n=view.rows.length;$('#qa-main').hidden=view.sheet;$('#qa-sheet').hidden=!view.sheet;view.form.classList.toggle('is-sheet',view.sheet);if(view.sheet){$('#qa-sheet-title').textContent=playerName(view.playerId)+'愛聽的歌';$('#qa-done').textContent=n?'選好了，共 '+n+' 首':'返回';}}
 // 「更多」：同一個視窗換成這位玩家愛聽的歌，選好再回來，已經排好的歌都還在。
 function sheet(on){
  const scroller=view.form.querySelector('.dialog-fields');if(on)view.scroll=scroller.scrollTop;view.sheet=on;paint();
  if(on)void lovesPanel.mount($('#qa-loves'),{playerId:view.playerId});
  scroller.scrollTop=on?0:view.scroll;
 }
 // 打字、選時間時不重畫整列，避免手機鍵盤被收掉。
 function paintSubs(){
  const used=new Map();for(const row of view.rows){const s=rowState(row,used),el=$('#qa-cart [data-key="'+row.key+'"]');if(!el)continue;el.classList.toggle('has-problem',!!s.problem);put(el.querySelector('.qa-sub'),subHtml(row,s));el.querySelector('.qa-half')?.classList.toggle('is-todo',unpaired(row,s));el.querySelector('.qa-when').classList.toggle('is-set',!!(row.at||row.note));}
  paintSpend(used);paintWho(used);
 }
 const rowOf=target=>{const key=Number(target.closest('.qa-row')?.dataset.key);return view.rows.find(r=>r.key===key)||null;};
 function onClick(e){
  const b=e.target.closest('[data-qa]');if(!b){if(!e.target.closest('[data-lv],.qa-row,.qd-card'))later();return;}
  const row=rowOf(b),act=b.dataset.qa;
  if(act==='fav'){toggle(b.dataset.id);return;}
  if(act==='roll')return roll();
  if(act==='take')return take();
  if(act==='sound'){sound.toggle();paintThin();return;}
  if(act==='tags'){const panel=$('#proxy-fate-category');panel.hidden=!panel.hidden;paintThin();return;}
  if(act==='sheet')return sheet(true);
  if(act==='back')return sheet(false);
  if(act==='next'){clearPicker('playerId');setPlayer('');paint();const input=picker('playerId').querySelector('[data-entity-query]');view.form.querySelector('.dialog-fields').scrollTop=0;input.focus();return;}
  if(!row)return;
  if(['drop','kind'].includes(act))clearError();
  if(act==='drop'){view.rows=view.rows.filter(r=>r!==row);if(view.opened===row.key)view.opened=null;}
  else if(act==='kind')row.kind=b.dataset.kind;
  else if(act==='pre'){row.prePick=row.prePick===b.dataset.v?'':b.dataset.v;row.preId=b.dataset.id;clearError();}
  else if(act==='more'){view.opened=view.opened===row.key?null:row.key;paint();if(view.opened)startNote(row.key);return;}
  paint();
 }
 // 展開就能直接打字；手機鍵盤跳出來會蓋住下半部，等它跳好再捲一次，備註才不會被擋住。
 function startNote(key){
  const box=()=>active()?$('#qa-cart [data-key="'+key+'"] .qa-opts'):null,note=box()?.querySelector('[data-qa-field=note]');if(!note)return;
  note.focus({preventScroll:true});note.setSelectionRange(note.value.length,note.value.length);box().scrollIntoView?.({block:'nearest'});
  if(window.matchMedia?.('(pointer:coarse)').matches)window.setTimeout(()=>{if(box()?.contains(document.activeElement))document.activeElement.scrollIntoView?.({block:'center'});},380);
 }
 function onChange(e){
  const f=e.target.dataset?.qaField;if(e.target.matches('[data-proxy-draw-tag]')){paintThin();return;}if(!f){if(!e.target.closest('#qa-sheet'))later();return;}
  const row=rowOf(e.target);if(!row)return;clearError();
  if(f==='selfProvided'){row.selfProvided=e.target.checked;if(!row.selfProvided)row.source='';}
  else if(f==='completed')row.completed=e.target.checked;
  else row[f]=e.target.value;
  paintSubs();
 }
 function onInput(e){
  const row=e.target.dataset?.qaField==='note'?rowOf(e.target):null;if(row){row.note=e.target.value;paintSubs();}
  // 玩家和歌名在同一格：打其中一個，另一個的搜尋結果先收起來。
  const typing=e.target.closest('.entity-picker')?.dataset.entityKind;if(typing)picker(typing==='songId'?'playerId':'songId').querySelector('.entity-results').innerHTML='';
  if(e.target.matches('.entity-picker[data-entity-kind=songId] [data-entity-query]'))setTimeout(()=>{if(active()){paintDraw();paintTop();}},0);
 }
 async function submit(){
  if(!view.rows.length){const drawn=view.draw&&!view.draw.rolling&&song(view.draw.songId);throw Error(drawn?'抽到的《'+drawn.title+'》還沒加入，要的話先按「加入」':'先選玩家，再選歌按「加入」');}
  const used=new Map();for(const [i,row] of view.rows.entries()){const s=rowState(row,used);if(s.problem&&!/^存歌不夠/.test(s.problem)){throw Error((view.rows.length>1?'第 '+(i+1)+' 首':'')+'《'+(s.item?.title||'')+'》：'+s.problem);}}
  const asks=askFor(),links=view.rows.map((row,i)=>!i&&view.mark?{bind:view.mark}:asks.has(row.key)?{...asks.get(row.key),pick:row.prePick||''}:null);
  for(const [i,a] of links.entries())if(a?.old&&!a.pick)throw Error('《'+(song(view.rows[i].songId)?.title||'')+'》：先選是不是主持先記的那首');
  const rows=view.rows.map((row,i)=>queueAddPayload({...row,at:row.at||pre?.backfill?.(row,links[i])||''},{venue:venue().radio?view.venue:'',isoInput}));
  const before=new Set(queue().map(q=>q?.id));await send(rows);if(rows.length>1)toast('已加入 '+rows.length+' 首待播');
  if(links.some(Boolean))void pre.link(rows,links,before);
 }
 // 「歌本沒有？新增」會借用同一個視窗，先把目前清單記下來，存好新歌再接回來。
 const draft=()=>active()?{mark:view.mark,playerId:view.playerId,venue:view.venue,rows:view.rows.map(({key,...row})=>row)}:null;
 return {open,draft,roll,recheck:()=>{if(active())paint();},has:(songId,playerId)=>!!active()&&has(songId,playerId),toggle,refresh:playerId=>{if(active()&&playerId===view.playerId){paintTop();}},get rows(){return view?.rows||[];}};
}
