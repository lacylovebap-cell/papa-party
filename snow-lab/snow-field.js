// 主頁底下的雪地：平常慢慢積雪；手指碰到雪就能玩。自己的頁面是堆雪，別人的頁面是打雪仗。
// 全部在自己的裝置上算，不用網路。
import {TAU,clamp,lerp,mix,seeded,ball,PART,wear,tipOf} from './snow-man.js?v=12.31-SNOW.22d';
import {GHOST,drawGhost,PAL,PEN,MOLD,FIELD,DRAFT,usage,paint,touch,bounds,around,local,covers,weigh,ballKg,isMold,simplify,drawShape,drawStrokes,packWork,cleanWork,drawWork,workBox} from './snow-work.js?v=12.31-SNOW.22d';
import {createFight} from './snow-fight.js?v=12.31-SNOW.22d';
const C=3,Q=3,TALL=3,ZOOM=2.5;               // TALL：堆雪時雪人可以疊到雪地的幾倍高；ZOOM：最多放大幾倍
// 每 3px 一欄記雪有多高；碰撞也用 1/3 的小圖算，省力
const wave=(x,s)=>Math.sin(x*.011+s)*9+Math.sin(x*.027+s*2.3)*5+Math.sin(x*.061+s*.7)*2;

function paintGround(g,snow,W,H,th,hi=H){
 const n=snow.length,y=i=>H-snow[clamp(i,0,n-1)];if(hi===H)for(let i=0;i<n;i++)hi=Math.min(hi,y(i));
 const path=()=>{g.beginPath();g.moveTo(0,H+2);g.lineTo(0,y(0));for(let i=1;i<n;i++)g.quadraticCurveTo((i-1)*C,y(i-1),(i-.5)*C,(y(i-1)+y(i))/2);g.lineTo(W,y(n-1));g.lineTo(W,H+2);g.closePath();};
 // 淺色主題的背景也很亮，雪的邊緣要帶一點影子才看得出來（不用模糊效果，手機比較順）。
 if(!th.dark)for(const [w,a] of [[13,.05],[8,.07],[4,.1]]){path();g.lineWidth=w;g.strokeStyle='rgba(64,92,150,'+a+')';g.stroke();}
 const f=g.createLinearGradient(0,hi,0,H);f.addColorStop(0,'#ffffff');f.addColorStop(.35,th.dark?'#eef3fd':'#f1f6fe');f.addColorStop(1,mix(th.dark?'#c3d2ee':'#cfdef4',th.accent,.14));path();g.fillStyle=f;g.fill();
 g.save();path();g.clip();g.lineWidth=7;g.strokeStyle='rgba(134,162,214,.2)';g.beginPath();for(let i=0;i<n;i++){const X=i*C,Y=y(i)+8;i?g.lineTo(X,Y):g.moveTo(X,Y);}g.stroke();
 for(let i=4;i<n;i+=9){const q=seeded(i);g.beginPath();g.arc(i*C+q*18,y(i)+8+q*Math.max(4,snow[i]-16),.8+q*1.1,0,TAU);g.fillStyle=i%2?'rgba(255,255,255,.95)':'rgba(150,176,222,.55)';g.fill();}g.restore();
 g.lineWidth=th.dark?1.6:1.4;g.strokeStyle=th.dark?'rgba(255,255,255,.95)':'rgba(112,140,192,.5)';g.beginPath();for(let i=0;i<n;i++){const X=i*C,Y=y(i);i?g.lineTo(X,Y):g.moveTo(X,Y);}g.stroke();
}
// 太陡就往旁邊滑，尖尖的地方慢慢變圓。
function settleSnow(snow,max=2.5,pass=2){for(let k=0;k<pass;k++)for(let i=0;i<snow.length-1;i++){const d=snow[i]-snow[i+1];if(Math.abs(d)>max){const m=(Math.abs(d)-max)*.3*Math.sign(d);snow[i]-=m;snow[i+1]+=m;}}
 for(let i=1;i<snow.length-1;i++){const q=snow[i-1]+snow[i+1]-2*snow[i];if(Math.abs(q)>.9)snow[i]+=q*.16;}}

