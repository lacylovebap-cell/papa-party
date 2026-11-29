// 圖片歌單：用玩家手機上已載入的歌單，在本機 canvas 畫成直式海報，不向伺服器要任何資料。
const FONT='"PingFang TC","Noto Serif CJK TC","Noto Serif TC","Songti TC","Microsoft JhengHei",serif';
export const POSTER_W=1080,POSTER_H=1440;
const len=s=>[...String(s||'')].length;

// 依歌名長度由短到長排（像手寫歌單一樣整齊），同長度保持歌本原本順序。
export function posterOrder(songs){return songs.map((s,i)=>({s,i})).sort((a,b)=>Math.min(len(a.s.title),12)-Math.min(len(b.s.title),12)||a.i-b.i).map(x=>x.s);}

export function paginate(songs,perPage){const out=[];for(let i=0;i<songs.length;i+=perPage)out.push(songs.slice(i,i+perPage));return out.length?out:[[]];}

function roundRect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
// 簡單線條小貓（固定四種姿勢），線條顏色跟主播主題色。
function lineCat(c,x,y,sc,pose,color){c.save();c.translate(x,y);c.scale(sc,sc);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=3.2;c.lineCap='round';c.lineJoin='round';c.beginPath();
 const side=pose==='side'||pose==='sideUp';
 if(side){c.moveTo(56,26);c.lineTo(60,9);c.lineTo(68,19);c.quadraticCurveTo(73,17,77,19);c.lineTo(81,8);c.lineTo(82,27);c.quadraticCurveTo(86,42,72,48);c.quadraticCurveTo(70,92,76,126);c.lineTo(38,126);c.quadraticCurveTo(28,96,42,66);c.quadraticCurveTo(52,46,56,26);
  c.moveTo(38,124);c.bezierCurveTo(16,128,6,110,18,100);c.stroke();
  c.beginPath();if(pose==='side'){c.arc(75,31,2.4,0,Math.PI*2);c.fill();}else{c.arc(74,32,4,Math.PI*1.1,Math.PI*1.9);c.stroke();}}
 else{c.moveTo(33,24);c.lineTo(34,7);c.lineTo(44,17);c.quadraticCurveTo(50,15,56,17);c.lineTo(66,7);c.lineTo(67,24);c.quadraticCurveTo(74,42,62,50);c.quadraticCurveTo(80,82,72,126);c.lineTo(28,126);c.quadraticCurveTo(20,82,38,50);c.quadraticCurveTo(26,42,33,24);
  c.moveTo(72,122);c.bezierCurveTo(96,128,102,104,88,98);c.stroke();
  c.beginPath();if(pose==='front'){c.arc(43,35,2.6,0,Math.PI*2);c.arc(57,35,2.6,0,Math.PI*2);c.fill();}else{c.arc(43,33,4,Math.PI*.15,Math.PI*.85);c.moveTo(61,34);c.arc(57,33,4,Math.PI*.15,Math.PI*.85);c.stroke();}}
 c.restore();}
function cats(c,k,seed,H){const col=k.accent,sc=.95;
 lineCat(c,40,40,sc,'side',col);lineCat(c,POSTER_W-40-100*sc,40,sc,'sleepy',col);
 const bs=.56;lineCat(c,70,H-10-128*bs,bs,'front',col);lineCat(c,POSTER_W-70-100*bs,H-10-128*bs,bs,'sideUp',col);}

