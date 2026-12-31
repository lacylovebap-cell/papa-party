// 作品＝一件一件黏在一起的東西：雪球(b)、配件(a)、畫的雪和壓的形狀(s)。存檔只存位置和代號，不存圖片。
import {TAU,clamp,mix,seeded,ball,PART,drawPart,wear,tipOf} from './snow-man.js?v=12.31-SNOW.21';
export const PAL=['#ffffff','#3f4154','#e5484d','#f58634','#f7c52b','#2f9e6e','#3b82f6','#8b5cf6','#f08bb4','#8a5a3c'];
export const PALNAME=['白雪','黑','紅','橘','黃','綠','藍','紫','粉紅','咖啡'];
export const PEN=[5,12,24],MOLD=[17,25,36];
// LIMIT：一個雪人最多多大（存檔、伺服器也照這個）；FIELD：整片雪地最多放多少，堆很多個也不用清空。
export const LIMIT={pieces:300,items:600,points:6000,words:10,size:38000};
export const FIELD={pieces:900,items:1800,points:18000};
// DRAFT：從這台裝置讀回還沒存的雪地時用，放很寬，超過上限的也不能切掉。TEXT：資料庫存的時候每個逗號、冒號後面會多一格，也有上限。
export const DRAFT={pieces:1500,items:9000,points:90000},TEXT=40000;
const dot=(g,x,y,rx,ry,c)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=c;g.fill();};
const shades=c=>c==='#ffffff'?['#ffffff','#f6faff','#dbe6f8','#b0c4e6']:[mix(c,'#ffffff',.52),mix(c,'#ffffff',.2),c,mix(c,'#16224a',.26)];