export function createSnow({canvas,theme,reduce=false,cat,on={},start=12}){
 let calm=false,edge=0;
 const g=canvas.getContext('2d');let W=0,H=0,D=1,snow=new Float32Array(1),raf=0,timer=0,last=0,t=0,heavy=0,swell=0,play='',top=0;
 let seen=null,age=0,list=[],held=null,live=null,ghost=null,rub=null,turn=null,sel=null,focus=null,near=null;
 let tool='hand',color=0,hue=2,size=1,mold='heart',z=1,ax=0,guest=null,ga=0,low=0,sink=0,seeds=5,made=0,at='';const born=Math.random().toString(36).slice(2,7);
 // 堆雪的時候：雪地比螢幕寬（可以左右移到空地再堆），也可以縮放。cam＝螢幕上的點＝世界的點×s＋(x,y)。
 let VW=0,UP=0,cam={s:1,x:0,y:0},goal2=null,pan=null,twin=null,first=null,last2=null,tall=0,cut=false;const pts=new Map();
 const past=[],flakes=[],puffs=[],cat0={x:0,up:0,want:0,next:9,hop:0,seen:0},kit=document.createElement('canvas'),kg=kit.getContext('2d',{willReadFrequently:true});
 const deep=()=>play?clamp(H*.11,42,56):32,goal=i=>{const x=i*C,e=Math.min(x,W-x);return deep()+wave(x,2.2)*(play?.55:.75)+(play?0:Math.max(0,1-e/90)*11);};
 const col=x=>clamp(Math.round(x/C),0,snow.length-1),gy=x=>H-(snow[col(x)]||0),maxR=()=>clamp(H*.13,34,70);
 const heap=(x,a,w=5)=>{const c=col(x);for(let i=-w;i<=w;i++){const j=c+i;if(j>=0&&j<snow.length)snow[j]=Math.max(0,snow[j]+a*(1-Math.abs(i)/(w+1)));}};
 const dig=(x,r,a)=>{const n=Math.max(2,Math.round(r*.62/C));for(let i=-n;i<=n;i++){const j=Math.round(x/C)+i;if(j>=0&&j<snow.length&&snow[j]>14)snow[j]-=a*(1-Math.abs(i)/(n+1))*1.7;}};
 const puff=(x,y,n,p=1)=>{if(reduce)return;for(let i=0;i<n;i++){const a=-Math.PI*Math.random(),v=(30+Math.random()*90)*p;puffs.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:1+Math.random()*2.6,l:.5+Math.random()*.4});}};
 const fight=createFight({size:()=>({W,H}),gy,dig,heap,puff,theme,reduce,sound:(k,v)=>on.sound?.(k,v),on:{hit:p=>on.hit?.(p)}});

 // ── 誰黏在誰身上：每一件最多黏一個「底」，拖底就整串一起走。
 const tree=p=>{const s=new Set([p]);for(let n=-1;n!==s.size;){n=s.size;for(const q of list)if(q.on&&s.has(q.on))s.add(q);}return list.filter(q=>s.has(q));},root=p=>{while(p.on)p=p.on;return p;};
 const shift=(ps,dx,dy)=>{for(const p of ps){p.x+=dx;p.y+=dy;}},front=ps=>{const s=new Set(ps);list=list.filter(q=>!s.has(q)).concat(ps);},busy=()=>held||live||ghost||rub||turn;
 const add=o=>{const p={on:null,a:0,k:1,up:0,vu:0,wait:0,seed:seeds++,...o,uid:born+(++made).toString(36)};list.push(p);return p;},full=(n=1)=>{const m=list.reduce((s,p)=>s+(p.items?.length||0),0),q=list.reduce((s,p)=>s+(p.items||[]).reduce((a,i)=>a+(i.p?.length||1),0),0);if(list.length+n>FIELD.pieces||m>FIELD.items-3||q>FIELD.points-80){on.full?.();return true;}return false;};
 const stand=(p,x)=>{p.on=null;p.gx=x;p.g0=gy(x);};

 // ── 上一步
 const copy=()=>{const m=new Map(list.map((p,i)=>[p,i]));return list.map(p=>({...p,im:null,bx:null,up:0,wait:0,pop:0,sq:0,on:p.on?m.get(p.on):-1,items:p.items?.map(i=>i.p?{...i,p:i.p.slice()}:{...i})}));};
 const mark=()=>{past.push(copy());if(past.length>20)past.shift();on.change?.();};
 function restore(s){list=s.map(p=>({...p}));for(const p of list){p.on=p.on>=0?list[p.on]:null;if(!p.on)p.g0??=gy(p.gx??p.x);}held=live=ghost=rub=turn=near=sel=focus=null;on.change?.();}

 // ── 碰不碰得到、往下會掉多少：都用 1/3 大小的黑白圖比對，什麼歪七扭八的形狀都能算。
 // 只讀需要的那一塊（雪地很寬、雪人很高的時候才不會卡）。
 const read=(draw,b)=>{const X0=clamp(Math.floor((b.x0-6)/Q),0,kit.width-1),Y0=clamp(Math.floor((b.y0+UP-6)/Q),0,kit.height-1),X1=clamp(Math.ceil((b.x1+6)/Q),X0+1,kit.width),Y1=clamp(Math.ceil((b.y1+UP+6)/Q),Y0+1,kit.height),w=X1-X0,h=Y1-Y0;
  kg.setTransform(1,0,0,1,0,0);kg.clearRect(X0,Y0,w,h);kg.save();kg.beginPath();kg.rect(X0,Y0,w,h);kg.clip();kg.setTransform(1/Q,0,0,1/Q,0,UP/Q);draw();kg.restore();return {d:kg.getImageData(X0,Y0,w,h).data,x0:X0,y0:Y0,w,h};};
 const shade=ps=>{for(const p of ps)if(p.t==='b'){kg.beginPath();kg.arc(p.x,p.y,p.r,0,TAU);kg.fillStyle='#000';kg.fill();}else paint(kg,p.pop?{...p,pop:0}:p,{D});};
 const floor=()=>{kg.beginPath();kg.moveTo(-9,H+9);for(let i=0;i<snow.length;i++)kg.lineTo(i*C,H-snow[i]+2);kg.lineTo(W+9,H+9);kg.fillStyle='#000';kg.fill();};
 const boxed=(a,b)=>a.x0<b.x1+3&&a.x1>b.x0-3&&a.y0<b.y1+3&&a.y1>b.y0-3;
 const meet=(a,b)=>{const A=around(a),B=around(b);if(!boxed(A,B))return 0;const r={x0:Math.max(A.x0,B.x0)-3,y0:Math.max(A.y0,B.y0)-3,x1:Math.min(A.x1,B.x1)+3,y1:Math.min(A.y1,B.y1)+3},m=read(()=>shade(a),r).d,n=read(()=>shade(b),r).d;let k=0;for(let i=3;i<m.length;i+=4)if(m[i]>90&&n[i]>90)k++;return k;};
 const onSnow=ps=>{const r=around(ps),a=read(()=>shade(ps),r),m=a.d,n=read(floor,r).d;let k=0,x=0;for(let i=3;i<m.length;i+=4)if(m[i]>90&&n[i]>90){k++;x+=(i>>2)%a.w+a.x0;}return k>2?x/k*Q:null;};
 function gap(ps,rest){
  const A=around(ps),r={x0:A.x0,x1:A.x1,y0:A.y0,y1:H+4},o=read(()=>shade(ps),r),a=o.d,b=read(()=>{shade(rest);floor();},r).d,w=o.w,h=o.h;let best=h,bx=0,by=h;
  for(let x=0;x<w;x++){let y=h-1;while(y>=0&&a[(y*w+x)*4+3]<90)y--;if(y<0)continue;let s=y;while(s<h&&b[(s*w+x)*4+3]<90)s++;if(s-y<best){best=s-y;bx=x;by=s;}}
  const x=(bx+o.x0)*Q,y=(by+o.y0)*Q-UP;let q=null;if(y<gy(x)-5)for(const o of rest)if(covers(o,x+1,y+3,5,D))q=o;return {d:Math.max(0,best-1)*Q,x,y,q};
 }
 // 戴在雪球上的角度：帽子貼著球面轉，樹枝往外長；自己轉過的就不再動它。
 function pose(p,u){
  if(u.t!=='b'||p.turned)return;const q=PART[p.id],d=Math.hypot(p.x-u.x,p.y-u.y),A=Math.atan2(p.y-u.y,p.x-u.x),to=r=>{p.x=u.x+Math.cos(A)*r;p.y=u.y+Math.sin(A)*r;};
  if(q.slot==='hat'&&p.id!=='phones'&&d>u.r*.3){p.a=A+Math.PI/2;const w=Math.min(.97,.86*p.r/u.r),r=u.r*(Math.sqrt(1-w*w)-.09)+p.r*.38;if(d>r||r-d<u.r*.3)to(r);}
  if(p.id==='branch'&&d>u.r*.25){p.a=A;to(Math.min(d,u.r*.86));}
 }
 const REACH={hat:1.7,arm:1.35,hand:1.15,neck:1.3};
 function stick(p,rest){
  if(p.t==='b'){let b=null;for(const u of rest)if(u.t==='b'){const S=p.r+u.r,d=Math.hypot(p.x-u.x,p.y-u.y);if(d<S*1.03&&(!b||d/S<b.d/b.S))b={u,d,S};}
   // 哪個方向碰到就黏在哪個方向，只把太遠或太深的拉到剛好。
   if(b){const {u,d,S}=b,tiny=Math.min(p.r,u.r)<Math.max(p.r,u.r)*.55,to=clamp(d,tiny?0:S*.5,S*.86),a=d>1?Math.atan2(p.y-u.y,p.x-u.x):-Math.PI/2;if(Math.abs(to-d)>.5)shift(tree(p),u.x+Math.cos(a)*to-p.x,u.y+Math.sin(a)*to-p.y);return u;}}
  if(p.t==='a'){let b=null;for(const u of rest)if(u.t==='b'){const d=Math.hypot(p.x-u.x,p.y-u.y)/u.r;if(d<(REACH[PART[p.id].slot]||1.1)&&(!b||d<=b.d+.04))b={u,d};}if(b){pose(p,b.u);return b.u;}}
  let q=null,m=p.t==='s'?5:3;for(const o of rest){const n=o.t==='a'&&p.t!=='a'?0:meet([p],[o]);if(n>=m){q=o;m=n;}}return q;
 }
 // 放開：碰到東西就黏住，沒碰到就直直掉下去。位置馬上算好，掉下來只是畫面。
 function drop(p,{seat=false}={}){
  const ps=tree(p),s=new Set(ps),rest=list.filter(q=>!s.has(q));p.on=null;if(!seat){const u=stick(p,rest);if(u){p.on=u;pinch(p,u);return;}}
  const v=gap(ps,rest);if(v.q){const e=v.d+(p.t==='b'?p.r*.12:2);shift(ps,0,e);p.on=v.q;if(p.t==='a')pose(p,v.q);fall(ps,p,e,v);return;}
  const b=around(ps),e=v.d>0?v.d+(p.t==='b'&&ps.length===1?p.r*.1:4):Math.min(0,gy(v.x)+7-b.y1);shift(ps,0,e);stand(p,v.x);fall(ps,p,e,v);
 }
 const fall=(ps,p,d,v)=>{if(d<4)return;for(const q of ps){q.up=d;q.vu=0;q.lead=null;}p.lead=v;};
 const pinch=(p,u)=>{const x=(p.x+u.x)/2,y=(p.y+u.y)/2;if(p.t==='b'){u.sq=.1;p.sq=.07;puff(x,y,10);on.sound?.('stick');on.stack?.(tree(root(p)).filter(q=>q.t==='b').length);}else on.sound?.('pop');};
 const loose=ps=>{for(const p of ps.sort((a,b)=>bounds(b).y1-bounds(a).y1))drop(p);};
 function remove(p){const ks=list.filter(q=>q.on===p);if(at===p.uid)at=(p.on||ks[0])?.uid||'';list=list.filter(q=>q!==p);if(sel===p)sel=null;if(focus===p)focus=null;loose(ks);}

 function resize(){
  const v=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,window.devicePixelRatio||1),w=play==='build'&&v?Math.round(Math.max(v,clamp(v*3,1800,3600))):v;if(!w||!h||w===W&&h===H&&d===D&&v===VW)return;
  const old=W,oh=H;W=w;H=h;D=d;VW=v;UP=play==='build'?H*TALL:0;canvas.width=VW*D;canvas.height=H*D;kit.width=Math.ceil(W/Q);kit.height=Math.ceil((H+UP)/Q);
  const s=new Float32Array(Math.ceil(W/C)+2);for(let i=0;i<s.length;i++)s[i]=old?snow[Math.min(snow.length-1,Math.round(i*(snow.length-1)/(s.length-1)))]:Math.max(3,goal(i)*start/32);snow=s;
  if(old){const dx=(W-old)/2,dy=H-oh;shift(list,dx,dy);for(const p of list)if(!p.on){p.gx=(p.gx??p.x)+dx;p.g0+=dy;}past.length=0;}ax=W/2;fight.place();cam=play==='build'?home():{s:1,x:0,y:0};goal2=null;
 }
 // ── 視角：拖空的地方、兩根手指、滾輪、按鈕都可以移動和縮放。
 const home=()=>({s:1,x:-(W-VW)/2,y:0}),least=()=>Math.max(VW/W,H/(H+UP),.2);
 const fix=c=>{const s=clamp(c.s,least(),ZOOM);return {s,x:clamp(c.x,VW-W*s,0),y:clamp(c.y,H*(1-s),UP*s)};};
 const look=(sx,sy)=>[(sx-cam.x)/cam.s,(sy-cam.y)/cam.s],view=()=>({x0:-cam.x/cam.s,x1:(VW-cam.x)/cam.s,y0:(top-cam.y)/cam.s,y1:(H-cam.y)/cam.s});
 function aim(c,soft=false){c=fix(c);if(soft)goal2=c;else{goal2=null;cam=c;}on.view?.();}
 function zoomAt(x,y,k,soft=false){if(play!=='build')return;const s=clamp((goal2||cam).s*k,least(),ZOOM),[wx,wy]=look(x,y);aim({s,x:x-wx*s,y:y-wy*s},soft);}
 // 看全身：畫面中間那一個整個放進來（太大就縮小）；已經看全身了就回原本。
 function whole(){if(play!=='build')return;if(!list.length||Math.abs(cam.s-1)>.02||Math.abs(cam.y)>2){const c=home(),[wx]=look(VW/2,H/2);aim({...c,x:VW/2-wx},true);return 'back';}
  const v=view(),cx=(v.x0+v.x1)/2,sets=works().map(o=>({ps:o.ps,b:around(o.ps)})),see=sets.filter(o=>o.b.x1>v.x0&&o.b.x0<v.x1),pick=see.length?see.reduce((a,b)=>b.b.y0<a.b.y0?b:a).ps:sets.length?sets.reduce((a,b)=>Math.abs((b.b.x0+b.b.x1)/2-cx)<Math.abs((a.b.x0+a.b.x1)/2-cx)?b:a).ps:list,b=around(pick);
  const s=clamp(Math.min(1,(VW-24)/(b.x1-b.x0+40),(H-top-16)/(H-b.y0+24)),least(),1);aim({s,x:VW/2-(b.x0+b.x1)/2*s,y:H*(1-s)},true);return 'fit';}

 // ── 畫雪、壓形狀
 const into=(o,items,x,y)=>items.map(i=>i.p?{...i,p:i.p.map(p=>local(o,x+p[0],y+p[1]).map(v=>v/o.k))}:i);
 function addStroke(s){
  const p=simplify(s.p),[x,y]=p[0],q=add({t:'s',x,y,ink:true,items:[{t:'p',c:s.c,s:s.s,p:p.map(v=>[v[0]-x,v[1]-y])}]}),rest=list.filter(o=>o!==q);at=q.uid;
  // 接到前面畫的就融在一起。
  for(const o of [...rest].reverse())if(o.ink&&meet([q],[o])>2){o.items.push(...into(o,q.items,x,y));touch(o);at=o.uid;list=list.filter(v=>v!==q);focus=o;return;}
  // 畫在雪球上就跟著那顆球；碰到別的東西黏著；碰到雪地就站著；都沒有就掉下去。
  const b=rest.filter(o=>o.t==='b').map(o=>({o,n:s.p.filter(v=>Math.hypot(v[0]-o.x,v[1]-o.y)<o.r).length})).filter(o=>o.n>=s.p.length*.35).at(-1);if(b){q.on=b.o;return;}
  focus=q;const u=stick(q,rest);if(u){q.on=u;return;}const gx=onSnow([q]);if(gx!==null){stand(q,gx);return;}drop(q);
 }
 function addMold(x,y){const s=MOLD[size],q=add({t:'s',x,y,items:[{t:'s',k:mold,c:color,s:size,x:0,y:s}]});sel=focus=q;at=q.uid;drop(q);}

 // ── 配件：點一下自動戴好；從清單拖出來就放在手指放開的地方。
 const heads=()=>{const T=focus&&list.includes(focus)?tree(root(focus)):[],pick=T.some(p=>p.t!=='a')?T:list.filter(p=>!p.on).map(tree).filter(T=>T.some(p=>p.t!=='a')).at(-1)||[],b=pick.filter(p=>p.t==='b');
  if(!b.length){const s=pick.find(p=>p.t==='s');if(!s)return null;const o=bounds(s),r=clamp((o.x1-o.x0)*.42,12,46);const f={x:(o.x0+o.x1)/2,y:o.y0+r*.95,r};return {T:pick,head:f,body:f,h:s,b:s};}
  const h=b.reduce((a,c)=>c.y-c.r<a.y-a.r?c:a),u=h.on?.t==='b'?h.on:b.filter(c=>c!==h).sort((a,c)=>c.r-a.r)[0]||h;return {T:pick,head:h,body:u,h,b:u};};
 function dress(id){
  if(full())return;const q=PART[id],m=heads();mark();if(!m){sel=add({t:'a',id,c:hue,x:W/2,y:H*.45,r:34,pop:.01});at=sel.uid;drop(sel);on.change?.();return;}
  at=m.h.uid;  const same=q.slot==='arm'?null:m.T.find(p=>p.t==='a'&&p.auto&&PART[p.id].slot===q.slot);if(same){remove(same);if(same.id===id){on.sound?.('pop');on.change?.();return;}}
  const arms=m.T.filter(p=>p.id==='branch'&&p.on===m.b),arm=q.slot==='hand'?arms.filter(p=>Math.cos(p.a)>0).at(-1):null,u=q.slot==='hand'?arm||m.b:q.slot==='arm'||q.slot==='body'?m.b:m.h;
  sel=add({t:'a',id,c:hue,on:u,auto:true,pop:.01,...wear(id,m.head,m.body,arms.length,arm&&tipOf(arm))});on.sound?.('pop');on.change?.();
 }
 function bring(o,x,y,id){if(busy()||full())return;resize();if(play==='build'){last2={id,x,y};[x,y]=look(x,y);}if(o.mold){mold=o.mold;mark();ghost={id,x,y:y-MOLD[size]-8};return;}
  mark();const m=heads(),p=add({t:'a',id:o.part,c:hue,x,y,r:clamp(PART[o.part].slot==='arm'||PART[o.part].slot==='body'?m?.body.r||40:m?.head.r||34,14,70),a:PART[o.part].slot==='hand'?.15:0});hold(p,x,y,id);held.new=true;held.oy=-26;}

 // ── 轉、放大、拿掉的小圓鈕
 const center=p=>{const b=bounds(p);return [(b.x0+b.x1)/2,(b.y0+b.y1)/2];},tilts=p=>p.t!=='b'||list.some(q=>q.on===p&&q.t!=='a');
 function knobs(p){const b=bounds(p),[x,y]=center(p),r=clamp(Math.hypot(b.x1-b.x0,b.y1-b.y0)/2*(p.t==='b'?.74:.9)+9,32,150),s=.7071*r,fit=(X,Y)=>{const v=view(),m=19/cam.s;return [clamp(X,v.x0+m,v.x1-m),clamp(Y,v.y0+m,v.y1-m)];};return {x,y,r,bin:fit(x-s,y-s),turn:tilts(p)?fit(x+s,y-s):null};}
 function spin(p,x,y,id){mark();const [cx,cy]=center(p);turn={id,p,cx,cy,x,y,a:Math.atan2(y-cy,x-cx),d:Math.max(14,Math.hypot(x-cx,y-cy)),ps:tree(p).map(q=>({q,x:q.x,y:q.y,a:q.a,r:q.r,k:q.k,rot:q.rot||0}))};}
 function twist(x,y){const {p,cx,cy,ps}=turn,a=Math.atan2(y-cy,x-cx)-turn.a;let s=p.t==='b'?1:Math.hypot(x-cx,y-cy)/turn.d;const f=ps.find(o=>o.q===p);if(p.t==='a')s=clamp(f.r*s,9,110)/f.r;if(p.t==='s')s=clamp(f.k*s,.4,2.2)/f.k;const C1=Math.cos(a)*s,S1=Math.sin(a)*s;
  for(const o of ps){const dx=o.x-cx,dy=o.y-cy;o.q.x=cx+dx*C1-dy*S1;o.q.y=cy+dx*S1+dy*C1;if(o.q.t==='b')o.q.rot=o.rot+a;else o.q.a=o.a+a;}if(p.t==='a')p.r=f.r*s;if(p.t==='s'){p.k=f.k*s;p.bx=null;}p.turned=true;turn.x=x;turn.y=y;}

 // ── 每一格
 function step(dt){
  t+=dt;heavy=Math.max(0,heavy-dt);swell=Math.max(0,swell-dt);
  if(swell)for(let i=0;i<snow.length;i++){const k=goal(i);if(play?snow[i]<k:snow[i]>k)snow[i]+=(k-snow[i])*Math.min(1,dt*3.4);}
  const want=reduce?0:Math.round(W/(play?24:calm?90:34)+(heavy?W/5:0));if(flakes.length<want&&Math.random()<(heavy?1:.4))for(let k=0;k<(heavy?4:1);k++)flakes.push({x:Math.random()*W,y:play||heavy?(play==='build'?Math.min(0,view().y0):0)-8-Math.random()*40:H-150-Math.random()*60,v:22+Math.random()*30+(heavy?150:0),r:1.1+Math.random()*2.2,p:Math.random()*9});
  for(let i=flakes.length;i--;){const f=flakes[i];f.y+=f.v*dt;f.x+=Math.sin(t*1.3+f.p)*12*dt;const c=col(f.x);if(f.y>H-snow[c]+3){if(snow[c]<goal(c)*(heavy?1.8:1.05))heap(f.x,f.r*(heavy?1.7:play?.3:.6));flakes.splice(i,1);}else if(f.x<-12||f.x>W+12)flakes.splice(i,1);}
  settleSnow(snow,play?2.5:1.8,play?2:1);
  z=lerp(z,play==='build'?1:idle(),Math.min(1,dt*9));ga=lerp(ga,guest&&!play?1:0,Math.min(1,dt*8));sink=lerp(sink,low&&!play?1:0,Math.min(1,dt*6));
  for(const p of list)if(!p.on&&!(held&&held.p===p)&&turn?.p!==p){const n=gy(p.gx??p.x),d=n-(p.g0??n);p.g0??=n;if(Math.abs(d)>.25){shift(tree(p),0,d);p.g0=n;}}
  if(play==='build'){if(goal2){const k=Math.min(1,dt*10);cam={s:lerp(cam.s,goal2.s,k),x:lerp(cam.x,goal2.x,k),y:lerp(cam.y,goal2.y,k)};if(Math.abs(cam.s-goal2.s)<.002&&Math.abs(cam.x-goal2.x)<.5&&Math.abs(cam.y-goal2.y)<.5){cam=goal2;goal2=null;}on.view?.();}
   // 拿著東西走到螢幕邊邊，畫面跟著移過去：把雪人搬到旁邊的空地、往上疊都可以。
   const o=held&&held.far>5?held:ghost;if(o&&last2&&last2.id===o.id&&!twin){const e=46,sp=520*dt,dx=last2.x<e?sp*(1-last2.x/e):last2.x>VW-e?-sp*(1-(VW-last2.x)/e):0,dy=last2.y<top+e?sp*(1-Math.max(0,last2.y-top)/e):0;if(dx||dy){cam=fix({...cam,x:cam.x+dx,y:cam.y+dy});goal2=null;const [wx,wy]=look(last2.x,last2.y);if(o===held){held.x=wx;held.y=wy;}else if(o===ghost){ghost.x=wx;ghost.y=wy-MOLD[size]-8;}on.view?.();}}
   if((tall+=dt)>.4){tall=0;const was=cut;cut=list.length>0&&around(list).y0*cam.s+cam.y<top-4;if(cut&&!was)on.tall?.();if(cut!==was)on.view?.();}}
  if(play==='fight')fight.step(dt);else build(dt);
  for(let i=puffs.length;i--;){const p=puffs[i];p.l-=dt;p.vy+=260*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.l<=0||p.y>H)puffs.splice(i,1);}
  if(cat&&!reduce){cat0.next-=dt;if(cat0.next<0){if(cat0.want){cat0.want=0;cat0.next=play?8+Math.random()*9:26+Math.random()*30;}else{const s=api.stand(),no=play==='build'?list.map(p=>{const b=bounds(p);return [(b.x0+b.x1)/2,(b.x1-b.x0)/2];}):s?[[s.x,s.w/2]]:[];if(play==='fight')no.push([W*.2,W*.2]);const v=play==='build'?view():{x0:0,x1:W};for(let k=0;k<14;k++){const x=v.x0+44+Math.random()*(v.x1-v.x0-88);if(no.every(o=>Math.abs(o[0]-x)>o[1]+36)){Object.assign(cat0,{x,want:1,next:4.4,seen:0});break;}}if(!cat0.want)cat0.next=4;}}
   cat0.up=lerp(cat0.up,cat0.want,Math.min(1,dt*7));cat0.hop=Math.max(0,cat0.hop-dt*2);if(cat0.want&&!cat0.seen&&cat0.up>.3){cat0.seen=1;puff(cat0.x,gy(cat0.x),10,.8);}}
 }
 function build(dt){
  near=null;if(sel&&sel!==seen){seen=sel;age=0;}if(sel&&tool==='mold'&&!turn&&(age+=dt)>3.5)sel=null;
  if(held&&held.far>5){const {p,ps}=held,x0=p.x;let nx=lerp(p.x,clamp(held.x+held.ox,6,W-6),Math.min(1,dt*18)),ny=lerp(p.y,held.y+held.oy,Math.min(1,dt*20));if(held.roll&&held.y+held.oy>gy(p.x)-p.r*1.6){const m=Math.max(110,p.r*8)*dt*8;nx=x0+clamp(nx-x0,-m,m);}
   let hi=1e9;for(const o of held.low)hi=Math.min(hi,gy(nx+o.x)-o.y);
   // 單獨一顆貼著雪走＝用滾的：越滾越大，走過的地方會凹下去。
   if(ny>hi){ny=hi;const go=Math.abs(nx-x0);if(held.roll&&go>.05){p.rot=(p.rot||0)+(nx-x0)/p.r;const r0=p.r;if(p.old&&p.k0==null)p.k0=Math.PI*r0*r0/100;p.r=Math.min(maxR(),p.r+go*.085*(1.12-p.r/maxR()*.85));held.low[0].y+=(p.r-r0)*.9;dig(nx,p.r,go*(p.r<maxR()-.5?.05:.012));held.go=(held.go||0)+go;if(held.go>22){held.go=0;on.sound?.('roll');if(Math.random()<.5)puff(nx-Math.sign(nx-x0)*p.r*.5,ny+p.r*.8,2,.6);}}}
   shift(ps,nx-p.x,ny-p.y);
   if(p.t!=='s'&&(p.t!=='b'||p.r>9)){const s=new Set(ps);let b=null;for(const u of list)if(u.t==='b'&&!s.has(u)){const S=p.t==='b'?(p.r+u.r)*1.03:u.r*(REACH[PART[p.id].slot]||1.1),d=Math.hypot(p.x-u.x,p.y-u.y)/S;if(d<1&&(!b||d<b.d))b={u,d};}near=b?.u||null;}}
  for(const p of list){if(p.wait>0){p.wait-=dt;continue;}if(p.pop!==undefined&&p.pop){p.age=(p.age||0)+dt;p.pop=p.age>.4?0:Math.max(.05,Math.min(1,p.age/.12)*(1+Math.sin(p.age*15)*.28*(1-p.age/.4)));if(!p.pop)p.age=0;}
   if(p.sq)p.sq=Math.abs(p.sq)<.004?0:p.sq*Math.pow(.002,dt);if(p.up>0){p.vu+=1500*dt;p.up-=p.vu*dt;if(p.up<=0){p.up=0;if(p.lead){const v=p.lead;p.lead=null;if(p.vu>180){on.sound?.(p.on?'stick':'drop');puff(v.x,v.y,p.t==='b'?14:8);if(p.t==='b')p.sq=Math.min(.16,p.vu/5200);}}}}}
 }
 const idle=()=>{if(!list.length)return 1;const b=around(list);return Math.min(1,150/Math.max(40,gy(ax)-b.y0),W*.62/Math.max(40,b.x1-b.x0));};

 const pic=p=>{if(p.wait>0)return;if(p.up){g.save();g.translate(0,-p.up);paint(g,p,{t:t+(p.seed||0)*.7,dark:theme().dark,D});g.restore();}else paint(g,p,{t:t+(p.seed||0)*.7,dark:theme().dark,D,live:!!held?.roll&&held.p===p});};
 function draw(){
  const th=theme(),mine=play==='build'||!play&&!guest;g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,VW,H);if(play==='build')g.setTransform(D*cam.s,0,0,D*cam.s,D*cam.x,D*cam.y);const flake=q=>{g.beginPath();g.arc(q.x,q.y,q.r,0,TAU);g.fillStyle=th.dark?'rgba(255,255,255,.85)':'#ffffff';if(!th.dark&&!play){g.lineWidth=1.2;g.strokeStyle='rgba(70,96,150,.4)';g.stroke();}g.fill();};
  for(const q of flakes)if(q.r<2)flake(q);
  if(cat&&cat0.up>.02&&cat.complete&&cat.naturalWidth){const s=play?60:46,y=gy(cat0.x)+14-cat0.up*(s*1.08)-Math.sin(cat0.hop*Math.PI)*26;g.save();g.translate(cat0.x,y+s/2);g.rotate(Math.sin(t*2.2)*.05);g.drawImage(cat,-s/2,-s/2,s,s*1.055);for(const [x,v,r] of [[-.1,-.265,.085],[.02,-.29,.1],[.13,-.262,.08]]){g.beginPath();g.ellipse(x*s,v*s,r*s*1.25,r*s*.72,0,0,TAU);g.fillStyle='#ffffff';g.fill();}g.restore();}
  if(guest&&ga>.02){g.globalAlpha=ga;const at={x:W/2,y:gy(W/2)+4+sink*guest.b.h*guest.k*.7,k:guest.k,t,dark:th.dark,D};guest.w?drawWork(g,guest.w,at):drawGhost(g,at);g.globalAlpha=1;}
  const lift=new Set(held&&held.far>5?held.ps:turn?turn.ps.map(o=>o.q):[]);
  if(mine&&list.length){g.save();if(z<.995){const y=gy(ax);g.translate(ax,y+(play?0:sink*105));g.scale(z,z);g.translate(-ax,-y);}for(const p of list)if(!lift.has(p))pic(p);g.restore();}
  if(play==='fight')fight.back(g,t,D);paintGround(g,snow,W,H,th);
  if(play==='build')for(const p of list)if(!p.on&&!lift.has(p)&&!p.up&&!(p.wait>0)&&Math.abs(p.y+(p.t==='b'?p.r*.9:0)-gy(p.x))<14&&p.t==='b'){g.beginPath();g.ellipse(p.x+p.r*.1,gy(p.x)+5,p.r*.8,Math.max(3,p.r*.13),0,0,TAU);g.fillStyle='rgba(108,138,196,.2)';g.fill();}
  if(near){const c=th.dark?mix(th.accent,'#ffffff',.5):th.accent;g.save();g.setLineDash([5,5]);g.lineWidth=2.6;g.strokeStyle=c;g.beginPath();g.arc(near.x,near.y,near.r+4,0,TAU);g.stroke();g.restore();}
  for(const p of list)if(lift.has(p))pic(p);if(play==='fight')fight.front(g);
  if(live)drawStrokes(g,[live],PAL[live.c],th.dark);
  if(ghost){g.save();g.globalAlpha=.86;g.translate(ghost.x,ghost.y+MOLD[size]);drawShape(g,mold,MOLD[size],PAL[color],th.dark);g.restore();}
  if(rub){g.beginPath();g.arc(rub.x,rub.y,PEN[size]/2+2,0,TAU);g.lineWidth=2;g.strokeStyle=th.dark?'#ffffff':'#3a4a78';g.stroke();}
  for(const p of puffs){g.globalAlpha=clamp(p.l*2.2,0,1);g.beginPath();g.arc(p.x,p.y,p.r,0,TAU);g.fillStyle='#ffffff';g.fill();}g.globalAlpha=1;for(const q of flakes)if(q.r>=2)flake(q);
  if(play==='build'&&sel&&!sel.up&&!(held&&held.far>5)){const n=knobs(sel),knob=([x,y],icon)=>{g.save();g.translate(x,y);g.scale(1/cam.s,1/cam.s);g.beginPath();g.arc(0,0,16,0,TAU);g.fillStyle='#ffffff';g.fill();g.lineWidth=1.5;g.strokeStyle='#27406e';g.stroke();g.lineWidth=2.4;g.lineCap='round';icon(0,0);g.restore();};
   g.save();g.lineWidth=2;g.setLineDash([6,6]);g.strokeStyle='#27406e';g.globalAlpha=.55;g.beginPath();g.arc(n.x,n.y,n.r,0,TAU);g.stroke();g.lineDashOffset=6;g.strokeStyle='#ffffff';g.globalAlpha=.95;g.stroke();g.setLineDash([]);g.globalAlpha=1;
   if(!turn)knob(n.bin,(x,y)=>{g.strokeStyle='#c62f3f';g.beginPath();g.moveTo(x-5,y-5);g.lineTo(x+5,y+5);g.moveTo(x+5,y-5);g.lineTo(x-5,y+5);g.stroke();});
   if(n.turn||turn)knob(turn?(v=>[clamp(turn.x,v.x0+17/cam.s,v.x1-17/cam.s),clamp(turn.y,v.y0+17/cam.s,v.y1-17/cam.s)])(view()):n.turn,(x,y)=>{g.strokeStyle='#27406e';g.beginPath();g.arc(x,y,6.2,-2.5,1.5);g.stroke();g.beginPath();g.moveTo(x-8.6,y-1.4);g.lineTo(x-5,y-4);g.lineTo(x-2.6,y-.2);g.stroke();});g.restore();}
 }
 function tick(now){const dt=Math.min(play?.033:calm?.13:.06,(now-last)/1000||.016);last=now;resize();if(!W)return;step(dt);draw();on.frame?.();}
 // 玩的時候一秒 60 次；平常一秒 20 次，切到別的分頁就停。
 function run(){cancelAnimationFrame(raf);clearInterval(timer);last=performance.now();if(play){const f=n=>{raf=requestAnimationFrame(f);tick(n);};raf=requestAnimationFrame(f);}else timer=setInterval(()=>{if(!document.hidden)tick(performance.now());},calm?125:50);}

 // ── 手指
 function hold(p,x,y,id){const ps=tree(p);held={p,ps,id,x,y,ox:p.x-x,oy:p.y-y,x0:x,y0:y,far:0,was:{on:p.on,gx:p.gx,g0:p.g0},roll:p.t==='b'&&ps.length===1,low:ps.map(q=>{const b=bounds(q);return {x:(b.x0+b.x1)/2-p.x,y:b.y1-p.y-(q.t==='b'?q.r*.1:4)};})};for(const q of ps){q.up=0;q.wait=0;}p.on=null;front(ps);focus=p;at=p.uid;}
 // 堆雪：雪球和畫的雪都抓得到，碰到臉或帽子就當成抓那顆球；配件：只抓配件。
 function under(x,y){let via=null;for(const p of [...list].reverse()){if(p.wait>0||!covers(p,x,y,p.t==='a'?7:p.t==='b'?3:4,D))continue;if(p.t!=='a'){if(tool!=='dress')return p;continue;}if(tool==='dress'||tool==='erase'||!p.on)return p;let u=p;while(u.on&&u.t==='a')u=u.on;via||=u;}return via;}
 // 第二根手指放上來＝改成移動視角；剛剛第一根手指做的事收回（太久的就不收，第二根不算）。
 function down(x,y,id){
  if(play==='build'){if(!pts.size)resize();pts.set(id,[x,y]);last2={id,x,y};
   if(twin||pts.size>2)return;
   if(pts.size===2){const o=held||live||ghost||rub||turn;if(o&&first&&o.id===first.id){if(performance.now()-first.t>650){pts.delete(id);return;}if(past.length>first.n)restore(past.pop());else held=live=ghost=rub=turn=null;near=null;}pan=null;
    const [a,b]=[...pts.values()];twin={d:Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1])),m:[(a[0]+b[0])/2,(a[1]+b[1])/2],c:{...cam}};goal2=null;return;}
   first={id,t:performance.now(),n:past.length};[x,y]=look(x,y);}
  if(!play||busy()||pan)return;resize();on.touch?.();
  if(cat&&cat0.up>.5&&Math.hypot(x-cat0.x,y-(gy(cat0.x)-22))<34){cat0.hop=1;cat0.next=1.1;puff(cat0.x,gy(cat0.x),14);on.cat?.();return;}
  if(play==='fight')return fight.down(x,y,id);
  if(sel&&list.includes(sel)&&(tool==='hand'||tool==='dress'||tool==='mold')){const n=knobs(sel);if(Math.hypot(x-n.bin[0],y-n.bin[1])<21/cam.s){mark();puff(...center(sel),8);on.sound?.('pop');at=sel.uid;remove(sel);on.change?.();return;}if(n.turn&&Math.hypot(x-n.turn[0],y-n.turn[1])<23/cam.s){spin(sel,x,y,id);return;}}
  if(tool==='pen'){if(full())return;mark();sel=null;live={id,c:color,s:size,p:[[x,y]]};return;}
  if(tool==='mold'){if(full())return;mark();sel=null;ghost={id,x,y:y-MOLD[size]-8};return;}
  if(tool==='erase'){mark();sel=null;rub={id,x,y,far:0,hit:new Map()};wipe();return;}
  const p=under(x,y);if(p){mark();hold(p,x,y,id);return;}sel=null;const sky=()=>{const s=last2;pan={id,x:s.x,y:s.y,c:{...cam}};};if(tool==='dress')return sky();
  if(y>gy(x)-20){if(full())return;mark();const n=add({t:'b',x,y:gy(x)-7,r:8});hold(n,x,y,id);held.ox=held.oy=0;held.new=true;heap(x,-3);puff(x,y,5,.7);on.sound?.('roll');}else{puff(x,y,6,.6);sky();}
 }
 function wipe(){const {x,y}=rub;for(const q of list){if(q.t!=='s')continue;const r=PEN[size]/2*q.k,b=bounds(q);if(x<b.x0-r||x>b.x1+r||y<b.y0-r||y>b.y1+r){rub.hit.delete(q);continue;}let i=rub.hit.get(q);if(!i){i={t:'x',c:0,s:size,p:[],now:true};rub.hit.set(q,i);q.items.push(i);q.wiped=true;at=q.uid;}i.p.push(local(q,x,y).map(v=>v/q.k));q.im=null;}}
 function move(x,y,id){if(play==='fight')return fight.move(x,y,id);
  if(play==='build'){if(pts.has(id))pts.set(id,[x,y]);
   if(twin){if(pts.size<2)return;const [a,b]=[...pts.values()],d=Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1])),m=[(a[0]+b[0])/2,(a[1]+b[1])/2],c=twin.c,s=clamp(c.s*d/twin.d,least(),ZOOM),wx=(twin.m[0]-c.x)/c.s,wy=(twin.m[1]-c.y)/c.s;aim({s,x:m[0]-wx*s,y:m[1]-wy*s});return;}
   if(pan){if(pan.id===id)aim({...pan.c,x:pan.c.x+x-pan.x,y:pan.c.y+y-pan.y});return;}
   if(last2?.id===id){last2.x=x;last2.y=y;}[x,y]=look(x,y);}
  const o=held||live||ghost||rub||turn;if(!o||o.id!==id)return;
  if(live){const p=live.p.at(-1);if(Math.hypot(x-p[0],y-p[1])>2.4){live.p.push([x,y]);if(live.p.length>900)up(id);}}
  else if(rub){rub.far+=Math.hypot(x-rub.x,y-rub.y);rub.x=x;rub.y=y;wipe();}else if(ghost){ghost.x=x;ghost.y=y-MOLD[size]-8;}else if(turn)twist(x,y);else{held.far=Math.max(held.far,Math.hypot(x-held.x0,y-held.y0));held.x=x;held.y=y;}}
 const blank=q=>weigh(q,.6)<.4;
 // 擦過以後收一收：整筆都被擦掉的線、沒擦到東西的橡皮擦痕跡都丟掉。不然越擦存起來越大，擦了還是存不下。
 const apart=(a,b,c,d)=>{const at=(p,u,v)=>{const x=v[0]-u[0],y=v[1]-u[1],n=x*x+y*y,k=n?clamp(((p[0]-u[0])*x+(p[1]-u[1])*y)/n,0,1):0;return Math.hypot(p[0]-u[0]-x*k,p[1]-u[1]-y*k);},side=(p,q,o)=>(q[0]-p[0])*(o[1]-p[1])-(q[1]-p[1])*(o[0]-p[0]);if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)return 0;return Math.min(at(a,c,d),at(b,c,d),at(c,a,b),at(d,a,b));};
 const span=i=>i.p?i.p.reduce((o,[x,y])=>({x0:Math.min(o.x0,x),y0:Math.min(o.y0,y),x1:Math.max(o.x1,x),y1:Math.max(o.y1,y)}),{x0:1e9,y0:1e9,x1:-1e9,y1:-1e9}):{x0:i.x-MOLD[i.s]*1.5,y0:i.y-MOLD[i.s]*2.2,x1:i.x+MOLD[i.s]*1.5,y1:i.y+4};
 const hits=(a,b)=>{const m=((a.p?PEN[a.s]:0)+(b.p?PEN[b.s]:0))/2+1,A=span(a),B=span(b);if(A.x0>B.x1+m||A.x1<B.x0-m||A.y0>B.y1+m||A.y1<B.y0-m)return false;if(!a.p||!b.p)return true;for(let i=0;i<Math.max(1,a.p.length-1);i++)for(let j=0;j<Math.max(1,b.p.length-1);j++)if(apart(a.p[i],a.p[i+1]||a.p[i],b.p[j],b.p[j+1]||b.p[j])<=m)return true;return false;};
 function thin(q){
  const fresh=q.items.filter(i=>i.now);for(const i of fresh)delete i.now;let left=60;
  // 拿掉以後，前後兩段同顏色的會融在一起、樣子會變，那種就留著。
  const joins=n=>{const a=q.items[n-1],b=q.items[n+1],o=q.items[n];if(a?.t!=='p'||b?.t!=='p'||a.c!==b.c||o.t==='p'&&o.c===a.c)return false;let i=n-1,j=n+1;while(q.items[i-1]?.t==='p'&&q.items[i-1].c===a.c)i--;while(q.items[j+1]?.t==='p'&&q.items[j+1].c===b.c)j++;const L=q.items.slice(i,n),R=q.items.slice(n+1,j+1);return L.some(x=>R.some(y=>hits(x,y)));};
  for(let n=q.items.length;n--;){const i=q.items[n];if(i.t!=='p'||left<=0||!fresh.some(x=>hits(i,x)))continue;left--;const over=q.items.slice(n+1).filter(x=>x.t==='x'&&hits(i,x));if(weigh({t:'s',k:1,items:[i,...over]},.8)<.05&&!joins(n))q.items.splice(n,1);}
  for(let n=q.items.length;n--;){const x=q.items[n];if(x.t==='x'&&!q.items.slice(0,n).some(i=>i.t!=='x'&&hits(i,x))&&!joins(n))q.items.splice(n,1);}
 }
 function up(id){if(play==='fight')return fight.up(id);
  if(play==='build'){pts.delete(id);if(last2?.id===id)last2=null;if(twin){if(pts.size<2)twin=null;return;}if(pan){if(pan.id===id)pan=null;return;}}
  const o=held||live||ghost||rub||turn;if(!o||o.id!==id)return;
  if(live){const s=live;live=null;addStroke(s);on.sound?.('pop');on.drew?.();}
  else if(ghost){const s=ghost;ghost=null;if(s.y*cam.s+cam.y>top-30||top===0)addMold(s.x,Math.max(s.y,MOLD[size]));else past.pop();on.sound?.('pop');on.drew?.();}
  else if(turn){const p=turn.p;turn=null;if(!p.on)drop(p,{seat:true});}
  else if(rub){const s=rub;rub=null;const cut=list.filter(q=>q.wiped);for(const q of cut){delete q.wiped;for(const i of q.items)if(i.t==='x')i.p=simplify(i.p);thin(q);touch(q);}
   if(!cut.length&&s.far<10){const b=under(s.x,s.y);if(b){puff(...center(b),16);on.sound?.('drop');at=b.uid;remove(b);}else past.pop();}else if(!cut.length)past.pop();
   for(const q of cut)if(blank(q))remove(q);else{loose(list.filter(k=>k.on===q&&meet([k],[q])<2));if(!q.on)drop(q);else if(q.on.t!=='b'&&meet([q],[q.on])<2)drop(q);}}
  else{const h=held,p=h.p;held=null;near=null;
   // 手指比雪球快的時候，放開那一刻直接到手指的位置。
   if(h.far>5){const X=clamp(h.x+h.ox,6,W-6),Y=h.y+h.oy;let hi=1e9;for(const o of h.low)hi=Math.min(hi,gy(X+o.x)-o.y);if(Y<hi-10)shift(h.ps,X-p.x,Y-p.y);}
   if(h.far<=5){if(h.new){if(p.t==='b'){heap(p.x,3);list=list.filter(q=>q!==p);past.pop();}else drop(p);}else{Object.assign(p,h.was);if(p.t==='a'&&tool!=='dress')sel=null;else sel=sel===p?null:p;past.pop();}}
   else if(p.t==='b'&&p.r<11&&h.ps.length===1&&h.new&&!stick(p,list.filter(q=>q!==p))){heap(p.x,3);list=list.filter(q=>q!==p);past.pop();}
   else{p.auto=false;drop(p);if(p.t==='b')on.ball?.(list.filter(q=>q.t==='b').length);sel=p.t==='b'?null:p;}}
  on.change?.();}

 // ── 存檔用：雪黏在一起的算同一個；只有手或帽子碰到的不算
 const groups=()=>{const sets=list.filter(p=>!p.on).map(tree),body=s=>s.filter(p=>p.t!=='a');for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++)if(body(sets[i]).length&&body(sets[j]).length&&meet(body(sets[i]),body(sets[j]))>1){sets[i]=sets[i].concat(sets[j]);sets.splice(j,1);j=i;}return sets;};
 // 正在堆的那一個（最後動到的）用了多少；整片加起來都還很少，就不用細算。
 function room(){
  const use=ps=>{const b=around(ps);return usage(packWork(ps,(b.x0+b.x1)/2,H));},top=u=>Math.max(u.pieces,u.lines);if(!list.length||top(use(list))<.8)return null;
  const a=groups(),p=list.find(q=>q.uid===at),s=p&&a.find(v=>v.includes(p));return s?use(list.filter(q=>s.includes(q))):a.map(use).sort((u,v)=>top(v)-top(u))[0]||null;
 }
 function works(){
  return groups().map(s=>{const ps=list.filter(p=>s.includes(p)),b=around(ps),y=Math.max(...ps.filter(p=>!p.on).map(p=>gy(p.gx??p.x))),size=ps.reduce((n,p)=>n+(p.kg=weigh(p)),0),fresh=ps.reduce((n,p)=>n+(p.old?(p.k0!=null?Math.max(0,p.kg-p.k0):0):p.kg),0);const was={};for(const p of ps)if(p.old)was[p.old]=(was[p.old]||0)+p.kg;const w=packWork(ps,(b.x0+b.x1)/2,y+2);const help=was.auto||0,balls=ps.filter(p=>p.t==='b'),kg=ballKg(balls),gain=balls.reduce((n,p)=>n+(p.old?(p.k0!=null?Math.max(0,p.kg-p.k0):0):p.kg),0);return {ps,w,kg:Math.round(kg),gain:Math.round(gain),size:Math.round(size),fresh:Math.round(fresh),help:Math.round(help),was,n:balls.length,isNew:balls.length?gain>=kg*.5:fresh>=size*.5,id:Object.entries(was).filter(o=>o[1]>0).sort((a,b)=>(a[0]==='auto')-(b[0]==='auto')||b[1]-a[1])[0]?.[0]||''};}).filter(o=>o.size>=1).sort((a,b)=>b.size-a.size);
 }
 function load(raw,old='x',L){resize();const w=cleanWork(raw,L);if(!w)return;const y=gy(W/2)+2,base=list.length,ps=w.p.map(p=>add({...p,x:p.x+W/2,y:p.y+y,items:p.items?.map(i=>({...i})),ink:p.t==='s'&&p.items.some(i=>i.t==='p'),old}));w.p.forEach((p,i)=>{ps[i].on=p.on>=0?ps[p.on]:null;if(p.on<0)stand(ps[i],clamp(ps[i].x,0,W));});ax=W/2;focus=ps[0]||null;at=focus?.uid||'';return base;}
 function auto(w){
  if(full(w.p.length))return;mark();const body=s=>{const q=s.filter(p=>p.t!=='a');return around(q.length?q:s);},b=body(w.p),m=(b.x1-b.x0)/2,roots=list.filter(p=>!p.on).map(p=>body(tree(p))),free=x=>Math.min(x-m-12,W-12-x-m,...roots.map(o=>Math.max(o.x0-(x+m),x-m-o.x1)));const v=play==='build'?view():{x0:0,x1:W},L=Math.max(v.x0,0)+edge/cam.s,R=Math.min(v.x1,W);let x=(L+R)/2,best=-1e9;for(let i=0;i<=40;i++){const c=L+m+12+(R-L-2*m-24)*i/40,f=Math.min(free(c),26)-Math.abs(c-(L+R)/2)*.004;if(f>best){best=f;x=c;}}
  const y=gy(x)+2,n=w.p.filter(p=>p.t==='b').length;let i=0,j=0;const ps=w.p.map(p=>{const s=p.t==='b',k=s?i++:j++;return add({...p,x:x+p.x,y:y+p.y,on:null,old:'auto',...(s?{help:1}:{}),auto:p.t==='a',wait:reduce?0:s?k*.34:n*.34+.32+k*.13,up:reduce||!s?0:260+k*40,lead:s?{x:x+p.x,y:y+p.y+p.r}:null,pop:s||reduce?0:.01});});
  w.p.forEach((p,q)=>{ps[q].on=p.on>=0?ps[p.on]:null;if(p.on<0)stand(ps[q],x);});focus=ps[0];at=ps[0].uid;sel=null;on.change?.();
 }
 const quit=()=>{pan=twin=null;pts.clear();last2=null;for(const o of [held,live,ghost,rub,turn])if(o)up(o.id);};
 // 把存好的叫回來：放在現在看的地方旁邊空的位置，可以接著疊。
 // 雪人被砸過：把雪地上舊的那個換成伺服器上現在的樣子（raw 是 null＝被砸到不見，直接拿掉）。
 // 疊在上面、還沒存的新雪會掉下來；上一步的紀錄一起清掉，免得按上一步又變回完整的。
 // 畫的雪砸不掉：這台裝置上多畫的、擦掉的還沒存到，照樣留著。
 function swap(id,raw){resize();const gone=list.filter(p=>p.old===id);if(!gone.length)return false;const w=raw?cleanWork(raw):null;if(raw&&!w)return false;quit();
  if(w){const sig=p=>packWork([{...p,on:-1}]).p[0][6].map(i=>JSON.stringify(i)),inks=gone.filter(p=>p.t==='s'&&!isMold(p)).map(p=>({p,k:new Set(sig(p))}));for(const p of w.p)if(p.t==='s'&&!isMold(p)){const k=sig(p),best=inks.map(o=>[o,k.filter(i=>o.k.has(i)).length]).sort((a,b)=>b[1]-a[1])[0];if(best?.[1]){inks.splice(inks.indexOf(best[0]),1);p.items=best[0].p.items;}}}
  const s=new Set(gone),b=around(gone),x=clamp((b.x0+b.x1)/2,0,W),left=list.filter(p=>p.on&&s.has(p.on));list=list.filter(p=>!s.has(p));if(s.has(sel))sel=null;if(s.has(focus))focus=null;
  if(w){const c=around(w.p),y=gy(x)+2,ps=w.p.map(p=>add({...p,x:p.x+x-(c.x0+c.x1)/2,y:p.y+y,items:p.items?.map(i=>({...i})),ink:p.t==='s'&&p.items.some(i=>i.t==='p'),old:id}));w.p.forEach((p,i)=>{ps[i].on=p.on>=0?ps[p.on]:null;if(p.on<0)stand(ps[i],clamp(ps[i].x,0,W));});focus=ps[0]||null;}
  for(const p of left)p.on=null;loose(left);past.length=0;puff(x,gy(x)-20,16);on.change?.();return true;}
 // 這幾件存好了（id＝存成哪一個）；上一步裡的也一起記，按上一步不會又變成沒存過。
 function own(uids,id){const u=new Set(uids);for(const s of [list,...past])for(const p of s)if(u.has(p.uid)){p.old=id;delete p.k0;}}
 // 在另一塊雪地讀回來的時候地面高低不一樣：整個一起移，讓它剛好站在雪上。
 function seat(){for(const o of works()){const r=o.ps.filter(p=>!p.on),b=r.filter(p=>p.t==='b'),q=b.length?b:r,d=Math.max(...q.map(p=>gy(p.gx??p.x)))-Math.max(...q.map(p=>p.t==='b'?p.y+p.r*.9:bounds(p).y1-4));if(Math.abs(d)<40)shift(o.ps,0,d);}}
 function recall(raw,old){resize();const w=cleanWork(raw,FIELD);if(!w||full(w.p.length))return false;mark();const b=around(w.p),m=(b.x1-b.x0)/2,v=view(),roots=list.filter(p=>!p.on).map(p=>around(tree(p)));
  const free=x=>Math.min(x-m-12,W-12-x-m,...roots.map(o=>Math.max(o.x0-(x+m),x-m-o.x1)));let x=clamp((v.x0+v.x1)/2,m+12,W-m-12),best=free(x);if(best<0)for(let i=0;i<=80;i++){const c=m+12+(W-2*m-24)*i/80,f=Math.min(free(c),30)-Math.abs(c-x)*.002;if(f>best){best=f;x=c;}}
  const y=gy(x)+2,ps=w.p.map(p=>add({...p,x:p.x+x-(b.x0+b.x1)/2,y:p.y+y,items:p.items?.map(i=>({...i})),ink:p.t==='s'&&p.items.some(i=>i.t==='p'),old}));w.p.forEach((p,i)=>{ps[i].on=p.on>=0?ps[p.on]:null;if(p.on<0)stand(ps[i],clamp(ps[i].x,0,W));});focus=ps[0]||null;at=focus?.uid||'';sel=null;
  if(play==='build'){const q=around(ps),s=clamp(Math.min(1,(VW-24)/(q.x1-q.x0+40),(H-top-16)/(H-q.y0+24)),least(),1);aim({s,x:VW/2-x*s,y:H*(1-s)},true);}puff(x,y-20,16);on.change?.();return true;}
 const api={
  zoom(k){zoomAt(VW/2,(top+H)/2,k,true);},zoomAt,whole,recall,grab(x,y,id){if(play!=='build')return;pts.set(id,[x,y]);pan={id,x,y,c:{...cam}};},
  view:()=>({s:goal2?.s??cam.s,home:Math.abs((goal2||cam).s-1)<.02&&Math.abs((goal2||cam).y)<2,cut,play}),has:old=>!!old&&list.some(p=>p.old===old),
  start:run,stop(){cancelAnimationFrame(raf);clearInterval(timer);timer=0;},down,move,up,bring,dress,
  wake(mode='build'){if(play===mode)return;quit();sel=null;if(!play&&mode==='build'&&list.length){const b=around(list);ax=W/2;if(b.x0<0||b.x1>W){const d=clamp((W-(b.x0+b.x1))/2,-W,W);shift(list,d,0);for(const p of list)if(!p.on)p.gx+=d;}}play=mode;resize();if(mode==='build')cam=home();swell=1.6;cat0.next=Math.min(cat0.next,7);run();on.change?.();on.view?.();},
  rest(){if(!play)return;quit();flakes.length=0;if(list.length){const b=around(list),d=W/2-(b.x0+b.x1)/2;shift(list,d,0);for(const p of list)if(!p.on)p.gx=(p.gx??p.x)+d;}sel=null;play='';cam={s:1,x:0,y:0};goal2=null;swell=2.4;heavy=0;puffs.length=0;run();on.view?.();},
  playing:()=>play,fresh(){past.length=0;on.change?.();},height:x=>snow[col(x)]||0,calm(v){if(calm===!!v)return;calm=!!v;if(!play&&timer)run();},top(v,side=0){top=v;edge=side;},low(v){low=v;},
  guest(w,gone=false){resize();const b=w?workBox(w):gone?GHOST:null;guest=b?{w,b,k:Math.min(1,(w?150:124)/b.h,Math.min(210,W*.56)/b.w)}:null;ga=0;},fight(w){resize();fight.set(w);},refoe(w,t){resize();fight.swap(w,t);},
  tool(v){if(v){tool=v;if(v!=='dress'&&sel?.t==='a'||v==='pen'||v==='erase')sel=null;}return tool;},ink(c,s,m){if(c!==undefined)color=c;if(s!==undefined)size=s;if(m)mold=m;return {color,size,mold};},
  hue(c){if(c!==undefined){hue=c;if(sel?.t==='a'){mark();sel.c=c;}}return hue;},
  undo(){if(!past.length)return false;restore(past.pop());return true;},canUndo:()=>past.length>0,
  clear(){if(list.length)mark();list=[];sel=focus=null;puff(W/2,gy(W/2),14);on.change?.();},blizzard(){heavy=4.5;},auto,load,works,room,swap,molds:id=>list.filter(p=>p.old===id&&isMold(p)).length,mass:id=>list.reduce((n,p)=>n+(p.old===id&&p.t==='b'?p.k0??Math.PI*p.r*p.r/100:0),0),counted(w){for(const o of w)own(o.ps.map(p=>p.uid),o.id);},own,held:()=>!!(busy()||pan||twin),seat,
  // 整片雪地收成一小段文字：還沒存的先記在這台裝置，重新整理或換頁回來還在。
  dump(){resize();if(!W||!list.length)return null;quit();return {w:packWork(list,W/2,gy(W/2)),old:list.map(p=>p.old||0),k0:list.map(p=>p.k0??null),u:list.map(p=>p.uid)};},
  undump(d){const w=cleanWork(d?.w,DRAFT);if(!w||list.length||w.p.length!==d.w.p.length)return false;load(d.w,null,DRAFT);list.forEach((p,i)=>{p.old=typeof d.old?.[i]==='string'?d.old[i].slice(0,40):null;const k=d.k0?.[i];if(p.old&&Number.isFinite(k)&&k>0)p.k0=k;if(p.old==='auto'&&p.t==='b')p.help=1;if(typeof d.u?.[i]==='string'&&d.u.length===list.length)p.uid=d.u[i].slice(0,16);});return true;},
  draft:()=>list.some(p=>!p.old||p.old==='auto'),any:()=>list.some(p=>p.t!=='a'),redraw(){for(const p of list)p.im=null;},
  // 站在底下的那個在畫面哪裡（放名字用）
  stand(){if(!W)return null;if(play==='fight')return fight.spot()&&{...fight.spot(),h:H-fight.spot().top};if(play)return null;if(guest){const b=guest.b;return {x:W/2,w:b.w*guest.k,h:b.h*guest.k+snow[col(W/2)],sink};}if(!list.length)return null;const b=around(list),k=idle();return {x:ax,w:(b.x1-b.x0)*k,h:(gy(ax)-b.y0)*k+snow[col(ax)],sink};},
  grow(){swell=3;for(let i=0;i<snow.length;i++)snow[i]=Math.max(snow[i],goal(i));},peek(){cat0.next=0;cat0.want=0;},pick(p){sel=p;},
  state:()=>({W,H,VW,cam:{...cam},z,play,sel:sel&&{...knobs(sel),t:sel.t,id:sel.id},list:list.map(p=>({t:p.t,id:p.id,x:p.x,y:p.y,r:p.r,a:p.a,k:p.k,up:p.up,on:p.on?list.indexOf(p.on):-1,n:p.items?.length})),cat:{...cat0},fight:fight.state(),depth:Array.from(snow)})
 };

 canvas.addEventListener('wheel',e=>{if(play!=='build')return;e.preventDefault();const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  if(!e.ctrlKey&&e.deltaMode===0&&Math.abs(e.deltaX)>Math.abs(e.deltaY)*.6){aim({...cam,x:cam.x-e.deltaX,y:cam.y-e.deltaY});return;}zoomAt(x,y,Math.exp(-clamp(e.deltaY*(e.deltaMode?33:1),-120,120)*(e.ctrlKey?.012:.0016)));},{passive:false});
 canvas.addEventListener('pointerdown',e=>{if(play!=='build'||e.button!==1&&e.button!==2)return;e.preventDefault();try{canvas.setPointerCapture(e.pointerId);}catch{}const r=canvas.getBoundingClientRect();api.grab(e.clientX-r.left,e.clientY-r.top,e.pointerId);});
 canvas.addEventListener('contextmenu',e=>{if(play==='build')e.preventDefault();});
 return api;
}

