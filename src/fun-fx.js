// 小動畫：擲骰子、點歌愛心、線條小貓彩蛋。純前端，0 流量。
const reduce=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const CAT=`<svg viewBox="0 0 120 70" width="96" height="56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 52 C18 34 34 26 52 28 L78 30 C88 30 94 24 96 16 L99 8 L103 18 L110 10 L110 24 C112 34 104 42 94 42 L90 52"/><path d="M90 52 L90 62 M78 46 L78 62 M34 50 L32 62 M24 50 L20 62"/><path d="M18 50 C8 46 6 36 12 30"/><path class="ff-eye" d="M100 22 l3 0"/></svg>`;
export function installFunFx({document,toast=()=>{},window=globalThis}){
 if(document.documentElement.dataset.funFx)return;document.documentElement.dataset.funFx='1';
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./fun-fx.css?v=11.30-WELCOME.1',import.meta.url).href;document.head.append(css);
 // 1) 擲骰子：先滾 0.7 秒再真的抽
 document.addEventListener('click',e=>{
  const b=e.target.closest('.dice-button,[data-act="fate"]');if(!b||b.dataset.ffRolled==='1'||reduce())return;
  e.preventDefault();e.stopImmediatePropagation();
  b.classList.add('ff-rolling');
  setTimeout(()=>{b.classList.remove('ff-rolling');b.dataset.ffRolled='1';b.click();delete b.dataset.ffRolled;},700);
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
  c.addEventListener('click',()=>{c.classList.add('ff-cat-happy');toast('🐾 你找到小貓了！喵～');try{const k='pa-cat-found';localStorage.setItem(k,String((+localStorage.getItem(k)||0)+1));}catch{}setTimeout(()=>c.remove(),900);},{once:true});
  document.body.append(c);setTimeout(()=>c.remove(),14000);
 }
 window.__paCatWalk=walk;
 // 4) 節日主題：12/1～1/1 自動飄雪，過了自動消失
 function snow(force){const d=new Date(),m=d.getMonth()+1,day=d.getDate();if(!force&&!(m===12||(m===1&&day===1)))return;if(reduce()||document.querySelector('.ff-snow'))return;
  const box=document.createElement('div');box.className='ff-snow';box.setAttribute('aria-hidden','true');
  for(let i=0;i<22;i++){const f=document.createElement('i');f.textContent=i%3?'•':'❄';f.style.left=(Math.random()*100).toFixed(1)+'vw';f.style.fontSize=(6+Math.random()*10).toFixed(0)+'px';f.style.animationDuration=(9+Math.random()*10).toFixed(1)+'s';f.style.animationDelay=(-Math.random()*18).toFixed(1)+'s';f.style.opacity=(.35+Math.random()*.45).toFixed(2);box.append(f);}
  document.body.append(box);}
 window.__paSnow=snow;snow();
 if(Math.random()<0.35)setTimeout(walk,(40+Math.random()*80)*1000);
}
