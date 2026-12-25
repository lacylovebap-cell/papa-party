// 12.25-DICE.1 小遊戲「阿碧骰子」：選 1、3、5 顆一起骰，加總點數、數有幾隻阿碧（阿碧＝1 點）。不記小魚、不用連線。
import {createDiceTray,createDiceSound} from './dice-cat.js?v=12.25-DICE.1';
export const DICE_COUNTS=[1,3,5],DICE_LOG=6;
// 骰完的結果：總點數、幾隻阿碧、有沒有特別的牌型。
export function diceResult(faces){
 const sum=faces.reduce((a,b)=>a+b,0),cats=faces.filter(n=>n===1).length,many=faces.length>1,sorted=[...faces].sort((a,b)=>a-b);
 const same=many&&sorted.every(n=>n===sorted[0]),run=faces.length>=5&&sorted.every((n,i)=>!i||n===sorted[i-1]+1);
 const title=same?(sorted[0]===1?faces.length+' 隻阿碧到齊！':faces.length+' 顆都是 '+sorted[0]+'！'):run?'順子！':'';
 return {sum,cats,title,lucky:same||run||(!many&&cats===1)};
}
const word=n=>n===1?'阿碧':String(n);
export function createDiceGame({window=globalThis}={}){
 const KEY='papa-dice-count',sound=createDiceSound({window});let root=null,tray=null,busy=false,log=[];
 let count=3;try{const saved=Number(window.localStorage.getItem(KEY));if(DICE_COUNTS.includes(saved))count=saved;}catch{}
 const $=x=>root?.querySelector(x);
 const soundHtml=()=>{const on=sound.on();return '<button type="button" class="gm-back" data-gm="diceSound" aria-pressed="'+on+'" aria-label="喵喵音效：'+(on?'開':'關')+'">'+(on?'🔊 喵':'🔇 靜音')+'</button>';};
 function paint(){
  for(const b of root.querySelectorAll('[data-gm=diceCount]')){b.setAttribute('aria-pressed',String(Number(b.dataset.v)===count));b.disabled=busy;}
  $('[data-gm=diceRoll].gm-go').disabled=busy;
  $('.dg-log').innerHTML=log.length>1?'<span>剛剛</span>'+log.slice(1).map(r=>'<i>'+r.sum+' 點'+(r.cats?'・阿碧 '+r.cats:'')+'</i>').join(''):'';
 }
 function say(html,lucky=false){const el=$('.dg-say');el.innerHTML=html;el.classList.toggle('is-lucky',lucky);}
 function mount(el){
  root=el;busy=false;
  el.innerHTML='<div class="gm-sub"><button type="button" class="gm-back" data-gm="hub">← 換遊戲</button><span>阿碧＝1 點</span>'+soundHtml()+'</div>'
   +'<div class="dg-pick" role="group" aria-label="要骰幾顆">'+DICE_COUNTS.map(n=>'<button type="button" class="gm-b" data-gm="diceCount" data-v="'+n+'">'+n+' 顆</button>').join('')+'</div>'
   +'<button type="button" class="dg-tray" data-gm="diceRoll" aria-label="骰一次"></button><div class="dg-say" role="status" aria-live="polite"></div>'
   +'<button type="button" class="gm-b gm-go gm-full" data-gm="diceRoll">骰！</button><p class="dg-log" aria-label="剛剛骰的"></p>';
  tray=createDiceTray($('.dg-tray'),{window,sound});tray.show(count);say('<b>按「骰！」或直接點骰子</b>');paint();
 }
 async function roll(){
  if(busy||!root?.isConnected)return;const here=root;busy=true;paint();say('<b>滾滾滾…</b>');
  const faces=await tray.roll(count);if(here!==root||!root.isConnected)return;busy=false;if(!faces){paint();return;}
  const r=diceResult(faces);log=[r,...log].slice(0,DICE_LOG);
  const one=faces.length===1;
  say('<b>'+(r.title||(one?(r.cats?'是阿碧！':r.sum+' 點'):'一共 '+r.sum+' 點'+(r.cats?'・'+r.cats+' 隻阿碧':'')))+'</b><small>'+(one?(r.cats?'喵～（1 點）':'再骰一次？'):faces.map(word).join(' ＋ ')+(r.title?' ＝ '+r.sum+' 點':''))+'</small>',r.lucky);paint();
 }
 return {mount,roll,get mounted(){return !!root?.isConnected;},
  setCount(n){if(busy||!DICE_COUNTS.includes(n))return;count=n;try{window.localStorage.setItem(KEY,String(n));}catch{}tray.show(n);say('<b>按「骰！」或直接點骰子</b>');paint();},
  toggleSound(){sound.toggle();const old=$('[data-gm=diceSound]');if(old)old.outerHTML=soundHtml();$('[data-gm=diceSound]')?.focus({preventScroll:true});}};
}
