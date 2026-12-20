// 專屬慶祝畫面 12.20-CONGRATS.1：只對指定玩家、同一裝置只顯示一次（撒花＋獎盃卡片）。
// 不查詢、不寫入資料庫；到期日之後自動不再顯示。新增一筆就能再慶祝其他玩家。
export const CONGRATS = [
 {id:'daisy-singing-2nd-20261220',playerIds:['9af69dc4-b1f4-45dc-b519-7d490d2ad16a','P900000000'],icon:'🥈',title:'恭喜小雛菊！',text:'歌唱比賽榮獲第二名！\n你太棒了，我們都以你為榮 🎉',until:'2027-01-20'}
];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const taipeiDay=(t=Date.now())=>new Date(t+8*36e5).toISOString().slice(0,10);
export function pendingCongrats(playerId,{now=Date.now(),storage=globalThis.localStorage,list=CONGRATS}={}){
 if(!playerId)return null;
 return list.find(c=>{
  if(!(c.playerIds||[c.playerId]).includes(playerId)||taipeiDay(now)>c.until)return false;
  try{return !storage.getItem('pa-congrats-'+c.id+'-'+playerId);}catch{return false;}
 })||null;
}
function confetti(document,window,parent){
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
 const cv=document.createElement('canvas');cv.className='bday-canvas';cv.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1';cv.setAttribute('aria-hidden','true');cv.width=window.innerWidth;cv.height=window.innerHeight;parent.append(cv);
 const g=cv.getContext('2d');if(!g){cv.remove();return;}
 const colors=['#ff7eb6','#ffd36e','#7be0ff','#b28dff','#7bf0a4'];
 const pieces=Array.from({length:180},()=>({x:Math.random()*cv.width,y:-20-Math.random()*cv.height*.6,w:6+Math.random()*6,h:8+Math.random()*8,vx:-1.5+Math.random()*3,vy:2+Math.random()*3.5,r:Math.random()*6,vr:-.15+Math.random()*.3,c:colors[Math.floor(Math.random()*colors.length)]}));
 const start=performance.now();
 (function step(now2){const dt=now2-start;g.clearRect(0,0,cv.width,cv.height);for(const p of pieces){p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.globalAlpha=Math.max(0,1-dt/5200);g.fillRect(-p.w/2,-p.h/2,p.w,p.h);g.restore();}
  if(dt<5200)window.requestAnimationFrame(step);else cv.remove();})(start);
}
// 回傳 true 代表這次有顯示。已看過的標記在顯示當下就寫入，避免重複跳出。
export function showCongrats({document,window=globalThis,storage=globalThis.localStorage,playerId,now=Date.now(),list=CONGRATS}){
 const c=pendingCongrats(playerId,{now,storage,list});if(!c)return false;
 try{storage.setItem('pa-congrats-'+c.id+'-'+playerId,'1');}catch{}
 if(!document.getElementById('congrats-style')){const css=document.createElement('style');css.id='congrats-style';css.textContent=
  '.congrats-dialog{border:0;padding:0;background:transparent;width:min(92vw,380px);max-height:88dvh;overflow:visible;color:#fff}'
  +'.congrats-dialog::backdrop{background:#000a;backdrop-filter:blur(4px)}'
  +'.congrats-card{position:relative;z-index:0;text-align:center;padding:30px 24px 24px;border-radius:26px;border:1px solid #ffffff55;background:linear-gradient(160deg,#6a3cc4,#c04b9a 55%,#ff9f6b);box-shadow:0 20px 60px #0008;color:#fff;animation:congrats-pop .5s cubic-bezier(.2,1.4,.4,1)}'
  +'.congrats-icon{font-size:72px;line-height:1;filter:drop-shadow(0 6px 10px #0006);animation:congrats-bob 1.8s ease-in-out infinite}'
  +'.congrats-card h2{margin:12px 0 8px;font-size:26px;color:#fff;text-shadow:0 2px 8px #0005}'
  +'.congrats-card p{margin:0 0 20px;font-size:16px;line-height:1.6;white-space:pre-line;color:#fff}'
  +'.congrats-card button{min-height:44px;padding:0 28px;border-radius:999px;border:0;font-weight:700;font-size:16px;color:#6a2a8a;background:#fff;cursor:pointer}'
  +'@keyframes congrats-pop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}'
  +'@keyframes congrats-bob{50%{transform:translateY(-8px) rotate(-4deg)}}'
  +'@media(prefers-reduced-motion:reduce){.congrats-card,.congrats-icon{animation:none}}';document.head.append(css);}
 const d=document.createElement('dialog');d.className='congrats-dialog';d.setAttribute('aria-label',c.title);
 d.innerHTML=`<div class="congrats-card"><div class="congrats-icon" aria-hidden="true">${esc(c.icon)}</div><h2>${esc(c.title)}</h2><p>${esc(c.text)}</p><button type="button" data-congrats-close>謝謝大家 ♡</button></div>`;
 d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-congrats-close]'))d.close();});
 d.addEventListener('close',()=>d.remove());
 document.body.append(d);d.showModal();
 confetti(document,window,d);
 return true;
}
