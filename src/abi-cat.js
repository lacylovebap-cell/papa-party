// 12.11-ABI.1 會動的阿碧：動作取自怕怕提供的阿碧影片（去背後每秒 12 格），小頭像取自她的原圖，沒有另外畫。
// 每個表情＝一段影片：先播開頭，再來回播放中間，動作才會連貫。只有視窗打開、頁面看得到時才播。
// idle 平常、talk 說話、listen 聽你打字、think 想事情、happy 找到歌唱跳、smile 摸摸、care 歪頭關心。
const base=new URL('../assets/abi/',import.meta.url).href,url=n=>base+n+'.webp?v=4';
export const CELL={w:200,h:253,cols:8};
// 影片格號（奇數格）→ 第幾張圖、第幾格。只收有用到的格：a＝5～57、73～103，b＝111～215。
export const cellOf=f=>{const i=f<=57?(f-5)/2:f<=103?(f-73)/2+27:(f-111)/2;return {sheet:f<=103?'a':'b',x:i%CELL.cols*CELL.w,y:Math.floor(i/CELL.cols)*CELL.h};};
export const CLIPS={idle:{from:5,loop:[5,29],rest:10},talk:{from:111,loop:[115,139]},listen:{from:31,loop:[43,57]},think:{from:73,loop:[89,103]},
 happy:{from:149,loop:[161,181]},smile:{from:147,loop:[149,155]},care:{from:189,loop:[197,215]}};
// 依序給出下一格：開頭播一次，之後在 loop 範圍內來回；rest 是來回到底時停幾格。
export function player(mood='idle'){
 let clip=CLIPS[mood]||CLIPS.idle,f=clip.from,dir=1,hold=0;
 return {frame:()=>f,play(next){const c=CLIPS[next]||CLIPS.idle;if(c===clip)return;clip=c;f=c.from;dir=1;hold=0;},
  step(){if(hold>0){hold--;return f;}const [a,b]=clip.loop;if(f>=b)dir=-1;else if(f<=a)dir=1;f+=2*dir;if((f===a||f===b)&&clip.rest)hold=clip.rest;return f;}};
}
export function catHtml({part='full',cls=''}={}){
 const img=(n,c,w,h)=>'<img class="'+c+'" src="'+url(n)+'" alt="" width="'+w+'" height="'+h+'" draggable="false">';
 if(part==='head')return '<span class="abi-face '+cls+'" aria-hidden="true">'+img('face','af-open',180,190)+(cls==='still'?'':img('face-blink','af-blink',180,190))+'</span>';
 return '<span class="abi-cat" aria-hidden="true">'+img('sit','ac-sit',CELL.w,CELL.h)+'<canvas width="'+CELL.w+'" height="'+CELL.h+'"></canvas></span>';
}
let sheets=null;
// 用到哪一張才下載哪一張：只打開沒問，就只會下載 a。
const load=(window,n)=>{sheets||={};if(!sheets[n]){const i=new window.Image();i.decoding='async';i.src=url('move-'+n);sheets[n]=i;}return sheets[n];};
// 把動作畫到 canvas；圖還沒下載好就先顯示坐著的那張。系統設定「減少動態」時不播放。
export function animate(root,window,visible){
 const box=root?.querySelector?.('.abi-cat'),canvas=box?.querySelector?.('canvas'),g=canvas?.getContext?.('2d');
 if(!g||window.matchMedia?.('(prefers-reduced-motion:reduce)').matches)return {play(){},start(){}};
 const p=player();let timer=0,fade=0,last=0;
 const ready=f=>{const i=load(window,cellOf(f).sheet);return i.complete&&i.naturalWidth?i:null;};
 const draw=(f,alpha)=>{const i=ready(f);if(!i)return false;const c=cellOf(f);g.globalAlpha=alpha;g.drawImage(i,c.x,c.y,CELL.w,CELL.h,0,0,CELL.w,CELL.h);return true;};
 function tick(){
  if(!visible()||!canvas.isConnected){window.clearInterval(timer);timer=0;return;}if(window.document?.hidden)return;
  const f=p.step();if(!ready(f))return;g.clearRect(0,0,CELL.w,CELL.h);
  if(fade>0&&last){draw(last,fade/3);draw(f,1-fade/4);fade--;}else draw(f,1);
  box.classList.add('on');if(!fade)last=f;
 }
 return {play(m){last=p.frame();p.play(m);fade=2;},start(){load(window,'a');if(!timer)timer=window.setInterval(tick,83);}};
}
