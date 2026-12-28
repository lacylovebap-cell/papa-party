// 雪球和配件的樣子。每一樣都是單獨一件，想放哪裡、轉幾度、多大都可以。
export const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const rgb=h=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255];};
export const mix=(a,b,t)=>{const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');};
export const seeded=n=>{const s=Math.sin(n*127.1+11.7)*43758.5453;return s-Math.floor(s);};

// 配件：at＝戴在雪球上時，離球心多高（用球的半徑當單位）；box＝自己佔多大，點得到的範圍就是它。
const P=(id,slot,name,at,...box)=>({id,slot,name,at,box});
export const PARTS=[
 P('smile','face','笑臉',.1,-.74,-.36,.74,.42),P('wink','face','瞇眼笑',.1,-.74,-.36,.74,.5),P('cat','face','貓貓臉',.1,-.88,-.38,.88,.34),
 P('carrot','nose','紅蘿蔔',.07,-.12,-.12,.68,.16),P('shades','eyes','墨鏡',-.08,-.68,-.24,.68,.26),P('beard','lip','鬍子',.34,-.46,-.12,.46,.2),
 P('beanie','hat','毛帽',-.8,-.96,-.9,.96,.5),P('ears','hat','阿碧耳朵',-.8,-1,-.74,1,.4),P('phones','hat','耳機',0,-1.22,-1.16,1.22,.34),P('top','hat','高帽',-.8,-1.05,-1.02,1.05,.36),P('santa','hat','聖誕帽',-.8,-1,-.86,1.34,.5),P('crown','hat','皇冠',-.8,-.92,-.84,.92,.3),
 P('scarf','neck','圍巾',.82,-1.12,-.22,1.12,1.26),P('bell','neck','鈴鐺',.82,-1.04,-.16,1.04,.6),P('bow','neck','蝴蝶結',.82,-.74,-.2,.74,.5),
 P('branch','arm','樹枝手',0,-.1,-.42,1,.16),P('mic','hand','麥克風',0,-.26,-.98,.26,.24),P('stick','hand','螢光棒',0,-.16,-1.16,.16,.26),P('cane','hand','拐杖糖',0,-.16,-1.12,.56,.28),
 P('buttons','body','鈕扣',0,-.1,-.44,.1,.4)];
export const PART=Object.assign(Object.create(null),Object.fromEntries(PARTS.map(p=>[p.id,p])));

export function ball(g,x,y,r,{rot=0,seed=1,dark=true,squash=0}={}){
 g.save();g.translate(x,y);g.scale(1+squash,1-squash);
 const a=g.createRadialGradient(-r*.38,-r*.44,r*.08,0,0,r*1.04);
 a.addColorStop(0,'#ffffff');a.addColorStop(.5,'#f5f9ff');a.addColorStop(.8,'#dbe6f8');a.addColorStop(1,'#b3c6e6');
 g.beginPath();g.arc(0,0,r,0,TAU);g.fillStyle=a;g.fill();
 if(!dark){g.lineWidth=Math.max(1,r*.03);g.strokeStyle='rgba(88,116,168,.38)';g.stroke();}
 // 雪的顆粒：跟著滾動轉。
 g.beginPath();g.arc(0,0,r*.97,0,TAU);g.clip();
 for(let i=0;i<11;i++){const t=seeded(seed*7+i)*TAU+rot,q=Math.sqrt(seeded(seed*13+i))*r*.86,s=r*(.035+seeded(seed*3+i)*.05);
  g.beginPath();g.arc(Math.cos(t)*q,Math.sin(t)*q,s,0,TAU);g.fillStyle=i%3?'rgba(160,183,222,.28)':'rgba(255,255,255,.85)';g.fill();}
 g.restore();
}
const dot=(g,x,y,rx,ry,c)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=c;g.fill();};
const line=(g,w,c,pts)=>{g.lineWidth=w;g.strokeStyle=c;g.lineCap='round';g.lineJoin='round';g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();};
const curve=(g,w,c,a,b,d)=>{g.lineWidth=w;g.strokeStyle=c;g.lineCap='round';g.beginPath();g.moveTo(...a);g.quadraticCurveTo(...b,...d);g.stroke();};
const box=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();};
const INK='#2b2a38';

