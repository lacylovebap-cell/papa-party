// 12.25-ADD.1 新增待播（小框版）：選玩家 → 點歌就排進下面的清單，可以一直加，同一位或不同位玩家都行，最後一次送出。
// 原本的功能都在：場域、新增歌曲、🎲（可選標籤）、提歌／現點、自帶、實際時間、備註、補登已完成、半首搭配、扣歌提示。
export const QUEUE_ADD_MAX=20;
export const queueAddUnits=item=>Number(item?.creditCost??1);
// 送出去的內容跟原本單首代播一模一樣，多首時整批一起送。
export function queueAddPayload(row,{venue,isoInput}){
 return {playerId:row.playerId,songId:row.songId,kind:row.kind,...(venue?{venue}:{}),pairSongId:row.pairSongId||'',at:isoInput(row.at),note:row.note||'',selfProvided:!!row.selfProvided,source:row.source||(row.selfProvided?'self':'manual'),completed:!!row.completed,giftConfirmed:true};
}
export function createQueueAdd(deps){
 const {document,h,button,modal,toast,select,playerOptions,songOptions,songLabel,song,playerName,fateTags,venue,credits,quote,crown,clock,isoInput,send,favs,prefetch=()=>{}}=deps;
 const $=x=>document.querySelector(x);
 let view=null,seq=0;
 const active=()=>view&&view.form&&view.form===$('#modal-form')&&$('#dialog')?.open;
 const kinds=[['saved','提歌'],['live','現點']];
 function open({songId='',draft=null}={}){
  prefetch();
  view={rows:(draft?.rows||[]).map(r=>({...r,key:++seq})),playerId:draft?.playerId||'',opened:null,form:null};
  const v=venue(),chosen=['shengma','radio'].includes(draft?.venue)?draft.venue:v.current;
  modal('新增待播','<div class="qa"><div class="qa-pick">'+select('playerId','玩家',playerOptions(),view.playerId)+(v.radio?'<div class="qa-seg qa-venue" role="group" aria-label="場域">'+[['shengma','聲瑪'],['radio','電台']].map(([id,name])=>'<label><input type="radio" name="venue" value="'+id+'"'+(chosen===id?' checked':'')+'><span>'+name+'</span></label>').join('')+'</div>':'')+'</div>'
   +'<small id="proxy-credits" class="muted" aria-live="polite"></small><div class="qa-favs" id="qa-favs" hidden></div>'
   +'<div class="qa-pick">'+select('songId','歌曲',songOptions(),'')+'<div class="qa-tools">'+button('🎲','proxyDraw','','tiny dice-button','aria-label="抽一首" title="抽一首"')+button('＋','proxyNewSong','','tiny qa-new','aria-label="新增歌曲" title="新增歌曲"')+'</div></div>'
   +'<details id="proxy-fate-category" class="proxy-draw-tags qa-tags"><summary>🎲 只抽這些標籤</summary><div class="chips">'+fateTags().map(t=>'<label><input type="checkbox" data-proxy-draw-tag value="'+h('tag:'+t)+'"> '+h(t)+'</label>').join('')+'</div><small class="muted">沒選＝完全交給命運；多選要同時符合。</small></details>'
   +'<div class="qa-list" id="qa-list"></div></div>',submit,'加入');
  view.form=$('#modal-form');view.form.classList.add('qa-form');view.form.dataset.queueAdd='1';
  for(const box of view.form.querySelectorAll('.entity-picker')){box.querySelector('label').classList.add('qa-label');box.querySelector('[data-entity-query]').required=false;}
  // 錯誤訊息固定在按鈕上方：清單再長、捲到哪裡，都看得到為什麼沒加進去。
  const error=$('#dialog-error');if(error)view.form.querySelector('.dialog-actions')?.before(error);
  view.form.addEventListener('click',onClick);view.form.addEventListener('change',onChange);view.form.addEventListener('input',onInput);
  if(songId)add(songId);
  if(view.playerId)void loadFavs(view.playerId);
  paint();
 }
 const picker=name=>view.form.querySelector('.entity-picker[data-entity-kind='+name+']');
 const hidden=name=>picker(name)?.querySelector('[type=hidden]')?.value||'';
 function add(songId,{draw=false}={}){
  const item=song(songId);if(!item)return;
  if(view.rows.length>=QUEUE_ADD_MAX)return toast('一次最多加 '+QUEUE_ADD_MAX+' 首');
  const last=view.rows.at(-1),row={key:++seq,songId,playerId:view.playerId,kind:last?.kind||'saved',pairSongId:'',selfProvided:draw,source:draw?'proxy_draw':'',at:last?.at||'',note:'',completed:!!last?.completed};
  view.rows.push(row);clearError();if(queueAddUnits(item)===0.5)view.opened=row.key;
 }
 // 搜尋結果點下去、🎲 抽到，都會先寫進選歌框；這裡接手排進清單，再把選歌框清空給下一首用。
 function sync(){
  if(!active())return;
  const playerId=hidden('playerId'),songId=hidden('songId');
  if(playerId!==view.playerId){clearError();view.playerId=playerId;if(playerId){for(const row of view.rows)if(!row.playerId)row.playerId=playerId;void loadFavs(playerId);}}
  if(songId){
   const draw=view.form.dataset.requestSource==='proxy_draw',box=picker('songId');delete view.form.dataset.requestSource;
   add(songId,{draw});box.querySelector('[type=hidden]').value='';const input=box.querySelector('[data-entity-query]');input.value='';box.querySelector('.entity-results').innerHTML='';input.blur();
  }
  paint();
 }
 const later=()=>setTimeout(sync,0);
 // 清單真的有改才清掉上次的錯誤，免得改好了還掛著舊訊息。
 const clearError=()=>{const error=$('#dialog-error');if(error?.textContent)error.textContent='';};
 async function loadFavs(playerId){try{await favs.load(playerId);}catch{}if(active()&&view.playerId===playerId)paintFavs();}
 function rowState(row,used){
  const item=song(row.songId),c=crown(row.songId);let cost=queueAddUnits(item),problem='';
  if(!row.playerId)problem='請選玩家';
  try{cost=quote(row.songId,row.pairSongId,row.playerId);}catch(error){problem=problem||error.message;}
  if(!problem&&row.kind==='saved'&&c&&c.playerId!==row.playerId)problem='這首是冠歌，請改現點 👑';
  if(!problem&&row.kind==='saved'){const pool=used.get(row.playerId)||0,left=credits(row.playerId,venueValue()).left-pool;if(cost>left)problem='存歌不夠（剩 '+text(Math.max(0,left))+' 首）';used.set(row.playerId,pool+cost);}
  return {item,cost,problem};
 }
 const text=n=>String(Math.round(Number(n)*2)/2);
 const venueValue=()=>view.form?.querySelector('[name=venue]:checked')?.value||venue().current;
 const badges=row=>[row.source==='proxy_draw'?'🎲':row.selfProvided?'自帶':'',row.at?row.at.slice(5,16).replace('T',' ').replace('-','/'):'',row.completed?'已唱完':'',row.note?'💬':''].filter(Boolean).map(t=>'<i>'+h(t)+'</i>').join('');
 const subHtml=(row,s)=>(row.playerId?'<span>'+h(playerName(row.playerId))+'</span>':'')+(s.problem?'<em>'+h(s.problem)+'</em>':'<span>'+(row.kind==='saved'?'扣 '+text(s.cost)+' 首':'不扣存歌')+'</span>')+badges(row);
 function rowHtml(row,used){
  const s=rowState(row,used),half=queueAddUnits(s.item)===0.5,open=view.opened===row.key,fav=!!row.playerId&&favs.has(row.playerId,row.songId);
  const pairs=half?[['','請選：唱兩次或搭配半首'],...((s.item.shortMode||'repeat')!=='pair'?[[row.songId,'本首唱兩次（1 首）']]:[]),...(s.item.pairSongIds||[]).map(song).filter(Boolean).map(x=>[x.songId,'搭配：'+songLabel(x)])]:[];
  return '<article class="qa-row'+(open?' is-open':'')+(s.problem?' has-problem':'')+'" data-key="'+row.key+'"><button type="button" class="qa-star" data-qa="star" aria-pressed="'+fav+'" aria-label="'+(fav?'取消最愛':'記成最愛')+'" title="'+(fav?'取消最愛':'記成這位玩家的最愛')+'">'+(fav?'★':'☆')+'</button><div class="qa-main"><b>'+h(s.item?.title||'歌曲已更新')+'</b><small class="qa-sub">'+subHtml(row,s)+'</small></div><div class="qa-seg" role="group" aria-label="使用方式">'+kinds.map(([id,name])=>'<button type="button" data-qa="kind" data-kind="'+id+'" aria-pressed="'+(row.kind===id)+'">'+name+'</button>').join('')+'</div><button type="button" class="qa-ic" data-qa="more" aria-expanded="'+open+'" aria-label="更多設定" title="更多設定">⋯</button><button type="button" class="qa-ic" data-qa="drop" aria-label="移除" title="移除">✕</button>'
   +(open?'<div class="qa-opts">'+(half?'<label>演唱方式<select data-qa-field="pairSongId">'+pairs.map(([id,name])=>'<option value="'+h(id)+'"'+(id===row.pairSongId?' selected':'')+'>'+h(name)+'</option>').join('')+'</select></label>':'')
    +'<div class="qa-checks"><label class="check-row"><input type="checkbox" data-qa-field="selfProvided"'+(row.selfProvided?' checked':'')+'>自帶（不列熱門／常聽，照常扣額度）</label><label class="check-row"><input type="checkbox" data-qa-field="completed"'+(row.completed?' checked':'')+'>補登已完成演唱</label></div>'
    +'<div class="qa-two"><label>實際時間（空白＝現在）<input type="datetime-local" data-qa-field="at" value="'+h(row.at)+'"></label><label>備註<input type="text" maxlength="1000" data-qa-field="note" value="'+h(row.note)+'" autocomplete="off"></label></div>'
    +'<small class="muted">補登其他小時的提歌算在那個小時；同一小時仍占本小時額度。</small>'+(view.rows.length>1?'<button type="button" class="qa-all" data-qa="all">時間、補登套用到每一首</button>':'')+'</div>':'')+'</article>';
 }
 function paintFavs(){
  const box=$('#qa-favs');if(!box||!active())return;const id=view.playerId,ids=id?favs.get(id):null;
  if(!id||!ids){box.hidden=true;box.innerHTML='';return;}
  const rows=ids.map(song).filter(x=>x&&!x.deleted&&!x.disabled&&x.active!==false&&x.available!==false);
  box.hidden=false;box.innerHTML=rows.length?'<span class="qa-favs-t">⭐ 最愛</span><div class="qa-chips">'+rows.map(x=>'<button type="button" data-qa="fav" data-id="'+h(x.songId)+'" title="'+h(songLabel(x))+'">'+h(x.title)+'</button>').join('')+'</div>':'<span class="qa-favs-t">⭐ 還沒記最愛，點歌名旁的 ☆ 就會記住</span>';
 }
 function paintCredits(){
  const box=$('#proxy-credits');if(!box)return;const id=view.playerId;if(!id){box.textContent='';box.hidden=true;return;}
  const c=credits(id,venueValue()),used=view.rows.filter(r=>r.playerId===id&&r.kind==='saved').reduce((n,r)=>{try{return n+quote(r.songId,r.pairSongId,id);}catch{return n;}},0);
  box.hidden=false;box.textContent='可用存歌 '+c.text+(c.reserved?'｜保留 '+text(c.reserved):'')+(used?'｜這次占 '+text(used)+' 首':'');
 }
 function paint(){
  if(!active())return;const used=new Map(),list=$('#qa-list');
  list.innerHTML=view.rows.map(row=>rowHtml(row,used)).join('')||'<p class="qa-empty">選好玩家，點歌就會排在這裡，可以一次加好幾首</p>';
  paintCredits();paintFavs();
  const go=view.form.querySelector('[type=submit]');if(go&&!go.classList.contains('is-busy'))go.textContent=view.rows.length>1?'加入 '+view.rows.length+' 首':'加入';
 }
 // 打字、選時間時不重畫整列，避免手機鍵盤被收掉。
 function paintSubs(){
  const used=new Map();for(const row of view.rows){const s=rowState(row,used),el=$('#qa-list [data-key="'+row.key+'"]');if(!el)continue;el.classList.toggle('has-problem',!!s.problem);el.querySelector('.qa-sub').innerHTML=subHtml(row,s);}
  paintCredits();
 }
 const rowOf=target=>{const key=Number(target.closest('.qa-row')?.dataset.key);return view.rows.find(r=>r.key===key)||null;};
 function onClick(e){
  const b=e.target.closest('[data-qa]');if(!b){later();return;}
  const row=rowOf(b),act=b.dataset.qa;
  if(act==='fav'){add(b.dataset.id);paint();return;}
  if(!row)return;
  if(['drop','kind','all'].includes(act))clearError();
  if(act==='drop'){view.rows=view.rows.filter(r=>r!==row);if(view.opened===row.key)view.opened=null;}
  else if(act==='kind')row.kind=b.dataset.kind;
  else if(act==='more')view.opened=view.opened===row.key?null:row.key;
  else if(act==='all'){for(const r of view.rows){r.at=row.at;r.completed=row.completed;}toast('已套用到 '+view.rows.length+' 首');}
  else if(act==='star'){
   if(!row.playerId)return toast('先選玩家，才知道是誰的最愛');
   const on=!favs.has(row.playerId,row.songId),name=playerName(row.playerId);
   favs.set(row.playerId,row.songId,on).then(()=>toast(on?'已記成'+name+'的最愛 ⭐':'已取消最愛')).catch(error=>toast(error.message)).finally(()=>{if(active())paint();});
  }
  paint();
 }
 function onChange(e){
  const f=e.target.dataset?.qaField;if(!f){later();return;}
  const row=rowOf(e.target);if(!row)return;clearError();
  if(f==='selfProvided'){row.selfProvided=e.target.checked;if(!row.selfProvided)row.source='';}
  else if(f==='completed')row.completed=e.target.checked;
  else row[f]=e.target.value;
  paintSubs();
 }
 function onInput(e){const row=e.target.dataset?.qaField==='note'?rowOf(e.target):null;if(row){row.note=e.target.value;paintSubs();}}
 async function submit(){
  if(!view.rows.length)throw Error('先選玩家和歌曲');
  const used=new Map();for(const [i,row] of view.rows.entries()){const s=rowState(row,used);if(s.problem&&!/^存歌不夠/.test(s.problem)){if(queueAddUnits(s.item)===0.5&&!row.pairSongId){view.opened=row.key;paint();}throw Error((view.rows.length>1?'第 '+(i+1)+' 首':'')+'《'+(s.item?.title||'')+'》：'+s.problem);}}
  const rows=view.rows.map(row=>queueAddPayload(row,{venue:venue().radio?venueValue():'',isoInput}));
  await send(rows);if(rows.length>1)toast('已加入 '+rows.length+' 首待播');
 }
 // 「＋新增歌曲」會借用同一個視窗，先把目前清單記下來，存好新歌再接回來。
 const draft=()=>active()?{playerId:view.playerId,venue:venueValue(),rows:view.rows.map(({key,...row})=>row)}:null;
 return {open,draft,get rows(){return view?.rows||[];}};
}
