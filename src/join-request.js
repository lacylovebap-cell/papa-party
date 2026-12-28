// 12.29-JOIN.1 登入畫面「找不到我，通知總裁」。
// 送的人（沒登入）：玩家填名字＋生日（探探 ID 選填），主播只填名字；送完這台裝置記著編號，建好或沒通過會自己跳出來。
// 主播登入多一個「忘記密碼，找總裁」：選自己的名字送出，總裁自己幫他換；這裡不會出現任何密碼。
// 總裁：申請卡片放在訊息泡泡最上面，玩家按「通過，建檔」就好，主播看完自己去平台開。
import {birthdayValue} from './welcome.js?v=12.06-WELCOME.1';
import {API,PUBLISHABLE_KEY} from './config.js?v=10.20-WEB.1';
const KEY='pa-join-request',h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DIM=[31,29,31,30,31,30,31,31,30,31,30,31];
const months='<option value="">月</option>'+DIM.map((_,i)=>`<option value="${i+1}">${i+1} 月</option>`).join('');
const days=m=>'<option value="">日</option>'+Array.from({length:DIM[(Number(m)||1)-1]},(_,i)=>`<option value="${i+1}">${i+1} 日</option>`).join('');
export const joinBirthday=md=>/^\d\d-\d\d$/.test(md||'')?Number(md.slice(0,2))+' 月 '+Number(md.slice(3))+' 日':'';
/** 登入視窗最下面的小按鈕。kind：player 玩家、streamer 主播；forgot：主播後台登入才有「忘記密碼」。 */
export const joinEntryHtml=(kind,{forgot=false}={})=>`<p class="jr-entry">${forgot?'<button type="button" data-jr="open" data-jr-kind="password">🔑 忘記密碼，找總裁</button>':''}<button type="button" data-jr="open" data-jr-kind="${kind==='streamer'?'streamer':'player'}">🙋 找不到我，通知總裁</button></p>`;

