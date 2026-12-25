// 12.25-LOVE.1 「這位玩家愛聽的歌」：新增待播按「更多」、主播後台玩家頁看到的是同一份。
//  最愛＝主播自己幫玩家記的（可以拖曳排順序，每位主播各記各的，玩家看不到）
//  沒點過的歌也能記：最上面的搜尋框直接找自己的歌本（12.25-FIND.1）
//  點過的＝這位玩家在同一個廳點過、唱完的歌，分成「你會唱」和「你還不會」，點最多的排前面；不顯示是在哪位主播那邊點的。
export const PLAYER_FAV_MAX=20,LOVE_TOP=3,LOVE_PAGE=20,LOVE_FIND=6;
const text=(v,max=200)=>typeof v==='string'&&v.length<=max;
const count=v=>Number.isSafeInteger(v)&&v>=0;
export const validFavIds=ids=>Array.isArray(ids)&&ids.length<=PLAYER_FAV_MAX&&ids.every(id=>text(id,128)&&id)&&new Set(ids).size===ids.length;
const knownRow=r=>r&&text(r.songId,128)&&r.songId&&text(r.title,1000)&&text(r.artist,1000)&&count(r.times);
const unknownRow=r=>r&&text(r.title,1000)&&r.title&&text(r.artist,1000)&&count(r.times)&&(r.variantId===undefined||/^[a-f0-9-]{36}$/.test(r.variantId))&&(r.lang===undefined||text(r.lang,60));
const list=(value,ok,max)=>{if(!value||!Array.isArray(value.rows)||value.rows.length>max||!count(value.total)||value.total<value.rows.length||!value.rows.every(ok))throw Error('愛聽的歌資料不正確');return {rows:value.rows.map(r=>({...r})),total:value.total};};
const byTimes=(a,b)=>b.times-a.times;