// 「看全部」用的遠景和雪地。
export function stripGround(g,x0,w,h,th,depth){const n=Math.ceil(w/C)+2,s=new Float32Array(n);for(let i=0;i<n;i++)s[i]=depth+wave(x0+i*C,3.1)*.62;paintGround(g,s,w,h,th,h-depth-10);return x=>h-s[clamp(Math.round(x/C),0,n-1)];}
// low：遠山壓低一點，上面留多一點空的地方可以畫。
export function scenery(W,H,D,th,low=false){
 const c=document.createElement('canvas');c.width=W*D;c.height=H*D;const g=c.getContext('2d');g.scale(D,D);const s=g.createLinearGradient(0,0,0,H);
 if(th.dark){s.addColorStop(0,mix(th.bg,'#0b0f24',.45));s.addColorStop(.6,mix(mix(th.bg,th.accent,.24),'#2a3566',.4));s.addColorStop(1,mix(mix(th.panel,th.accent,.35),'#6f86c4',.45));}else{s.addColorStop(0,mix('#a9c6ee',th.accent,.18));s.addColorStop(.65,mix('#d6e6fa',th.accent,.1));s.addColorStop(1,mix('#eef5fe',th.accent,.06));}
 g.fillStyle=s;g.fillRect(0,0,W,H);
 if(th.dark){for(let i=0;i<Math.min(70,W/9);i++){g.globalAlpha=.25+seeded(i+7)*.6;g.beginPath();g.arc(seeded(i)*W,seeded(i+90)*H*.62,.5+seeded(i+40)*1.1,0,TAU);g.fillStyle='#fff';g.fill();}g.globalAlpha=1;
  const mx=W-Math.min(86,W*.17),my=H*(low?.4:.2),m=g.createRadialGradient(mx,my,4,mx,my,74);m.addColorStop(0,'rgba(255,246,220,.42)');m.addColorStop(1,'rgba(255,246,220,0)');g.fillStyle=m;g.fillRect(mx-80,my-80,160,160);g.beginPath();g.arc(mx,my,17,0,TAU);g.fillStyle='#fff5dc';g.fill();}
 const tree=(x,y,h,a)=>{g.globalAlpha=a;for(let i=0;i<3;i++){const w=h*(.19+i*.085),t=y-h+i*h*.235,b=t+h*.4;g.beginPath();g.moveTo(x,t);g.lineTo(x+w,b);g.quadraticCurveTo(x,b+h*.05,x-w,b);g.closePath();g.fillStyle=th.dark?mix('#2b4a63',th.bg,.32):mix('#7fa9b6',th.accent,.16);g.fill();g.beginPath();g.moveTo(x,t);g.lineTo(x+w*.6,t+h*.25);g.quadraticCurveTo(x+w*.22,t+h*.19,x,t+h*.27);g.quadraticCurveTo(x-w*.2,t+h*.18,x-w*.6,t+h*.25);g.closePath();g.fillStyle=th.dark?'#c9d8f2':'#ffffff';g.fill();}g.globalAlpha=1;};
 const hill=(y0,amp,sd,col)=>{const y=x=>y0+Math.sin(x*.0062+sd)*amp+Math.sin(x*.0147+sd*2)*amp*.4;g.beginPath();g.moveTo(0,H);for(let x=0;x<W+8;x+=8)g.lineTo(x,y(x));g.lineTo(W+8,H);g.closePath();g.fillStyle=col;g.fill();return y;};
 const a=hill(low?H-118:H*.6,low?16:H*.045,1.2,th.dark?mix('#5b6fa6',th.bg,.42):mix('#d3e2f6',th.accent,.1));for(let i=0,n=Math.max(4,W/110);i<n;i++){const x=(i+.2+seeded(i+3)*.6)*W/n;tree(x,a(x)+4,(low?430:H)*(.09+seeded(i+20)*.07),th.dark?.7:.75);}
 const b=hill(low?H-82:H*.69,low?12:H*.04,3.4,th.dark?mix('#8397cb',th.bg,.3):mix('#e6f0fc',th.accent,.06));for(let i=0,n=Math.max(2,W/260);i<n;i++){const x=(i+.12+seeded(i+31)*.7)*W/n;tree(x,b(x)+6,(low?430:H)*(.17+seeded(i+60)*.08),.95);}return c;
}
