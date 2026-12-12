// 12.12-PHOTO.2 練歌筆記「照片」分頁：拍下紙本筆記、在照片上畫重點。
// 照片在手機上先壓成 WebP 才上傳；檔案放私人空間，只用 10 分鐘有效的網址顯示。原圖不會被覆蓋，畫重點會存成新版本（最多 5 個）。
const MAIN={side:1600,target:420*1024,max:1000000},THUMB={side:360,target:36*1024,max:80000};
const QUALITIES=[.82,.74,.66,.58,.5];
const COLORS=['#ffe14d','#ff5c93','#5aa9ff','#ffffff','#111111'];
const TOOLS=[['pen','🖊','畫筆'],['mark','🖍','螢光'],['circle','⭕','圈'],['arrow','↗','箭頭'],['text','字','文字'],['erase','🧽','擦掉']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const mb=b=>(b/1024/1024).toFixed(b>=10*1024*1024?0:1)+' MB';

// ---------- 壓縮（iPhone 的畫布寫不出 WebP，只在那時才載入 WebAssembly 編碼器） ----------
let nativeWebp=null,wasm=null;
const nativeBlob=(c,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('照片壓縮失敗')),'image/webp',q));
async function canWebp(){if(nativeWebp===null){try{const c=document.createElement('canvas');c.width=c.height=1;nativeWebp=(await nativeBlob(c,.8)).type==='image/webp';}catch{nativeWebp=false;}}return nativeWebp;}
async function encode(canvas,q){
 if(await canWebp())return nativeBlob(canvas,q);
 wasm??=import('./vendor/webp-enc/webp_enc.js').then(m=>m.default({noInitialRun:true})).catch(e=>{wasm=null;throw e;});
 const enc=await wasm.catch(()=>{throw Error('照片轉檔工具載入失敗，請確認網路後再試一次');});
 const px=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
 const out=enc.encode(px.data,canvas.width,canvas.height,{quality:Math.round(q*100),target_size:0,target_PSNR:0,method:4,sns_strength:50,filter_strength:60,filter_sharpness:0,filter_type:1,partitions:0,segments:4,pass:1,show_compressed:0,preprocessing:0,autofilter:0,partition_limit:0,alpha_compression:1,alpha_filtering:1,alpha_quality:100,lossless:0,exact:0,image_hint:0,emulate_jpeg_size:0,thread_level:0,low_memory:0,near_lossless:100,use_delta_palette:0,use_sharp_yuv:0});
 if(!out)throw Error('照片壓縮失敗');
 return new Blob([out],{type:'image/webp'});
}
async function shrink(source,w,h,spec){
 let scale=Math.min(1,spec.side/Math.max(w,h));
 for(let round=0;round<4;round++){
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(source,0,0,c.width,c.height);
  let best=null;
  for(const q of QUALITIES){best=await encode(c,q);if(best.type!=='image/webp')throw Error('照片轉檔失敗，請再試一次');if(best.size<=spec.target)return best;}
  if(best.size<=spec.max)return best;
  scale*=.8;
 }
 throw Error('這張照片壓縮後還是太大，請換一張');
}
export async function prepare(file){
 if(!file||!/^image\//.test(file.type||'')&&!/\.(heic|heif|jpe?g|png|webp)$/i.test(file.name||''))throw Error('請選擇照片');
 if(file.size>40*1024*1024)throw Error('照片超過 40 MB，請先縮小');
 const bmp=await createImageBitmap(file).catch(()=>{throw Error('讀不到這張照片，請改用 JPG 或 PNG');});
 try{const image=await shrink(bmp,bmp.width,bmp.height,MAIN),thumb=await shrink(bmp,bmp.width,bmp.height,THUMB);return {image,thumb,original:file.size,url:URL.createObjectURL(thumb)};}
 finally{bmp.close?.();}
}
const b64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>no(Error('讀取照片失敗'));r.readAsDataURL(blob);});