// 模型：都站在 y=0 上面，高度大約 2；s 是一半的大小。
const P={__proto__:null,
 heart(g){g.moveTo(0,0);g.bezierCurveTo(-.3,-.42,-1.08,-.78,-1.08,-1.36);g.bezierCurveTo(-1.08,-1.92,-.34,-2.06,0,-1.52);g.bezierCurveTo(.34,-2.06,1.08,-1.92,1.08,-1.36);g.bezierCurveTo(1.08,-.78,.3,-.42,0,0);},
 star(g){for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?.52:1.1;g[i?'lineTo':'moveTo'](Math.cos(a)*r,-1+Math.sin(a)*r);}},
 duck(g){g.moveTo(-1.12,-1.02);g.quadraticCurveTo(-.72,-.98,-.42,-1.04);g.quadraticCurveTo(-.16,-1.1,-.04,-1.22);g.bezierCurveTo(-.2,-1.98,.98,-2.12,.98,-1.38);g.bezierCurveTo(.98,-1.14,.86,-1.02,.8,-.94);g.bezierCurveTo(1.16,-.42,.7,0,.1,0);g.lineTo(-.3,0);g.bezierCurveTo(-.92,0,-1.2,-.46,-1.12,-1.02);},
 cat(g){g.moveTo(-.98,-.86);g.lineTo(-.96,-1.92);g.quadraticCurveTo(-.7,-1.86,-.42,-1.56);g.quadraticCurveTo(0,-1.7,.42,-1.56);g.quadraticCurveTo(.7,-1.86,.96,-1.92);g.lineTo(.98,-.86);g.bezierCurveTo(1.02,-.2,.5,0,0,0);g.bezierCurveTo(-.5,0,-1.02,-.2,-.98,-.86);},
 note(g){g.moveTo(.1,-.42);g.lineTo(.1,-2.02);g.quadraticCurveTo(.5,-1.98,.86,-1.5);g.quadraticCurveTo(1,-1.2,.82,-.94);g.quadraticCurveTo(.74,-1.3,.42,-1.42);g.lineTo(.42,-.42);g.bezierCurveTo(.42,.02,-.72,.16,-.8,-.34);g.bezierCurveTo(-.82,-.72,-.16,-.86,.1,-.66);},
 brick(g){const r=.2;g.moveTo(-.9+r,-1.5);g.arcTo(.9,-1.5,.9,0,r);g.arcTo(.9,0,-.9,0,r);g.arcTo(-.9,0,-.9,-1.5,r);g.arcTo(-.9,-1.5,.9,-1.5,r);}
};
export const SHAPES=[['heart','愛心'],['star','星星'],['duck','小鴨'],['cat','貓貓'],['note','音符'],['brick','方塊']];
export function drawShape(g,k,s,c,dark=true){
 if(!P[k])return;const [a,b,m,d]=shades(c);g.save();g.scale(s,s);g.lineJoin='round';
 const f=g.createRadialGradient(-.36,-1.46,.06,-.02,-.92,1.5);f.addColorStop(0,a);f.addColorStop(.46,b);f.addColorStop(.8,m);f.addColorStop(1,d);
 g.beginPath();P[k](g);g.closePath();if(!dark&&c==='#ffffff'){g.lineWidth=.2;g.strokeStyle='#8fa8d0';g.stroke();}g.lineWidth=.13;g.strokeStyle=m;g.stroke();g.fillStyle=f;g.fill();
 g.save();g.clip();for(let i=0;i<7;i++)dot(g,seeded(i+2)*1.8-.9,-seeded(i+19)*1.9,.03+seeded(i)*.04,.03+seeded(i)*.04,i%2?'rgba(255,255,255,.8)':'rgba(140,165,210,.3)');g.restore();
 const ink=c===PAL[1]?'#ffffff':'#2b2a38';
 if(k==='duck'){dot(g,.52,-1.52,.075,.09,ink);dot(g,.5,-1.55,.025,.03,c===PAL[1]?'#222':'#fff');g.beginPath();g.moveTo(.9,-1.52);g.quadraticCurveTo(1.36,-1.5,1.38,-1.34);g.quadraticCurveTo(1.16,-1.2,.92,-1.26);g.closePath();g.fillStyle='#f59a2c';g.fill();g.lineWidth=.07;g.strokeStyle=mix(m,'#6d86b8',.5);g.lineCap='round';g.beginPath();g.moveTo(-.5,-.66);g.quadraticCurveTo(-.12,-.22,.34,-.6);g.stroke();}
 if(k==='cat'){for(const q of [-1,1]){dot(g,q*.38,-.92,.1,.14,ink);dot(g,q*.38-.03,-.97,.035,.04,c===PAL[1]?'#222':'#fff');dot(g,q*.62,-.62,.15,.09,'rgba(255,150,170,.55)');g.lineWidth=.045;g.lineCap='round';g.strokeStyle=ink;for(const y of [-.66,-.5]){g.beginPath();g.moveTo(q*.72,y);g.lineTo(q*1.16,y+(y<-.6?-.06:.06));g.stroke();}}
  g.beginPath();g.moveTo(-.07,-.7);g.lineTo(.07,-.7);g.lineTo(0,-.6);g.closePath();g.fillStyle='#ef8f9f';g.fill();g.lineWidth=.055;for(const q of [-1,1]){g.beginPath();g.moveTo(0,-.57);g.quadraticCurveTo(q*.1,-.42,q*.22,-.54);g.stroke();}}
 g.restore();
}
// 線條：三層疊出鼓鼓的感覺。同一個顏色連著畫的會融在一起。
const trace=(g,p)=>{g.beginPath();g.moveTo(p[0][0],p[0][1]);if(p.length===1)g.lineTo(p[0][0]+.01,p[0][1]);else if(p.length===2)g.lineTo(p[1][0],p[1][1]);else{for(let i=1;i<p.length-1;i++)g.quadraticCurveTo(p[i][0],p[i][1],(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2);g.lineTo(p.at(-1)[0],p.at(-1)[1]);}g.stroke();};
export function drawStrokes(g,list,c,dark=true){
 const [a,b,m,d]=shades(c);g.save();g.lineCap=g.lineJoin='round';
 const pass=(col,w,o,al=1)=>{g.globalAlpha=al;g.strokeStyle=col;for(const s of list){const W=PEN[s.s];g.save();g.translate(-W*o,-W*o*1.3);g.lineWidth=Math.max(1,W*w);trace(g,s.p);g.restore();}};
 if(!dark&&c==='#ffffff')pass('#8fa8d0',1.14,0);pass(d,1,0);pass(m,.92,.03);pass(b,.7,.08);pass(a,.34,.14,.9);g.restore();
}
export const boxOf=items=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const add=(x,y,r)=>{x0=Math.min(x0,x-r);x1=Math.max(x1,x+r);y0=Math.min(y0,y-r);y1=Math.max(y1,y+r);};
 for(const i of items){if(i.t==='p')for(const q of i.p)add(q[0],q[1],PEN[i.s]/2+1);if(i.t==='s'){const s=MOLD[i.s];add(i.x-s*1.25,i.y-s*2.1,1);add(i.x+s*1.45,i.y+2,1);}}return x1<x0?null:{x:x0,y:y0,w:x1-x0,h:y1-y0};};
