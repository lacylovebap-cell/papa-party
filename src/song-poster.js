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

// 畫一張。opts: {title, page, pages, total, songs, colors:{bg1,bg2,accent,ink,panel}, image}
export function drawPoster(canvas,{title,page=1,pages=1,total=0,songs=[],colors={},image=null,cols=5,rows=32}){
 const k={bg1:'#fde7ef',bg2:'#f6d3e2',accent:'#c9577f',ink:'#4a2a37',panel:'rgba(255,255,255,.80)',...colors};
 const lh0=(POSTER_H-186-86-76)/rows,used=Math.max(1,Math.min(rows,Math.ceil(songs.length/cols))),H=Math.round(POSTER_H-(rows-used)*lh0);rows=used;
 canvas.width=POSTER_W;canvas.height=H;const c=canvas.getContext('2d');
 const g=c.createLinearGradient(0,0,POSTER_W,H);g.addColorStop(0,k.bg1);g.addColorStop(1,k.bg2);c.fillStyle=g;c.fillRect(0,0,POSTER_W,H);
 if(image){try{const r=Math.max(POSTER_W/image.width,H/image.height),w=image.width*r,h=image.height*r;c.drawImage(image,(POSTER_W-w)/2,(H-h)/2,w,h);c.globalAlpha=1;}catch{}}

 // 標題
 c.textAlign='center';c.textBaseline='middle';let ts=76;c.font='700 76px '+FONT;while(c.measureText(title).width>POSTER_W-300&&ts>40){ts-=2;c.font='700 '+ts+'px '+FONT;}c.lineWidth=10;c.strokeStyle=k.stroke||'rgba(255,255,255,.92)';c.strokeText(title,POSTER_W/2,92);c.fillStyle=k.accent;c.fillText(title,POSTER_W/2,92);
 c.font='500 26px '+FONT;c.fillStyle=k.ink;c.globalAlpha=.75;c.fillText((pages>1?'第 '+page+' / '+pages+' 張 · ':'')+'共 '+total+' 首',POSTER_W/2,150);c.globalAlpha=1;
 // 內容面板
 const px=54,py=186,pw=POSTER_W-px*2,ph=H-py-86;c.save();c.shadowColor=k.dark?'rgba(0,0,0,.5)':'rgba(80,30,50,.18)';c.shadowBlur=28;c.fillStyle=k.panel;roundRect(c,px,py,pw,ph,34);c.fill();c.restore();
 c.strokeStyle=k.accent;c.globalAlpha=.35;c.lineWidth=2;roundRect(c,px+12,py+12,pw-24,ph-24,26);c.stroke();c.globalAlpha=1;
 const ix=px+34,iy=py+38,iw=pw-68,ih=ph-76,cw=iw/cols,lh=ih/rows;
 c.textAlign='left';c.fillStyle=k.ink;
 songs.forEach((s,i)=>{const col=Math.floor(i/rows),row=i%rows;if(col>=cols)return;const x=ix+col*cw,y=iy+row*lh+lh/2;let size=Math.min(28,lh*.78),t=String(s.title||'');c.font='500 '+size+'px '+FONT;
  while(c.measureText(t).width>cw-14&&size>17){size-=1;c.font='500 '+size+'px '+FONT;}
  if(c.measureText(t).width>cw-14){while(t.length>1&&c.measureText(t+'…').width>cw-14)t=t.slice(0,-1);t+='…';}
  c.fillText(t,x,y);});
 // 欄線
 c.strokeStyle=k.accent;c.globalAlpha=.18;c.lineWidth=1.5;for(let i=1;i<cols;i++){const x=ix+i*cw-10;c.beginPath();c.moveTo(x,iy);c.lineTo(x,iy+ih);c.stroke();}c.globalAlpha=1;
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
export async function openSongPosterViewer({modal,h,toast,songs,title,config}){
 const list=posterOrder(songs.filter(s=>s&&s.title)),pages=paginate(list,config.perPage),n=pages.length;
 modal('🖼️ 圖片歌單',`<p class="muted poster-hint">用手機上已載入的歌單直接合成，不會多花流量。${n>1?'左右滑看下一張。':''}</p><div class="poster-viewer" data-poster-viewer><p class="muted">產生中…</p></div>${n>1?`<div class="poster-pager"><button type="button" data-poster="prev" aria-label="上一張">‹</button><span>第</span><input type="number" min="1" max="${n}" value="1" inputmode="numeric" data-poster="page" aria-label="頁碼"><span>/ ${n} 張</span><button type="button" data-poster="jump">跳頁</button><button type="button" data-poster="next" aria-label="下一張">›</button></div>`:''}<div class="poster-actions"><button type="button" data-poster="share">分享</button><button type="button" class="primary" data-poster="save">⬇ 儲存這張</button>${n>1?'<button type="button" data-poster="saveAll">全部儲存</button>':''}</div>`);
 const dlg=document.getElementById('dialog'),view=dlg.querySelector('[data-poster-viewer]'),input=dlg.querySelector('[data-poster=page]');
 if(document.fonts?.ready)await document.fonts.ready;const image=await loadImage(config.bg),colors=posterPalette(config.color,config.tone),blobs=[],urls=[];
 for(let i=0;i<n;i++){const cv=document.createElement('canvas');drawPoster(cv,{title,page:i+1,pages:n,total:list.length,songs:pages[i],colors,image,cols:config.cols,rows:config.rows});let b=null;try{b=await toBlob(cv);}catch{}
  if(!b&&image){drawPoster(cv,{title,page:i+1,pages:n,total:list.length,songs:pages[i],colors,cols:config.cols,rows:config.rows});b=await toBlob(cv);}
  blobs.push(b);urls.push(URL.createObjectURL(b));}
 if(!dlg.open||!dlg.contains(view)){urls.forEach(u=>URL.revokeObjectURL(u));return;}
 view.innerHTML=urls.map((u,i)=>`<img src="${u}" alt="${h(title)} 第 ${i+1} 張" data-poster-img="${i}">`).join('');
 const cur=()=>Math.max(0,Math.min(n-1,Math.round(view.scrollLeft/Math.max(1,view.clientWidth))));
 const go=i=>{i=Math.max(0,Math.min(n-1,i));view.scrollTo({left:i*view.clientWidth,behavior:'smooth'});if(input)input.value=i+1;};
 view.addEventListener('scroll',()=>{if(input&&document.activeElement!==input)input.value=cur()+1;},{passive:true});
 const name=i=>title.replace(/[\\/:*?"<>|\s]+/g,'_')+(n>1?'_'+(i+1):'')+'.jpg';
 const save=i=>{const a=document.createElement('a');a.href=urls[i];a.download=name(i);document.body.append(a);a.click();a.remove();};
 input?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go(Number(input.value||1)-1);}});
 dlg.querySelector('.poster-actions')?.parentElement.addEventListener('click',async e=>{const b=e.target.closest('[data-poster]');if(!b||b.tagName==='INPUT')return;const act=b.dataset.poster;
  if(act==='prev')go(cur()-1);else if(act==='next')go(cur()+1);else if(act==='jump')go(Number(input.value||1)-1);
  else if(act==='save')save(cur());
  else if(act==='saveAll'){for(let i=0;i<n;i++){save(i);await new Promise(r=>setTimeout(r,350));}}
  else if(act==='share'){const i=cur(),file=new File([blobs[i]],name(i),{type:'image/jpeg'});try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title});else{save(i);toast?.('這台裝置不支援直接分享，已改成下載圖片');}}catch(err){if(err?.name!=='AbortError')toast?.('分享沒有完成');}}});
 dlg.addEventListener('close',()=>urls.forEach(u=>URL.revokeObjectURL(u)),{once:true});
}
