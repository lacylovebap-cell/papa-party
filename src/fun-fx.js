// 小動畫：擲骰子、點歌愛心、線條小貓彩蛋。純前端，0 流量。
const reduce=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const CAT=`<svg viewBox="0 0 120 70" width="96" height="56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 52 C18 34 34 26 52 28 L78 30 C88 30 94 24 96 16 L99 8 L103 18 L110 10 L110 24 C112 34 104 42 94 42 L90 52"/><path d="M90 52 L90 62 M78 46 L78 62 M34 50 L32 62 M24 50 L20 62"/><path d="M18 50 C8 46 6 36 12 30"/><path class="ff-eye" d="M100 22 l3 0"/></svg>`;
export function installFunFx({document,toast=()=>{},window=globalThis}){
 if(document.documentElement.dataset.funFx)return;document.documentElement.dataset.funFx='1';
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./fun-fx.css?v=12.05-STREAK.1',import.meta.url).href;document.head.append(css);
 // 1) 擲骰子：先滾 0.7 秒（骰子本人滾、有骰子聲）再真的抽；「這命我不要」也一樣讓骰子重新滾
 function rattle(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=window.__paAC||(window.__paAC=new AC());if(ctx.state==='suspended')ctx.resume();const t0=ctx.currentTime;
  const burst=(t,len,freq,vol)=>{const buf=ctx.createBuffer(1,Math.max(1,Math.floor(ctx.sampleRate*len)),ctx.sampleRate),d=buf.getChannelData(0);for(let k=0;k<d.length;k++)d[k]=(Math.random()*2-1)*(1-k/d.length);const src=ctx.createBufferSource();src.buffer=buf;const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;const g=ctx.createGain();g.gain.value=vol;src.connect(f);f.connect(g);g.connect(ctx.destination);src.start(t);};
  for(let i=0;i<9;i++)burst(t0+i*0.07+Math.random()*0.015,0.035,1200+Math.random()*2200,0.22);
  burst(t0+0.66,0.09,500,0.4);}catch{}}
 document.addEventListener('click',e=>{
  const b=e.target.closest('.dice-button,[data-act="fate"]');if(!b)return;
  if(b.dataset.ffBusy==='1'){e.preventDefault();e.stopImmediatePropagation();return;}
  if(b.dataset.ffRolled==='1')return;
  rattle();
  if(reduce())return;
  e.preventDefault();e.stopImmediatePropagation();
  const die=document.querySelector('.dice-button')||b;
  die.classList.add('ff-rolling');b.dataset.ffBusy='1';
  setTimeout(()=>{die.classList.remove('ff-rolling');delete b.dataset.ffBusy;b.dataset.ffRolled='1';b.click();delete b.dataset.ffRolled;},700);
 },true);
 // 2) 點歌成功：從送出按鈕（或畫面中央）飄出小愛心
 function hearts(el){if(reduce())return;const r=el?.getBoundingClientRect?.()||{left:window.innerWidth/2-20,top:window.innerHeight/2,width:40,height:0};
  for(let i=0;i<8;i++){const h=document.createElement('span');h.className='ff-heart';h.textContent=['♥','♡','✦','♥'][i%4];
   h.style.left=(r.left+r.width/2)+'px';h.style.top=(r.top+r.height/2)+'px';
   h.style.setProperty('--dx',((Math.random()-.5)*120).toFixed(0)+'px');h.style.setProperty('--dy',(-60-Math.random()*80).toFixed(0)+'px');h.style.animationDelay=(i*40)+'ms';
   document.body.append(h);setTimeout(()=>h.remove(),1500);}}
 window.__paHearts=hearts;
 // 3) 線條小貓：每次進站有機會在 40～120 秒後從底部走過一次，點到有驚喜
 function walk(){
  if(reduce()||document.hidden||document.querySelector('dialog[open]'))return;
  const c=document.createElement('button');c.type='button';c.className='ff-cat';c.setAttribute('aria-label','小貓');c.innerHTML=CAT;
  c.addEventListener('click',()=>{c.classList.add('ff-cat-happy');toast('🐾 你找到小貓了！喵～');try{const k='pa-cat-found';localStorage.setItem(k,String((+localStorage.getItem(k)||0)+1));}catch{}try{window.dispatchEvent(new CustomEvent('pa-cat-found'));}catch{}setTimeout(()=>c.remove(),900);},{once:true});
  document.body.append(c);setTimeout(()=>c.remove(),14000);
 }
 window.__paCatWalk=walk;
 // 5) 連續來聽：第 2 天起，每天第一次進站跳出小火焰＋天數（約 2.6 秒自動消失，可點掉）
 function streak(n,best){
  if(!(n>=2)||document.querySelector('.ff-streak'))return;
  const el=document.createElement('button');el.type='button';el.className='ff-streak';el.setAttribute('aria-label','連續來聽第 '+n+' 天');
  const msg=n>=best&&n>=3?'新紀錄！':n%7===0?'滿 '+(n/7)+' 週了！':'謝謝你每天來聽 ♡';
  el.innerHTML='<span class="ff-streak-fire">🔥</span><b class="ff-streak-n">'+n+'</b><span class="ff-streak-t">連續來聽第 '+n+' 天</span><small>'+msg+'</small>';
  if(reduce())el.classList.add('ff-still');
  const bye=()=>{el.classList.add('ff-bye');setTimeout(()=>el.remove(),350);};el.addEventListener('click',bye,{once:true});
  document.body.append(el);setTimeout(bye,2600);
 }
 window.__paStreak=streak;
 // 4) 節日主題：11/30～1/1 自動飄雪（怕怕要求提前上線），過了自動消失
 function snow(force){const d=new Date(),m=d.getMonth()+1,day=d.getDate();if(!force&&!((m===11&&day>=30)||m===12||(m===1&&day===1)))return;if(reduce()||document.querySelector('.ff-snow'))return;
  const box=document.createElement('div');box.className='ff-snow';box.setAttribute('aria-hidden','true');
  for(let i=0;i<22;i++){const f=document.createElement('i');f.textContent=i%3?'•':'❄';f.style.left=(Math.random()*100).toFixed(1)+'vw';f.style.fontSize=(9+Math.random()*12).toFixed(0)+'px';f.style.animationDuration=(9+Math.random()*10).toFixed(1)+'s';f.style.animationDelay=(-Math.random()*18).toFixed(1)+'s';f.style.opacity=(.35+Math.random()*.45).toFixed(2);box.append(f);}
  document.body.append(box);}
 window.__paSnow=snow;snow();
 if(Math.random()<0.35)setTimeout(walk,(40+Math.random()*80)*1000);
}
