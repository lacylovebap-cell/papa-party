// 12.27-BOOK.1 跨主播點歌的「📖 歌本」：不離開彈窗，直接翻那位主播的歌本，選好一首就回到原本的地方。
// 順序、搜尋（歌名、歌手、歌詞、語言、標籤）跟他的歌本是同一支；一次讀 20 首，往下滑才讀下一批，翻過的先留著不重讀。
const KEEP_MS=300000;
export function createCrossBook({document,api,h,toast=()=>{},artistLabel=s=>String(s.artist||''),identity=()=>'',isComposing=()=>false,size=20}){
 const seen=new Map();let view=null,timer=null,watcher=null;
 const $=selector=>view?.box.querySelector(selector);
 // 彈窗被別的內容換掉，就當作已經關了
 const alive=v=>v===view&&!!v&&v.box.isConnected&&v.dialog.open&&v.identity===identity();

 function rowHtml(s){
  const on=s.songId===view.picked,tags=(s.tags||[]).slice(0,6).join('、'),info='<span class="cb-info"><b>'+h(s.title)+(s.crown?' 👑':'')+'</b><small>'+h([artistLabel(s),(Number(s.plays)||0)+' 次',tags].filter(Boolean).join(' · '))+'</small>'+(s.murmur?'<small class="cb-say">💬 '+h(s.murmur)+'</small>':'')+'</span>';
  return view.canPick?'<button type="button" class="cb-row'+(on?' is-on':'')+'" data-cb-song="'+h(s.songId)+'">'+info+'<em class="cb-pick">'+(on?'✓ 已選':'選這首')+'</em></button>':'<div class="cb-row">'+info+'</div>';
 }
 function paintTags(){
  const box=$('.cb-tags'),at=box.scrollLeft;box.hidden=!view.data.tagOptions.length;
  box.innerHTML=view.data.tagOptions.map(t=>'<button type="button" data-cb-tag="'+h(t)+'" aria-pressed="'+view.data.tags.includes(t)+'">'+h(t)+'</button>').join('');box.scrollLeft=at;
 }
 function paintCount(){
  const d=view.data,filtered=!!d.q||d.tags.length>0;
  $('.cb-count').innerHTML='<span aria-live="polite">'+(d.loading&&!d.rows.length?'讀取中…':(filtered?'找到 ':'共 ')+d.total+' 首')+(view.canPick?'':' · 暫停點歌中，先看看')+'</span>'+(filtered?'<button type="button" data-cb-clear>清除條件</button>':'');
 }
 // from＝從第幾首開始接在後面；0＝整個重畫
 function paintList(from=0){
  const d=view.data,list=$('.cb-list');
  if(!from){list.innerHTML='';if(!d.rows.length)list.innerHTML=d.error?'':'<p class="cb-empty">'+(d.loading?'讀取歌本中…':'找不到符合的歌，換個字或拿掉標籤試試')+'</p>';}
  list.querySelector('.cb-more')?.remove();
  if(d.rows.length>from)list.insertAdjacentHTML('beforeend',d.rows.slice(from).map(rowHtml).join(''));
  if(d.error)list.insertAdjacentHTML('beforeend','<div class="cb-more is-error"><p>'+h(d.error)+'</p><button type="button" data-cb-more>再試一次</button></div>');
  else if(d.rows.length<d.total)list.insertAdjacentHTML('beforeend','<div class="cb-more"><button type="button" data-cb-more>'+(d.loading?'讀取中…':'再看 '+Math.min(size,d.total-d.rows.length)+' 首')+'</button></div>');
  watch();
 }
 // 滑到底自動讀下一批；不支援的瀏覽器就按按鈕
 function watch(){
  watcher?.disconnect();watcher=null;const more=$('.cb-more:not(.is-error)'),Observer=document.defaultView?.IntersectionObserver;if(!more||!Observer||view.data.loading)return;
  watcher=new Observer(entries=>{if(entries.some(e=>e.isIntersecting))load(view.data.rows.length);},{root:$('.cb-list'),rootMargin:'160px'});watcher.observe(more);
 }
 async function load(offset=0){
  const v=view,d=v?.data;if(!v||d.loading&&offset)return;const ticket=++d.ticket;
  d.loading=true;d.error='';if(!offset){d.rows=[];d.total=0;$('.cb-list').scrollTop=0;}paintCount();paintList(offset);
  try{
   const r=await api({op:'playerRoomBook',streamer:v.room.slug,q:d.q,tags:d.tags,offset,limit:size});if(!alive(v)||ticket!==d.ticket)return;
   if(!Array.isArray(r?.rows)||r.rows.length>size||!Number.isSafeInteger(r.total)||r.total<0||r.rows.some(s=>typeof s?.songId!=='string'||typeof s.title!=='string'))throw Error('歌本資料不正確');
   const have=new Set(d.rows.map(s=>s.songId));d.rows.push(...r.rows.filter(s=>!have.has(s.songId)));d.total=r.rows.length?r.total:d.rows.length;d.at=Date.now();
   if(!offset&&Array.isArray(r.tagOptions)&&(!d.tagOptions.length||!d.q&&!d.tags.length))d.tagOptions=r.tagOptions.filter(t=>typeof t==='string'&&t).slice(0,60);
  }catch(error){if(!alive(v)||ticket!==d.ticket)return;d.error=error.message||'歌本讀不到，請再試一次';}
  d.loading=false;paintTags();paintCount();paintList(offset);
 }
 function search(wait=350){
  clearTimeout(timer);const v=view;timer=setTimeout(()=>{if(!alive(v))return;const q=$('.cb-q').value.trim().slice(0,100);if(q===v.data.q)return;v.data.q=q;load(0);},wait);
 }

 function close(back=true){
  const v=view;if(!v)return;clearTimeout(timer);watcher?.disconnect();watcher=null;v.data.scroll=v.box.querySelector('.cb-list')?.scrollTop||0;v.data.ticket++;v.data.loading=false;view=null;
  v.dialog.removeEventListener('cancel',v.onCancel);v.dialog.removeEventListener('close',v.onClose);
  if(!v.box.isConnected)return;v.box.remove();v.back.remove();v.title.textContent=v.oldTitle;v.body.scrollTop=v.scroll;if(back)v.focus?.();
 }
 // room＝{streamerId,slug,name}；onPick 給選到的那首；canPick=false 只能看（暫停點歌的主播）
 function open(room,{picked='',canPick=true,onPick=()=>{},focus=null}={}){
  close(false);const dialog=document.querySelector('#dialog'),body=dialog?.querySelector('.dialog-body'),title=dialog?.querySelector('.dialog-head h2');if(!dialog?.open||!body||!title)return;
  const who=identity(),old=seen.get(room.streamerId),keep=old&&old.who===who&&!old.error&&old.rows.length&&Date.now()-old.at<KEEP_MS,data=keep?old:{who,q:'',tags:[],rows:[],tagOptions:old?.who===who?old.tagOptions:[],total:0,loading:false,error:'',ticket:0,at:0,scroll:0};seen.set(room.streamerId,data);
  const box=document.createElement('section'),back=document.createElement('button');box.className='cb pa-slim';box.setAttribute('aria-label',room.name+'的歌本');
  box.innerHTML='<input type="search" class="cb-q" maxlength="100" enterkeyhint="search" autocomplete="off" placeholder="歌名、歌手、歌詞、標籤都能搜" aria-label="搜尋'+h(room.name)+'的歌本"><div class="cb-tags" role="group" aria-label="標籤，可多選"></div><div class="cb-count"></div><div class="cb-list" tabindex="-1"></div>';
  back.type='button';back.className='cb-back';back.setAttribute('aria-label','返回');back.textContent='‹';back.onclick=()=>close();
  view={room,picked,canPick,onPick,focus,data,dialog,body,title,box,back,identity:who,oldTitle:title.textContent,scroll:body.scrollTop};
  view.onCancel=e=>{if(view?.box.isConnected){e.preventDefault();close();}};view.onClose=()=>close(false);dialog.addEventListener('cancel',view.onCancel);dialog.addEventListener('close',view.onClose);
  title.textContent=room.name+'的歌本';title.before(back);body.append(box);body.scrollTop=0;$('.cb-q').value=data.q;
  box.addEventListener('click',e=>{
   const row=e.target.closest('[data-cb-song]');if(row){const song=view.data.rows.find(s=>s.songId===row.dataset.cbSong),pick=view.onPick;if(!song)return;close();pick(song);return;}
   const tag=e.target.closest('[data-cb-tag]');if(tag){const t=tag.dataset.cbTag,d=view.data;d.tags=d.tags.includes(t)?d.tags.filter(x=>x!==t):[...d.tags,t].slice(0,20);paintTags();load(0);return;}
   if(e.target.closest('[data-cb-clear]')){clearTimeout(timer);view.data.q='';view.data.tags=[];$('.cb-q').value='';paintTags();load(0);return;}
   if(e.target.closest('[data-cb-more]'))load(view.data.rows.length);
  });
  // 注音打到一半不搜，選好字才搜
  const input=$('.cb-q');input.addEventListener('input',e=>{if(!e.isComposing&&!isComposing(input))search();});input.addEventListener('compositionend',()=>search());
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!e.isComposing&&e.keyCode!==229&&!isComposing(input))search(0);}});
  if(keep){data.loading=false;paintTags();paintCount();paintList();$('.cb-list').scrollTop=data.scroll;}else load(0);
  back.focus({preventScroll:true});
 }
 return {open,close,reset(){close(false);seen.clear();},isOpen:()=>!!view?.box.isConnected};
}