// 搜尋歌本：比對規則由外面給（跟其他選歌欄同一套），這裡只管順序：歌名一樣、開頭一樣、有這幾個字、歌手、其他。
const BY_ARTIST=3,low=v=>String(v||'').trim().toLocaleLowerCase();
const rank=(s,q)=>{const title=low(s?.title);return title===q?0:title.startsWith(q)?1:title.includes(q)?2:low(s?.artist).includes(q)?BY_ARTIST:4;};
export function loveMatches(songs,query,match){
 const q=low(query);if(!q)return [];
 return songs.filter(s=>match(s,query)).map((s,i)=>[rank(s,q),i,s]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
}

// 換登入身分、換主播就清掉；同一位玩家 5 分鐘內不重複讀。
export function createPlayerLoves({api,identity,local=()=>null,now=()=>Date.now(),ttl=300000,onChange=()=>{}}){
 let key=null,cache=new Map(),pending=new Map();
 const ensure=()=>{const next=identity();if(next!==key){key=next;cache=new Map();pending=new Map();}return key;};
 const get=playerId=>{ensure();return cache.get(playerId)?.data||null;};
 const put=(playerId,data)=>{cache.set(playerId,{data,at:now()});if(cache.size>60)cache.delete(cache.keys().next().value);onChange(playerId);return data;};
 const favIds=playerId=>(get(playerId)?.favs||[]).map(f=>f.songId);
 const isFav=(playerId,songId)=>favIds(playerId).includes(songId);
 function clean(result){
  if(!Array.isArray(result?.favs)||!validFavIds(result.favs.map(f=>f?.songId))||!result.favs.every(f=>count(f.times))||!Array.isArray(result.artists)||result.artists.length>6||!result.artists.every(a=>a&&text(a.name,60)&&count(a.times)))throw Error('愛聽的歌資料不正確');
  return {favs:result.favs.map(f=>({songId:f.songId,times:f.times})),artists:result.artists.map(a=>({name:a.name,times:a.times})),known:list(result.known,knownRow,LOVE_PAGE),unknown:list(result.unknown,unknownRow,LOVE_PAGE)};
 }
 async function load(playerId,force=false){
  const scope=ensure();if(!playerId)return null;
  const hit=cache.get(playerId),demo=local(playerId);
  if(demo)return hit&&!force?hit.data:put(playerId,{...demo,favs:hit?.data.favs||demo.favs||[]});
  if(!force&&hit&&now()-hit.at<ttl)return hit.data;
  if(pending.has(playerId))return pending.get(playerId);
  const job=Promise.resolve(api({op:'playerLoves',playerId,management:true})).then(result=>{const data=clean(result);if(scope===identity())put(playerId,data);return data;}).finally(()=>pending.delete(playerId));
  pending.set(playerId,job);return job;
 }
 async function page(playerId,section,index){
  if(!['known','unknown'].includes(section)||!count(index))throw Error('頁碼不正確');
  const demo=local(playerId);if(demo){const rows=(demo.all?.[section]||[]).filter(r=>section!=='known'||!isFav(playerId,r.songId));return {rows:rows.slice(index*LOVE_PAGE,(index+1)*LOVE_PAGE),total:rows.length};}
  return list(await api({op:'playerLoves',playerId,section,page:index,management:true}),section==='known'?knownRow:unknownRow,LOVE_PAGE);
 }
 // 伺服器回的是最後的順序；次數沿用原本查到的。
 const settle=(playerId,data,ids)=>put(playerId,{...data,favs:ids.map(id=>data.favs.find(f=>f.songId===id)||{songId:id,times:data.known.rows.find(r=>r.songId===id)?.times||0})});
 // 畫面先變，伺服器沒存到就還原。
 async function save(playerId,before,next,body){
  const scope=ensure();put(playerId,next);if(local(playerId))return favIds(playerId);
  try{const result=await api({...body,playerId,management:true});if(!validFavIds(result?.songIds))throw Error('最愛歌曲資料不正確');if(scope===identity())settle(playerId,get(playerId)||next,result.songIds);return [...result.songIds];}
  catch(error){if(scope===identity())put(playerId,before);throw error;}
 }
 async function setFav(playerId,row,on){
  if(!playerId||!row?.songId)throw Error('請先選玩家和歌曲');
  const before=await load(playerId),has=before.favs.some(f=>f.songId===row.songId);if(has===on)return favIds(playerId);
  if(on&&before.favs.length>=PLAYER_FAV_MAX)throw Error('每位玩家最多記 '+PLAYER_FAV_MAX+' 首最愛');
  const known=before.known.rows.find(r=>r.songId===row.songId),times=known?.times??before.favs.find(f=>f.songId===row.songId)?.times??row.times??0;
  // 記成最愛的歌就從「點過的」拿掉，免得同一首出現兩次；取消時放回原本的位置。
  const next=on?{...before,favs:[...before.favs,{songId:row.songId,times}],known:known?{rows:before.known.rows.filter(r=>r!==known),total:before.known.total-1}:before.known}
   :{...before,favs:before.favs.filter(f=>f.songId!==row.songId),known:times&&row.title?{rows:[...before.known.rows,{songId:row.songId,title:row.title,artist:row.artist||'',times}].sort(byTimes),total:before.known.total+1}:before.known};
  return save(playerId,before,next,{op:'playerFavSet',songId:row.songId,on});
 }
 async function order(playerId,ids){
  const before=await load(playerId),now=before.favs.map(f=>f.songId);
  if(!validFavIds(ids)||ids.length!==now.length||ids.some(id=>!now.includes(id)))throw Error('順序已經有變動，請再排一次');
  if(ids.every((id,i)=>id===now[i]))return now;
  return save(playerId,before,{...before,favs:ids.map(id=>before.favs.find(f=>f.songId===id))},{op:'playerFavOrder',songIds:ids});
 }
 return {get,load,page,setFav,order,favIds,isFav};
}

// 畫面：掛在哪個容器就在哪裡畫，新增待播和玩家頁共用。
export function createLovesPanel({document,h,loves,song,artistLabel=s=>s.artist,toast,practice,pick,search=()=>[]}){
 const $=(root,q)=>root.querySelector(q);
 let view=null;
 const live=()=>view&&view.root.isConnected;
 const usable=s=>s&&!s.deleted&&!s.disabled&&s.active!==false&&s.available!==false;
 const times=n=>n?' · 點過 '+n+' 次':'';
 const addButton=id=>{const on=pick.has(id,view.playerId);return '<button type="button" class="lv-add'+(on?' is-in':'')+'" data-lv="pick" data-id="'+h(id)+'" aria-pressed="'+on+'">'+(on?'✓ 已加入':'加入')+'</button>';};
 const line=(title,sub,{left='',right='',fresh=9999}={})=>'<div class="lv-row'+(fresh<1400?' is-new" style="animation-delay:-'+Math.max(0,fresh)+'ms':'')+'">'+left+'<span class="lv-t"><b>'+h(title)+'</b><small>'+h(sub)+'</small></span>'+right+'</div>';
 function favHtml(data){
  const rows=data.favs.map(f=>({...f,item:song(f.songId)})).filter(f=>usable(f.item)),gone=data.favs.length-rows.length;
  const head='<div class="lv-cap"><b>★ 最愛 '+rows.length+' 首</b>'+(rows.length>1?'<button type="button" class="lv-ghost" data-lv="sort" aria-pressed="'+view.sorting+'">'+(view.sorting?'排好了':'調整順序')+'</button>':'')+'</div>';
  if(!rows.length)return head+'<p class="lv-note">還沒記。用上面的搜尋找歌'+(data.known.total?'，或點下面歌名旁的 ☆':'，按「記成最愛」')+'。</p>';
  if(view.sorting)return head+'<p class="lv-note">按住 ≡ 上下拖，最上面＝最愛。前 '+LOVE_TOP+' 首加待播時會先出現。</p><div class="lv-sort">'+rows.map((f,i)=>'<div class="lv-row lv-drag" data-id="'+h(f.songId)+'"><span class="lv-no">'+(i+1)+'</span><span class="lv-t"><b>'+h(f.item.title)+'</b><small>'+h(artistLabel(f.item))+'</small></span><button type="button" class="lv-ic" data-lv="unfav" data-id="'+h(f.songId)+'" aria-label="移出最愛" title="移出最愛">✕</button><button type="button" class="lv-grip" data-lv-grip aria-label="'+h(f.item.title)+'：按住拖曳，或用上下鍵調整順序" title="按住拖曳">≡</button></div>').join('')+'</div>';
  return head+rows.map((f,i)=>line(f.item.title,artistLabel(f.item)+times(f.times),{fresh:view.fresh?.id===f.songId?Date.now()-view.fresh.at:9999,left:'<span class="lv-no">'+(i+1)+'</span>',right:'<button type="button" class="lv-star" data-lv="unfav" data-id="'+h(f.songId)+'" aria-pressed="true" aria-label="移出最愛" title="移出最愛">★</button>'+addButton(f.songId)})).join('')+(gone?'<p class="lv-note">另有 '+gone+' 首已經不在歌本</p>':'');
 }
 const knownLine=r=>{const s=song(r.songId);return line(s?.title||r.title,(s?artistLabel(s):r.artist)+times(r.times),{right:'<button type="button" class="lv-star" data-lv="fav" data-id="'+h(r.songId)+'" data-title="'+h(r.title)+'" data-artist="'+h(r.artist)+'" data-times="'+r.times+'" aria-pressed="false" aria-label="記成最愛" title="記成最愛">☆</button>'+(usable(s)?addButton(r.songId):'')});};
 const unknownLine=(r,i)=>{const on=practice.has(r);return line(r.title,r.artist+times(r.times),{right:'<button type="button" class="lv-ghost'+(on?' is-in':'')+'" data-lv="practice" data-i="'+i+'"'+(on?' disabled':'')+'>'+(on?'✓ 在待練區':'加入待練區')+'</button>'});};
 // 先給前幾首；按「看全部」才一頁一頁讀，可以直接跳頁。
 function sectionHtml(section,data,title,hint,row,empty){
  const more=view.more[section],rows=more?more.rows:data.rows,total=more?more.total:data.total,pages=Math.max(1,Math.ceil(total/LOVE_PAGE));
  const head='<div class="lv-cap"><b>'+title+' '+total+' 首</b><span>'+hint+'</span></div>';
  if(!total)return empty?head+'<p class="lv-note">'+empty+'</p>':'';
  const body=more?.loading?'<p class="lv-note" role="status">讀取中…</p>':more?.error?'<p class="error">'+h(more.error)+'</p>':rows.map(row).join('');
  if(!more)return head+body+(total>rows.length?'<button type="button" class="lv-more" data-lv="more" data-s="'+section+'">看全部 '+total+' 首</button>':'');
  return head+body+'<div class="pagination lv-pages"><button type="button" class="tiny" data-lv="page" data-s="'+section+'" data-n="'+(more.page-1)+'"'+(more.page?'':' disabled')+'>上一頁</button><label class="page-jump">頁碼<input type="number" min="1" max="'+pages+'" value="'+(more.page+1)+'" data-page-key="loves" data-lv-page="'+section+'" aria-label="跳至頁碼"><button type="button" class="tiny" data-lv="jump" data-s="'+section+'">跳頁</button></label><small>共 '+pages+' 頁</small><button type="button" class="tiny" data-lv="page" data-s="'+section+'" data-n="'+(more.page+1)+'"'+(more.page+1<pages?'':' disabled')+'>下一頁</button><button type="button" class="tiny" data-lv="less" data-s="'+section+'">收起</button></div>';
 }
 // 搜尋框自己一塊，下面重畫時不會收掉打到一半的字。
 function paintFind(){
  const box=$(view.root,'.lv-hits');if(!box)return;const q=view.query.trim();$(view.root,'.lv-find').hidden=view.sorting||!loves.get(view.playerId);$(view.root,'.lv-wipe').hidden=!view.query;
  if(!q){box.innerHTML='';return;}
  const rows=search(q).filter(usable),favs=loves.favIds(view.playerId);
  box.innerHTML=(rows.slice(0,LOVE_FIND).map(s=>{const on=favs.includes(s.songId);return line(s.title,artistLabel(s),{right:'<button type="button" class="lv-add'+(on?' is-in':'')+'" data-lv="mark" data-id="'+h(s.songId)+'"'+(on?' disabled':'')+'>'+(on?'✓ 已是最愛':'記成最愛')+'</button>'});}).join('')||'<p class="lv-note">歌本裡找不到這首。</p>')
   +(rows.length>LOVE_FIND?'<p class="lv-note">還有 '+(rows.length-LOVE_FIND)+' 首，多打幾個字就找得到。</p>':'');
 }
 function paint(){
  if(!live())return;const data=loves.get(view.playerId),out=$(view.root,'.lv-out');paintFind();
  if(!data){out.innerHTML=view.error?'<p class="error">'+h(view.error)+'</p><button type="button" class="lv-ghost" data-lv="retry">重新讀取</button>':'<p class="lv-note" role="status">讀取中…</p>';return;}
  view.unknown=view.more.unknown?view.more.unknown.rows:data.unknown.rows;
  out.innerHTML=favHtml(data)
   +sectionHtml('known',data.known,data.favs.length?'其他點過的，你會唱':'點過的，你會唱',data.known.total?'☆ 記成最愛':'',knownLine,data.favs.length||data.unknown.total?'':'這位玩家還沒有唱完的歌。')
   +sectionHtml('unknown',data.unknown,'點過的，你還不會','',unknownLine,'')
   +(data.artists.length?'<div class="lv-cap"><b>常點的歌手</b></div><div class="lv-chips">'+data.artists.map(a=>'<span>'+h(a.name)+' '+a.times+' 次</span>').join('')+'</div>':'');
 }
 async function read(force=false){const v=view;v.error='';paint();try{await loves.load(v.playerId,force);}catch(error){v.error=error.message||'讀取失敗';}if(view===v)paint();}
 async function openPage(section,index){
  const v=view,more=v.more[section]={...(v.more[section]||{rows:[],total:loves.get(v.playerId)?.[section].total||0}),page:index,loading:true,error:''};paint();
  try{const result=await loves.page(v.playerId,section,index),last=Math.max(0,Math.ceil(result.total/LOVE_PAGE)-1);if(view!==v||v.more[section]!==more)return;if(index>last)return openPage(section,last);Object.assign(more,result,{loading:false});}
  catch(error){Object.assign(more,{loading:false,error:error.message||'讀取失敗'});}
  if(view===v)paint();
 }
 const fail=error=>{toast(error.message);paint();};
 async function star(b,on){
  const id=b.dataset.id,item=song(id),row={songId:id,title:item?.title||b.dataset.title||'',artist:item?.artist||b.dataset.artist||'',times:Number(b.dataset.times)||undefined},v=view,job=loves.setFav(v.playerId,row,on);
  await job;if(view!==v)return;
  // 正在看全部的那一段跟著少一首／多一首，重讀那一頁才不會對不上。
  if(v.more.known)await openPage('known',v.more.known.page);else paint();toast(on?'已記成最愛':'已移出最愛');
 }
 // 從搜尋記下來的：清單沒列到的點過次數，重讀一次才會對。
 async function mark(b){
  const {playerId}=view,id=b.dataset.id,item=song(id),known=loves.get(playerId)?.known;b.disabled=true;
  await loves.setFav(playerId,{songId:id,title:item?.title||'',artist:item?.artist||''},true);
  toast('已記成最愛：'+(item?.title||''));if(view?.playerId!==playerId)return;
  // 搜歌名的，記好就收起來；搜歌手的留著，方便接著挑下一首。
  view.fresh={id,at:Date.now()};if(rank(item,low(view.query))!==BY_ARTIST)setQuery('');
  if(known&&known.total>known.rows.length&&!known.rows.some(r=>r.songId===id))await loves.load(playerId,true).catch(()=>{});
  if(view?.playerId!==playerId)return;if(view.more.known)await openPage('known',view.more.known.page);else paint();
 }
 function setQuery(q){view.query=q;const input=$(view.root,'[data-lv-find]');if(input&&input.value!==q)input.value=q;paintFind();}
 // 注音打到一半還不是字：先留著上一次的結果，不要閃「找不到」。
 function onInput(e){
  if(!live()||!e.target.matches('[data-lv-find]'))return;const q=e.target.value;
  if(e.type==='input'&&e.isComposing&&q.trim()&&!search(q).some(usable))return;
  setQuery(q);
 }
 function onClick(e){
  const b=e.target.closest('[data-lv]');if(!b||!live())return;const act=b.dataset.lv,s=b.dataset.s;
  if(act==='pick'){pick.toggle(b.dataset.id,view.playerId);paint();}
  else if(act==='fav'||act==='unfav')star(b,act==='fav').catch(fail);
  else if(act==='mark')mark(b).catch(fail);
  else if(act==='wipe'){setQuery('');$(view.root,'[data-lv-find]').focus();}
  else if(act==='sort'){view.sorting=!view.sorting;paint();}
  else if(act==='more')openPage(s,0);
  else if(act==='less'){delete view.more[s];paint();}
  else if(act==='page')openPage(s,Math.max(0,Number(b.dataset.n)||0));
  else if(act==='jump')jump(b.closest('.lv-pages').querySelector('input'));
  else if(act==='retry')read(true);
  else if(act==='practice'){const row=view.unknown[Number(b.dataset.i)];if(row){b.disabled=true;Promise.resolve(practice.add(row)).catch(fail).finally(()=>paint());}}
 }
 function jump(input){const n=Number(input.value),max=Number(input.max);if(!Number.isSafeInteger(n)||n<1||n>max)return toast('請輸入 1 到 '+max+' 的頁碼');openPage(input.dataset.lvPage,n-1);}
 function onKey(e){
  // 新增待播的視窗是表單：在搜尋框按 Enter 不能把待播送出去。
  if(e.key==='Enter'&&e.target.matches('[data-lv-find]')){if(e.isComposing)return;e.preventDefault();if(document.defaultView.matchMedia('(pointer:coarse)').matches)e.target.blur();return;}
  if(e.key==='Enter'&&e.target.matches('[data-lv-page]')&&!e.isComposing){e.preventDefault();jump(e.target);return;}
  const grip=e.target.closest('[data-lv-grip]');if(!grip||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();
  const row=grip.closest('.lv-drag'),other=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling;if(!other)return;
  if(e.key==='ArrowUp')other.before(row);else other.after(row);renumber(row.parentElement);grip.focus();drop(row.parentElement);
 }
 const renumber=box=>[...box.children].forEach((row,i)=>{row.querySelector('.lv-no').textContent=i+1;});
 function drop(box){
  // 已經不在歌本、沒列出來的最愛接在後面，順序照舊。
  const shown=[...box.children].map(r=>r.dataset.id),ids=[...shown,...loves.favIds(view.playerId).filter(id=>!shown.includes(id))];
  loves.order(view.playerId,ids).catch(fail);
 }
 // 手指／滑鼠拖曳：抓著 ≡ 才會動，其他地方照常滑頁面；拖到邊緣會自動捲動。
 function onDown(e){
  const grip=e.target.closest('[data-lv-grip]');if(!grip||e.button)return;e.preventDefault();
  const row=grip.closest('.lv-drag'),box=row.parentElement,win=document.defaultView;let y=e.clientY,frame=0;
  const scroller=(()=>{for(let el=box;el;el=el.parentElement)if(el.scrollHeight>el.clientHeight+4&&/auto|scroll/.test(win.getComputedStyle(el).overflowY))return el;return document.scrollingElement;})();
  row.classList.add('is-moving');
  const place=()=>{for(const other of box.children){if(other===row)continue;const r=other.getBoundingClientRect(),above=other.compareDocumentPosition(row)&4;if(above&&y<r.top+r.height/2){other.before(row);break;}if(!above&&y>r.top+r.height/2){let last=other;while(last.nextElementSibling&&y>last.nextElementSibling.getBoundingClientRect().top+last.nextElementSibling.getBoundingClientRect().height/2)last=last.nextElementSibling;last.after(row);break;}}renumber(box);};
  const edge=()=>{const r=scroller===document.scrollingElement?{top:0,bottom:win.innerHeight}:scroller.getBoundingClientRect(),d=y<r.top+56?-7:y>r.bottom-56?7:0;if(d){scroller.scrollTop+=d;place();}frame=win.requestAnimationFrame(edge);};
  const move=ev=>{if(ev.pointerId!==e.pointerId)return;y=ev.clientY;place();};
  const end=ev=>{if(ev.pointerId!==e.pointerId)return;win.cancelAnimationFrame(frame);document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',end);document.removeEventListener('pointercancel',end);row.classList.remove('is-moving');if(live()&&box.isConnected)drop(box);};
  document.addEventListener('pointermove',move);document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);frame=win.requestAnimationFrame(edge);
 }
 function mount(root,{playerId,sorting=false,keepQuery=false}){
  if(!root)return;const same=view&&view.playerId===playerId;
  // 同一位玩家重畫頁面時，保留正在排序、正在看第幾頁。
  view={root,playerId,sorting:same?view.sorting:sorting,more:same?view.more:{},query:same&&keepQuery?view.query:'',fresh:null,unknown:[],error:''};root.classList.add('lv');
  if(!root.dataset.lvReady){root.dataset.lvReady='1';root.innerHTML='<div class="lv-find" hidden><input type="search" data-lv-find autocomplete="off" enterkeyhint="search" maxlength="60" placeholder="搜尋歌本，直接記成最愛" aria-label="搜尋歌本，記成這位玩家的最愛"><button type="button" class="lv-wipe" data-lv="wipe" aria-label="清除搜尋" title="清除搜尋" hidden>✕</button><div class="lv-hits"></div></div><div class="lv-out"></div>';root.addEventListener('input',onInput);root.addEventListener('compositionend',onInput);root.addEventListener('click',onClick);root.addEventListener('keydown',onKey);root.addEventListener('pointerdown',onDown);}
  $(root,'[data-lv-find]').value=view.query;
  return read();
 }
 return {mount,paint,reset(){view=null;}};
}