// 一組畫好的雪 → 一張小圖（橡皮擦要在自己的圖層裡擦，才不會擦到別的東西）。
export function bake(items,scale=1,dark=true){
 const b=boxOf(items);if(!b)return null;const cv=document.createElement('canvas');cv.width=Math.ceil(b.w*scale)+2;cv.height=Math.ceil(b.h*scale)+2;const g=cv.getContext('2d',{willReadFrequently:true});g.scale(scale,scale);g.translate(-b.x,-b.y);
 for(let i=0;i<items.length;){const it=items[i];if(it.t==='s'){g.save();g.translate(it.x,it.y);drawShape(g,it.k,MOLD[it.s],PAL[it.c],dark);g.restore();i++;continue;}
  let j=i;while(j<items.length&&items[j].t===it.t&&items[j].c===it.c)j++;const run=items.slice(i,j);
  if(it.t==='x'){g.save();g.globalCompositeOperation='destination-out';g.lineCap=g.lineJoin='round';for(const s of run){g.lineWidth=PEN[s.s];trace(g,s.p);}g.restore();}else drawStrokes(g,run,PAL[it.c],dark);i=j;}
 return {cv,x:b.x,y:b.y,w:cv.width/scale,h:cv.height/scale};
}
// ── 一件東西：{t,x,y,…}。a＝轉幾度、k＝放大幾倍、r＝雪球半徑（配件是大小）。
export const touch=p=>{p.im=p.bx=null;};
const image=(p,D,dark)=>{const s=(p.k||1)*D,key=s.toFixed(2)+dark;if(p.im?.key!==key)p.im={key,s,...bake(p.items,s,dark)};return p.im.cv?p.im:null;};
const snowball=(p,D,dark)=>{const key=[p.r.toFixed(1),D.toFixed(2),dark,(p.rot||0).toFixed(2)].join();if(p.im?.key!==key){const n=Math.ceil((p.r+2)*2*D),cv=document.createElement('canvas');cv.width=cv.height=n;const g=cv.getContext('2d');g.scale(D,D);ball(g,n/D/2,n/D/2,p.r,{rot:p.rot||0,seed:p.seed||3,dark});p.im={key,cv,w:n/D};}return p.im;};
export function paint(g,p,{t=9,dark=true,D=2,live=false}={}){
 g.save();g.translate(p.x,p.y);
 if(p.t==='b'){const q=p.sq||0;if(live)ball(g,0,0,p.r,{rot:p.rot||0,seed:p.seed||3,dark,squash:q});else{const m=snowball(p,D,dark);if(q)g.scale(1+q,1-q);g.drawImage(m.cv,-m.w/2,-m.w/2,m.w,m.w);}}
 else{if(p.a)g.rotate(p.a);if(p.pop)g.scale(p.pop,p.pop);
  if(p.t==='a'){if(p.id==='branch'&&Math.cos(p.a)<0)g.scale(1,-1);drawPart(g,p.id,p.r,PAL[p.c],t);}else{const m=image(p,D,dark);if(m){g.scale(p.k,p.k);g.drawImage(m.cv,m.x,m.y,m.w,m.h);}}}
 g.restore();
}
// 自己的框（還沒轉、還沒放大）；四個角轉過去就是在畫面上佔多大。
export const frame=p=>{if(p.t==='a'){const [a,b,c,d]=PART[p.id].box,f=p.id==='branch'&&Math.cos(p.a)<0;return f?[a*p.r,-d*p.r,c*p.r,-b*p.r]:[a*p.r,b*p.r,c*p.r,d*p.r];}const b=p.bx||=boxOf(p.items)||{x:0,y:0,w:0,h:0},k=p.k;return [b.x*k,b.y*k,(b.x+b.w)*k,(b.y+b.h)*k];};
export function bounds(p){if(p.t==='b')return {x0:p.x-p.r,y0:p.y-p.r,x1:p.x+p.r,y1:p.y+p.r};const [a,b,c,d]=frame(p),C=Math.cos(p.a||0),S=Math.sin(p.a||0),q=[[a,b],[c,b],[c,d],[a,d]].map(([x,y])=>[p.x+x*C-y*S,p.y+x*S+y*C]),X=q.map(v=>v[0]),Y=q.map(v=>v[1]);return {x0:Math.min(...X),y0:Math.min(...Y),x1:Math.max(...X),y1:Math.max(...Y)};}
export const around=ps=>ps.reduce((o,p)=>{const b=bounds(p);return {x0:Math.min(o.x0,b.x0),y0:Math.min(o.y0,b.y0),x1:Math.max(o.x1,b.x1),y1:Math.max(o.y1,b.y1)};},{x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});
export const local=(p,X,Y)=>{const C=Math.cos(p.a||0),S=Math.sin(p.a||0),x=X-p.x,y=Y-p.y;return [x*C+y*S,-x*S+y*C];};
// 這一點有沒有碰到它（m＝手指可以差多少）。
export function covers(p,X,Y,m=0,D=2,dark=true){
 if(p.t==='b')return Math.hypot(X-p.x,Y-p.y)<=p.r+m;const [x,y]=local(p,X,Y),[a,b,c,d]=frame(p);if(x<a-m||x>c+m||y<b-m||y>d+m)return false;if(p.t==='a')return true;
 const im=image(p,D,dark);if(!im)return false;const s=D,px=Math.round((x-im.x*p.k)*s),py=Math.round((y-im.y*p.k)*s),r=Math.max(1,Math.round(m*s)),x0=Math.max(0,px-r),y0=Math.max(0,py-r),w=Math.min(im.cv.width,px+r+1)-x0,h=Math.min(im.cv.height,py+r+1)-y0;if(w<=0||h<=0)return false;
 const v=im.cv.getContext('2d').getImageData(x0,y0,w,h).data;for(let i=3;i<v.length;i+=4)if(v[i]>90)return true;return false;
}
// 看得到的雪有多大（配件不算）。滾得越大、畫得越多就越大。
export function weigh(p,D=1){if(p.t==='b')return Math.PI*p.r*p.r/100;if(p.t==='a')return 0;const s=p.k*D,m=bake(p.items,s,true);if(!m)return 0;const v=m.cv.getContext('2d').getImageData(0,0,m.cv.width,m.cv.height).data;let n=0;for(let i=3;i<v.length;i+=4)if(v[i]>90)n++;return n/(D*D)/100;}

