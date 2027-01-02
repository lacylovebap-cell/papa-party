// 歡迎彈窗 11.30-UI.1：①建議改密碼 ②生日（月/日，必填；1.3-BDAY 主播先幫忙填的也要本人再填一次，不一樣會問用哪個，以本人選的為準）③推播（App／電腦版必填，其他給教學）。
// 判斷全在本機，不額外向伺服器查詢；只有按「完成」才送一筆。
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DIM=[31,29,31,30,31,30,31,31,30,31,30,31];
export const birthdayValue=(m,d)=>{m=Number(m);d=Number(d);if(!(m>=1&&m<=12)||!(d>=1&&d<=DIM[m-1]))return '';return String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');};
const mdText=md=>Number(md.slice(0,2))+' 月 '+Number(md.slice(3))+' 日';
export function welcomeNeeds({birthday,ask=false,localDone,push}){
 const needBirthday=!!ask||!birthday&&!localDone;
 const needPush=!!(push&&push.required&&!push.bound);
 return {needBirthday,needPush,show:needBirthday||needPush};
}
const TEACH={
 inapp:'你現在是在 LINE 等 App 裡面開網站，收不到通知。請點右上角「⋯」，選「用瀏覽器開啟」（Chrome 或 Safari）。',
 'ios-install':'iPhone 要先點下方的分享鍵，選「加入主畫面」，再從主畫面打開 PA Party，才收得到通知。',
 unsupported:'這個瀏覽器不支援通知，請改用 Chrome 或 Safari 開啟。',
 ok:'開啟後，主播呼叫、歌準備好了、私訊都會直接跳通知給你。',
 denied:'通知被瀏覽器封鎖了，請到瀏覽器／系統的網站設定把通知改成「允許」，改好按「我改好了」。'};
export function createWelcome({document,getMe,getPlayerId,isPlayer,notifications,saveSelf,reportDiag=()=>{},toast=()=>{},storage=globalThis.localStorage}){
 let dialog=null,completed='',state=null;
 const doneKey=()=>'pa-welcome-v1-'+getPlayerId();
 const localDone=()=>{try{return storage.getItem(doneKey())==='1';}catch{return false;}};
 const markDone=()=>{try{storage.setItem(doneKey(),'1');if(state?.reported)storage.setItem(doneKey()+'-skip',String(Date.now()));}catch{}};
 const skipRecent=()=>{try{return Date.now()-Number(storage.getItem(doneKey()+'-skip')||0)<7*864e5;}catch{return false;}};
 const status=()=>{try{return notifications.pushStatus();}catch{return null;}};
 const needs=()=>{const me=getMe(),push=skipRecent()?null:status();return welcomeNeeds({birthday:me?.birthday,ask:me?.birthdayAsk,localDone:localDone(),push});};
 const monthOpts=()=>'<option value="">月</option>'+Array.from({length:12},(_,i)=>`<option value="${i+1}">${i+1} 月</option>`).join('');
 const dayOpts=m=>'<option value="">日</option>'+Array.from({length:DIM[(Number(m)||1)-1]},(_,i)=>`<option value="${i+1}">${i+1} 日</option>`).join('');
 function pushBlock(){
  const st=status();if(!st)return '';
  if(st.bound||state.pushOk)return '<section class="wl-sec"><h4>🔔 推播</h4><p class="wl-ok">✓ 這台裝置已開啟通知</p></section>';
  const text=esc(state.pushErr||TEACH[st.env]||TEACH.ok);
  const can=st.env==='ok'||st.env==='denied';
  const btn=can?(st.env==='denied'?'<button type="button" class="primary" data-wl="recheck">我改好了</button>':'<button type="button" class="primary" data-wl="push">開啟通知</button>'):'';
  const stuck=st.required&&(state.pushErr||st.env==='denied')?'<button type="button" class="wl-ghost" data-wl="report">還是開不起來，回報後先略過</button>':'';
  return `<section class="wl-sec"><h4>🔔 推播${st.required?'（必填）':''}</h4><p>${text}</p><div class="wl-row">${btn}${stuck}</div></section>`;
 }
 function render(){
  const n=state.need,me=getMe()||{};
  dialog.innerHTML=`<div class="wl-head"><span class="wl-spark">✦</span> 歡迎來到 PA Party</div><form class="wl-body" novalidate>
  <p class="wl-lead">先花一分鐘完成基本設定，之後點歌、收通知都更順 ♡</p>
  ${n.needBirthday?`<section class="wl-sec"><h4>🎂 生日（必填）</h4><p class="wl-sub">只填月和日。之後要改，跟主播說一聲。</p><div class="wl-row"><select name="m" aria-label="月">${monthOpts()}</select><select name="d" aria-label="日">${dayOpts(1)}</select></div><div class="wl-diff" role="group" aria-live="polite" hidden></div></section>`:''}
  <section class="wl-sec"><h4>🔑 密碼（建議）</h4><p class="wl-sub">預設密碼比較容易被猜到，建議換成自己的。不想改可以留空。</p>
   ${me.hasPassword?'<label>目前密碼<input name="cur" type="password" autocomplete="current-password" maxlength="72"></label>':''}
   <label>新密碼（至少 4 個字）<input name="pw" type="password" autocomplete="new-password" maxlength="72"></label></section>
  ${n.needPush||state.pushOk?pushBlock():''}
  <p class="wl-err" role="status"></p><div class="wl-row"><button type="submit" class="primary" data-wl="done">完成</button></div></form>`;
  gate();
 }
 function gate(){
  const f=dialog.querySelector('form');if(!f)return;const n=state.need,st=status();
  const bOk=!n.needBirthday||!!birthdayValue(f.m?.value,f.d?.value);
  const pOk=!n.needPush||!!(st?.bound||state.pushOk||state.reported||(st&&!st.required));
  f.querySelector('[data-wl="done"]').disabled=!(bOk&&pOk);
 }
 function err(t){const e=dialog?.querySelector('.wl-err');if(e)e.textContent=t||'';}
 // 主播先填的跟本人選的不一樣：停一下問用哪個，按了才存
 function askDiff(mine,theirs){
  const box=dialog.querySelector('.wl-diff');if(!box)return;
  box.innerHTML=`<p>主播幫你填的是 ${mdText(theirs)}，哪個才對？</p><div class="wl-row"><button type="button" class="wl-pick" data-wl="mine">${mdText(mine)}</button><button type="button" class="wl-pick" data-wl="theirs">${mdText(theirs)}</button></div>`;
  box.hidden=false;box.scrollIntoView?.({block:'nearest'});
 }
 async function submit(f){
  const n=state.need,data={welcomeDone:true};err('');
  if(n.needBirthday){const b=birthdayValue(f.m.value,f.d.value);if(!b)return err('請選擇生日的月和日');data.birthday=b;}
  const pw=String(f.pw.value||'');if(pw){if(pw.length<4)return err('新密碼至少 4 個字');data.password=pw;data.currentPassword=f.cur?f.cur.value:'';}
  if(data.birthday){const me=getMe()||{};if(me.birthdayAsk&&/^\d\d-\d\d$/.test(me.birthday||'')&&me.birthday!==data.birthday&&state.sure!==data.birthday)return askDiff(data.birthday,me.birthday);}
  if(state.reported)data.pushIssue=state.reportReason||'無法開啟推播';else if(state.pushOk)data.pushIssue='';
  const btn=f.querySelector('[data-wl="done"]');btn.disabled=true;
  try{await saveSelf(data);markDone();completed=getPlayerId();close();toast('設定完成，謝謝你 ♡');}catch(e){err(e.message||'儲存失敗，請再試一次');gate();}
 }
 function close(){globalThis.__paWelcomeOpen=false;if(dialog?.open)dialog.close();dialog?.remove();dialog=null;}
 function mount(){
  dialog=document.createElement('dialog');dialog.className='welcome-dialog';
  dialog.addEventListener('cancel',e=>e.preventDefault());
  dialog.addEventListener('submit',e=>{e.preventDefault();submit(e.target);});
  dialog.addEventListener('change',e=>{const f=dialog.querySelector('form');if(e.target.name==='m'){const cur=f.d.value;f.d.innerHTML=dayOpts(e.target.value);if(cur&&Number(cur)<=DIM[(Number(e.target.value)||1)-1])f.d.value=cur;}if(e.target.name==='m'||e.target.name==='d'){const box=dialog.querySelector('.wl-diff');if(box)box.hidden=true;}gate();});
  dialog.addEventListener('click',async e=>{const b=e.target.closest('[data-wl]');if(!b)return;const a=b.dataset.wl;
   if(a==='push'||a==='recheck'){b.disabled=true;state.pushErr='';try{await notifications.enablePush();state.pushOk=true;}catch(x){state.pushErr=(x&&x.message)||'通知開啟失敗';reportDiag('welcome-push:'+state.pushErr);}const keep=pull();render();restore(keep);}
   if(a==='mine'||a==='theirs'){const f=dialog.querySelector('form'),me=getMe()||{};if(a==='theirs'&&me.birthday){f.m.value=String(Number(me.birthday.slice(0,2)));f.d.innerHTML=dayOpts(f.m.value);f.d.value=String(Number(me.birthday.slice(3)));}
    state.sure=birthdayValue(f.m.value,f.d.value);dialog.querySelector('.wl-diff').hidden=true;gate();if(f.querySelector('[data-wl="done"]').disabled)return err('再把下面的完成就好');await submit(f);return;}
   if(a==='report'){state.reported=true;state.reportReason=(state.pushErr||'瀏覽器封鎖通知').slice(0,60);reportDiag('welcome-skip:'+state.reportReason);const keep=pull();render();restore(keep);toast('已回報給管理員，先完成其他設定');}
  });
  document.body.append(dialog);
 }
 const pull=()=>{const f=dialog.querySelector('form');return {m:f.m?.value||'',d:f.d?.value||'',pw:f.pw.value,cur:f.cur?.value||''};};
 function restore(k){const f=dialog.querySelector('form');if(f.m&&k.m){f.m.value=k.m;f.d.innerHTML=dayOpts(k.m);f.d.value=k.d;}f.pw.value=k.pw;if(f.cur)f.cur.value=k.cur;gate();}
 function check(){
  try{
   if(dialog||!isPlayer()||!getPlayerId()||completed===getPlayerId())return;
   if(document.querySelector('dialog[open]'))return;
   const n=needs();if(!n.show)return;
   state={need:n,pushOk:false,pushErr:'',reported:false,reportReason:''};
   globalThis.__paWelcomeOpen=true;mount();render();dialog.setAttribute('tabindex','-1');dialog.showModal();try{dialog.focus({preventScroll:true});}catch{}
  }catch{}
 }
 return {check,needs,close};
}
