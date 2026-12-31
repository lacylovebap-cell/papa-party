// 打雪仗：拿旁邊的雪球（或自己在雪上滾一顆），往雪人甩過去。每一下只會晃一晃、眨眨眼；被砸滿 500 下才會掉一塊雪（只剩一顆就變小）（伺服器算）。雪球滾越大越痛：看 POWER（怕怕 12/28）。
import {TAU,clamp,lerp,seeded,ball,PART} from './snow-man.js?v=12.31-SNOW.22d';
import {covers,drawWork,workBox} from './snow-work.js?v=12.31-SNOW.22d';
const G=1500;
// 多大顆算幾下：[半徑, 幾下, 名字]。旁邊現成的（14、16）和剛挖起來的都是小顆，在雪上滾才會變大顆。
export const POWER=[[38,5,'超大顆'],[28,3,'大顆'],[20,2,'中顆'],[0,1,'小顆']],BIGGEST=42;
export const power=r=>POWER.find(q=>r>=q[0])||POWER.at(-1);
// 滾 go 遠會變多大：越大顆長得越慢，而且每秒最多長 24，手再快也要滾一下（大概 1 秒）。
export const roll=(r,go,dt)=>Math.min(BIGGEST,r+Math.min(go*.7/r,dt*24));
const base=i=>14+i%2*2;
// 雪球打在身上留下的一坨雪，過幾秒就掉光。
function splat(g,m){
 const a=clamp(m.l/1.2,0,1);g.save();g.translate(m.x,m.y);g.globalAlpha=a;const n=9,edge=(k,c)=>{g.beginPath();for(let i=0;i<n;i++){const q=i/n*TAU+m.s,r=m.r*(.62+seeded(m.s*9+i)*.75)*k;g.moveTo(Math.cos(q)*r*.6+r*.4,Math.sin(q)*r*.6);g.arc(Math.cos(q)*r*.6,Math.sin(q)*r*.6,r*.42,0,TAU);}g.moveTo(m.r*.7*k,0);g.arc(0,0,m.r*.7*k,0,TAU);g.fillStyle=c;g.fill();};
 edge(1.12,'#9db6de');edge(1,'#ffffff');g.beginPath();g.arc(m.r*.12,m.r*.16,m.r*.42,0,TAU);g.fillStyle='rgba(170,192,230,.45)';g.fill();g.beginPath();g.arc(-m.r*.08,-m.r*.08,m.r*.4,0,TAU);g.fillStyle='#ffffff';g.fill();g.restore();
}
export function createFight({size,gy,dig,heap,puff,theme,sound,reduce,on}){
 let w=null,k=1,X=0,fly=[],marks=[],words=[],shake=0,side=1,sh=0,blink=0,hop=0,jump=16,held=null,rest=[],n=0;
 const place=()=>{const {W,H}=size();if(!w)return;const b=workBox(w);k=Math.min(1.35,(H*.44)/b.h,Math.min(300,W*.46)/b.w);X=W<700?W-Math.max(b.w*k/2+16,W*.29):W*.62;},spots=()=>{const {W}=size();return W<700?[.08,.2,.33].map(v=>W*v):[.3,.35,.4].map(v=>W*v);};
 const fill=()=>{rest=spots().map((x,i)=>({x,r:0,R:base(i),s:i*.12,seed:i+3}));};
 const inside=(x,y,m)=>{const b=workBox(w),lx=(x-X)/k+b.x+b.w/2,ly=(y-gy(X)-4)/k;if(lx<b.x-m||lx>b.x+b.w+m||ly<b.y-m)return null;for(let i=w.p.length;i--;)if(covers(w.p[i],lx,ly,m/k*.6))return [lx,ly];return null;};
 function hit(f,at){
  const p=power(f.r)[1],big=POWER.length-1-POWER.findIndex(q=>q[1]===p);
  n++;marks.push({x:at[0],y:at[1],r:f.r*1.15/k,l:7,s:n%17+1});if(marks.length>9)marks.shift();puff(f.x,f.y,Math.round(14+f.r),1.5+big*.25);side=f.vx<0?-1:1;shake=Math.min(1.9,.55+f.r/30);sh=0;blink=.5+big*.12;hop=.42;jump=16+big*7;sound('smack',big);
  words.push({x:f.x+(Math.random()*24-12),y:f.y-14,l:.95+big*.12,big,t:big?['','碰！','轟！','爆擊！'][big]+p+' 下':['啪！','中！','砸到了！'][n%3]});on.hit?.(p);
 }
 // 甩得有點歪也幫忙修一下，不然手機上很難丟中。
 function aim(f){const b=workBox(w),dx=X-f.x;if(Math.abs(f.vx)<140||Math.sign(dx)!==Math.sign(f.vx))return;const T=dx/f.vx,y1=gy(X)-b.h*k*.88,y2=gy(X)-b.h*k*.22,y=f.y+f.vy*T+.5*G*T*T;if(T>1.5)return;const to=clamp(y,y1,y2),d=(to-y)/T,max=Math.hypot(f.vx,f.vy)*.55+160;f.vy+=clamp(d,-max,max);}
 return {
  set(v){w=v;fly=[];marks=[];words=[];held=null;n=0;place();fill();},
  // 掉了一塊：只換雪人的樣子，手上正在滾的、飛到一半的都留著。
  swap(v,t){const y=gy(X)-workBox(w).h*k;w=v;marks=marks.filter(m=>w.p.some(q=>covers(q,m.x,m.y,4)));place();puff(X,y,16,1.6);if(t)words.push({x:X,y:Math.max(60,y-80),l:1.3,big:.4,t});},
  place(){place();rest.forEach((r,i)=>{r.x=spots()[i]??r.x;});},
  spot:()=>w?{x:X,w:workBox(w).w*k,top:gy(X)-workBox(w).h*k}:null,target:()=>w,
  down(x,y,id){if(held||!w)return;let i=-1;rest.forEach((r,j)=>{if(r.r>6&&Math.hypot(x-r.x,y-(gy(r.x)-r.r*.8))<r.r+16&&(i<0||Math.abs(x-r.x)<Math.abs(x-rest[i].x)))i=j;});
   const r=i<0?null:rest[i];if(r){held={id,x,y,bx:r.x,by:gy(r.x)-r.r*.8,r:r.r,rot:0,seed:r.seed};r.r=0;r.R=base(i);r.s=.7;r.seed=Math.random()*90|0;sound('roll');}
   else if(y>gy(x)-20){held={id,x,y,bx:x,by:gy(x)-6,r:8,rot:0,seed:Math.random()*90|0};puff(x,y,5,.7);sound('roll');}
   else if(inside(x,y,4)){shake=.28;sh=0;side=x<X?1:-1;blink=.25;return;}else return;held.lv=power(held.r)[1];held.pop=0;held.log=[[x,y,performance.now()]];},
  move(x,y,id){if(!held||held.id!==id)return;held.x=x;held.y=y;held.log.push([x,y,performance.now()]);if(held.log.length>24)held.log.shift();},
  up(id){if(!held||held.id!==id)return;const h=held,now=performance.now();held=null;const l=h.log.filter(q=>now-q[2]<110),a=l[0],b=l.at(-1);let vx=0,vy=0;if(l.length>1&&b[2]-a[2]>4){const s=1000/(b[2]-a[2]);vx=(b[0]-a[0])*s;vy=(b[1]-a[1])*s;}
   const v=Math.hypot(vx,vy),c=v?clamp(v*1.15,0,2300)/v:0,f={x:h.bx,y:h.by,vx:vx*c,vy:vy*c,r:h.r,rot:h.rot,seed:h.seed,tail:[]};if(v<220){f.vx=f.vy=0;f.soft=true;}else{aim(f);sound('throw');on.throw?.();}fly.push(f);},
  step(dt){
   const {W}=size();for(const r of rest){if(r.s>0){r.s-=dt;continue;}r.r=lerp(r.r,r.R,Math.min(1,dt*7));}
   if(held){const h=held,x0=h.bx;h.bx=lerp(h.bx,h.x,Math.min(1,dt*26));let y=lerp(h.by,h.y,Math.min(1,dt*26));const g0=gy(h.bx)-h.r*.8;if(y>g0){y=g0;const go=Math.abs(h.bx-x0);h.rot+=(h.bx-x0)/h.r;if(go>.05){h.r=roll(h.r,go,dt);dig(h.bx,h.r,go*.03);h.go=(h.go||0)+go;if(h.go>24){h.go=0;sound('roll');}}}h.by=y;h.pop=Math.max(0,h.pop-dt);const lv=power(h.r)[1];if(lv>h.lv){h.lv=lv;h.pop=.3;sound('grow',lv);}}
   for(let i=fly.length;i--;){const f=fly[i];let done=false;const steps=Math.max(1,Math.ceil(Math.hypot(f.vx,f.vy)*dt/8));f.tail.push([f.x,f.y]);if(f.tail.length>7)f.tail.shift();
    for(let s=0;s<steps&&!done;s++){const q=dt/steps;f.vy+=G*q;f.x+=f.vx*q;f.y+=f.vy*q;f.rot+=f.vx*q/f.r;const at=!f.soft&&inside(f.x,f.y,f.r);if(at){hit(f,at);done=true;}else if(f.y>gy(f.x)-f.r*.7){done=true;if(f.soft&&f.r>9){puff(f.x,f.y+f.r*.6,5,.6);const r=rest.find(o=>o.r<1);if(r){Object.assign(r,{x:clamp(f.x,16,W-16),r:f.r,R:f.r,s:0,seed:f.seed});}}else{puff(f.x,f.y,14,1.2);heap(f.x,f.r*.35);sound('drop');}}}
    if(done||f.x<-80||f.x>W+80)fly.splice(i,1);}
   sh+=dt;shake*=Math.pow(.02,dt);blink=Math.max(0,blink-dt);hop=Math.max(0,hop-dt);for(const l of [marks,words])for(let i=l.length;i--;){l[i].l-=dt;if(l[i].l<=0)l.splice(i,1);}for(const p of words)p.y-=46*dt;
  },
  back(g,t,D){if(!w)return;const b=workBox(w);g.save();g.translate(X,gy(X)+4);if(!reduce)g.rotate(side*shake*.15*Math.sin(sh*24));drawWork(g,w,{x:0,y:0,k,t:blink?0:t+1,dark:theme().dark,D,hop:reduce?0:Math.sin(hop/.42*Math.PI)*jump/k});g.scale(k,k);g.translate(-(b.x+b.w/2),0);for(const m of marks)splat(g,m);g.restore();},
  front(g){const dark=theme().dark;for(const r of rest)if(r.r>1)ball(g,r.x,gy(r.x)-r.r*.8,r.r,{seed:r.seed,dark});
   for(const f of fly){f.tail.forEach(([x,y],i)=>{g.globalAlpha=(i+1)/f.tail.length*.28;g.beginPath();g.arc(x,y,f.r*(.4+i/f.tail.length*.5),0,TAU);g.fillStyle='#ffffff';g.fill();});g.globalAlpha=1;ball(g,f.x,f.y,f.r,{rot:f.rot,seed:f.seed,dark});}
   if(held)ball(g,held.bx,held.by,held.r,{rot:held.rot,seed:held.seed,dark});
   g.textAlign='center';g.lineJoin='round';const say=(t,x,y,px,s,c='#ffffff')=>{g.save();g.font='800 '+px+'px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';const half=g.measureText(t).width*s/2+8,{W}=size();g.translate(clamp(x,half,Math.max(half,W-half)),y);g.scale(s,s);g.lineWidth=px/4;g.strokeStyle='#27406e';g.strokeText(t,0,0);g.fillStyle=c;g.fillText(t,0,0);g.restore();};
   // 拿在手上滾大了就寫是幾下，還沒丟就知道比較痛。
   if(held&&held.lv>1){const q=power(held.r);say(q[2]+'，'+q[1]+' 下',held.bx,held.by-held.r-13,17,reduce?1:1+Math.sin(held.pop/.3*Math.PI)*.35,held.lv>=5?'#ffe08a':'#ffffff');}
   for(const p of words){g.globalAlpha=clamp(p.l*2.4,0,1);say(p.t,p.x,p.y,24+(p.big||0)*4,1+Math.max(0,p.l-.75)*1.6*(p.big?.6:1),p.big>2?'#ffe08a':'#ffffff');}g.globalAlpha=1;},
  busy:()=>!!held,state:()=>({X,k,n,rest:rest.map(r=>[r.x,r.r]),fly:fly.length,held:held&&{x:held.bx,y:held.by,r:held.r,lv:held.lv},top:w?gy(X)-workBox(w).h*k:0})
 };
}
