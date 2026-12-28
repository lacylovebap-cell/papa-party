// 12.25-DICE.1 阿碧骰子（樣式在 dice-cat.css）：首頁「今天聽什麼」、後台「抽一首」、小遊戲「阿碧骰子」都用同一顆。
// 真的立體骰子，每次骰出一面：1 點是阿碧的頭（她的原圖，沒有另外畫），2～6 是小貓爪印；頭跟著骰子一起滾。
// 音效只用真的阿碧的喵聲：滾的時候一聲、停下來一聲，骰到阿碧再多一聲。可以關，記在這台裝置。
// 抽歌時骰子只是動畫，停在哪一面跟抽到什麼歌沒有關係；要用點數的遊戲用 createDiceTray，roll(幾顆) 滾完會回傳每一顆的點數。
export const ROLL_MS=950;
// 哪一面轉到正面要轉幾度。擺法跟真的骰子一樣，相對兩面加起來是 7。
const FACE={1:[0,0],2:[-90,0],3:[0,-90],4:[0,90],5:[90,0],6:[0,180]};
const faceCss=n=>'rotateX('+FACE[n][0]+'deg) rotateY('+FACE[n][1]+'deg)';
export const rollFace=(random=Math.random)=>1+Math.floor(random()*6);
// 從 from 那一面滾到 to 那一面：先找出起點差幾個直角，再多轉一兩圈，開始和結束都接得剛剛好。
const quarter=n=>((n/90)%4+4)%4,COS=[1,0,-1,0],SIN=[0,1,0,-1];
const mul=(a,b)=>a.map(r=>[0,1,2].map(j=>r[0]*b[0][j]+r[1]*b[1][j]+r[2]*b[2][j]));
const rx=d=>{const c=COS[quarter(d)],s=SIN[quarter(d)];return [[1,0,0],[0,c,-s],[0,s,c]];},ry=d=>{const c=COS[quarter(d)],s=SIN[quarter(d)];return [[c,0,s],[0,1,0],[-s,0,c]];},rz=d=>{const c=COS[quarter(d)],s=SIN[quarter(d)];return [[c,-s,0],[s,c,0],[0,0,1]];};
const pose=n=>mul(rx(FACE[n][0]),ry(FACE[n][1])),same=(a,b)=>a.every((r,i)=>r.every((v,j)=>v===b[i][j]));
export function spin(from,to){
 const start=pose(from),end=pose(to);
 for(const y of [0,90,-90,180])for(const x of [0,90,180,270])for(const z of [0,90,180,270])if(same(mul(mul(mul(rx(x),ry(y)),rz(z)),end),start))return [x-(x>=180?720:360),y,z-360];
 return [-360,0,-360];
}
// from 有給＝要滾：從 from 那一面滾到 face。標籤用自己取的名字（dicecat-side…），網站上給 b、i、span 的樣式才不會影響到骰子。
// 名稱（標籤、class）不能用 ad、ads 開頭：擋廣告外掛的清單有 .ad-spot 這種規則，電腦裝了外掛骰子會整顆不見（12.28-DICE.4）。
export function diceHtml({face=1,from=0,happy=false,cls='',ms=0}={}){
 const [x,y,z]=from?spin(from,face):[0,0,0];
 return '<dicecat-die class="dicecat'+(from?' is-rolling':'')+(happy?' is-happy':'')+(cls?' '+cls:'')+'" aria-hidden="true" style="--dicecat-face:'+faceCss(face)+(ms?';--dicecat-ms:'+ms+'ms':'')+(from?';--dicecat-from:rotateX('+x+'deg) rotateY('+y+'deg) rotateZ('+z+'deg)':'')+'"><dicecat-cube class="dicecat-cube">'+'<dicecat-core></dicecat-core>'.repeat(6)+'<dicecat-side></dicecat-side>'.repeat(6)+'</dicecat-cube></dicecat-die>';
}
// 原始檔很小聲（怕嚇到人），這裡放大一點點；重抽時上一聲會先收掉，不會疊在一起。
const KEY='papa-dice-sound',clipUrl=name=>new URL('../assets/abi/'+name+'.m4a?v=1',import.meta.url).href;
export function createDiceSound({window=globalThis,muted=()=>false}={}){
 const clips={};let playing=[],round=0;
 const on=()=>{try{return window.localStorage.getItem(KEY)!=='0';}catch{return true;}};
 const audio=()=>{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;const ac=window.__paAC||(window.__paAC=new AC());if(ac.state==='suspended')void ac.resume()?.catch?.(()=>{});return ac;};
 const load=(ac,name)=>clips[name]||=window.fetch(clipUrl(name)).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer();}).then(b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no))).catch(()=>{delete clips[name];return null;});
 function hush(){round++;const ac=window.__paAC;for(const {src,gain} of playing.splice(0))try{gain.gain.setTargetAtTime(0,ac.currentTime,.02);src.stop(ac.currentTime+.12);}catch{}}
 function meow(name,{delay=0,rate=1,volume=2}={}){
  try{
   const ac=audio();if(!ac)return;const when=ac.currentTime+delay,mine=round;
   void load(ac,name).then(clip=>{
    if(!clip||mine!==round||ac.currentTime>when+.6)return;
    const src=ac.createBufferSource(),gain=ac.createGain(),item={src,gain};src.buffer=clip;src.playbackRate.value=rate;gain.gain.value=volume;src.connect(gain);gain.connect(ac.destination);
    src.onended=()=>{playing=playing.filter(x=>x!==item);};playing.push(item);src.start(Math.max(when,ac.currentTime));
   }).catch(()=>{});
  }catch{}
 }
 const quiet=()=>!on()||muted();
 return {on,
  toggle(){const next=!on();try{window.localStorage.setItem(KEY,next?'1':'0');}catch{}if(next)meow('meow-soft');else hush();return next;},
  // 按下去就先排好停下來那一聲，手機才不會因為「不是手指按的」而擋掉。
  // cats：骰到幾隻阿碧就多喵幾聲（最多三聲）。
  roll(cats=0,{ms=ROLL_MS}={}){hush();if(quiet())return;const land=ms/1000;if(ms)meow('meow-soft',{rate:1.2,volume:1.7});meow('meow',{delay:land,volume:2.2});for(let i=0;i<Math.min(3,cats);i++)meow('meow-soft',{delay:land+.92+i*.62,rate:1.1+i*.07});},
  done(){if(!quiet())meow('meow-soft',{rate:1.3,volume:1.7});}};
}
// 一次骰好幾顆的骰盤，放進任何一個格子都能用：show(幾顆) 擺好、roll(幾顆) 滾完回傳點數。
const SPOTS={1:[[50,54]],2:[[33,58],[67,48]],3:[[24,62],[51,38],[77,63]],4:[[23,40],[41,70],[62,36],[79,66]],5:[[16,40],[34,71],[50,36],[67,72],[84,42]]};
export const TRAY_COUNTS=Object.keys(SPOTS).map(Number);
export function createDiceTray(box,{window=globalThis,sound=null,random=Math.random}={}){
 let faces=[],run=0;
 const still=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,between=(a,b)=>a+random()*(b-a);
 box.classList.add('dicecat-tray');
 // 每一顆的位置、歪斜都差一點點，停下來才像真的丟出去。
 const paint=(dice,state)=>{box.dataset.count=String(dice.length);box.innerHTML=dice.map((d,i)=>'<dicecat-spot class="dicecat-spot" style="left:'+(SPOTS[dice.length][i][0]+d.x)+'%;top:'+(SPOTS[dice.length][i][1]+d.y)+'%;--tilt:'+d.tilt+'deg;--dx:'+d.dx+'px;--dicecat-ms:'+d.ms+'ms"><dicecat-shade class="dicecat-shade"></dicecat-shade>'+diceHtml({face:d.face,ms:d.ms,...state(d)})+'</dicecat-spot>').join('');box.classList.toggle('is-throwing',dice.some(d=>state(d).from));};
 const place=(count,make)=>Array.from({length:SPOTS[count]?count:1},(_,i)=>({x:between(-2,2),y:between(-3,3),tilt:Math.round(between(-9,9)),dx:Math.round(between(-150,150)),ms:ROLL_MS,...make(i)}));
 return {get faces(){return faces.slice();},
  show(count){run++;faces=[];paint(place(count,()=>({face:1})),()=>({}));},
  async roll(count){
   const mine=++run,before=faces.length===count?faces:[],calm=still(),dice=place(count,i=>({face:rollFace(random),from:before[i]||1,ms:Math.round(ROLL_MS+i*90+between(0,60))})),longest=Math.max(...dice.map(d=>d.ms)),cats=dice.filter(d=>d.face===1).length;
   sound?.roll(cats,{ms:calm?0:longest});
   if(!calm){paint(dice,d=>({from:d.from}));await new Promise(done=>window.setTimeout(done,longest));if(mine!==run)return null;}
   faces=dice.map(d=>d.face);paint(dice,d=>({happy:d.face===1,cls:calm?'':'is-landed'}));return faces.slice();
  }};
}