// 線條先化簡，再一點一點記「往右幾格、往下幾格」，一個點只要兩個字。
export function simplify(p,e=1.1){if(p.length<3)return p.slice();const a=p[0],b=p.at(-1),L=Math.hypot(b[0]-a[0],b[1]-a[1]);let far=0,at=0;for(let i=1;i<p.length-1;i++){const d=L?Math.abs((b[0]-a[0])*(a[1]-p[i][1])-(a[0]-p[i][0])*(b[1]-a[1]))/L:Math.hypot(p[i][0]-a[0],p[i][1]-a[1]);if(d>far){far=d;at=i;}}return far>e?[...simplify(p.slice(0,at+1),e).slice(0,-1),...simplify(p.slice(at),e)]:[a,b];}
const B='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',num=v=>Math.round(Number(v)||0),deg=a=>num((a||0)*180/Math.PI)%360,rad=d=>num(d)*Math.PI/180;
const squeeze=p=>{let x=num(p[0][0]),y=num(p[0][1]),s='';const h=[x,y];for(const q of p.slice(1)){let dx=num(q[0])-x,dy=num(q[1])-y;while(dx||dy){const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/31)),ax=Math.round(dx/n),ay=Math.round(dy/n);s+=B[ax+32]+B[ay+32];x+=ax;y+=ay;dx-=ax;dy-=ay;}}return [...h,s];};
const unsqueeze=(x,y,s,max)=>{const p=[[x,y]];for(let i=0;i+1<s.length&&p.length<max;i+=2){const a=B.indexOf(s[i])-32,b=B.indexOf(s[i+1])-32;if(a<-31||b<-31)break;x+=a;y+=b;if(Math.abs(x)>900||Math.abs(y)>900)break;p.push([x,y]);}return p;};
// ps 照前後順序；cx、cy 是作品站的地方。雪球第 6 格是 1＝「幫我堆一個」堆的（每被砸 5 下掉一顆）。
export const packWork=(ps,cx=0,cy=0)=>({v:3,p:ps.map(p=>{const on=typeof p.on==='number'?p.on:ps.indexOf(p.on),x=num(p.x-cx),y=num(p.y-cy);return p.t==='b'?['b',on,x,y,num(p.r),...(p.help?[1]:[])]:p.t==='a'?['a',on,x,y,num(p.r),deg(p.a),p.c,p.id]:['s',on,x,y,deg(p.a),num(p.k*100),p.items.map(i=>i.t==='s'?['s',i.c,i.s,num(i.x),num(i.y),i.k]:[i.t,i.c||0,i.s,...squeeze(i.p)])];})});
// 別人存的一律重新檢查過才畫：數量、範圍、代號都要對，誰黏在誰身上不能繞圈圈。
export function cleanWork(w,L=LIMIT){
 if(w?.v!==3||!Array.isArray(w.p))return null;const out=[],from=[];let points=0,items=0;
 w.p.slice(0,L.pieces).forEach((q,n)=>{if(!Array.isArray(q))return;const x=clamp(num(q[2]),-3000,3000),y=clamp(num(q[3]),-2400,60);let p=null;
  if(q[0]==='b')p={t:'b',x,y,r:clamp(num(q[4]),6,90),seed:n+2,...(q[5]===1?{help:1}:{})};
  else if(q[0]==='a'&&PART[q[7]]&&PAL[num(q[6])])p={t:'a',x,y,r:clamp(num(q[4]),6,120),a:rad(q[5]),c:num(q[6]),id:q[7]};
  else if(q[0]==='s'&&Array.isArray(q[6])){const list=[];for(const i of q[6]){if(!Array.isArray(i)||++items>L.items)break;const c=num(i[1]),s=num(i[2]),X=clamp(num(i[3]),-900,900),Y=clamp(num(i[4]),-900,900);if(!PAL[c]||s<0||s>2)continue;
    if(i[0]==='s'&&P[i[5]])list.push({t:'s',c,s,x:X,y:Y,k:i[5]});else if((i[0]==='p'||i[0]==='x')&&typeof i[5]==='string'){const l=unsqueeze(X,Y,i[5],L.points-points);points+=l.length;list.push({t:i[0],c,s,p:l});if(points>=L.points)break;}}
   if(list.some(i=>i.t!=='x'))p={t:'s',x,y,a:rad(q[4]),k:clamp(num(q[5])/100,.3,3),items:list};}
  if(p){p.on=num(q[1]);from[n]=out.length;out.push(p);}});
 for(const p of out)p.on=from[p.on]??-1;for(const p of out){let u=p,n=0;while(u.on>=0&&n++<=out.length)u=out[u.on];if(n>out.length)p.on=-1;}
 return out.some(p=>p.t!=='a')?{v:3,p:out}:null;
}
// 12.29-SNOW.19 這一個用了多少：n＝幾塊；lines＝畫的線用了幾成（幾筆、幾個點、存起來多大，看哪個先滿）。只在自己的裝置上算。
export function usage(raw){
 let items=0,points=0;for(const q of raw.p)if(q[0]==='s')for(const i of q[6]){items++;if(i[0]!=='s')points+=1+String(i[5]||'').length/2;}
 const s=JSON.stringify(raw),size=Math.max(s.length/LIMIT.size,(s.length+(s.match(/[,:]/g)||[]).length)/TEXT);
 return {n:raw.p.length,pieces:raw.p.length/LIMIT.pieces,lines:Math.max(items/LIMIT.items,points/LIMIT.points,size)};
}
export const tooBig=raw=>{const u=usage(raw);return u.pieces>1||u.lines>1;};
// 堆的時候寫在旁邊的字：還很多就不寫；lv 1＝還能放、2＝快滿了、3＝存不下。塊數和線條只寫先滿的那個。
export function roomOf(u){
 if(!u||Math.max(u.pieces,u.lines)<.8)return null;const left=LIMIT.pieces-u.n,pct=Math.floor((1-u.lines)*100);
 if(u.pieces>=u.lines)return left<0?{lv:3,text:'超過 '+-left+' 塊，存不下'}:left<=20?{lv:2,text:left?'快滿了，還能放 '+left+' 塊':'放滿了，再放就存不下'}:{lv:1,text:'還能放 '+left+' 塊'};
 return u.lines>1?{lv:3,text:'畫的線太多，存不下'}:u.lines>=.93?{lv:2,text:'畫的線快滿了，剩 '+pct+'%'}:{lv:1,text:'畫的線還剩 '+pct+'%'};
}
// 存不下的時候：超過多少、要拿掉多少。
export function overOf(raw){const u=usage(raw),n=u.n-LIMIT.pieces;return n>0?'超過 '+n+' 塊，存不下。用「擦掉」點掉 '+n+' 塊，或拖開分成兩個。':u.lines>1?'畫的線多了 '+Math.max(1,Math.ceil((u.lines-1)*100-1e-6))+'%，存不下。用「擦掉」點掉幾塊畫的，或拖開分成兩個。':'';}