function face(g,R,id,nose,t){
 const shut=(t%4.6)<.13;
 g.globalAlpha=.55;dot(g,-R*.56,R*.2,R*.17,R*.11,'#ffb3c4');dot(g,R*.56,R*.2,R*.17,R*.11,'#ffb3c4');g.globalAlpha=1;
 if(id==='wink')for(const s of [-1,1])curve(g,R*.085,INK,[s*R*.48,-R*.02],[s*R*.32,-R*.28],[s*R*.16,-R*.02]);
 else for(const s of [-1,1]){const w=id==='cat'?.13:.105,hh=id==='cat'?.17:.14;
  if(shut){line(g,R*.07,INK,[[s*R*.32-R*.11,-R*.08],[s*R*.32+R*.11,-R*.08]]);continue;}
  dot(g,s*R*.32,-R*.09,R*w,R*hh,INK);dot(g,s*R*.32-R*.035,-R*.145,R*.04,R*.045,'#fff');dot(g,s*R*.32+R*.04,-R*.04,R*.02,R*.022,'#ffffffaa');}
 if(id==='cat'){
  if(!nose){g.beginPath();g.moveTo(-R*.07,R*.12);g.lineTo(R*.07,R*.12);g.lineTo(0,R*.2);g.closePath();g.fillStyle='#ef8f9f';g.fill();}
  curve(g,R*.05,INK,[0,R*.24],[-R*.1,R*.38],[-R*.2,R*.25]);curve(g,R*.05,INK,[0,R*.24],[R*.1,R*.38],[R*.2,R*.25]);
  for(const s of [-1,1]){line(g,R*.03,'#6b6a7c',[[s*R*.5,R*.16],[s*R*.86,R*.08]]);line(g,R*.03,'#6b6a7c',[[s*R*.5,R*.25],[s*R*.86,R*.29]]);}
 }else if(id==='wink'){g.beginPath();g.moveTo(-R*.2,R*.3);g.quadraticCurveTo(0,R*.66,R*.2,R*.3);g.closePath();g.fillStyle='#8c3b4a';g.fill();dot(g,0,R*.46,R*.09,R*.05,'#f28b9b');}
 else for(let i=0;i<5;i++){const a=.62+i*.48;dot(g,Math.cos(Math.PI-a)*R*.34*(i===2?.2:1)*1,R*.2+Math.sin(a)*R*.24,R*.042,R*.042,INK);}
}
function carrot(g,R){
 const c=g.createLinearGradient(0,-R*.05,0,R*.2);c.addColorStop(0,'#ff9d4d');c.addColorStop(1,'#ee6a1c');
 g.beginPath();g.moveTo(-R*.05,R*-.03);g.quadraticCurveTo(R*.3,-R*.02,R*.66,R*.17);g.quadraticCurveTo(R*.26,R*.24,-R*.03,R*.17);g.quadraticCurveTo(-R*.13,R*.07,-R*.05,-R*.03);g.fillStyle=c;g.fill();
 line(g,R*.022,'#c9520f',[[R*.12,-R*.005],[R*.13,R*.06]]);line(g,R*.022,'#c9520f',[[R*.27,R*.17],[R*.28,R*.11]]);
}
function hat(g,R,id,c){
 const deep=mix(c,'#000000',.24),pale=mix(c,'#ffffff',.34);
 if(id==='beanie'){
  g.beginPath();g.moveTo(-R*.86,-R*.42);g.bezierCurveTo(-R*.92,-R*1.22,-R*.4,-R*1.42,0,-R*1.42);g.bezierCurveTo(R*.4,-R*1.42,R*.92,-R*1.22,R*.86,-R*.42);g.closePath();g.fillStyle=c;g.fill();
  g.save();g.clip();for(let i=-3;i<=3;i++)curve(g,R*.045,deep,[i*R*.27,-R*.4],[i*R*.25,-R*1.05],[i*R*.06,-R*1.42]);g.restore();
  box(g,-R*.96,-R*.66,R*1.92,R*.36,R*.16);g.fillStyle=pale;g.fill();g.save();g.clip();for(let i=-6;i<=6;i++)line(g,R*.035,mix(pale,'#000000',.13),[[i*R*.155,-R*.66],[i*R*.155,-R*.3]]);g.restore();
  for(let i=0;i<9;i++){const a=i/9*TAU;dot(g,Math.cos(a)*R*.15,-R*1.5+Math.sin(a)*R*.14,R*.15,R*.15,i%2?'#ffffff':'#e8eefa');}dot(g,0,-R*1.5,R*.17,R*.17,'#fff');
 }else if(id==='top'){
  g.save();g.rotate(-.08);const f=g.createLinearGradient(-R*.6,0,R*.6,0);f.addColorStop(0,'#24222f');f.addColorStop(.35,'#4b4860');f.addColorStop(1,'#1d1b27');
  g.beginPath();g.moveTo(-R*.56,-R*.66);g.lineTo(-R*.64,-R*1.66);g.quadraticCurveTo(0,-R*1.8,R*.64,-R*1.66);g.lineTo(R*.56,-R*.66);g.closePath();g.fillStyle=f;g.fill();
  g.beginPath();g.moveTo(-R*.575,-R*.7);g.lineTo(-R*.6,-R*.96);g.quadraticCurveTo(0,-R*1.05,R*.6,-R*.96);g.lineTo(R*.575,-R*.7);g.closePath();g.fillStyle=c;g.fill();
  dot(g,0,-R*.64,R*1.02,R*.17,'#2a2836');dot(g,0,-R*.68,R*.9,R*.1,'#3d3a4e');g.restore();
 }else if(id==='santa'){
  const f=g.createLinearGradient(-R*.8,0,R,0);f.addColorStop(0,c);f.addColorStop(1,deep);
  g.beginPath();g.moveTo(-R*.86,-R*.46);g.bezierCurveTo(-R*.7,-R*1.3,-R*.1,-R*1.75,R*.4,-R*1.5);g.bezierCurveTo(R*.86,-R*1.36,R*1.12,-R*1.02,R*1.13,-R*.74);g.bezierCurveTo(R*.95,-R*.98,R*.76,-R*1.02,R*.62,-R*.98);g.bezierCurveTo(R*.78,-R*.8,R*.86,-R*.64,R*.86,-R*.46);g.closePath();g.fillStyle=f;g.fill();
  curve(g,R*.04,mix(c,'#000000',.35),[R*.62,-R*.98],[R*.4,-R*1.12],[R*.2,-R*1.1]);
  for(let i=0;i<9;i++)dot(g,-R*.82+i*R*.205,-R*.46+(i%2?R*.03:-R*.02),R*.17,R*.16,i%2?'#eef3fc':'#ffffff');dot(g,R*1.14,-R*.66,R*.18,R*.18,'#ffffff');
 }else if(id==='ears'){
  for(const s of [-1,1]){g.save();g.scale(s,1);
   g.beginPath();g.moveTo(R*.2,-R*.93);g.quadraticCurveTo(R*.5,-R*1.42,R*.86,-R*1.52);g.quadraticCurveTo(R*1.02,-R*1.06,R*.93,-R*.42);g.closePath();const f=g.createLinearGradient(0,-R*1.5,0,-R*.5);f.addColorStop(0,'#6f5540');f.addColorStop(1,'#a98867');g.fillStyle=f;g.fill();
   g.beginPath();g.moveTo(R*.42,-R*.9);g.quadraticCurveTo(R*.6,-R*1.2,R*.8,-R*1.3);g.quadraticCurveTo(R*.88,-R*1,R*.82,-R*.62);g.closePath();g.fillStyle='#eab0a6';g.fill();
   line(g,R*.03,'#fff3e6',[[R*.5,-R*.86],[R*.64,-R*1.06]]);line(g,R*.03,'#fff3e6',[[R*.62,-R*.78],[R*.73,-R*.98]]);g.restore();}
  for(const x of [-.16,0,.16])line(g,R*.07,'#a98867',[[x*R,-R*.97],[x*R*.8,-R*.7]]);
 }else if(id==='phones'){
  g.lineWidth=R*.15;g.strokeStyle=deep;g.lineCap='round';g.beginPath();g.arc(0,-R*.02,R*1.06,Math.PI*1.06,Math.PI*1.94);g.stroke();
  g.lineWidth=R*.06;g.strokeStyle=pale;g.beginPath();g.arc(0,-R*.02,R*1.09,Math.PI*1.16,Math.PI*1.84);g.stroke();
  for(const s of [-1,1]){g.save();g.scale(s,1);box(g,R*.82,-R*.38,R*.2,R*.62,R*.1);g.fillStyle='#2c2b39';g.fill();box(g,R*.96,-R*.42,R*.26,R*.7,R*.13);g.fillStyle=c;g.fill();box(g,R*1.02,-R*.32,R*.07,R*.5,R*.03);g.fillStyle=pale;g.fill();g.restore();}
 }else if(id==='crown'){
  const f=g.createLinearGradient(0,-R*1.5,0,-R*.6);f.addColorStop(0,'#ffe08a');f.addColorStop(1,'#e8a41c');
  g.beginPath();g.moveTo(-R*.66,-R*.64);g.lineTo(-R*.82,-R*1.32);g.lineTo(-R*.4,-R*1.02);g.lineTo(0,-R*1.5);g.lineTo(R*.4,-R*1.02);g.lineTo(R*.82,-R*1.32);g.lineTo(R*.66,-R*.64);g.quadraticCurveTo(0,-R*.5,-R*.66,-R*.64);g.fillStyle=f;g.fill();g.lineWidth=R*.04;g.strokeStyle='#c37f0c';g.lineJoin='round';g.stroke();
  for(const [x,y] of [[-.82,-1.34],[0,-1.53],[.82,-1.34]])dot(g,x*R,y*R,R*.09,R*.09,'#fff0c0');dot(g,0,-R*.82,R*.12,R*.13,c);dot(g,-R*.38,-R*.8,R*.07,R*.08,pale);dot(g,R*.38,-R*.8,R*.07,R*.08,pale);
 }
}
function neck(g,R,id,c){
 const w=R*1.02,deep=mix(c,'#000000',.22),pale=mix(c,'#ffffff',.38);
 if(id==='scarf'){
  g.save();g.translate(-w*.42,R*.1);g.rotate(.16);box(g,-R*.17,0,R*.36,R*.98,R*.07);g.fillStyle=deep;g.fill();for(const q of [.24,.5,.76]){g.fillStyle=pale;g.fillRect(-R*.17,R*q,R*.36,R*.1);}
  for(let i=0;i<4;i++)line(g,R*.045,deep,[[-R*.12+i*R*.09,R*.97],[-R*.12+i*R*.09,R*1.12]]);g.restore();
  g.beginPath();g.moveTo(-w,-R*.16);g.quadraticCurveTo(0,R*.3,w,-R*.16);g.quadraticCurveTo(w*1.1,R*.06,w*.96,R*.17);g.quadraticCurveTo(0,R*.62,-w*.96,R*.17);g.quadraticCurveTo(-w*1.1,R*.06,-w,-R*.16);g.closePath();g.fillStyle=c;g.fill();
  g.save();g.clip();for(let i=-3;i<=3;i++)line(g,R*.09,i%2?pale:deep,[[i*w*.3-R*.05,-R*.2],[i*w*.3+R*.05,R*.6]]);g.restore();
  g.beginPath();g.ellipse(-w*.42,R*.16,R*.2,R*.19,.2,0,TAU);g.fillStyle=mix(c,'#000000',.1);g.fill();
 }else if(id==='bell'){
  g.lineWidth=R*.19;g.strokeStyle=c;g.lineCap='round';g.beginPath();g.moveTo(-w*.94,-R*.04);g.quadraticCurveTo(0,R*.42,w*.94,-R*.04);g.stroke();
  const f=g.createRadialGradient(-R*.07,R*.24,R*.02,0,R*.33,R*.26);f.addColorStop(0,'#fff3c2');f.addColorStop(.6,'#f5bf3c');f.addColorStop(1,'#c98a12');dot(g,0,R*.34,R*.23,R*.23,f);line(g,R*.035,'#9b6508',[[-R*.2,R*.36],[R*.2,R*.36]]);dot(g,0,R*.45,R*.05,R*.05,'#6d4705');
 }else if(id==='bow'){
  for(const s of [-1,1]){g.beginPath();g.moveTo(0,R*.18);g.quadraticCurveTo(s*R*.3,-R*.2,s*R*.64,-R*.08);g.quadraticCurveTo(s*R*.74,R*.2,s*R*.62,R*.48);g.quadraticCurveTo(s*R*.28,R*.5,0,R*.18);g.fillStyle=c;g.fill();curve(g,R*.04,deep,[s*R*.1,R*.18],[s*R*.3,R*.1],[s*R*.46,R*.12]);}
  dot(g,0,R*.18,R*.14,R*.16,deep);dot(g,-R*.04,R*.13,R*.04,R*.05,pale);
 }
}
function shades(g,R,c){
 line(g,R*.07,'#20202c',[[-R*.2,-R*.08],[R*.2,-R*.08]]);
 for(const s of [-1,1]){g.save();g.scale(s,1);box(g,R*.08,-R*.2,R*.54,R*.42,R*.16);const f=g.createLinearGradient(0,-R*.2,0,R*.24);f.addColorStop(0,'#1d1c28');f.addColorStop(1,mix('#3a3850',c,.35));g.fillStyle=f;g.fill();g.restore();line(g,R*.045,'rgba(255,255,255,.75)',[[s*R*.35-R*.12,R*.04],[s*R*.35+R*.02,-R*.11]]);}
}
function beard(g,R){for(const s of [-1,1]){g.beginPath();g.moveTo(0,-R*.04);g.bezierCurveTo(s*R*.12,-R*.16,s*R*.3,-R*.06,s*R*.44,-R*.1);g.bezierCurveTo(s*R*.42,R*.14,s*R*.14,R*.2,0,R*.07);g.fillStyle='#5b4334';g.fill();}}
function twig(g,R){const w=R*.088,c='#6b4a35';curve(g,w,c,[-R*.08,0],[R*.45,R*.05],[R*.86,-R*.2]);for(const [x,y,a] of [[.66,-.1,-1.05],[.58,-.05,.3]])line(g,w*.62,c,[[R*x,R*y],[R*(x+Math.cos(a)*.24),R*(y+Math.sin(a)*.24)]]);}
function cane(g,R,c){const way=()=>{g.beginPath();g.moveTo(0,R*.2);g.lineTo(0,-R*.78);g.arc(R*.2,-R*.78,R*.2,Math.PI,TAU*1.02);};g.lineCap='round';way();g.lineWidth=R*.19;g.strokeStyle='#ffffff';g.stroke();g.lineCap='butt';g.setLineDash([R*.13,R*.13]);way();g.strokeStyle=c;g.stroke();g.setLineDash([]);}
function held(g,R,id,c,t){
 if(id==='mic'){box(g,-R*.1,-R*.52,R*.2,R*.72,R*.08);const f=g.createLinearGradient(-R*.1,0,R*.1,0);f.addColorStop(0,'#53506a');f.addColorStop(1,'#232130');g.fillStyle=f;g.fill();g.fillStyle=c;g.fillRect(-R*.1,-R*.5,R*.2,R*.07);
  const m=g.createRadialGradient(-R*.07,-R*.77,R*.03,0,-R*.7,R*.25);m.addColorStop(0,'#ffffff');m.addColorStop(.6,'#c3c8d6');m.addColorStop(1,'#7d8398');dot(g,0,-R*.7,R*.22,R*.24,m);for(const q of [-.09,0,.09])line(g,R*.018,'#8a90a4',[[-R*.19,-R*.7+q*R],[R*.19,-R*.7+q*R]]);
 }else{g.shadowColor=c;g.shadowBlur=R*(.7+.18*Math.sin(t*3));box(g,-R*.09,-R*1.12,R*.18,R*.98,R*.09);g.fillStyle=mix(c,'#ffffff',.45);g.fill();g.shadowBlur=0;box(g,-R*.035,-R*1.05,R*.07,R*.84,R*.035);g.fillStyle='#ffffff';g.fill();box(g,-R*.1,-R*.2,R*.2,R*.42,R*.06);g.fillStyle='#2f2d3d';g.fill();}
}
// 畫一個配件：原點就是它自己的中心（帽子是帽緣上面一點、樹枝是插進雪裡的那一頭）。
export function drawPart(g,id,R,c,t=9){
 const q=PART[id];if(!q)return;if(['face','nose','hat'].includes(q.slot))g.translate(0,-q.at*R);
 if(q.slot==='face')face(g,R,id,false,t);else if(q.slot==='nose')carrot(g,R);else if(q.slot==='hat')hat(g,R,id,c);else if(q.slot==='neck')neck(g,R,id,c);
 else if(id==='shades')shades(g,R,c);else if(id==='beard')beard(g,R);else if(id==='branch')twig(g,R);else if(id==='cane')cane(g,R,c);else if(q.slot==='hand')held(g,R,id,c,t);
 else for(const y of [-.34,-.02,.3]){dot(g,R*.02,y*R,R*.075,R*.075,INK);dot(g,0,y*R-R*.02,R*.022,R*.022,'#fff');}
}
// 點一下配件，自動戴在合適的地方；歪著疊的雪人，帽子也跟著歪。n＝已經有幾隻手。
export function wear(id,head,body,n=0,tip=null){
 const q=PART[id],R=head.r,a=head===body?0:clamp(Math.atan2(head.x-body.x,body.y-head.y),-.7,.7),up=(o,d)=>({x:o.x-Math.sin(a)*d,y:o.y+Math.cos(a)*d});
 if(id==='branch'){const s=n%2?1:-1,h=.3+Math.floor(n/2)*.55,w=s>0?-h:Math.PI+h;return {x:body.x+Math.cos(w)*body.r*.84,y:body.y+Math.sin(w)*body.r*.84,r:body.r,a:w};}
 if(q.slot==='hand')return {...(tip||{x:body.x+body.r*1.02,y:body.y-body.r*.3}),r:R,a:id==='stick'?.2:id==='cane'?.1:-.5};
 if(q.slot==='body')return {x:body.x,y:body.y,r:body.r,a:0};
 return {...up(head,q.at*R),r:R,a};
}
export const tipOf=p=>{const f=Math.cos(p.a)<0?-1:1,x=.84*p.r,y=-.2*p.r*f;return {x:p.x+Math.cos(p.a)*x-Math.sin(p.a)*y,y:p.y+Math.sin(p.a)*x+Math.cos(p.a)*y};};
// 配件小圖示：用同一套畫法，選單和雪人身上長一樣。
export function drawIcon(g,id,size,c){
 const q=PART[id],[x0,y0,x1,y1]=q.box;g.clearRect(0,0,size,size);g.save();g.translate(size/2,size/2);
 if(q.slot==='face'||q.slot==='eyes'||q.slot==='lip'){const R=size*.43;ball(g,0,0,R,{dark:false});g.translate(0,q.at*R);drawPart(g,id,R,c);}
 else if(id==='phones'){const R=size*.32;g.translate(0,R*.36);ball(g,0,0,R,{dark:false});drawPart(g,id,R,c);}
 else{const k=size*.84/Math.max(x1-x0,y1-y0),R=q.slot==='hand'?k*.95:k;g.translate(-(x0+x1)/2*R,-(y0+y1)/2*R);drawPart(g,id,R,c);}
 g.restore();
}
