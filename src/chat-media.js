// 12.05-MEDIA.1 私訊附件：選檔、檢查、壓縮、直接上傳到 Cloudinary（不經過 PA Party 伺服器）、顯示。
// 圖片：最多 4 張、每張 10 MB 內，上傳前先縮到最長邊 1600px（省流量）；影片：1 支、100 MB 內、60 秒內。
export const MEDIA_RULES={maxImages:4,imageBytes:10*1024*1024,videoBytes:100*1024*1024,videoSeconds:60};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// 檢查使用者選的檔案；回傳 {kind,items:[{file,url,duration?}]}，不合規則就丟出中文錯誤。
export async function prepareFiles(fileList){
 const files=[...fileList||[]];if(!files.length)return null;
 const videos=files.filter(f=>f.type.startsWith('video/')),images=files.filter(f=>f.type.startsWith('image/')||/\.(heic|heif)$/i.test(f.name));
 if(videos.length+images.length!==files.length)throw Error('只能傳圖片或影片');
 if(videos.length&&(videos.length>1||images.length))throw Error('影片一次只能傳 1 支，而且不能跟圖片一起傳');
 if(images.length>MEDIA_RULES.maxImages)throw Error('圖片一次最多 4 張');
 if(videos.length){
  const f=videos[0];if(f.size>MEDIA_RULES.videoBytes)throw Error('影片要在 100 MB 以內');
  const url=URL.createObjectURL(f),duration=await videoDuration(url);
  if(duration&&duration>MEDIA_RULES.videoSeconds+0.5){URL.revokeObjectURL(url);throw Error('影片要在 60 秒以內（這支約 '+Math.round(duration)+' 秒）');}
  return {kind:'video',items:[{file:f,url,duration}]};
 }
 for(const f of images)if(f.size>MEDIA_RULES.imageBytes*2.5)throw Error('圖片太大了（每張請在 10 MB 左右以內）');
 return {kind:'image',items:images.map(file=>({file,url:URL.createObjectURL(file)}))};
}
function videoDuration(url){return new Promise(resolve=>{const v=document.createElement('video');v.preload='metadata';v.muted=true;const done=d=>{v.removeAttribute('src');resolve(Number.isFinite(d)?d:0);};v.onloadedmetadata=()=>done(v.duration);v.onerror=()=>done(0);setTimeout(()=>done(0),8000);v.src=url;});}

// 圖片先在手機上縮小（GIF 保留動畫不縮；瀏覽器讀不了的格式如 HEIC 就原檔上傳，由 Cloudinary 處理）。
async function shrinkImage(file){
 if(file.type==='image/gif')return file;
 try{
  const bmp=await createImageBitmap(file);const max=1600,scale=Math.min(1,max/Math.max(bmp.width,bmp.height));
  if(scale===1&&file.size<=1.5*1024*1024&&/jpe?g|webp/.test(file.type)){bmp.close?.();return file;}
  const c=document.createElement('canvas');c.width=Math.round(bmp.width*scale);c.height=Math.round(bmp.height*scale);
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close?.();
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.86));
  return blob&&blob.size<file.size?new File([blob],(file.name||'photo').replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'}):file;
 }catch{return file;}
}

// 上傳：先跟 PA Party 要簽名（只是一小段文字），再由手機直接傳到 Cloudinary。onProgress(0~1)。
export async function uploadAll(sel,{sign,onProgress=()=>{},signal}){
 const s=await sign(sel.kind,sel.items.length);const out=[];let done=0;const total=sel.items.length;
 for(let i=0;i<total;i++){
  const it=sel.items[i];const file=sel.kind==='image'?await shrinkImage(it.file):it.file;
  if(sel.kind==='image'&&file.size>s.maxBytes)throw Error('圖片要在 10 MB 以內');
  if(sel.kind==='video'&&file.size>s.maxBytes)throw Error('影片要在 100 MB 以內');
  const fd=new FormData();for(const [k,v] of Object.entries(s.items[i].fields))fd.append(k,v);fd.append('file',file);
  const r=await xhrUpload(s.uploadUrl,fd,p=>onProgress((done+p)/total),signal);
  if(!r?.public_id||!r?.signature)throw Error(r?.error?.message?'上傳失敗：'+r.error.message:'上傳失敗，請再試一次');
  out.push({public_id:r.public_id,version:String(r.version),signature:r.signature,resource_type:r.resource_type,format:String(r.format||'').toLowerCase(),bytes:r.bytes,width:r.width,height:r.height,duration:r.duration??it.duration??null});
  done++;onProgress(done/total);
 }
 return out;
}
function xhrUpload(url,fd,progress,signal){return new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open('POST',url);
 x.upload.onprogress=e=>{if(e.lengthComputable)progress(e.loaded/e.total);};
 x.onload=()=>{let j=null;try{j=JSON.parse(x.responseText);}catch{}if(x.status>=200&&x.status<300)resolve(j);else reject(Error(j?.error?.message?'上傳失敗：'+j.error.message:'上傳失敗（'+x.status+'），請再試一次'));};
 x.onerror=()=>reject(Error('網路中斷，上傳失敗，請再試一次'));x.onabort=()=>reject(Object.assign(Error('已取消上傳'),{aborted:true}));
 if(signal){if(signal.aborted){x.abort();return;}signal.addEventListener('abort',()=>x.abort(),{once:true});}
 x.send(fd);});}

// 訊息泡泡裡的附件。
export function mediaHtml(list){
 if(!Array.isArray(list)||!list.length)return '';
 if(list.some(m=>m.expired))return '<p class="chat-media-expired">📎 附件已過期（私訊附件保留 60 天）</p>';
 const v=list.find(m=>m.type==='video');
 if(v)return `<div class="chat-media chat-media-video"><video controls playsinline preload="none" poster="${esc(v.poster)}" src="${esc(v.url)}"></video></div>`;
 return `<div class="chat-media chat-media-n${Math.min(list.length,4)}">${list.map(m=>`<button type="button" class="chat-media-img" data-chat-full="${esc(m.full||m.url)}" aria-label="放大圖片"><img src="${esc(m.url)}" alt="圖片" loading="lazy" decoding="async"${m.w&&m.h?` width="${Math.round(m.w)}" height="${Math.round(m.h)}"`:''}></button>`).join('')}</div>`;
}
export function trayHtml(sel,progress=null){
 if(!sel)return '';
 return `<div class="chat-tray-items">${sel.items.map((it,i)=>sel.kind==='video'?`<div class="chat-tray-item"><video src="${esc(it.url)}" muted playsinline preload="metadata"></video><span class="chat-tray-badge">🎬${it.duration?Math.round(it.duration)+' 秒':''}</span>${progress==null?`<button type="button" class="chat-tray-x" data-chat-tray-x="${i}" aria-label="移除">✕</button>`:''}</div>`:`<div class="chat-tray-item"><img src="${esc(it.url)}" alt="">${progress==null?`<button type="button" class="chat-tray-x" data-chat-tray-x="${i}" aria-label="移除">✕</button>`:''}</div>`).join('')}</div>${progress==null?'':`<div class="chat-tray-progress"><i style="width:${Math.round(progress*100)}%"></i></div><button type="button" class="chat-tray-cancel" data-chat="cancelUpload">取消上傳</button>`}`;
}
export function revokeSel(sel){for(const it of sel?.items||[])try{URL.revokeObjectURL(it.url);}catch{}}