// ---------- 分頁 ----------
export function mountPhotos(panel,{api,songId,toast,dialog,offline}){
 const P={loading:true,usage:{used:0,quota:52428800},mine:[],peers:[],pick:null,view:null,edit:null,busy:''};
 const call=b=>{if(offline)throw Error('預覽模式無法使用照片');return api({...b,songId,management:true});};
 async function load(){try{const r=await call({op:'practicePhotos'});Object.assign(P,{usage:r.usage||P.usage,mine:r.mine||[],peers:r.peers||[]});}catch(e){P.error=e.message;}P.loading=false;paint();}
 const tile=(p,peer)=>'<button type="button" class="pp-tile" data-pp="open" data-v="'+esc(p.id)+'" data-peer="'+(peer?1:0)+'">'+(p.thumb?'<img src="'+esc(p.thumb)+'" alt="" loading="lazy">':'<i>📷</i>')
  +'<span class="pp-cap">'+(peer?esc(p.name)+(p.title?'・':''):'')+esc(p.title||(peer?'':'未命名'))+'</span>'+(peer?'':'<span class="pp-flag">'+(p.shared?'👥':'🔒')+(p.versions?.length>1?' '+p.versions.length:'')+'</span>')+'</button>';
 function head(){
  const pct=Math.min(100,Math.round(P.usage.used/P.usage.quota*100));
  return '<div class="pt-card-head"><b>照片</b><label class="pp-add primary">＋ 加照片<input type="file" accept="image/*" multiple hidden data-pp="files"></label></div>'
   +'<div class="pp-usage"><i style="--w:'+pct+'%"></i><span>已用 '+mb(P.usage.used)+'／'+mb(P.usage.quota)+'</span></div>';
 }
 function pickSheet(){
  const k=P.pick;if(!k)return '';
  const before=k.items.reduce((a,x)=>a+x.original,0),after=k.items.reduce((a,x)=>a+x.image.size+x.thumb.size,0);
  return '<div class="pp-sheet"><div class="pp-strip">'+k.items.map(x=>'<img src="'+x.url+'" alt="">').join('')+(k.waiting?'<span class="pp-wait">壓縮中…</span>':'')+'</div>'
   +'<p class="pp-note">'+k.items.length+' 張・原 '+mb(before)+' → 壓縮後 '+mb(after)+'</p>'
   +'<input data-pp="title" maxlength="60" placeholder="標題（例：主歌換氣）" value="'+esc(k.title)+'">'
   +'<div class="pp-bar"><button type="button" class="pt-pill'+(k.shared?' is-shared':'')+'" data-pp="pickShare">'+(k.shared?'👥 已分享':'🔒 只有我')+'</button><span></span><button type="button" data-pp="pickCancel">取消</button><button type="button" class="primary" data-pp="upload"'+(k.waiting||!k.items.length||P.busy?' disabled':'')+'>'+(P.busy||('上傳 '+k.items.length+' 張'))+'</button></div></div>';
 }
 function viewer(){
  const V=P.view,p=V.photo,versions=V.mine?p.versions:[];
  return '<div class="pp-view"><div class="pp-bar"><button type="button" data-pp="back">‹ 照片</button><span></span>'+(V.mine?'<button type="button" data-pp="edit">✏️ 畫重點</button>':'')+'</div>'
   +'<div class="pp-big">'+(V.url?'<img src="'+esc(V.url)+'" alt="">':'<span class="pp-wait">讀取中…</span>')+'</div>'
   +'<div class="pp-title">'+(V.mine?'<input data-pp="rename" maxlength="60" value="'+esc(p.title)+'" placeholder="標題">':'<b>'+esc(p.name)+(p.title?'・'+esc(p.title):'')+'</b>')+'</div>'
   +(V.mine&&versions.length>1?'<div class="pp-vers">'+versions.map(x=>'<button type="button" data-pp="ver" data-v="'+x.v+'" class="'+(x.v===V.v?'active':'')+'">'+(V.thumbs?.[x.v]?'<img src="'+esc(V.thumbs[x.v])+'" alt="">':'')+'<span>'+esc(x.label||('版本 '+x.v))+(x.v===p.shown?' ✓':'')+'</span></button>').join('')+'</div>':'')
   +(V.mine?'<div class="pp-bar">'+'<button type="button" class="pt-pill'+(p.shared?' is-shared':'')+'" data-pp="share">'+(p.shared?'👥 已分享':'🔒 只有我')+'</button><span></span>'
     +(V.v!==p.shown?'<button type="button" data-pp="show">設為顯示</button>':'')+(V.v>1?'<button type="button" class="pt-del" data-pp="dropVer">刪這版</button>':'<button type="button" class="pt-del" data-pp="delete">刪除照片</button>')+'</div>'
     +'<p class="pp-note">'+(V.v===1?'原圖不會被覆蓋；畫重點會另存新版本，最多 5 個。':'這是 '+esc(versions.find(x=>x.v===V.v)?.label||'')+'。')+'</p>':'<p class="pp-note">別人分享的照片只能看</p>')
   +'</div>';
 }
 function paint(){
  if(!panel.isConnected)return;
  if(P.edit)return;
  if(P.view){panel.innerHTML='<section class="pt-card">'+viewer()+'</section>';return;}
  panel.innerHTML='<section class="pt-card">'+head()+pickSheet()
   +(P.loading?'<p class="pt-hint">讀取中…</p>':P.error?'<p class="pt-warn">'+esc(P.error)+'</p>':P.mine.length?'<div class="pp-grid">'+P.mine.map(p=>tile(p)).join('')+'</div>':'<p class="pt-hint">拍下紙本筆記、譜或歌詞，存在這首歌底下<br>照片只有你看得到，想分享再打開</p>')
   +'</section>'+(P.peers.length?'<details class="pt-card pt-peers"><summary>其他主播分享的照片（'+P.peers.length+'）</summary><div class="pp-grid">'+P.peers.map(p=>tile(p,true)).join('')+'</div></details>':'');
 }
 async function open(id,peer,v){
  const photo=(peer?P.peers:P.mine).find(x=>x.id===id);if(!photo)return;
  P.view={photo,v:v??photo.shown,mine:!peer,url:'',thumbs:P.view?.photo?.id===id?P.view.thumbs:null};paint();
  try{const r=await call({op:'practicePhotoUrl',photoId:id,v:v??photo.shown});if(P.view?.photo.id!==id)return;Object.assign(P.view,{v:r.v,url:r.url,thumbs:r.thumbs});}catch(e){toast(e.message);}
  paint();
 }
 async function refresh(keep){await load();if(keep){const p=P.mine.find(x=>x.id===keep.id);if(p)await open(p.id,false,keep.v??p.shown);else{P.view=null;paint();}}}
 panel.addEventListener('change',async e=>{
  const t=e.target;
  if(t.matches('[data-pp=files]')){
   const files=[...t.files].slice(0,10);t.value='';if(!files.length)return;
   P.pick={items:[],title:P.pick?.title||'',shared:false,waiting:true};paint();
   for(const f of files){try{P.pick.items.push(await prepare(f));}catch(err){toast(err.message);}paint();}
   if(P.pick){P.pick.waiting=false;paint();}
  }
  if(t.matches('[data-pp=rename]')&&P.view){try{await call({op:'practicePhotoSet',photoId:P.view.photo.id,patch:{title:t.value.trim()}});P.view.photo.title=t.value.trim();toast('標題已儲存');}catch(err){toast(err.message);}}
 });
 panel.addEventListener('input',e=>{if(e.target.matches('[data-pp=title]')&&P.pick)P.pick.title=e.target.value;});
 panel.addEventListener('click',async e=>{
  const b=e.target.closest('[data-pp]');if(!b||!panel.contains(b)||b.matches('input'))return;
  const a=b.dataset.pp;
  try{
   if(a==='open')return open(b.dataset.v,b.dataset.peer==='1');
   if(a==='back'){P.view=null;paint();return;}
   if(a==='pickCancel'){P.pick=null;paint();return;}
   if(a==='pickShare'){P.pick.shared=!P.pick.shared;paint();return;}
   if(a==='upload'){
    const k=P.pick;let n=0;
    for(const x of k.items){P.busy='上傳中 '+(++n)+'/'+k.items.length;paint();
     await call({op:'practicePhotoUpload',title:k.title.trim()+(k.items.length>1?' '+n:''),shared:k.shared,image:await b64(x.image),thumb:await b64(x.thumb)});}
    P.busy='';P.pick=null;toast('照片已存好');await load();return;
   }
   const V=P.view;if(!V)return;
   if(a==='ver')return open(V.photo.id,false,Number(b.dataset.v));
   if(a==='share'){const p=await call({op:'practicePhotoSet',photoId:V.photo.id,patch:{shared:!V.photo.shared}});Object.assign(V.photo,p);toast(p.shared?'已分享給同空間主播（唯讀）':'改回只有你看得到');paint();return;}
   if(a==='show'){const p=await call({op:'practicePhotoSet',photoId:V.photo.id,patch:{shown:V.v}});Object.assign(V.photo,p);await load();P.view=V;paint();return;}
   if(a==='dropVer'){if(!confirm('刪除「'+(V.photo.versions.find(x=>x.v===V.v)?.label||'這個版本')+'」？刪除後無法復原。'))return;await call({op:'practicePhotoDropVersion',photoId:V.photo.id,v:V.v});toast('已刪除這個版本');return refresh({id:V.photo.id});}
   if(a==='delete'){if(!confirm('刪除整張照片和它的所有版本？刪除後無法復原。'))return;await call({op:'practicePhotoDelete',photoId:V.photo.id});P.view=null;toast('照片已刪除');return load();}
   if(a==='edit'){if(!V.url)return;startEditor(V);}
  }catch(err){P.busy='';toast(err.message);paint();}
 });

 // ---------- 畫重點 ----------
 async function startEditor(V){
  const img=new Image();img.crossOrigin='anonymous';
  try{await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('照片讀取失敗'));img.src=V.url;});}catch(e){return toast(e.message);}
  const E={tool:'pen',color:COLORS[0],size:6,strokes:[],cur:null,text:''};P.edit=E;
  const rootEl=panel.closest('.pt-root');dialog?.classList.add('pt-full');rootEl?.classList.add('pp-editing');
  panel.innerHTML='<div class="pp-editor"><div class="pp-bar"><button type="button" data-pe="cancel">取消</button><span>畫重點</span><button type="button" class="primary" data-pe="save">存成新版本</button></div>'
   +'<div class="pp-canvas"><canvas></canvas></div>'
   +'<div class="pp-tools">'+TOOLS.map(([k,i,n])=>'<button type="button" data-pe="tool" data-v="'+k+'" class="'+(k==='pen'?'active':'')+'">'+i+'<small>'+n+'</small></button>').join('')+'<button type="button" data-pe="undo">↶<small>復原</small></button></div>'
   +'<div class="pp-opts">'+COLORS.map((c,i)=>'<button type="button" class="pt-dot'+(i?'':' active')+'" data-pe="color" data-v="'+c+'" style="--mc:'+c+'" aria-label="顏色"></button>').join('')
   +'<input type="range" min="2" max="24" value="6" data-pe="size" aria-label="粗細"></div><input class="pp-text" data-pe="text" maxlength="30" placeholder="先打字，再點照片放上去" hidden></div>';
  const cv=panel.querySelector('canvas'),g=cv.getContext('2d');cv.width=img.naturalWidth;cv.height=img.naturalHeight;
  const k=()=>cv.width/cv.getBoundingClientRect().width;
  const draw=s=>{
   g.save();g.lineCap=g.lineJoin='round';g.strokeStyle=g.fillStyle=s.color;g.lineWidth=s.size*s.k;
   if(s.tool==='mark'){g.globalAlpha=.38;g.lineWidth=s.size*s.k*3.2;g.lineCap='butt';}
   if(s.tool==='pen'||s.tool==='mark'){g.beginPath();s.pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();}
   if(s.tool==='circle'){const [[x1,y1],[x2,y2]]=[s.pts[0],s.pts.at(-1)];g.beginPath();g.ellipse((x1+x2)/2,(y1+y2)/2,Math.abs(x2-x1)/2+1,Math.abs(y2-y1)/2+1,0,0,Math.PI*2);g.stroke();}
   if(s.tool==='arrow'){const [[x1,y1],[x2,y2]]=[s.pts[0],s.pts.at(-1)],a=Math.atan2(y2-y1,x2-x1),h=Math.max(14,s.size*s.k*3.5);g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.moveTo(x2,y2);g.lineTo(x2-h*Math.cos(a-.45),y2-h*Math.sin(a-.45));g.moveTo(x2,y2);g.lineTo(x2-h*Math.cos(a+.45),y2-h*Math.sin(a+.45));g.stroke();}
   if(s.tool==='text'){g.font='700 '+Math.round(s.size*s.k*4.2+14*s.k)+'px sans-serif';g.textBaseline='middle';g.lineWidth=Math.max(2,s.size*s.k*.6);g.strokeStyle=s.color==='#111111'?'#fff':'#000';g.strokeText(s.text,s.pts[0][0],s.pts[0][1]);g.fillText(s.text,s.pts[0][0],s.pts[0][1]);}
   g.restore();
  };
  const redraw=()=>{g.clearRect(0,0,cv.width,cv.height);g.drawImage(img,0,0);E.strokes.forEach(draw);if(E.cur)draw(E.cur);};
  redraw();
  const at=e=>{const r=cv.getBoundingClientRect(),s=k();return [(e.clientX-r.left)*s,(e.clientY-r.top)*s];};
  const near=([x,y],s)=>s.pts.some(([a,b])=>Math.hypot(a-x,b-y)<24*k())||(s.tool==='circle'||s.tool==='arrow')&&(()=>{const [[x1,y1],[x2,y2]]=[s.pts[0],s.pts.at(-1)];return x>=Math.min(x1,x2)-20&&x<=Math.max(x1,x2)+20&&y>=Math.min(y1,y2)-20&&y<=Math.max(y1,y2)+20;})();
  cv.addEventListener('pointerdown',e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);const p=at(e);
   if(E.tool==='erase'){for(let i=E.strokes.length-1;i>=0;i--)if(near(p,E.strokes[i])){E.strokes.splice(i,1);break;}redraw();return;}
   if(E.tool==='text'){const t=panel.querySelector('[data-pe=text]').value.trim();if(!t)return toast('先在下面打字，再點照片放上去');E.strokes.push({tool:'text',color:E.color,size:E.size,k:k(),pts:[p],text:t});redraw();return;}
   E.cur={tool:E.tool,color:E.color,size:E.size,k:k(),pts:[p]};});
  cv.addEventListener('pointermove',e=>{if(!E.cur)return;const p=at(e);if(E.cur.tool==='pen'||E.cur.tool==='mark')E.cur.pts.push(p);else E.cur.pts=[E.cur.pts[0],p];redraw();});
  const end=()=>{if(E.cur){if(E.cur.pts.length>1||E.cur.tool==='pen')E.strokes.push(E.cur);E.cur=null;redraw();}};
  cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
  const close=()=>{P.edit=null;dialog?.classList.remove('pt-full');rootEl?.classList.remove('pp-editing');paint();};
  panel.querySelector('.pp-editor').addEventListener('click',async e=>{
   const b=e.target.closest('[data-pe]');if(!b)return;const a=b.dataset.pe;
   if(a==='tool'){E.tool=b.dataset.v;for(const x of b.parentNode.querySelectorAll('[data-pe=tool]'))x.classList.toggle('active',x===b);panel.querySelector('[data-pe=text]').hidden=E.tool!=='text';if(E.tool==='text')panel.querySelector('[data-pe=text]').focus();}
   if(a==='color'){E.color=b.dataset.v;for(const x of b.parentNode.querySelectorAll('.pt-dot'))x.classList.toggle('active',x===b);}
   if(a==='undo'){E.strokes.pop();redraw();}
   if(a==='cancel'){if(E.strokes.length&&!confirm('不存就離開？畫的重點會不見。'))return;close();}
   if(a==='save'){
    if(!E.strokes.length)return toast('還沒有畫任何重點');
    b.disabled=true;b.textContent='存檔中…';
    try{
     redraw();const image=await shrink(cv,cv.width,cv.height,MAIN),thumb=await shrink(cv,cv.width,cv.height,THUMB);
     const label='標重點 '+new Date().toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
     const r=await call({op:'practicePhotoUpload',photoId:V.photo.id,label,image:await b64(image),thumb:await b64(thumb)});
     toast('已存成新版本，原圖還在');P.edit=null;dialog?.classList.remove('pt-full');rootEl?.classList.remove('pp-editing');await refresh({id:V.photo.id,v:r.v});
    }catch(err){toast(err.message);b.disabled=false;b.textContent='存成新版本';}
   }
  });
  panel.querySelector('[data-pe=size]').addEventListener('input',e=>{E.size=Number(e.target.value);});
 }
 paint();load();
 return {reload:load};
}