// 一般的雪人：幾顆球＋配件 → 一件一件的東西。「幫我堆一個」和以前存的都用這個。
export function stack({b,d={},c=7}){
 const p=[];b.forEach((o,i)=>{const u=p[i-1];p.push({t:'b',on:i-1,x:u?u.x+o.x:0,y:u?u.y-(b[i-1].r+o.r)*.8:-o.r*.9,r:o.r,seed:i+2});});
 const h=p.length-1,m=Math.max(0,h-1),head=p[h],body=p[m],add=(id,n=0,tip=null)=>{const q={t:'a',id,c,on:['hand','arm','body'].includes(PART[id].slot)?m:h,...wear(id,head,body,n,tip)};p.push(q);return q;};
 if(d.hand&&h){add('branch',0);const r=add('branch',1);if(d.hand!=='branch')add(d.hand,0,tipOf(r));}
 for(const s of ['body','neck','face','nose','eyes','hat'])if(d[s]&&(h||s!=='neck'))add(d[s]);return {v:3,p};
}
// 每一個雪人的經過，照時間寫：幾點堆好、幾點被誰砸光（或自己換掉、現在站著）。同一天只寫一次日期；沒有記到的照實寫不知道。
//  x：{v,built,at,by,swap}，v 是 0＝現在站著的；prev＝前一個（被砸光之後再堆的寫「重新堆好」）。玩雪和歷史博物館共用。
const clock=(at,near)=>{const [t,n]=[at,near].map(v=>new Date(v||NaN));if(isNaN(t))return '';const d=q=>q.getMonth()+1+'/'+q.getDate(),z=q=>String(q).padStart(2,'0');return (d(t)===d(n)?'':d(t)+' ')+z(t.getHours())+':'+z(t.getMinutes());};
const when=c=>c?c+' ':'不知道幾點';
export const lifeOf=(x,prev,now='現在站著')=>[when(clock(x.built))+(prev&&!prev.swap?'重新堆好':'堆好'),!x.v?now:when(clock(x.at,x.built))+(x.swap?'自己換掉':x.by?'被'+x.by+'砸光':'被砸光，不知道是誰')];
const boxed=new WeakMap();
export function workBox(w){let r=boxed.get(w);if(!r){const b=around(w.p);r={x:b.x0,y:b.y0,w:b.x1-b.x0,h:Math.max(20,-b.y0)};boxed.set(w,r);}return r;}
// 12.28-SNOW.10 公斤只算自己堆的雪球；壓的形狀、畫的雪不算。sizeOf＝全部的雪有多大，只拿來比是不是同一個雪人，不給人看。
export const ballKg=ps=>ps.reduce((s,p)=>s+(p.t==='b'?Math.PI*p.r*p.r/100:0),0);
// 「幫我堆一個」堆的雪球有幾顆。
export const helped=w=>(w?.p||[]).reduce((n,p)=>n+(p.t==='b'&&p.help?1:0),0);
export const isMold=p=>p.t==='s'&&p.items.some(i=>i.t==='s'),kgOf=w=>Math.round(ballKg(w.p)),sizeOf=w=>Math.round(w.p.reduce((s,p)=>s+weigh(p),0));
// hop：被打到的時候帽子跳一下。
export function drawWork(g,w,{x,y,k=1,t=9,dark=true,D=2,hop=0}={}){const b=workBox(w);g.save();g.translate(x,y);g.scale(k,k);g.translate(-(b.x+b.w/2),0);for(const p of w.p){const up=hop&&p.t==='a'&&PART[p.id].slot==='hat';if(up)g.translate(0,-hop);paint(g,p,{t,dark,D:Math.min(3,Math.max(.5,k*D))});if(up)g.translate(0,hop);}g.restore();return b;}
export const fitWork=(w,maxW,maxH)=>{const b=w?workBox(w):GHOST;return Math.min(maxH/b.h,maxW/b.w);};
// 被砸光的雪人：虛線的輪廓加一個問號，腳邊剩一點碎雪。
export const GHOST={x:-46,y:-146,w:92,h:146};
export function drawGhost(g,{x,y,k=1,dark=true}={}){
 const c=dark?'rgba(236,243,255,.92)':'#4f70ad',up=-Math.PI/2;g.save();g.translate(x,y);g.scale(k,k);g.beginPath();g.arc(0,-46,46,up+.504,up-.504+TAU);g.arc(0,-112,34,Math.PI/2+.713,Math.PI/2-.713+TAU);g.closePath();
 g.fillStyle=dark?'rgba(255,255,255,.12)':'rgba(255,255,255,.62)';g.fill();g.setLineDash([8,7]);g.lineCap='round';g.lineJoin='round';g.lineWidth=3;g.strokeStyle=c;g.stroke();g.setLineDash([]);
 g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.font='800 56px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';g.fillText('？',0,-45);
 for(const [a,b,r] of [[-58,-3,6],[-47,-2,4],[55,-3,7],[66,-1,4]]){g.beginPath();g.arc(a,b,r,0,TAU);g.fillStyle='#f4f8ff';g.fill();g.lineWidth=1;g.strokeStyle='rgba(120,146,196,.6)';g.stroke();}
 g.restore();
}
