// 12.04-CAST.1 群發私訊（主播）＋全體群發審核（總裁）。樣式沿用公告視窗（announce.css）。
export function createBroadcasts({document,api,context,toast=()=>{},onChange=()=>{}}){
 const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const when=t=>{if(!t)return '';const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
 const dialog=document.createElement('dialog');dialog.className='ann-dialog bc-dialog';document.body.append(dialog);
 const ctx=()=>context()||{};
 const call=b=>api({...b,streamer:ctx().streamer,management:true});
 const DRAFT='pa-bc-draft:';
 let manage=null,mode='requested',picked=new Set(),extra=new Set(),query='',view='compose',draft={body:'',link:'',when:'now',at:'',showTag:true},pending=[],pendingAt=0;
 const STATUS={review:'等總裁審核',scheduled:'定時中',sent:'已送出',rejected:'被退回',cancelled:'已取消'};
 const players=()=>ctx().players||[];
 const requested=()=>ctx().requested||[];
 const pushSet=()=>new Set(manage?.push||[]);
 function audienceIds(){if(mode==='all')return players().map(p=>p.id);return [...picked,...extra].filter((x,i,a)=>a.indexOf(x)===i);}
 function names(){return new Map(players().map(p=>[p.id,p.name]));}
 async function open(prefill=''){
  const c=ctx();if(c.demo)return toast('群發請在正式登入後使用');if(!c.manager)return;
  dialog.innerHTML='<div class="ann-head"><h2>💬 群發私訊</h2><button type="button" data-bc="close" aria-label="關閉">✕</button></div><div class="ann-body"><p class="ann-muted">讀取中…</p></div>';
  if(!dialog.open)dialog.showModal();
  try{manage=await call({op:'bcManage'});}catch(e){dialog.querySelector('.ann-body').innerHTML=`<p class="ann-err">${h(e.message)}</p>`;return;}
  try{draft={...draft,...JSON.parse(localStorage.getItem(DRAFT+c.streamer)||'{}')};}catch{}
  if(prefill)draft={...draft,body:prefill};
  mode=draft.mode||'requested';picked=new Set(draft.picked||requested().map(p=>p.id));extra=new Set(draft.extra||[]);if(mode==='custom'&&!draft.picked)picked=new Set();
  renderCompose();
 }
 function saveForm(){const f=dialog.querySelector('[data-bc-form]');if(!f)return;const d=new FormData(f);draft={...draft,body:String(d.get('body')||''),link:String(d.get('link')||''),when:d.get('when')==='later'?'later':'now',at:String(d.get('at')||''),showTag:d.get('showTag')==='on'};}
 function renderCompose(){
  view='compose';const m=manage,ids=audienceIds(),push=pushSet(),withPush=ids.filter(id=>push.has(id)).length,full=!m.super&&mode==='all',limit=m.today>=m.dailyLimit;
  const opt=(k,t,s)=>`<button type="button" class="bc-mode" data-bc="mode" data-mode="${k}" aria-pressed="${mode===k}"><b>${t}</b><small>${s}</small></button>`;
  const local=new Date(Date.now()+3600e3);local.setMinutes(0,0,0);const def=draft.at||new Date(local.getTime()-local.getTimezoneOffset()*6e4).toISOString().slice(0,16);
  dialog.innerHTML=`<div class="ann-head"><h2>💬 群發私訊</h2><button type="button" data-bc="close" aria-label="關閉">✕</button></div>
  <form class="ann-body ann-form" data-bc-form>
   <fieldset><legend>發給誰</legend><div class="bc-modes">${opt('requested','點過我歌的',requested().length+' 位')}${opt('custom','自己挑人','搜尋加入')}${opt('all','全體玩家',m.super?players().length+' 位':'需總裁同意')}</div>
    <div class="bc-count"><span>已選 <b>${ids.length}</b> 位 · 🔔 有推播 ${withPush} 位</span>${mode==='all'?'':'<button type="button" class="bc-link" data-bc="list">編輯名單 ›</button>'}</div></fieldset>
   <label>內容（可修改）<textarea name="body" maxlength="300" rows="4" required placeholder="📢 想告訴玩家的話">${h(draft.body)}</textarea></label>
   <label>連結（選填）<input name="link" type="url" maxlength="300" placeholder="https://youtu.be/…" value="${h(draft.link)}"></label>
   <label class="ann-check bc-tag-opt"><input type="checkbox" name="showTag" ${draft.showTag!==false?'checked':''}>在私訊卡片顯示「📢 系統群發」標記</label>
   <fieldset><legend>發送時間</legend><div class="bc-modes"><label class="bc-mode"><input type="radio" name="when" value="now" ${draft.when!=='later'?'checked':''}><b>立即發送</b></label><label class="bc-mode"><input type="radio" name="when" value="later" ${draft.when==='later'?'checked':''}><b>定時發送</b><input type="datetime-local" name="at" value="${h(def)}"></label></div></fieldset>
   ${full?'<p class="bc-warn">⚠️ 目前資料庫容量吃緊。發送給全體玩家，需由總裁評估同意後才會送出；審核結果會通知你。</p>':''}
   <small class="ann-muted">今天已群發 ${m.today} / ${m.dailyLimit} 次 · 推播只會發給有開通知的玩家</small>
   <p class="ann-err" data-bc-error></p>
   <div class="ann-foot"><button type="button" data-bc="history">紀錄</button><button type="button" data-bc="draft">存草稿</button><button type="submit" class="primary" ${limit?'disabled':''}>${full?'送出審核':'送出'}</button></div>
  </form>`;
 }
 function renderList(){
  view='list';const push=pushSet(),nm=names(),q=query.trim().toLowerCase();
  const base=mode==='requested'?requested():[...picked].map(id=>({id,name:nm.get(id)||id}));
  const baseIds=new Set(base.map(p=>p.id));
  const row=(p,on,note)=>`<label class="bc-row"><input type="checkbox" data-bc-pick="${h(p.id)}" ${on?'checked':''}><span><b>${h(p.name)}</b> <small>${h(note)}</small></span>${push.has(p.id)?'<span class="bc-bell" title="有開推播">🔔</span>':''}</label>`;
  dialog.innerHTML=`<div class="ann-head"><h2>👥 ${mode==='requested'?'點過我歌的玩家（'+base.length+'）':'自己挑人'}</h2><button type="button" class="bc-done" data-bc="done">完成</button></div>
  <div class="ann-body"><input type="search" data-bc-search placeholder="🔍 搜尋玩家名稱或 ID，加入${mode==='requested'?'沒點過歌的人':'玩家'}" value="${h(query)}" autocomplete="off">
   <div class="bc-count"><span>已選 <b>${audienceIds().length}</b> · 🔔 = 有開推播</span>${mode==='requested'?'<span><button type="button" class="bc-link" data-bc="all">全選</button> | <button type="button" class="bc-link" data-bc="none">全不選</button></span>':''}</div>
   <div class="bc-found" data-bc-found></div>
   <div class="bc-rows">${base.map(p=>row(p,picked.has(p.id),p.left!=null?'剩 '+p.left+' 首':'')).join('')||'<p class="ann-muted">'+(mode==='requested'?'還沒有玩家點過歌':'搜尋上方加入玩家')+'</p>'}</div>
   ${extra.size?`<h3 class="bc-sub">另外加入</h3><div class="bc-rows">${[...extra].map(id=>row({id,name:nm.get(id)||id},true,'手動加入')).join('')}</div>`:''}
  </div>`;
  renderFound();
 }
 function renderFound(){
  const box=dialog.querySelector('[data-bc-found]');if(!box)return;const q=query.trim().toLowerCase();
  const baseIds=new Set(mode==='requested'?requested().map(p=>p.id):[...picked]);
  const found=q?players().filter(p=>!baseIds.has(p.id)&&!extra.has(p.id)&&(String(p.name).toLowerCase().includes(q)||String(p.id).toLowerCase().includes(q))).slice(0,20):[];
  box.innerHTML=found.map(p=>`<button type="button" data-bc="add" data-id="${h(p.id)}">＋ ${h(p.name)}</button>`).join('')||(q?'<small class="ann-muted">找不到</small>':'');
 }
 function renderHistory(){
  view='history';const rows=manage.rows.map(r=>`<article class="ann-row${['sent','scheduled','review'].includes(r.status)?'':' off'}"><div><b>${h(r.body)}</b><small>${h(STATUS[r.status]||r.status)} · ${r.count} 位 · ${h(when(r.status==='sent'?r.sent_at:r.send_at))}${r.decided_note?' · '+h(r.decided_note):''}</small></div>${['review','scheduled'].includes(r.status)?`<div class="ann-row-actions"><button type="button" class="danger" data-bc="cancel" data-id="${h(r.id)}">取消</button></div>`:''}</article>`).join('')||'<p class="ann-muted">還沒有群發紀錄。</p>';
  dialog.innerHTML=`<div class="ann-head"><h2>💬 群發紀錄</h2><button type="button" data-bc="back" aria-label="返回">‹</button></div><div class="ann-body"><div class="ann-list">${rows}</div></div>`;
 }
 // ===== 總裁：全體群發審核（顯示在訊息泡泡最上面）=====
 async function load(force=false){
  const c=ctx();if(!c.super||c.demo){if(pending.length){pending=[];onChange();}return;}
  if(!force&&Date.now()-pendingAt<60000)return;pendingAt=Date.now();
  try{pending=(await call({op:'bcPending'})).rows||[];onChange();}catch{}
 }
 function pendingHtml(){
  if(!pending.length)return '';
  return `<div class="ann-card bc-review"><div class="ann-card-head"><b>📢 待審群發 ${pending.length}</b></div>${pending.map(r=>`<div class="bc-review-item"><b>${h(r.streamer_name)}・發給全體玩家（${r.count} 位）</b><small>${Date.parse(r.send_at)>Date.now()+60e3?'定時 '+h(when(r.send_at)):'審核後立即送出'}</small><p>${h(r.body)}</p>${r.link?`<small>🔗 ${h(r.link)}</small>`:''}<div class="bc-review-actions"><button type="button" data-bc="reject" data-id="${h(r.id)}">退回</button><button type="button" class="ann-ack" data-bc="approve" data-id="${h(r.id)}">同意發送</button></div></div>`).join('')}</div>`;
 }
 async function onClick(e){
  const b=e.target.closest('[data-bc]');if(!b)return;const act=b.dataset.bc,id=b.dataset.id;
  try{
   if(act==='close'){saveForm();dialog.close();return;}
   if(act==='open'){await open();return;}
   if(act==='mode'){saveForm();mode=b.dataset.mode;draft.mode=mode;if(mode==='requested')picked=new Set(requested().map(p=>p.id));if(mode==='custom')picked=new Set();extra=new Set();renderCompose();return;}
   if(act==='list'){saveForm();query='';renderList();return;}
   if(act==='done'){query='';renderCompose();return;}
   if(act==='all'){requested().forEach(p=>picked.add(p.id));renderList();return;}
   if(act==='none'){picked.clear();renderList();return;}
   if(act==='add'){if(mode==='custom')picked.add(id);else extra.add(id);query='';renderList();return;}
   if(act==='draft'){saveForm();try{localStorage.setItem(DRAFT+ctx().streamer,JSON.stringify({...draft,mode,picked:[...picked],extra:[...extra]}));toast('草稿已存在這台裝置');}catch{toast('無法存草稿');}return;}
   if(act==='history'){saveForm();renderHistory();return;}
   if(act==='back'){renderCompose();return;}
   if(act==='cancel'){if(!confirm('確定取消這則群發？'))return;b.disabled=true;await call({op:'bcCancel',id});manage=await call({op:'bcManage'});renderHistory();toast('已取消');return;}
   if(act==='approve'||act==='reject'){
    const approve=act==='approve';const note=approve?'':(prompt('退回原因（會通知主播，可留空）')??null);if(note===null)return;
    b.disabled=true;await call({op:'bcDecide',id,approve,note});pending=pending.filter(r=>r.id!==id);onChange();toast(approve?'已同意發送':'已退回');return;
   }
  }catch(x){b.disabled=false;toast(x.message||String(x));}
 }
 dialog.addEventListener('change',e=>{const id=e.target.dataset?.bcPick;if(!id)return;const set=extra.has(id)?extra:picked;if(e.target.checked)set.add(id);else{picked.delete(id);extra.delete(id);}const c=dialog.querySelector('.bc-count b');if(c)c.textContent=audienceIds().length;});
 dialog.addEventListener('input',e=>{if(e.target.matches('[data-bc-search]')){query=e.target.value;renderFound();}});
 dialog.addEventListener('submit',async e=>{
  if(!e.target.matches('[data-bc-form]'))return;e.preventDefault();saveForm();const err=dialog.querySelector('[data-bc-error]'),btn=e.target.querySelector('[type="submit"]');
  const ids=audienceIds();if(!ids.length){err.textContent='請至少選 1 位玩家';return;}
  let sendAt=null;if(draft.when==='later'){const t=Date.parse(draft.at);if(!Number.isFinite(t)||t<Date.now()){err.textContent='定時請選未來的時間';return;}sendAt=new Date(t).toISOString();}
  const review=mode==='all'&&!manage.super;
  if(!confirm(review?'送出給總裁審核？':'確定'+(sendAt?'在 '+when(sendAt)+' ':'現在')+'發給 '+ids.length+' 位玩家？'))return;
  btn.disabled=true;err.textContent='';
  try{const r=await call({op:'bcCreate',audience:mode,recipients:ids,body:draft.body,link:draft.link,sendAt,showTag:draft.showTag!==false});
   try{localStorage.removeItem(DRAFT+ctx().streamer);}catch{}draft={body:'',link:'',when:'now',at:'',showTag:true};
   toast(r.status==='review'?'已送出審核，結果會通知你':r.status==='sent'?'已群發給 '+ids.length+' 位玩家':'已排定 '+when(sendAt)+' 發送');
   manage=await call({op:'bcManage'});renderHistory();
  }catch(x){err.textContent=x.message;btn.disabled=false;}
 });
 document.addEventListener('click',onClick);
 async function openHistory(){await open();if(manage)renderHistory();}
 return {open,openHistory,load,pendingHtml,suggest(text){if(!ctx().manager||ctx().demo)return;if(confirm('要不要群發私訊告訴玩家？\n\n按「確定」會打開群發視窗，可以選發給誰（點過我歌的／自己挑人／全體玩家）、修改內容、立即或定時發送。'))open(text).catch(()=>{});}};
}