export function createJoinRequests({document,api,storage=globalThis.localStorage,context=()=>({}),toast=()=>{},onChange=()=>{},onCreated=()=>{},login=null,openPlatform=null,openPassword=null,poll=20000}){
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./join-request.css?v=12.29-CHECK.1',import.meta.url).href;document.head.append(css);
 const dialog=document.createElement('dialog');dialog.className='jr-dialog';document.body.append(dialog);
 const ctx=()=>context()||{};
 let kind='player',list=[],draft={},timer=null,ticks=0,pending=[],pendingAt=0,rejecting=null;
 const saved=()=>{try{const v=JSON.parse(storage.getItem(KEY)||'null');return v&&typeof v.id==='string'?v:null;}catch{return null;}};
 const remember=v=>{try{v?storage.setItem(KEY,JSON.stringify(v)):storage.removeItem(KEY);}catch{}};
 const shell=(title,body)=>{dialog.innerHTML=`<div class="jr-head"><h2>${title}</h2><button type="button" data-jr="close" aria-label="關閉">✕</button></div><div class="jr-body">${body}</div>`;if(!dialog.open)dialog.showModal();};
 const kindOf=k=>['streamer','password'].includes(k)?k:'player';
 const at=(f,name)=>f.elements.namedItem(name);
 const fail=(text,box=dialog)=>{const e=box.querySelector('.jr-err');if(e)e.textContent=text||'';};

 // ===== 送的人 =====
 // 主播名單直接用登入視窗那一份，選過誰就先選好。
 function passwordForm(){
  const rooms=draft.rooms||[];
  shell('🔑 忘記密碼',`<form data-jr-form novalidate>
   <p class="jr-lead">選你的名字送出，總裁會收到通知，換好新密碼再跟你說。</p>
   <label class="jr-field"><span>你是哪一位主播</span><select name="target"><option value="">選你的名字</option>${rooms.map(r=>`<option value="${h(r.slug)}">${h(r.name)}</option>`).join('')}</select></label>
   <p class="jr-err" role="alert"></p>
   <div class="jr-foot"><button type="button" data-jr="close">取消</button><button type="submit" class="primary">通知總裁</button></div></form>`);
  at(dialog.querySelector('form'),'target').value=draft.target||'';
 }
 function form(){
  if(kind==='password')return passwordForm();
  const player=kind==='player';
  shell(player?'🙋 玩家找不到自己':'🙋 主播找不到自己',`<form data-jr-form novalidate>
   <p class="jr-lead">${player?'填好送出，總裁就會收到通知。審核通過，檔案就直接建好，之後打這個名字就能登入。':'留下名字，總裁就會收到通知，幫你開主播帳號。'}</p>
   <label class="jr-field"><span>名字<em>必填</em></span><input name="name" maxlength="20" autocomplete="off" placeholder="${player?'大家怎麼叫你':'你的主播名字'}" value="${h(draft.name||'')}"></label>
   ${player?`<div class="jr-field" role="group" aria-label="生日"><span>生日<em>必填</em><small>只填月和日</small></span><div class="jr-two"><select name="m" aria-label="月">${months}</select><select name="d" aria-label="日">${days(draft.m)}</select></div></div>
   <label class="jr-field"><span>探探 ID<i>選填</i></span><input name="pid" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="沒有可以不填" value="${h(draft.pid||'')}"></label>`:''}
   <p class="jr-err" role="alert"></p>
   <div class="jr-foot"><button type="button" data-jr="close">取消</button><button type="submit" class="primary">通知總裁</button></div></form>`);
  const f=dialog.querySelector('form');if(player){at(f,'m').value=draft.m||'';at(f,'d').value=draft.d||'';}
  if(!draft.name)try{at(f,'name').focus({preventScroll:true});}catch{}
 }
 function similar(rows,sameId){
  const player=kind==='player';
  shell('先看看是不是你',`<p class="jr-lead">${sameId?'這個探探 ID 已經有檔案了，直接登入就好：':player?'名單裡有很像的，是你的話直接登入就好：':'主播名單裡已經有這個名字，是你的話回上一步選他就好：'}</p>
   <div class="jr-rows">${rows.map(r=>`<div class="jr-row"><div><b>${h(r.name)}</b>${player?`<small>${(r.ids||[]).length?'ID '+h(r.ids.join('、')):'沒有填 ID'}</small>`:''}</div>${player&&login?`<button type="button" class="primary" data-jr="mine" data-id="${h(r.playerId)}">是我，登入</button>`:''}</div>`).join('')}</div>
   <p class="jr-err" role="alert"></p>
   <div class="jr-foot"><button type="button" data-jr="edit">回去改</button>${sameId?'':'<button type="button" class="primary" data-jr="anyway">都不是，通知總裁</button>'}</div>`);
 }
 async function send(confirm){
  const player=kind==='player',body={op:'joinCreate',kind,name:draft.name,...(player?{birthday:birthdayValue(draft.m,draft.d),platformId:draft.pid||''}:{}),...(confirm?{confirm:true}:{})};
  if(ctx().demo)throw Error('預覽測試模式不會送出');
  if(kind==='password'){const r=await api({op:'joinCreate',kind,target:draft.target});remember({id:r.id,kind,name:draft.name,target:draft.target});waiting();return;}
  const r=await api(body);
  if(!r.id){similar(r.similar||[],r.sameId===true);return;}
  remember({id:r.id,kind,name:draft.name});waiting();
 }
 function waiting(){
  const s=saved();if(!s)return form();kind=kindOf(s.kind);
  shell('✅ 已經通知總裁了',`<div class="jr-state"><b>${h(s.name)}</b><span class="jr-wait">等總裁看</span></div>
   <p class="jr-lead">${kind==='player'?'通過以後，在登入畫面打「'+h(s.name)+'」就找得到，不用密碼（登入後可以自己設）。這頁開著，建好會直接跳出來。':kind==='password'?'總裁幫你換好新密碼，就會跟你說。':'總裁開好以後，登入畫面的「選擇主播」就會有你，密碼請問總裁。'}</p>
   <div class="jr-foot"><button type="button" data-jr="again">換一個人填</button><button type="button" class="primary" data-jr="close">知道了</button></div>`);
  watch();
 }
 function result(r){
  stop();const s=saved(),name=h(r.name||s?.name||'');kind=kindOf(r.kind);
  if(r.status==='approved')shell('🎉 檔案建好了',`<div class="jr-state"><b>${name}</b><span class="jr-ok">可以登入了</span></div><p class="jr-lead">${login?'按下面就能登入。':'到登入畫面打「'+name+'」就找得到自己。'}不用密碼，登入後可以自己設。</p><div class="jr-foot"><button type="button" data-jr="seen">晚點再說</button>${login?`<button type="button" class="primary" data-jr="mine" data-id="${h(r.playerId)}">登入</button>`:''}</div>`);
  else if(r.status==='done')shell('🎉 總裁處理好了',`<div class="jr-state"><b>${name}</b><span class="jr-ok">處理好了</span></div><p class="jr-lead">${kind==='streamer'?'重新打開登入畫面，在「選擇主播」選你的名字，密碼請問總裁。':kind==='password'?'新密碼請問總裁。':'登入的方式請問總裁或主播。'}</p><div class="jr-foot"><button type="button" class="primary" data-jr="seen">知道了</button></div>`);
  else{shell('這次沒有通過',`<div class="jr-state"><b>${name}</b></div>${r.note?`<p class="jr-note">總裁說：${h(r.note)}</p>`:'<p class="jr-lead">有問題可以直接問主播或總裁。</p>'}<div class="jr-foot"><button type="button" data-jr="seen">知道了</button><button type="button" class="primary" data-jr="again">重新填</button></div>`);}
 }
 // 只有「送過、還沒看到結果」的裝置才會問：打開頁面問一次；等待的視窗開著時每 20 秒問一次，最多 10 分鐘。
 function stop(){clearInterval(timer);timer=null;}
 function watch(){stop();ticks=0;timer=setInterval(()=>{if(!dialog.open||!saved()||++ticks>30)return stop();if(!document.hidden)check(true).catch(()=>{});},poll);}
 async function check(showing=false){
  const s=saved(),c=ctx();if(!s||c.demo||c.super)return null;
  const r=await api({op:'joinStatus',id:s.id});if(saved()?.id!==s.id)return null;
  if(r.status==='missing'){remember(null);return r;}
  if(r.status==='pending')return r;
  if(c.loggedIn&&!showing){remember(null);return r;}
  // 開著別的視窗時先不打擾；登入視窗開著就直接跳，他就是來登入的。
  if(showing||![...document.querySelectorAll('dialog[open]')].some(d=>!d.querySelector('.jr-entry')))result(r);
  return r;
 }
 function open(nextKind='player',{name='',rooms=[],target=''}={}){
  kind=kindOf(nextKind);draft=kind==='password'?{rooms,target}:{name:String(name||'').trim().slice(0,20)};list=rooms;
  const s=saved();if(s&&s.kind===kind&&(kind!=='password'||!target||s.target===target)){waiting();check(true).catch(()=>{});return;}form();
 }

 // ===== 總裁 =====
 async function load(force=false){
  const c=ctx();if(!c.super||c.demo){if(pending.length){pending=[];onChange();}return;}
  if(!force&&Date.now()-pendingAt<15000)return;pendingAt=Date.now();
  try{pending=(await api({op:'joinPending',management:true})).rows||[];onChange();}catch(e){if(force)toast(e.message||'申請讀取失敗');}
 }
 const when=t=>{const d=new Date(Date.parse(t)+8*36e5);return Number.isFinite(d.getTime())?(d.getUTCMonth()+1)+'/'+d.getUTCDate()+' '+String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0'):'';};
 function itemHtml(r){
  const player=r.kind==='player',lost=r.kind==='password',same=(r.similar||[]).find(p=>p.sameId),names=(r.similar||[]).map(p=>'「'+h(p.name)+'」'+((p.ids||[]).length?'（ID '+h(p.ids[0])+'）':'')).join('、');
  const twin=r.sameStreamer?`主播名單裡也有「${h(r.sameStreamer)}」，先問是不是主播本人`:'';
  const warn=same?`這個探探 ID 已經是「${h(same.name)}」的檔案，不能再建一份`:[names?'名單裡有很像的：'+names+'，先確認不是同一個人':'',twin].filter(Boolean).join('。');
  return `<div class="jr-item"><div class="jr-who"><b>${h(r.name)}</b><span class="jr-tag">${player?'玩家':lost?'主播忘記密碼':'主播'}</span><small>${h(when(r.at))}</small></div>
   ${player?`<p class="jr-facts"><span>🎂 ${h(joinBirthday(r.birthday))}</span><span>探探 ID：${r.platformId?h(r.platformId):'沒填'}</span></p>`:`<p class="jr-facts"><span>${lost?'換好新密碼，再跟主播說':'想開主播帳號，請到平台開'}</span></p>`}
   ${player&&!r.canCreate?`<p class="jr-warn">從「${h(r.roomName)}」送的，那邊要設登入代碼，請到平台開</p>`:warn?`<p class="jr-warn">⚠️ ${warn}</p>`:''}
   <div class="jr-acts">${player&&r.canCreate?`<button type="button" data-jr="reject" data-id="${h(r.id)}">不通過</button><button type="button" class="jr-main" data-jr="approve" data-id="${h(r.id)}"${same?' disabled':''}>通過，建檔</button>`:lost&&openPassword&&r.room?`<button type="button" data-jr="done" data-id="${h(r.id)}">處理好了</button><button type="button" class="jr-main" data-jr="password" data-id="${h(r.id)}">去換密碼</button>`:`${openPlatform?'<button type="button" data-jr="platform">去平台開</button>':''}<button type="button" class="jr-main" data-jr="done" data-id="${h(r.id)}">處理好了</button>`}</div></div>`;
 }
 const pendingHtml=()=>pending.length?`<div class="ann-card jr-review"><div class="ann-card-head"><b>🙋 登入申請 ${pending.length}</b></div>${pending.map(itemHtml).join('')}</div>`:'';
 function askReason(r){
  const known=(r.similar||[]).find(p=>p.sameId)||(r.similar||[]).find(p=>p.same);rejecting=r;
  shell('不通過「'+h(r.name)+'」',`<form data-jr-reject><p class="jr-lead">他打開 PA Party 時會看到這句話。</p><label class="jr-field"><span>要跟他說什麼<i>選填</i></span><textarea name="note" rows="3" maxlength="100">${known?h('你已經有檔案了，名字是「'+known.name+'」，直接用這個名字登入就好'):''}</textarea></label><p class="jr-err" role="alert"></p><div class="jr-foot"><button type="button" data-jr="close">取消</button><button type="submit" class="primary">不通過</button></div></form>`);
 }
 async function decide(id,action,note=''){
  const r=pending.find(x=>x.id===id);await api({op:'joinDecide',management:true,id,action,note});
  pending=pending.filter(x=>x.id!==id);onChange();
  toast(action==='approve'?'「'+(r?.name||'')+'」的檔案建好了，他打名字就能登入':action==='done'?'已經標成處理好了':'已經不通過，他會看到原因');
  if(action==='approve')Promise.resolve().then(onCreated).catch(()=>{});
 }

 document.addEventListener('click',async e=>{
  const b=e.target.closest?.('[data-jr]');if(!b||b.disabled)return;const act=b.dataset.jr;
  try{
   if(act==='open'){e.preventDefault();const entry=b.closest('[data-entry-mode]')?.dataset.entryMode,box=b.closest('dialog'),typed=box?.querySelector('#login-query')?.value,pick=box?.querySelector('select[name=streamer]');open(entry?entry==='admin'?'streamer':'player':b.dataset.jrKind,{name:typed,rooms:[...(pick?.options||[])].filter(o=>o.value).map(o=>({slug:o.value,name:o.textContent.trim()})),target:pick?.value||''});return;}
   if(act==='close'){stop();dialog.close();return;}
   if(act==='edit'){form();return;}
   if(act==='again'){remember(null);draft={rooms:list};form();return;}
   if(act==='seen'){remember(null);dialog.close();return;}
   if(act==='mine'){const id=b.dataset.id;stop();remember(null);dialog.close();await login?.(id);return;}
   if(act==='platform'){await openPlatform?.();return;}
   if(act==='password'){await showPassword(b.dataset.id);return;}
   if(act==='reject'){const r=pending.find(x=>x.id===b.dataset.id);if(r)askReason(r);return;}
   b.disabled=true;
   if(act==='anyway')await send(true);
   if(act==='approve'||act==='done')await decide(b.dataset.id,act);
  }catch(x){b.disabled=false;if(dialog.contains(b))fail(x.message);else{toast(x.message||String(x));if(['approve','done'].includes(act))void load(true);}}
 });
 dialog.addEventListener('change',e=>{if(e.target.name!=='m')return;const d=at(e.target.form,'d'),keep=d.value;d.innerHTML=days(e.target.value);if(keep&&Number(keep)<=DIM[(Number(e.target.value)||1)-1])d.value=keep;});
 dialog.addEventListener('close',stop);
 dialog.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,btn=f.querySelector('[type=submit]');if(btn.disabled)return;fail('');
  if(f.matches('[data-jr-reject]')){btn.disabled=true;try{await decide(rejecting.id,'reject',at(f,'note').value.trim());dialog.close();}catch(x){fail(x.message);btn.disabled=false;}return;}
  if(kind==='password'){
   const pick=at(f,'target');draft={...draft,target:pick.value,name:pick.value?pick.selectedOptions[0].textContent.trim():''};
   if(!draft.target){fail('請選你的名字');pick.focus();return;}
  }else draft={name:at(f,'name').value.trim(),m:at(f,'m')?.value||'',d:at(f,'d')?.value||'',pid:at(f,'pid')?.value.trim()||''};
  if(kind!=='password'&&!draft.name){fail('請填名字');at(f,'name').focus();return;}
  if(kind==='player'&&!birthdayValue(draft.m,draft.d)){fail('請選生日的月和日');return;}
  const idle=btn.textContent;btn.disabled=true;btn.textContent='送出中…';
  try{await send(false);}catch(x){if(btn.isConnected){fail(x.message);btn.disabled=false;btn.textContent=idle;}}
 });
 /** 直接打開那位主播換密碼的地方；不是忘記密碼、或已經處理過，回 false。 */
 async function showPassword(id){const r=pending.find(x=>x.id===id);if(r?.kind!=='password'||!r.room||!openPassword)return false;await openPassword(r.room);return true;}
 return {open,check,load,showPassword,pendingHtml,entryHtml(k,o){setTimeout(()=>check().catch(()=>{}),0);return joinEntryHtml(k,o);},get count(){return pending.length;}};
}

/** 官網和大廳：還沒進到主播頁，沒有登入的功能，只能送申請和看結果。 */
export function mountPublicJoinRequests({document,toast=()=>{},send=null}){
 const joins=createJoinRequests({document,toast,api:send||(async body=>{
  const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUBLISHABLE_KEY},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)}),value=await r.json();
  if(!r.ok||value?.error)throw Error(value?.error||'連線暫時無法使用，請再試一次');return value;})});
 joins.check().catch(()=>{});return joins;
}
