// 第一次玩的小教學：三格會動的圖，看完按一下就關，之後不再跳。
import {TAU,clamp,lerp,mix,ball} from './snow-man.js?v=12.31-SNOW.22d';
import {MOLD,PAL,drawShape,drawStrokes,drawWork,paint,stack,cleanWork,packWork} from './snow-work.js?v=12.31-SNOW.22d';
const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);},part=(t,a,b)=>ease((t-a)/(b-a)),W=132,H=92,Y=74;
// 一隻小手：指尖在 (x,y)。最後才畫，不會被雪地蓋住。
let late=[];const finger=(g,...a)=>late.push(a),hand=(g,x,y,down=1)=>{g.save();g.globalAlpha=.25+.75*down;g.translate(x,y+4*(1-down));g.rotate(-.3);g.beginPath();g.moveTo(-3.8,4);g.arc(0,3.8,3.8,Math.PI,0);g.lineTo(3.8,12);g.quadraticCurveTo(9,9.5,9.6,13.5);g.quadraticCurveTo(14.6,11.5,15,16);g.quadraticCurveTo(19.4,15,19,20);g.quadraticCurveTo(18.6,28,14,31);g.lineTo(1,31);g.quadraticCurveTo(-4,27,-9.500,20.5);g.quadraticCurveTo(-11,15.500,-6.500,16.5);g.lineTo(-3.8,19);g.closePath();g.fillStyle='#ffffff';g.fill();g.lineWidth=2.1;g.lineJoin='round';g.strokeStyle='#27406e';g.stroke();g.restore();};
const text=(g,s,x,y,k)=>{g.save();g.translate(x,y);g.scale(k,k);g.font='800 17px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';g.textAlign='center';g.lineJoin='round';g.lineWidth=4.5;g.strokeStyle='#27406e';g.strokeText(s,0,0);g.fillStyle='#fff';g.fillText(s,0,0);g.restore();};
const small=cleanWork(packWork(stack({b:[{r:20,x:0},{r:15,x:1}],d:{face:'smile',nose:'carrot',hat:'beanie',neck:'scarf'},c:2}).p));
// 每一格都是 0～1 走一圈的小動畫。
const SCENES={
 roll(g,t,dark){const p=part(t,.08,.72),x=lerp(24,98,p),r=lerp(5,19,p);ball(g,x,Y-r*.9,r,{rot:p*7,dark});finger(g,x+r*.2,Y-r*1.1,t<.8?1:1-part(t,.8,.9));},
 stick(g,t,dark){ball(g,50,Y-18,20,{dark,seed:4});const a=part(t,.1,.36),b=part(t,.36,.66),on=t>.7,x=lerp(lerp(112,98,a),68,b),y=lerp(lerp(Y-12,22,a),35,b),s=on&&t<.8?Math.sin((t-.7)*62)*.09:0;ball(g,on?67:x,on?37:y,14,{dark,seed:9,squash:s});if(on&&t<.82)for(let i=0;i<6;i++){const q=-2.6+i*.42,d=8+(t-.7)*130;g.globalAlpha=clamp((.82-t)*9,0,1);g.beginPath();g.arc(60+Math.cos(q)*d,46+Math.sin(q)*d*.6,1.7,0,TAU);g.fillStyle='#fff';g.fill();g.globalAlpha=1;}if(!on)finger(g,x+3,y-1);},
 dress(g,t,dark){ball(g,42,Y-15,17,{dark,seed:4});ball(g,43,Y-40,13,{dark,seed:7});paint(g,{t:'a',id:'smile',x:43,y:Y-39,r:13,a:0,c:2},{dark});const p=part(t,.06,.34);paint(g,{t:'a',id:'beanie',x:lerp(20,43,p),y:lerp(2,Y-50,p),r:13,a:lerp(-.7,0,p),c:2},{dark});
  const q=part(t,.36,.56);if(t>.36){g.save();g.translate(103,lerp(16,Y+1,q*q));drawShape(g,'heart',15,PAL[8],dark);g.restore();}
  const l=part(t,.6,.92);if(l>0){const n=Math.max(1,Math.round(l*18)),pts=Array.from({length:n},(_,i)=>[70+i*1.75,Y-46+Math.sin(i/17*TAU)*9]);drawStrokes(g,[{s:0,p:pts}],PAL[6],dark);if(l<1)finger(g,pts.at(-1)[0]+4,pts.at(-1)[1]+3);}},
 grab(g,t,dark){const p=part(t,.1,.5),q=part(t,.56,.78),x=lerp(28,82,p),r=lerp(5,12,p),y=lerp(Y-r*.8,34,q);ball(g,x,y,r,{rot:p*6,dark});finger(g,x+3,y-3,t<.9?1:.2);},
 hurl(g,t,dark){const f=clamp((t-.16)/.3,0,1),hit=t>.46,sh=hit?Math.exp(-(t-.46)*9)*Math.sin((t-.46)*58)*.16:0;g.save();g.translate(100,Y+2);g.rotate(sh);drawWork(g,small,{x:0,y:0,k:.82,t:hit&&t<.62?0:1.2,dark,hop:hit&&t<.62?Math.sin((t-.46)/.16*Math.PI)*9:0});g.restore();
  if(!hit){const x=lerp(22,88,f),y=Y-14-Math.sin(f*Math.PI)*30-f*14;if(t>.16)for(let i=1;i<5;i++){const u=Math.max(0,f-i*.05);g.globalAlpha=.22;g.beginPath();g.arc(lerp(22,88,u),Y-14-Math.sin(u*Math.PI)*30-u*14,8-i,0,TAU);g.fillStyle='#fff';g.fill();}g.globalAlpha=1;ball(g,x,y,10,{rot:f*8,dark});if(t<.22)finger(g,x+3,y-2,1-part(t,.16,.22));}
  else{const u=(t-.46)/.3;if(u<1)for(let i=0;i<9;i++){const q=Math.PI*(.62+i*.12),d=6+u*26;g.globalAlpha=1-u;g.beginPath();g.arc(86+Math.cos(q)*d,Y-28+Math.sin(q)*d,2.4,0,TAU);g.fillStyle='#fff';g.fill();}g.globalAlpha=clamp((.94-t)*8,0,1);text(g,'啪！',60,Y-44-(t-.46)*16,1.1);g.globalAlpha=1;}}
};
export const GUIDE={
 build:{title:'雪怎麼玩',go:'開始玩',steps:[['roll','左右拖，\n雪球越滾越大'],['stick','拖過去就黏住，\n歪的也可以'],['dress','戴帽子、壓形狀、\n自己畫都可以']]},
 fight:{title:'打雪仗',go:'開始砸',steps:[['grab','拿一顆雪球，\n在雪上滾大一點'],['hurl','往雪人一甩！\n越大顆越痛，\n滿 500 下掉一塊']]}
};
// box：放三格圖的地方。回傳停止動畫的函式。
export function playGuide(box,kind,theme,reduce=false){
 const D=Math.min(2,window.devicePixelRatio||1),rows=GUIDE[kind].steps.map(([id,words])=>{const li=document.createElement('li'),cv=document.createElement('canvas'),p=document.createElement('span');cv.width=W*D;cv.height=H*D;p.textContent=words;li.append(cv,p);return {li,g:cv.getContext('2d'),id};});box.replaceChildren(...rows.map(r=>r.li));
 const th=theme(),t0=performance.now();let raf=0;const back=g=>{const f=g.createLinearGradient(0,0,0,H);f.addColorStop(0,th.dark?mix('#141a3c',th.accent,.14):mix('#a9c6ee',th.accent,.18));f.addColorStop(1,th.dark?mix('#4a5c96',th.accent,.18):mix('#dbe8fa',th.accent,.1));g.fillStyle=f;g.fillRect(0,0,W,H);};
 const ground=g=>{g.beginPath();g.moveTo(0,Y+1);g.quadraticCurveTo(W*.3,Y-3,W*.6,Y);g.quadraticCurveTo(W*.85,Y+3,W,Y-1);g.lineTo(W,H);g.lineTo(0,H);g.closePath();const f=g.createLinearGradient(0,Y,0,H);f.addColorStop(0,'#fff');f.addColorStop(1,mix('#c9d7f0',th.accent,.14));g.fillStyle=f;g.fill();};
 const frame=now=>{rows.forEach((r,i)=>{const g=r.g,t=reduce?.6:((now-t0)/2600+i*.07)%1;g.setTransform(D,0,0,D,0,0);g.globalAlpha=1;back(g);late=[];SCENES[r.id](g,t,th.dark);g.globalAlpha=1;ground(g);for(const a of late)hand(g,...a);});if(!reduce)raf=requestAnimationFrame(frame);};raf=requestAnimationFrame(frame);return ()=>cancelAnimationFrame(raf);
}
