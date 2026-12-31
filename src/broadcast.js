// 群發私訊：發的地方在「發通知」（notice-send.js）。這裡只有總裁的審核卡（主播要發給全部玩家時，放在「訊息」最上面）。
export function createBroadcasts({document,api,context,toast=()=>{},onChange=()=>{}}){
 const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const when=t=>{if(!t)return '';const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
 const ctx=()=>context()||{};
 const call=b=>api({...b,streamer:ctx().streamer,management:true});
 let pending=[],pendingAt=0;
 async function load(force=false){
  const c=ctx();if(!c.super||c.demo){if(pending.length){pending=[];onChange();}return;}
  if(!force&&Date.now()-pendingAt<60000)return;pendingAt=Date.now();
  try{pending=(await call({op:'bcPending'})).rows||[];onChange();}catch{}
 }
 function pendingHtml(){
  if(!pending.length)return '';
  return `<div class="ann-card bc-review"><div class="ann-card-head"><b>📢 待審群發 ${pending.length}</b></div>${pending.map(r=>`<div class="bc-review-item"><b>${h(r.streamer_name)}・發給全體玩家（${r.count} 位）</b><small>${Date.parse(r.send_at)>Date.now()+60e3?'定時 '+h(when(r.send_at)):'審核後立即送出'}</small><p>${h(r.body)}</p>${r.link?`<small>🔗 ${h(r.link)}</small>`:''}<div class="bc-review-actions"><button type="button" data-bc="reject" data-id="${h(r.id)}">退回</button><button type="button" class="ann-ack" data-bc="approve" data-id="${h(r.id)}">同意發送</button></div></div>`).join('')}</div>`;
 }
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-bc]');if(!b)return;const act=b.dataset.bc,id=b.dataset.id;if(act!=='approve'&&act!=='reject')return;
  try{
   const approve=act==='approve',note=approve?'':(prompt('退回原因（會通知主播，可留空）')??null);if(note===null)return;
   b.disabled=true;await call({op:'bcDecide',id,approve,note});pending=pending.filter(r=>r.id!==id);onChange();toast(approve?'已同意發送':'已退回');
  }catch(x){b.disabled=false;toast(x.message||String(x));}
 });
 return {load,pendingHtml};
}