// 排版：字體大小固定；太長的歌名換成兩行（英文盡量在空白處斷）；必要時自動減少欄數，讓每頁整齊。
function wrapTitle(c,t,w){t=String(t||'').trim();if(c.measureText(t).width<=w)return [t];
 const ch=[...t];let best=null;
 for(let i=2;i<=ch.length-2;i++){const a=ch.slice(0,i).join('').trimEnd(),b=ch.slice(i).join('').trimStart();const wa=c.measureText(a).width,wb=c.measureText(b).width;if(wa>w||wb>w)continue;
  const prev=ch[i-1],next=ch[i],good=/[\s\-－~～_、，,/]/.test(prev)||/[\s(（【《<\[]/.test(next),latinCut=/[A-Za-z0-9]/.test(prev)&&/[A-Za-z0-9]/.test(next);
  const score=Math.abs(wa-wb)-(good?w*.35:0)+(latinCut?w*.6:0);if(!best||score<best.score)best={score,a,b};}
 if(best)return [best.a,best.b];
 let cut=0;for(let i=1;i<=ch.length;i++){if(c.measureText(ch.slice(0,i).join('')).width>w)break;cut=i;}
 let rest=ch.slice(cut).join('').trimStart();while(rest.length>1&&c.measureText(rest+'…').width>w)rest=rest.slice(0,-1);
 return [ch.slice(0,cut).join('').trimEnd(),rest+'…'];}
function layout(c,songs,maxCols,innerW){let best=null;
 for(let cols=maxCols;cols>=Math.min(2,maxCols);cols--){const cw=innerW/cols,items=songs.map(s=>wrapTitle(c,s.title,cw-22)),total=items.reduce((n,l)=>n+l.length,0);
  let R=Math.max(1,Math.ceil(total/cols)),place;
  for(;;R++){place=[];let col=0,row=0;for(const l of items){if(row+l.length>R){col++;row=0;}place.push([col,row]);row+=l.length;}if(col<cols)break;}
  const wraps=items.filter(l=>l.length>1).length,score=R+wraps*.35;
  if(!best||score<best.score)best={cols,cw,items,place,R,score};}
 return best;}

// 畫一張。opts: {title, page, pages, total, songs, colors, image, cols, rows}
export function drawPoster(canvas,{title,page=1,pages=1,total=0,songs=[],colors={},image=null,cols=5,rows=32}){
 const k={bg1:'#fde7ef',bg2:'#f6d3e2',accent:'#c9577f',ink:'#4a2a37',panel:'rgba(255,255,255,.80)',...colors};
 const lh=(POSTER_H-186-86-76)/rows,size=Math.round(Math.min(30,lh*.74)),px=54,py=186,ix=px+34,iw=POSTER_W-px*2-68;
 const m=document.createElement('canvas').getContext('2d');m.font='500 '+size+'px '+FONT;
 const L=layout(m,songs,cols,iw),H=Math.round(py+38+L.R*lh+38+86);
 canvas.width=POSTER_W;canvas.height=H;const c=canvas.getContext('2d');
 const g=c.createLinearGradient(0,0,POSTER_W,H);g.addColorStop(0,k.bg1);g.addColorStop(1,k.bg2);c.fillStyle=g;c.fillRect(0,0,POSTER_W,H);
 if(image){try{const r=Math.max(POSTER_W/image.width,H/image.height),w=image.width*r,h=image.height*r;c.drawImage(image,(POSTER_W-w)/2,(H-h)/2,w,h);}catch{}}
 c.textAlign='center';c.textBaseline='middle';let ts=76;c.font='700 76px '+FONT;while(c.measureText(title).width>POSTER_W-300&&ts>40){ts-=2;c.font='700 '+ts+'px '+FONT;}
 c.lineWidth=10;c.strokeStyle=k.stroke||'rgba(255,255,255,.92)';c.strokeText(title,POSTER_W/2,92);c.fillStyle=k.accent;c.fillText(title,POSTER_W/2,92);
 c.font='500 26px '+FONT;c.fillStyle=k.ink;c.globalAlpha=.75;c.fillText((pages>1?'第 '+page+' / '+pages+' 張 · ':'')+'共 '+total+' 首',POSTER_W/2,150);c.globalAlpha=1;
 const pw=POSTER_W-px*2,ph=H-py-86;c.save();c.shadowColor=k.dark?'rgba(0,0,0,.5)':'rgba(80,30,50,.18)';c.shadowBlur=28;c.fillStyle=k.panel;roundRect(c,px,py,pw,ph,34);c.fill();c.restore();
 c.strokeStyle=k.accent;c.globalAlpha=.35;c.lineWidth=2;roundRect(c,px+12,py+12,pw-24,ph-24,26);c.stroke();c.globalAlpha=1;
 const iy=py+38;c.textAlign='left';c.fillStyle=k.ink;c.font='500 '+size+'px '+FONT;
 const hits=[];L.items.forEach((lines,i)=>{const [col,row]=L.place[i],x=ix+col*L.cw;hits.push({song:songs[i],x:x-8,y:iy+row*lh,w:L.cw-4,h:lines.length*lh});lines.forEach((t,j)=>{c.globalAlpha=j?.82:1;c.fillText(t,x+(j?size*.6:0),iy+(row+j)*lh+lh/2);});c.globalAlpha=1;});
 c.strokeStyle=k.accent;c.globalAlpha=.18;c.lineWidth=1.5;for(let i=1;i<L.cols;i++){const x=ix+i*L.cw-10;c.beginPath();c.moveTo(x,iy);c.lineTo(x,iy+L.R*lh);c.stroke();}c.globalAlpha=1;
 canvas.posterHits=hits;
 cats(c,k,page*13,H);
 c.textAlign='center';c.font='500 22px '+FONT;c.fillStyle=k.ink;c.globalAlpha=.6;c.fillText('PA • PARTY',POSTER_W/2,H-44);c.globalAlpha=1;
 return canvas;
}

// 依主播主題主色自動配出公版顏色（淡底、深一點的漸層、字色），任何顏色都能用。
export function posterPalette(hex='#c9577f',tone='light'){
 const m=/^#?([0-9a-f]{6})$/i.exec(String(hex).trim());const n=m?parseInt(m[1],16):0xc9577f;let r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
 const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let h=0,s=0;
 if(d){s=d/(1-Math.abs(2*l-1));h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360;}
 const hsl=(L,S=s)=>`hsl(${h.toFixed(0)} ${(Math.min(S,1)*100).toFixed(0)}% ${(L*100).toFixed(0)}%)`;
 if(tone==='dark')return {bg1:hsl(.09,s*.35),bg2:hsl(.16,s*.45),accent:hsl(Math.min(Math.max(l,.66),.76),Math.max(s,.5)),ink:hsl(.9,s*.25),panel:'rgba(16,12,22,.74)',stroke:'rgba(0,0,0,.65)',dark:true};
 return {bg1:hsl(.95,s*.8),bg2:hsl(.86,s*.75),accent:hsl(Math.min(Math.max(l,.38),.5),Math.max(s,.45)),ink:hsl(.22,s*.5),panel:'rgba(255,255,255,.82)'};
}

// ---------- 設定 ----------
export const POSTER_SIZES={60:[3,20],80:[4,20],100:[4,25],120:[4,30],160:[5,32]};
const hexOk=v=>/^#[0-9a-f]{6}$/i.test(String(v||''));
const imgOk=u=>typeof u==='string'&&u.length<=600&&/^https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\//i.test(u);
export function posterConfig(settings={}){const p=settings.songPoster||{},t=settings.theme||null;
 const perPage=POSTER_SIZES[p.perPage]?Number(p.perPage):100;
 const themeColor=[t?.colors?.button,t?.colors?.accent,t?.colors?.title,settings.home?.color].find(hexOk)||'#c9577f';
 const bg=imgOk(p.bgUrl)?p.bgUrl:[t?.images?.background?.url,t?.images?.banner?.url].find(imgOk)||'';
 const lum=h=>{const n=parseInt(h.slice(1),16);return (0.2126*(n>>16&255)+0.7152*(n>>8&255)+0.0722*(n&255))/255;};
 const tone=['light','dark'].includes(p.tone)?p.tone:(hexOk(t?.colors?.background)&&lum(t.colors.background)<.35?'dark':'light');
 return {tone,toneSetting:['light','dark'].includes(p.tone)?p.tone:'auto',perPage,cols:POSTER_SIZES[perPage][0],rows:POSTER_SIZES[perPage][1],color:hexOk(p.color)?p.color:themeColor,customColor:hexOk(p.color)?p.color:'',themeColor,bg,customBg:imgOk(p.bgUrl)?p.bgUrl:''};}
export function cleanPosterSettings(v={}){return {tone:['light','dark'].includes(v.tone)?v.tone:'auto',perPage:POSTER_SIZES[v.perPage]?Number(v.perPage):100,color:hexOk(v.color)?v.color.toLowerCase():'',bgUrl:imgOk(v.bgUrl)?v.bgUrl:''};}
export function posterTitle(name,{tags=[],language=''}={}){const bits=[language,...tags.map(t=>'#'+t)].filter(Boolean).join(' ');return (String(name||'').trim()+' '+bits+'歌單').replace(/\s+/g,' ').trim();}

function loadImage(url){return new Promise(res=>{if(!url)return res(null);const im=new Image();im.crossOrigin='anonymous';im.onload=()=>res(im);im.onerror=()=>res(null);im.src=url;});}
const toBlob=cv=>new Promise(r=>cv.toBlob(b=>r(b),'image/jpeg',.9));

// ---------- 檢視視窗 ----------
// songs：主播全部可見歌曲；可在視窗內選語言、標籤後重新出圖。
export async function openSongPosterViewer({modal,h,toast,songs,name,config,languages=[],tags=[],initial={},onPick=null,pickHint=''}){
 let hitMap=[],lang=languages.includes(initial.language)?initial.language:'',tag=tags.includes(initial.tag)?initial.tag:'',urls=[],blobs=[],title='',n=1,run=0;
 modal('🖼️ 圖片歌單',`<div class="poster-filters"><label>語言<select data-poster-lang><option value="">全部語言</option>${languages.map(l=>`<option value="${h(l)}" ${l===lang?'selected':''}>${h(l)}</option>`).join('')}</select></label><div class="poster-tags" role="group" aria-label="選擇標籤"><button type="button" data-poster-tag="" class="${tag?'':'on'}">全部</button>${tags.map(t=>`<button type="button" data-poster-tag="${h(t)}" class="${t===tag?'on':''}">#${h(t)}</button>`).join('')}</div></div><p class="muted poster-hint" data-poster-hint></p><div class="poster-viewer" data-poster-viewer></div><div class="poster-pager" data-poster-pager hidden><button type="button" data-poster="prev" aria-label="上一張">‹</button><span>第</span><input type="number" min="1" value="1" inputmode="numeric" data-poster="page" aria-label="頁碼"><span data-poster-total></span><button type="button" data-poster="jump">跳頁</button><button type="button" data-poster="next" aria-label="下一張">›</button></div><div class="poster-actions"><button type="button" data-poster="share">分享</button><button type="button" class="primary" data-poster="save">⬇ 儲存這張</button><button type="button" data-poster="saveAll" data-poster-all hidden>全部儲存</button></div>`);
 const dlg=document.getElementById('dialog'),view=dlg.querySelector('[data-poster-viewer]'),input=dlg.querySelector('[data-poster=page]'),hint=dlg.querySelector('[data-poster-hint]');
 const free=()=>{urls.forEach(u=>URL.revokeObjectURL(u));urls=[];blobs=[];hitMap=[];};
 if(document.fonts?.ready)await document.fonts.ready;const image=await loadImage(config.bg),colors=posterPalette(config.color,config.tone);
 async function build(){const my=++run;free();view.innerHTML='<p class="muted">產生中…</p>';
  const list=posterOrder(songs.filter(s=>s&&s.title&&(!lang||s.cat===lang)&&(!tag||(s.tags||[]).includes(tag))));
  title=posterTitle(name,{language:lang,tags:tag?[tag]:[]});
  if(!list.length){n=0;view.innerHTML='<p class="muted">這個條件沒有歌曲，換一個試試。</p>';hint.textContent='';dlg.querySelector('[data-poster-pager]').hidden=true;dlg.querySelector('[data-poster-all]').hidden=true;return;}
  const pages=paginate(list,config.perPage);n=pages.length;const out=[],ob=[],oh=[];
  for(let i=0;i<n;i++){const cv=document.createElement('canvas'),opt={title,page:i+1,pages:n,total:list.length,songs:pages[i],colors,cols:config.cols,rows:config.rows};drawPoster(cv,{...opt,image});let b=null;try{b=await toBlob(cv);}catch{}
   if(!b){drawPoster(cv,opt);b=await toBlob(cv);}if(my!==run)return;oh.push({hits:cv.posterHits||[],w:cv.width,h:cv.height});ob.push(b);out.push(URL.createObjectURL(b));}
  if(my!==run||!dlg.open){out.forEach(u=>URL.revokeObjectURL(u));return;}
  blobs=ob;urls=out;hitMap=oh;view.innerHTML=urls.map((u,i)=>`<img src="${u}" alt="${h(title)} 第 ${i+1} 張" data-poster-img="${i}"${onPick?' class="pickable"':''}>`).join('');view.scrollLeft=0;
  hint.textContent=(onPick&&pickHint?pickHint+' ':'')+'用手機上已載入的歌單直接合成，不會多花流量。'+(n>1?'左右滑看下一張。':'');
  dlg.querySelector('[data-poster-pager]').hidden=n<2;dlg.querySelector('[data-poster-all]').hidden=n<2;if(input){input.max=n;input.value=1;}dlg.querySelector('[data-poster-total]').textContent='/ '+n+' 張';}
 const cur=()=>Math.max(0,Math.min(n-1,Math.round(view.scrollLeft/Math.max(1,view.clientWidth))));
 const go=i=>{i=Math.max(0,Math.min(n-1,i));view.scrollTo({left:i*view.clientWidth,behavior:'smooth'});if(input)input.value=i+1;};
 view.addEventListener('scroll',()=>{if(input&&document.activeElement!==input)input.value=cur()+1;},{passive:true});
 const file=i=>title.replace(/[\\/:*?"<>|\s#]+/g,'_')+(n>1?'_'+(i+1):'')+'.jpg';
 const save=i=>{if(!urls[i])return;const a=document.createElement('a');a.href=urls[i];a.download=file(i);document.body.append(a);a.click();a.remove();};
 input?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go(Number(input.value||1)-1);}});
 dlg.querySelector('[data-poster-lang]').addEventListener('change',e=>{lang=e.target.value;build();});
 const body=view.parentElement;body.addEventListener('click',async e=>{const t=e.target.closest('[data-poster-tag]');if(t){tag=t.dataset.posterTag;body.querySelectorAll('[data-poster-tag]').forEach(x=>x.classList.toggle('on',x===t));build();return;}
  const img=e.target.closest('[data-poster-img]');if(img&&onPick){const m=hitMap[Number(img.dataset.posterImg)];if(!m)return;const r=img.getBoundingClientRect(),sc=Math.min(r.width/m.w,r.height/m.h),ox=r.left+(r.width-m.w*sc)/2,oy=r.top+(r.height-m.h*sc)/2,x=(e.clientX-ox)/sc,y=(e.clientY-oy)/sc,pad=14;
  let hit=m.hits.find(q=>x>=q.x&&x<=q.x+q.w&&y>=q.y&&y<=q.y+q.h);if(!hit){let best=null,d=Infinity;for(const q of m.hits){const dx=Math.max(q.x-x,0,x-q.x-q.w),dy=Math.max(q.y-y,0,y-q.y-q.h),dd=Math.hypot(dx,dy);if(dd<d){d=dd;best=q;}}if(d<=pad)hit=best;}
  if(hit)onPick(hit.song);return;}
  const b=e.target.closest('[data-poster]');if(!b||b.tagName==='INPUT'||!n)return;const act=b.dataset.poster;
  if(act==='prev')go(cur()-1);else if(act==='next')go(cur()+1);else if(act==='jump')go(Number(input.value||1)-1);
  else if(act==='save')save(cur());
  else if(act==='saveAll'){for(let i=0;i<n;i++){save(i);await new Promise(r=>setTimeout(r,350));}}
  else if(act==='share'){const i=cur();if(!blobs[i])return;const f=new File([blobs[i]],file(i),{type:'image/jpeg'});try{if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f],title});else{save(i);toast?.('這台裝置不支援直接分享，已改成下載圖片');}}catch(err){if(err?.name!=='AbortError')toast?.('分享沒有完成');}}});
 dlg.addEventListener('close',()=>{run++;free();},{once:true});
 await build();
}
