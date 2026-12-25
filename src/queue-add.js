// 12.25-ADD.2 新增待播，照 1、2、3 做：①選玩家 ②選歌按「加入」③看這次要加的歌，最後一次送出（最多 5 首，可以不同玩家）。
// 原本的功能都在：場域、新增歌曲、抽一首（可選標籤、自動算自帶）、提歌／現點、自帶、實際時間、備註、補登已完成、半首搭配、扣歌提示。
import {LOVE_TOP} from './player-loves.js?v=12.25-FIND.1';
export const QUEUE_ADD_MAX=5;
export const queueAddUnits=item=>Number(item?.creditCost??1);
// 送出去的內容跟原本單首代播一模一樣，多首時整批一起送。
export function queueAddPayload(row,{venue,isoInput}){
 return {playerId:row.playerId,songId:row.songId,kind:row.kind,...(venue?{venue}:{}),pairSongId:row.pairSongId||'',at:isoInput(row.at),note:row.note||'',selfProvided:!!row.selfProvided,source:row.source||(row.selfProvided?'self':'manual'),completed:!!row.completed,giftConfirmed:true};
}
// 同一位玩家的歌排在一起，畫面上看到的順序就是送出的順序。
export function queueAddInsert(rows,row){let at=-1;rows.forEach((r,i)=>{if(r.playerId===row.playerId)at=i;});const next=[...rows];next.splice(at<0?rows.length:at+1,0,row);return next;}
export function createQueueAdd(deps){
 const {document,h,button,modal,toast,select,playerOptions,songOptions,songLabel,artistLabel=s=>s.artist,song,playerName,playerIds=()=>'',fateTags,venue,credits,quote,crown,clock,isoInput,send,loves,lovesPanel,prefetch=()=>{}}=deps;
 const $=x=>document.querySelector(x);
 let view=null,seq=0;
 const active=()=>view&&view.form&&view.form===$('#modal-form')&&$('#dialog')?.open;
 const kinds=[['saved','提歌'],['live','現點']];
 const text=n=>String(Math.round(Number(n)*2)/2);
 const initial=name=>[...String(name||'').replace(/[\p{P}\p{S}\s]/gu,'')][0]||[...String(name||'？')][0];
 function open({songId='',draft=null}={}){
  prefetch();
  const v=venue();
  view={rows:(draft?.rows||[]).slice(0,QUEUE_ADD_MAX).map(r=>({...r,key:++seq})),playerId:draft?.playerId||'',venue:['shengma','radio'].includes(draft?.venue)?draft.venue:v.current,opened:null,form:null,sheet:false,scroll:0,loveError:''};
  modal('新增待播','<div class="qa" id="qa-main"><section class="qa-step"><div class="qa-line" id="qa-find-player"><i class="qa-no">1</i>'+select('playerId','玩家',playerOptions(),view.playerId)+'</div><div class="qa-who" id="qa-who" hidden></div></section>'
   +'<section class="qa-step"><div class="qa-line"><i class="qa-no">2</i>'+select('songId','歌曲',songOptions(),'')+button('抽一首','proxyDraw','','qa-ghost dice-text','title="抽一首，會自動算自帶"')+'</div><div id="qa-top"></div>'
   +'<div class="qa-two"><button type="button" class="qa-ghost" id="qa-more" data-qa="sheet" hidden></button>'+button('歌本沒有？新增','proxyNewSong','','qa-ghost')+'</div>'
   +'<details id="proxy-fate-category" class="proxy-draw-tags qa-tags"><summary>抽一首只抽這些標籤</summary><div class="chips">'+fateTags().map(t=>'<label><input type="checkbox" data-proxy-draw-tag value="'+h('tag:'+t)+'"> '+h(t)+'</label>').join('')+'</div><small class="muted">沒選＝全部都抽；多選要同時符合。</small></details></section>'
   +'<section class="qa-step" id="qa-cart"></section></div>'
   +'<div class="qa-sheet" id="qa-sheet" hidden><div class="qa-sheet-head"><button type="button" class="qa-ghost" data-qa="back">‹ 返回</button><h3 id="qa-sheet-title"></h3></div><div id="qa-loves"></div></div>',submit,'送出待播');
  view.form=$('#modal-form');view.form.classList.add('qa-form');view.form.dataset.queueAdd='1';
  for(const box of view.form.querySelectorAll('.entity-picker')){box.querySelector('label').classList.add('qa-label');const input=box.querySelector('[data-entity-query]');input.required=false;input.placeholder=box.dataset.entityKind==='playerId'?'輸入玩家名稱或 ID':'輸入歌名或歌手';}
  // 錯誤訊息固定在按鈕上方：清單再長、捲到哪裡，都看得到為什麼沒加進去。
  const error=$('#dialog-error'),foot=view.form.querySelector('.dialog-actions');if(error)foot?.before(error);
  foot?.insertAdjacentHTML('beforeend','<button type="button" class="qa-done" data-qa="back" id="qa-done"></button>');
  if(v.radio){const head=$('#dialog .dialog-head'),seg=document.createElement('div');seg.className='qa-seg qa-venue';seg.setAttribute('role','group');seg.setAttribute('aria-label','場域');seg.innerHTML=[['shengma','聲瑪'],['radio','電台']].map(([id,name])=>'<button type="button" data-qa-venue="'+id+'">'+name+'</button>').join('');head?.querySelector('h2')?.after(seg);seg.addEventListener('click',e=>{const b=e.target.closest('[data-qa-venue]');if(!b)return;view.venue=b.dataset.qaVenue;paint();});}
  view.form.addEventListener('click',onClick);view.form.addEventListener('change',onChange);view.form.addEventListener('input',onInput);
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
  const last=view.rows.at(-1),row={key:++seq,songId,playerId:view.playerId,kind:last?.kind||'saved',pairSongId:'',selfProvided:draw,source:draw?'proxy_draw':'',at:'',note:'',completed:false};
  view.rows=queueAddInsert(view.rows,row);clearError();if(queueAddUnits(item)===0.5)view.opened=row.key;return true;
 }
 function toggle(songId,playerId=view?.playerId){
  if(!active())return;const row=view.rows.find(r=>r.songId===songId&&r.playerId===playerId);
  if(row){view.rows=view.rows.filter(r=>r!==row);clearError();}else add(songId);
  paint();
 }
 // 搜尋結果點下去、抽到，都會先寫進選歌框；這裡接手排進清單，再把選歌框清空給下一首用。
 function sync(){
  if(!active())return;
  const playerId=hidden('playerId'),songId=hidden('songId');
  if(playerId&&playerId!==view.playerId)setPlayer(playerId);
  if(songId){
   const draw=view.form.dataset.requestSource==='proxy_draw';delete view.form.dataset.requestSource;
   const added=add(songId,{draw})&&view.rows.find(r=>r.songId===songId&&r.playerId===view.playerId);clearPicker('songId');picker('songId').querySelector('[data-entity-query]').blur();
   if(added)view.fresh={key:added.key,at:Date.now()};
   paint();if(added)$('#qa-cart [data-key="'+added.key+'"]')?.scrollIntoView?.({block:'nearest'});return;
  }
  paint();
 }
 // 搜到、抽到的歌進了下面的清單：捲到看得見的地方並亮一下（重畫時接著亮），不用另外跳提示。
 const freshness=row=>{const age=view.fresh?.key===row.key?Date.now()-view.fresh.at:9999;return age<1400?[' is-new',' style="animation-delay:-'+Math.max(0,age)+'ms"']:['',''];};
 function setPlayer(playerId){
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
 const badges=(row,s)=>[row.source==='proxy_draw'?'🎲 自帶':row.selfProvided?'自帶':'',row.completed?'已唱完':'',row.at?row.at.slice(5,16).replace('T',' ').replace('-','/'):'',row.note?'有備註':'',row.kind==='saved'&&s.cost!==1&&!s.problem?'占 '+text(s.cost)+' 首':''].filter(Boolean).map(t=>'<i>'+h(t)+'</i>').join('');
 const subHtml=(row,s)=>(s.problem?'<em>'+h(s.problem)+'</em>':'')+badges(row,s);
 function rowHtml(row,s){
  const half=queueAddUnits(s.item)===0.5,open=view.opened===row.key,sub=subHtml(row,s),[fresh,since]=freshness(row);
  const pairs=half?[['','請選：唱兩次或搭配半首'],...((s.item.shortMode||'repeat')!=='pair'?[[row.songId,'本首唱兩次（1 首）']]:[]),...(s.item.pairSongIds||[]).map(song).filter(Boolean).map(x=>[x.songId,'搭配：'+songLabel(x)])]:[];
  return '<article class="qa-row'+(open?' is-open':'')+(s.problem?' has-problem':'')+fresh+'" data-key="'+row.key+'"'+since+'><div class="qa-main"><b>'+h(s.item?.title||'歌曲已更新')+'</b><small class="qa-sub">'+sub+'</small></div><div class="qa-seg" role="group" aria-label="使用方式">'+kinds.map(([id,name])=>'<button type="button" data-qa="kind" data-kind="'+id+'" aria-pressed="'+(row.kind===id)+'">'+name+'</button>').join('')+'</div><button type="button" class="qa-ic" data-qa="more" aria-expanded="'+open+'" aria-label="補登、自帶、時間、備註" title="補登、自帶、時間、備註">⋯</button><button type="button" class="qa-ic" data-qa="drop" aria-label="移除" title="移除">✕</button>'
   +(open?'<div class="qa-opts">'+(half?'<label>演唱方式<select data-qa-field="pairSongId">'+pairs.map(([id,name])=>'<option value="'+h(id)+'"'+(id===row.pairSongId?' selected':'')+'>'+h(name)+'</option>').join('')+'</select></label>':'')
    +'<div class="qa-checks"><label class="check-row"><input type="checkbox" data-qa-field="completed"'+(row.completed?' checked':'')+'>已經唱完，只是補登</label><label class="check-row"><input type="checkbox" data-qa-field="selfProvided"'+(row.selfProvided?' checked':'')+'>自帶的歌</label></div>'
    +'<label>什麼時候唱的（空白＝現在）<input type="datetime-local" data-qa-field="at" value="'+h(row.at)+'"></label><label>備註<input type="text" maxlength="1000" data-qa-field="note" value="'+h(row.note)+'" autocomplete="off"></label>'
    +'<small class="muted">自帶不列入熱門和常聽，一樣算額度。補登的歌算在那個小時。</small></div>':'')+'</article>';
 }
 function paintWho(){
  const id=view.playerId,find=$('#qa-find-player'),who=$('#qa-who');if(!who)return;find.hidden=!!id;who.hidden=!id;if(!id)return;
  const c=credits(id,view.venue),name=playerName(id),ids=playerIds(id);
  who.innerHTML='<i class="qa-no">1</i><span class="qa-av" aria-hidden="true">'+h(initial(name))+'</span><span class="qa-t"><b>'+h(name)+'</b><small id="proxy-credits">'+(ids?h(ids)+' · ':'')+'可用存歌 '+h(c.text)+(/[^\d.]/.test(c.text)?'':' 首')+(c.reserved?' · 保留 '+text(c.reserved):'')+'</small></span><button type="button" class="qa-ghost" data-qa="next">換玩家</button>';
 }
 const usable=x=>x&&!x.deleted&&!x.disabled&&x.active!==false&&x.available!==false;
 function paintTop(){
  const box=$('#qa-top'),more=$('#qa-more');if(!box||!active())return;const id=view.playerId,name=id?playerName(id):'',data=id?loves.get(id):null;
  // 還沒有資料的玩家，進去是先記歌，不是看更多。
  const none=data&&!data.favs.length&&!data.known.total&&!data.unknown.total;more.hidden=!id||!!query();more.textContent=id?(none?'記下':'更多')+name+'愛聽的歌 ›':'';
  if(!id||query()){box.innerHTML='';return;}
  if(!data){box.innerHTML='<p class="lv-note">'+(view.loveError?h(view.loveError):'看看'+h(name)+'愛聽什麼…')+'</p>';return;}
  const favs=data.favs.map(f=>song(f.songId)).filter(usable),rows=(favs.length?favs:data.known.rows.map(r=>song(r.songId)).filter(usable)).slice(0,LOVE_TOP);
  box.innerHTML=rows.length?'<div class="lv-cap"><b>'+h(name)+(favs.length?'的最愛':'常點的')+'</b></div>'+rows.map((x,i)=>{const on=has(x.songId);return '<div class="lv-row"><span class="lv-no">'+(i+1)+'</span><span class="lv-t"><b>'+h(x.title)+'</b><small>'+h(artistLabel(x))+'</small></span><button type="button" class="lv-add'+(on?' is-in':'')+'" data-qa="fav" data-id="'+h(x.songId)+'" aria-pressed="'+on+'">'+(on?'✓ 已加入':'加入')+'</button></div>';}).join(''):'<p class="lv-note">還沒有'+h(name)+'愛聽的歌，直接在上面輸入歌名。</p>';
 }
 function paintCart(){
  const box=$('#qa-cart');if(!box)return;const used=new Map(),n=view.rows.length;let last=null,html='';
  for(const row of view.rows){const s=rowState(row,used);if(row.playerId!==last){last=row.playerId;const name=row.playerId?playerName(row.playerId):'還沒選玩家';html+='<div class="qa-group"><span class="qa-av" aria-hidden="true">'+h(row.playerId?initial(name):'？')+'</span>'+h(name)+'</div>';}html+=rowHtml(row,s);}
  box.innerHTML='<h3><i class="qa-no">3</i>這次要加的歌<span>'+n+'／'+QUEUE_ADD_MAX+' 首</span></h3>'+(html||'<p class="lv-note">按「加入」的歌會排在這裡。</p>')+(n&&n<QUEUE_ADD_MAX&&view.playerId?'<button type="button" class="qa-ghost qa-next" data-qa="next">再加另一位玩家的歌</button>':'');
  const go=view.form.querySelector('.dialog-actions [type=submit]');if(go&&!go.classList.contains('is-busy')){go.textContent=n?'送出 '+n+' 首待播':'送出待播';go.classList.toggle('is-empty',!n);}
 }
 function paint(){
  if(!active())return;
  for(const b of document.querySelectorAll('#dialog [data-qa-venue]'))b.setAttribute('aria-pressed',String(b.dataset.qaVenue===view.venue));
  paintWho();paintTop();paintCart();paintSheet();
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
  const used=new Map();for(const row of view.rows){const s=rowState(row,used),el=$('#qa-cart [data-key="'+row.key+'"]');if(!el)continue;el.classList.toggle('has-problem',!!s.problem);el.querySelector('.qa-sub').innerHTML=subHtml(row,s);}
 }
 const rowOf=target=>{const key=Number(target.closest('.qa-row')?.dataset.key);return view.rows.find(r=>r.key===key)||null;};
 function onClick(e){
  const b=e.target.closest('[data-qa]');if(!b){if(!e.target.closest('[data-lv]'))later();return;}
  const row=rowOf(b),act=b.dataset.qa;
  if(act==='fav'){toggle(b.dataset.id);return;}
  if(act==='sheet')return sheet(true);
  if(act==='back')return sheet(false);
  if(act==='next'){clearPicker('playerId');setPlayer('');paint();const input=picker('playerId').querySelector('[data-entity-query]');view.form.querySelector('.dialog-fields').scrollTop=0;input.focus();return;}
  if(!row)return;
  if(['drop','kind'].includes(act))clearError();
  if(act==='drop'){view.rows=view.rows.filter(r=>r!==row);if(view.opened===row.key)view.opened=null;}
  else if(act==='kind')row.kind=b.dataset.kind;
  else if(act==='more')view.opened=view.opened===row.key?null:row.key;
  paint();
 }
 function onChange(e){
  const f=e.target.dataset?.qaField;if(!f){if(!e.target.closest('#qa-sheet'))later();return;}
  const row=rowOf(e.target);if(!row)return;clearError();
  if(f==='selfProvided'){row.selfProvided=e.target.checked;if(!row.selfProvided)row.source='';}
  else if(f==='completed')row.completed=e.target.checked;
  else row[f]=e.target.value;
  paintSubs();
 }
 function onInput(e){
  const row=e.target.dataset?.qaField==='note'?rowOf(e.target):null;if(row){row.note=e.target.value;paintSubs();}
  if(e.target.matches('.entity-picker[data-entity-kind=songId] [data-entity-query]'))setTimeout(()=>{if(active())paintTop();},0);
 }
 async function submit(){
  if(!view.rows.length)throw Error('先選玩家，再選歌按「加入」');
  const used=new Map();for(const [i,row] of view.rows.entries()){const s=rowState(row,used);if(s.problem&&!/^存歌不夠/.test(s.problem)){if(queueAddUnits(s.item)===0.5&&!row.pairSongId){view.opened=row.key;paint();}throw Error((view.rows.length>1?'第 '+(i+1)+' 首':'')+'《'+(s.item?.title||'')+'》：'+s.problem);}}
  const rows=view.rows.map(row=>queueAddPayload(row,{venue:venue().radio?view.venue:'',isoInput}));
  await send(rows);if(rows.length>1)toast('已加入 '+rows.length+' 首待播');
 }
 // 「歌本沒有？新增」會借用同一個視窗，先把目前清單記下來，存好新歌再接回來。
 const draft=()=>active()?{playerId:view.playerId,venue:view.venue,rows:view.rows.map(({key,...row})=>row)}:null;
 return {open,draft,has:(songId,playerId)=>!!active()&&has(songId,playerId),toggle,refresh:playerId=>{if(active()&&playerId===view.playerId){paintTop();}},get rows(){return view?.rows||[];}};
}
