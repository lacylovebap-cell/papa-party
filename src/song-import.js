// 12.28-IMP.1 批量匯入歌本：整份歌單貼上來 → 自己分好堆 → 按一次分批加完。
// 曲庫有的直接用曲庫的資料；像打錯字、沒寫歌手的點一下就好；曲庫沒有的照主播寫的加，系統再自己核對。
// 按了「批量匯入」才下載這個檔案。分堆在瀏覽器裡算；中途斷線再按一次會接著加，同一首不會重複。
import {createSongIndex,readSongList,createSongSorter,guessDetails,officialArtist,MAX_LINES} from './song-import-core.js?v=12.28-IMP.1';
import {fold,loose,bareTitle,tidySinger} from './song-match.js?v=12.28-IMP.1';

const BATCH=50,PAGE=60,KEEP_MS=1800000,GAP_MS=3300;
const LANGS=['華語','台語','英語','日語','韓語','粵語','客語','泰語','越南語','其他'];
const TABS=[['same','曲庫有'],['ask','要看一下'],['new','曲庫沒有'],['have','已經有了']];
const EXAMPLE='把整份歌單貼在這裡，例如：\n\n告白氣球 周杰倫\n小幸運 - 田馥甄\nA-Lin：給我一個理由忘記、有一種悲傷\n勇氣';

export function createSongImport({document,api,h,modal,toast=()=>{},songs=()=>[],hasTags=()=>false,identity=()=>'',refresh=async()=>{},removeSongs=async()=>{},updateSongs=null,confirm=()=>true,showBook=()=>{},fetchImpl=(...a)=>fetch(...a),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 let work=null,box=null,dialog=null,known=null,looking=false,watcher=null;
 const $=selector=>box?.querySelector(selector),frame=()=>sleep(0),alive=()=>!!box?.isConnected&&!!dialog?.open;

 // ── 每一首現在是什麼狀態 ──
 const fresh=()=>({who:identity(),at:Date.now(),step:'paste',text:'',tab:'same',rows:[],skipped:[],shown:PAGE,takeTags:!hasTags(),adding:null,error:'',result:null,lookups:0});
 const judge=row=>Object.assign(row,{why:'',match:null,options:[],filled:false,typo:false,version2:false},work.sort(row));
 const settled=row=>row.done||row.state!=='ask'||!!row.pick;
 // 要送出去的內容；不加的回 null
 function itemOf(row){
  if(row.done||row.state==='have')return null;
  const pick=row.pick,own=row.tags.length||!work.takeTags?{tags:row.tags}:{},more={...(row.isNew?{isNew:true}:{}),...(row.murmur?{murmur:row.murmur}:{})};
  if(row.state==='same'&&row.on)return {k:row.i,v:row.match.id,...own,...more};
  if(row.state==='ask'){if(!pick||pick.type==='skip')return null;if(pick.type==='lib')return {k:row.i,v:row.options[pick.n].id,...own,...more};}
  else if(!(row.state==='new'&&row.on))return null;
  const title=(pick?.title??row.title).trim(),artist=(pick?.artist??row.artist).trim();if(!title||!artist)return null;
  const d=guessDetails({...row,title,artist},work.index);
  return {k:row.i,title,artist:officialArtist(artist,work.index),lang:row.lang||d.lang,type:row.type||d.type,version:row.version||'',tags:row.tags,...more};
 }
 // 要加的清單。兩行選到同一首（告白氣球、告白汽球）只送一次，twins 是跟著它一起算好的
 function plan(){
  const seen=new Map();for(const row of work.rows){const item=itemOf(row);if(!item)continue;const key=item.v||loose(item.title)+'|'+fold(item.artist)+'|'+fold(item.version),old=seen.get(key);if(old)old.twins.push(row);else seen.set(key,{row,item,twins:[]});}
  return [...seen.values()];
 }
 const tally=()=>{const n={same:0,ask:0,asked:0,new:0,have:0,ready:plan().length};for(const r of work.rows){if(r.done)continue;if(r.state==='ask'){n.asked++;if(!r.pick)n.ask++;}else n[r.state]++;}return n;};
 const picked=r=>r.pick?.type==='lib'?r.options[r.pick.n]:r.pick?.type==='own'?{title:r.pick.title??r.title,artist:r.pick.artist??r.artist}:null;

 // ── 畫面 ──
 function paint(){if(!alive())return;box.dataset.step=work.step;watcher?.disconnect();if(work.adding){box.dataset.step='adding';paintAdding();}else if(work.step==='paste')paintPaste();else if(work.step==='done')paintDone();else paintSort();}
 function paintPaste(){
  box.innerHTML='<textarea class="si-text" rows="10" spellcheck="false" autocapitalize="off" aria-label="歌單" placeholder="'+h(EXAMPLE)+'"></textarea>'
   +'<p class="si-note">手機備忘錄、Excel、LINE 都能整份複製過來。歌名歌手誰先誰後、有沒有編號都可以。<b>不知道歌手就不用寫</b>，曲庫有的會自己補上。</p>'
   +'<p class="si-bad" role="alert"></p><div class="si-foot"><button type="button" data-si="clip">貼上</button><button type="button" class="primary" data-si="read">開始整理</button></div>';
  const text=$('.si-text');text.value=work.text;if(!globalThis.navigator?.clipboard?.readText)$('[data-si=clip]').hidden=true;
  text.addEventListener('input',()=>{work.text=text.value;countLines();});countLines();
 }
 const lineCount=()=>work.text.split(/\r\n|\r|\n/).filter(x=>x.trim()).length;
 function countLines(){const n=lineCount(),b=$('[data-si=read]');if(b&&!b.dataset.busy)b.textContent=n>1?'開始整理（'+n+' 行）':'開始整理';}
 const say=text=>{const e=$('.si-bad');if(e)e.textContent=text||'';};

 function paintSort(){
  const n=tally();
  box.innerHTML='<div class="si-tiles" role="tablist" aria-label="整理結果"></div><div class="si-hint"></div><div class="si-list" tabindex="-1"></div><p class="si-bad" role="alert"></p><div class="si-foot"></div>';
  if(!n[work.tab]&&!(work.tab==='ask'&&n.asked))work.tab=TABS.map(t=>t[0]).find(t=>t==='ask'?n.asked:n[t])||'same';
  paintTiles();paintHint();paintList();paintFoot();if(work.error)say(work.error);lookup();
 }
 function paintTiles(){
  const n=tally(),e=$('.si-tiles');if(!e)return;
  e.innerHTML=TABS.map(([id,name])=>{const all=id==='ask'?n.asked:n[id],show=id==='ask'?(n.asked&&!n.ask?'✓':n.ask):n[id];return '<button type="button" role="tab" data-si-tab="'+id+'" aria-selected="'+(work.tab===id)+'"'+(all?'':' disabled')+(id==='ask'&&n.ask?' class="is-hot"':'')+'><b>'+show+'</b><span>'+name+'</span></button>';}).join('');
 }
 function paintHint(){
  const e=$('.si-hint'),rows=work.rows.filter(r=>!r.done);if(!e)return;let html='';
  if(work.tab==='same'){const filled=rows.filter(r=>r.state==='same'&&r.filled).length;html='<span>直接用曲庫的資料，語言、歌手類型、歌詞都會帶好。'+(filled?'<b>有 '+filled+' 首只寫歌名，歌手是系統補的</b>，看一眼對不對。':'')+'</span><label class="check-row"><input type="checkbox" data-si-tags'+(work.takeTags?' checked':'')+'>標籤也照曲庫的</label>';}
  else if(work.tab==='ask'){
   const typo=rows.filter(r=>canTakeFirst(r,'typo')).length,first=rows.filter(r=>canTakeFirst(r,'found')).length;
   html='<span>點一個就好，沒選的先不加。</span>'+(typo>2?'<button type="button" data-si="alltypo">像打錯字的都改成曲庫的（'+typo+'）</button>':'')+(first>2?'<button type="button" data-si="allfound">歌手都用查到的第一個（'+first+'）</button>':'');}
  else if(work.tab==='new')html='<span>照你寫的加，系統會自己核對歌名歌手。字點一下就能改。</span>'+(rows.filter(r=>r.state==='new').length>2?'<button type="button" data-si="swapall">歌名歌手顛倒了？全部對調</button>':'');
  else{const more=rows.filter(canUpdate).length;html='<span>歌本裡已經有這些歌，會自動跳過。</span>'+(more&&updateSongs?'<button type="button" data-si="update">用這次貼的標籤、碎碎念更新（'+more+'）</button>':'');}
  e.innerHTML=html;
 }
 const canTakeFirst=(r,kind)=>r.state==='ask'&&!r.pick&&(kind==='typo'?(r.why==='title'||r.why==='singer')&&r.options.length:r.why==='artist'&&!r.options.length&&r.found?.length);
 const canUpdate=r=>r.state==='have'&&!r.updated&&(r.tags.length||r.murmur||r.isNew);
 const listOf=()=>work.rows.filter(r=>r.state===work.tab&&!r.done).sort((a,b)=>work.tab==='same'?(b.filled?1:0)-(a.filled?1:0)||a.i-b.i:a.i-b.i);

 function paintList(from=0){
  const e=$('.si-list'),rows=listOf();if(!e)return;if(!from){e.innerHTML='';e.scrollTop=0;work.shown=PAGE;}
  e.querySelector('.si-more')?.remove();e.querySelector('.si-skip')?.remove();
  e.insertAdjacentHTML('beforeend',rows.slice(from,work.shown).map(rowHtml).join('')||(from?'':'<p class="si-empty">這一堆沒有歌</p>'));
  if(rows.length>work.shown){e.insertAdjacentHTML('beforeend','<button type="button" class="si-more" data-si="more">再看 '+Math.min(PAGE,rows.length-work.shown)+' 首</button>');watch();}
  else if(work.skipped.length)e.insertAdjacentHTML('beforeend','<details class="si-skip"><summary>有 '+work.skipped.length+' 行看起來是標題或說明，沒有當成歌</summary>'+work.skipped.map((s,i)=>'<div><span>'+h(s.raw)+'</span><button type="button" data-si-song="'+i+'">這是歌</button></div>').join('')+'</details>');
 }
 function watch(){const more=$('.si-more'),Observer=document.defaultView?.IntersectionObserver;watcher?.disconnect();if(!more||!Observer)return;watcher=new Observer(list=>{if(list.some(x=>x.isIntersecting))showMore();},{root:$('.si-list'),rootMargin:'200px'});watcher.observe(more);}
 function showMore(){const from=work.shown;work.shown+=PAGE;paintList(from);}

 const typedDiffers=r=>r.match&&(fold(r.title)!==fold(r.match.title)||r.artist&&fold(officialArtist(r.artist,work.index))!==fold(r.match.artist));
 const label=(title,artist)=>'<b>'+h(title)+'</b><small>'+h(artist||'')+'</small>';
 function rowHtml(r){
  if(r.state==='ask')return cardHtml(r);
  if(r.state==='have')return '<div class="si-row">'+'<span class="si-name">'+label(r.match?.title||r.title,r.match?.artist||r.artist)+'</span>'+(r.updated?'<em>已更新</em>':'')+'</div>';
  const box='<input type="checkbox" data-si-on="'+r.i+'"'+(r.on?' checked':'')+' aria-label="加入'+h(r.title)+'">';
  if(r.state==='same')return '<div class="si-row"><label>'+box+'<span class="si-name">'+label(r.match.title,r.match.artist+(r.match.version?' · '+r.match.version:''))+(typedDiffers(r)?'<small class="si-from">你寫：'+h([r.title,r.artist].filter(Boolean).join(' '))+'</small>':'')+'</span></label>'+(r.filled?'<button type="button" class="si-mini" data-si-other="'+r.i+'">換歌手</button>':'')+'</div>';
  const d=guessDetails(r,work.index),lang=r.lang||d.lang,langs=LANGS.includes(lang)?LANGS:[lang,...LANGS];
  return '<div class="si-row si-edit">'+box+'<input type="text" data-si-title="'+r.i+'" value="'+h(r.title)+'" maxlength="200" aria-label="歌名"><button type="button" class="si-swap" data-si-swap="'+r.i+'" aria-label="歌名和歌手對調">⇄</button><input type="text" data-si-artist="'+r.i+'" value="'+h(r.artist)+'" maxlength="200" aria-label="歌手"><select data-si-lang="'+r.i+'" aria-label="語言">'+langs.map(l=>'<option'+(l===lang?' selected':'')+'>'+h(l)+'</option>').join('')+'</select>'+(r.version?'<small class="si-from">'+h(r.version)+(r.near?'（曲庫有這首，沒有這個版本）':'')+'</small>':'')+'</div>';
 }
 const WHY={title:'曲庫有一首很像的，是不是打錯字？',singer:'歌手跟曲庫的不太一樣，是同一首嗎？',others:'曲庫的這首是別人唱的，你唱哪一位的？',which:'好幾位歌手唱過，你唱哪一位的？',artist:'曲庫沒有這首，要補一下歌手',odd:'這一行看不太懂，幫忙分一下歌名和歌手'};
 function cardHtml(r){
  const on=(type,n)=>r.pick?.type===type&&(n===undefined||r.pick.n===n),chip=(attr,pressed,html)=>'<button type="button" '+attr+' aria-pressed="'+!!pressed+'">'+html+'</button>',id=' data-si-row="'+r.i+'"';
  const lib=r.options.map((o,n)=>chip('data-si-lib="'+n+'"'+id,on('lib',n),(r.why==='others'||r.why==='which'?'':'<b>'+h(o.title)+'</b>')+h(o.artist)+(o.version?'<i>'+h(o.version)+'</i>':'')+(o.mine?'<i>歌本已有</i>':''))).join('');
  const found=(r.found||[]).map((o,n)=>chip('data-si-found="'+n+'"'+id,on('own')&&r.pick.n===n,(loose(bareTitle(o.title))===loose(bareTitle(r.title))?'':'<b>'+h(o.title)+'</b>')+h(o.artist))).join('');
  const mine=['title','singer','others'].includes(r.why)?chip('data-si-own'+id,on('own'),'照我寫的'+(r.why==='others'||r.why==='singer'?'<b>'+h(r.artist)+'</b>':'')):'';
  const input=['which','artist'].includes(r.why)?'<input type="text" data-si-singer="'+r.i+'" maxlength="200" placeholder="'+(r.hint?'標題寫的是「'+h(r.hint)+'」':lib||found?'其他歌手':'歌手')+'" value="'+h(on('own')&&r.pick.n===undefined?r.pick.artist||'':'')+'" aria-label="'+h(r.title)+'的歌手">':'';
  const split=r.why==='odd'?'<input type="text" data-si-otitle="'+r.i+'" maxlength="200" placeholder="歌名" value="'+h(r.pick?.title||'')+'" aria-label="歌名"><input type="text" data-si-oartist="'+r.i+'" maxlength="200" placeholder="歌手" value="'+h(r.pick?.artist||'')+'" aria-label="歌手">':'';
  return '<article class="si-card'+(r.pick?' is-set':'')+(r.pick?.type==='skip'?' is-off':'')+'" data-si-card="'+r.i+'"><header><span class="si-name">'+label(r.why==='odd'?r.raw:r.title,r.why==='odd'?'':r.artist)+'</span><button type="button" class="si-x" data-si-skip="'+r.i+'" aria-pressed="'+(r.pick?.type==='skip')+'">'+(r.pick?.type==='skip'?'不加':'✕')+'</button></header><small>'+WHY[r.why]+(r.looking?' · 查歌手中…':'')+'</small><div class="si-picks">'+lib+found+mine+input+split+'</div></article>';
 }
 const cardOf=r=>$('[data-si-card="'+r.i+'"]');
 function paintCard(r){const e=cardOf(r);if(!e)return;const focus=e.contains(document.activeElement)&&document.activeElement.tagName==='INPUT';if(focus)return;const t=document.createElement('template');t.innerHTML=cardHtml(r);e.replaceWith(t.content);}
 const counts=()=>{paintTiles();paintHint();paintFoot();};

 function paintFoot(){
  const e=$('.si-foot');if(!e)return;const n=tally();
  const done=work.rows.filter(r=>r.done).length;
  e.innerHTML=(n.ask?'<small>還有 '+n.ask+' 首要看一下，沒選的先不加</small>':done?'<small>已經加了 '+done+' 首</small>':'')+'<button type="button" data-si="back">‹ 回去改</button><button type="button" class="primary" data-si="add"'+(n.ready?'':' disabled')+'>'+(done&&work.error?'繼續加入 ':'加入歌本 ')+n.ready+' 首</button>';
 }
 function paintAdding(){
  const a=work.adding,at=(a.total?a.done/a.total*100:0).toFixed(1)+'%';
  if(!$('.si-going'))box.innerHTML='<div class="si-going"><b></b><div class="si-bar" role="progressbar" aria-valuemin="0"><i style="width:0"></i></div><small>可以先關掉這個視窗，會在後面繼續加完。</small></div>';
  $('.si-going>b').textContent='加入中… '+a.done+'／'+a.total;const bar=$('.si-bar');bar.setAttribute('aria-valuemax',a.total);bar.setAttribute('aria-valuenow',a.done);bar.firstChild.style.width=at;
 }
 function paintDone(){
  const r=work.result,left=work.rows.filter(x=>!settled(x)).length;
  box.innerHTML='<div class="si-done"><b>'+r.added+' 首加進歌本了</b><ul>'
   +(r.linked?'<li>曲庫有的 '+r.linked+' 首：語言、歌手類型、歌詞'+(work.takeTags?'、標籤':'')+'都帶好了</li>':'')
   +(r.added-r.linked>0?'<li>曲庫沒有的 '+(r.added-r.linked)+' 首：系統正在自己核對，不用等</li>':'')
   +(r.bare?'<li>有 '+r.bare+' 首還沒有標籤，到歌本按「無標籤」可以一起貼</li>':'')
   +(r.had?'<li>'+r.had+' 首本來就有，沒有重複加</li>':'')+'</ul></div>'
   +(left?'<div class="si-rest"><span>還有 '+left+' 首沒選，沒有加進去</span><button type="button" class="si-mini" data-si="rest">回去選</button></div>':'')+'<div class="si-foot"><button type="button" data-si="again">再貼一份</button><button type="button" class="primary" data-si="book">看歌本</button></div>'
   +(r.ids.length?'<button type="button" class="si-undo" data-si="undo">貼錯了？把剛剛加的 '+r.ids.length+' 首全部拿掉</button>':'')+'<p class="si-bad" role="alert"></p>';
 }

 const reason=error=>/fetch|network|load failed|timed? ?out/i.test(error?.message||'')?'網路斷了一下':String(error?.message||'連線問題').replace(/[。！]$/,'');

 // ── 整理 ──
 async function answers(){if(known&&known.who===identity()&&Date.now()-known.at<600000)return known.index;const r=await api({op:'catalogImportIndex',management:true});if(!Array.isArray(r?.v))throw Error('共同曲庫讀不到，請再試一次');known={who:identity(),at:Date.now(),index:createSongIndex(r)};return known.index;}
 async function read(){
  const w=work,button=$('[data-si=read]');if(!w.text.trim())return say('先把歌單貼上來');
  if(lineCount()>MAX_LINES)return say('一次最多 '+MAX_LINES+' 行，請分兩次貼');
  say('');button.dataset.busy='1';button.disabled=true;button.textContent='整理中…';
  try{
   w.index=await answers();if(w!==work)return;await frame();
   const {rows,skipped}=readSongList(w.text,w.index);if(!rows.length)throw Error('看不出有歌，檢查一下貼上來的內容');
   w.sort=createSongSorter(w.index,songs());w.rows=[];w.skipped=skipped;w.error='';w.result=null;
   for(const [i,r] of rows.entries()){w.rows.push(judge({...r,i,on:true,pick:null,done:false}));if(i%80===79){button.textContent='整理中… '+(i+1)+'／'+rows.length;await frame();if(w!==work)return;}}
   w.step='sort';w.tab='same';w.at=Date.now();const n=tally();w.tab=n.ask?'ask':n.same?'same':n.new?'new':'have';paint();
  }catch(error){if(w!==work||!alive())return;delete button.dataset.busy;button.disabled=false;countLines();say(/看不出|讀不到/.test(error?.message||'')?error.message:'沒有整理成功：'+reason(error));}
 }

 // 沒寫歌手、曲庫也沒有的：用公開的音樂資料查一下是誰唱的（跟共同曲庫核對新歌用的是同一個，免費）。一分鐘最多約 20 次，慢慢查。
 async function lookup(){
  if(looking||!work||work.lookups>=80)return;looking=true;const w=work;let failed=0;
  try{while(w===work&&alive()&&w.step==='sort'&&w.tab==='ask'&&!w.adding&&!document.hidden&&failed<2&&w.lookups<80){
   const r=w.rows.find(x=>x.state==='ask'&&x.why==='artist'&&!x.pick&&!x.asked);if(!r)break;
   r.asked=r.looking=true;w.lookups++;paintCard(r);
   try{r.found=await singersFor(r.title);failed=0;}catch{failed++;}
   r.looking=false;if(w!==work)return;paintCard(r);if(r.found?.length)paintHint();await sleep(GAP_MS);
  }}finally{looking=false;}
 }
 async function singersFor(title){
  const term=bareTitle(title).slice(0,120),west=/^[\u0000-\u024f]+$/.test(term),r=await fetchImpl('https://itunes.apple.com/search?'+new URLSearchParams({term,country:'tw',lang:west?'en_us':'zh_tw',entity:'song',limit:'25'}));if(!r.ok)throw Error('busy');
  const key=loose(term),out=[];
  for(const x of (await r.json()).results||[]){const t=bareTitle(String(x.trackName||'').slice(0,200)),a=tidySinger(String(x.artistName||'').slice(0,200));if(!t||!a)continue;
   // 歌名一樣；或是整行就是「歌名 歌手」黏在一起寫的（Perfect Ed Sheeran）
   const whole=[t+a,a+t].some(y=>fold(y)===fold(term));if(loose(t)!==key&&!whole)continue;const o={title:whole?t:title,artist:a};if(!out.some(y=>fold(y.artist)===fold(a)))whole?out.unshift(o):out.push(o);}
  return out.slice(0,4);
 }

 // ── 加入 ──
 async function add(){
  const w=work;if(w.adding)return;const list=plan();if(!list.length)return;
  w.result=w.result&&w.error?w.result:{added:0,linked:0,had:0,bare:0,ids:[]};w.error='';w.adding={done:0,total:list.length};paint();const lost=[];
  const send=async part=>{
   // 上一次送出去、但沒收到回應的：伺服器其實可能已經加好了，再送一次回「本來就有」，那也是這次加的
   const again=new Set(part.filter(p=>p.row.sent).map(p=>p.item.k));for(const p of part)p.row.sent=true;
   const r=await api({op:'catalogImportAdd',items:part.map(p=>p.item),management:true});if(!Number.isSafeInteger(r?.added)||!Array.isArray(r.songIds)||!Array.isArray(r.had))throw Error('不確定有沒有加成功');
   const gone=new Set(r.gone||[]),mine=r.had.filter(([k])=>again.has(k)),had=new Set(r.had.filter(([k])=>!again.has(k)).map(([k])=>k));
   for(const p of part){if(gone.has(p.item.k)){lost.push(p);continue;}for(const r2 of [p.row,...p.twins])r2.done=true;if(!had.has(p.item.k)&&!(p.item.tags?.length)&&!(p.item.v&&!p.item.tags))w.result.bare++;}
   w.result.added+=r.added+mine.length;w.result.linked+=(r.linked||0)+part.filter(p=>p.item.v&&mine.some(([k])=>k===p.item.k)).length;w.result.had+=had.size;w.result.ids.push(...r.songIds,...mine.map(([,id])=>id).filter(Boolean));w.adding.done+=part.length-gone.size;if(w===work&&alive())paint();
  };
  try{
   for(let i=0;i<list.length;i+=BATCH){if(w.who!==identity())throw Error('登入身分已變更，請重新打開');await send(list.slice(i,i+BATCH));}
   // 剛好被總裁從曲庫拿掉的：改用主播寫的字加
   if(lost.length){const again=lost.splice(0).map(({row,item,twins})=>{const m=row.pick?.type==='lib'?row.options[row.pick.n]:row.match,d=guessDetails({...row,title:m.title,artist:m.artist},w.index);return {row,twins,item:{k:item.k,title:m.title,artist:m.artist,lang:row.lang||d.lang,type:row.type||d.type,version:m.version||'',tags:row.tags}};});for(let i=0;i<again.length;i+=BATCH)await send(again.slice(i,i+BATCH));}
   w.step='done';
  }catch(error){const n=w.rows.filter(r=>r.done).length;w.error=(n?'加到第 '+n+' 首':'還沒開始加')+'就停住了：'+reason(error)+'。再按一次會接著加，不會重複。';}
  w.adding=null;w.at=Date.now();
  await refresh().catch(()=>{});if(w!==work)return;
  if(alive())paint();else toast(w.error||w.result.added+' 首加進歌本了');
 }
 async function undo(){
  const w=work,ids=w.result.ids;if(!ids.length||!confirm('把剛剛加的 '+ids.length+' 首從歌本拿掉？'))return;const b=$('[data-si=undo]');b.disabled=true;b.textContent='拿掉中…';
  try{await removeSongs(ids);for(const r of w.rows)r.done=r.sent=false;w.result=null;w.step='sort';w.sort=createSongSorter(w.index,songs());paint();toast('已全部拿掉，歌單還留著，改好可以再加');}
  catch(error){b.disabled=false;b.textContent='貼錯了？把剛剛加的 '+ids.length+' 首全部拿掉';say(error.message||'沒有拿掉，請再試一次');}
 }
 async function update(){
  const w=work,rows=w.rows.filter(canUpdate),b=$('[data-si=update]');if(!rows.length||!updateSongs)return;b.disabled=true;b.textContent='更新中…';
  try{const n=await updateSongs(rows);for(const r of rows)r.updated=true;toast('更新了 '+n+' 首');}catch(error){say(error.message||'沒有更新成功，請再試一次');}
  if(w===work&&alive()){paintHint();paintList();}
 }

 // ── 按鈕 ──
 function choose(row,pick){row.pick=pick;row.at=Date.now();paintCard(row);counts();}
 function edited(row,change){
  const before=row.state;Object.assign(row,change);row.pick=null;judge(row);row.on=true;if(row.state===before){counts();return;}
  counts();paintList();toast('《'+row.title+'》移到「'+TABS.find(t=>t[0]===row.state)[1]+'」');
 }
 function onClick(e){
  const at=name=>e.target.closest('['+name+']'),row=i=>work.rows[Number(i)];let b;
  if(work?.adding)return;
  if(b=at('data-si-tab')){if(work.tab!==b.dataset.siTab){work.tab=b.dataset.siTab;paintTiles();paintHint();paintList();lookup();}return;}
  if(b=at('data-si-lib'))return choose(row(b.dataset.siRow),b.getAttribute('aria-pressed')==='true'?null:{type:'lib',n:Number(b.dataset.siLib)});
  if(b=at('data-si-found')){const r=row(b.dataset.siRow),n=Number(b.dataset.siFound),o=r.found[n];return choose(r,b.getAttribute('aria-pressed')==='true'?null:{type:'own',n,title:o.title,artist:o.artist});}
  if(b=at('data-si-own'))return choose(row(b.dataset.siRow),b.getAttribute('aria-pressed')==='true'?null:{type:'own'});
  if(b=at('data-si-skip')){const r=row(b.dataset.siSkip);return choose(r,r.pick?.type==='skip'?null:{type:'skip'});}
  if(b=at('data-si-swap')){const r=row(b.dataset.siSwap),title=r.artist,artist=r.title;Object.assign(r,{title,artist});edited(r,{});const line=b.closest('.si-row');if(line?.isConnected){line.querySelector('[data-si-title]').value=r.title;line.querySelector('[data-si-artist]').value=r.artist;}return;}
  if(b=at('data-si-other')){const r=row(b.dataset.siOther);Object.assign(r,{state:'ask',why:'which',options:[r.match],filled:false,pick:null});work.tab='ask';paintSort();cardOf(r)?.scrollIntoView({block:'center'});cardOf(r)?.querySelector('input')?.focus();return;}
  if(b=at('data-si-song')){const [s]=work.skipped.splice(Number(b.dataset.siSong),1),[one]=readSongList(s.raw,work.index).rows,r=judge({line:s.line,raw:s.raw,title:one?.title||s.raw.slice(0,200),artist:one?.artist||'',lang:one?.lang||'',type:one?.type||'',tags:[],isNew:false,murmur:'',version:one?.version||'',hint:'',i:work.rows.length,on:true,pick:null,done:false});work.rows.push(r);work.tab=r.state;paintSort();toast('《'+r.title+'》放到「'+TABS.find(t=>t[0]===r.state)[1]+'」');return;}
  if(!(b=at('data-si')))return;
  switch(b.dataset.si){
   case 'read':read();break;
   case 'clip':navigator.clipboard.readText().then(t=>{if(!t)return;const e=$('.si-text');e.value=e.value.trim()?e.value.replace(/\s*$/,'\n')+t:t;work.text=e.value;countLines();}).catch(()=>{$('.si-text')?.focus();say('手機不讓網頁直接讀剪貼簿，請長按框框再按「貼上」');});break;
   case 'back':work.step='paste';work.error='';paint();break;
   case 'more':showMore();break;
   case 'add':add();break;
   case 'alltypo':for(const r of work.rows)if(canTakeFirst(r,'typo'))r.pick={type:'lib',n:0};counts();paintList();break;
   case 'allfound':for(const r of work.rows)if(canTakeFirst(r,'found'))r.pick={type:'own',n:0,title:r.found[0].title,artist:r.found[0].artist};counts();paintList();break;
   case 'swapall':for(const r of work.rows)if(r.state==='new'&&!r.done){const t=r.title;r.title=r.artist;r.artist=t;judge(r);}counts();paintSort();break;
   case 'update':update();break;
   case 'rest':work.step='sort';work.tab='ask';paint();break;
   case 'again':work=fresh();paint();break;
   case 'book':dialog.close();showBook();break;
   case 'undo':undo();break;
  }
 }
 function onChange(e){
  const t=e.target,row=i=>work.rows[Number(i)],d=t.dataset;if(work?.adding)return;
  if('siOn' in d){row(d.siOn).on=t.checked;counts();return;}
  if('siTags' in d){work.takeTags=t.checked;return;}
  if('siLang' in d){row(d.siLang).lang=t.value;return;}
  if('siTitle' in d){const v=t.value.trim();if(!v){t.value=row(d.siTitle).title;return;}edited(row(d.siTitle),{title:v});return;}
  if('siArtist' in d){const v=t.value.trim();if(!v){t.value=row(d.siArtist).artist;return;}edited(row(d.siArtist),{artist:v});return;}
  if('siSinger' in d){const r=row(d.siSinger),v=t.value.trim();r.pick=v?{type:'own',artist:v}:null;cardOf(r)?.classList.toggle('is-set',!!v);for(const b of cardOf(r)?.querySelectorAll('[aria-pressed=true]')||[])b.setAttribute('aria-pressed','false');counts();return;}
  if('siOtitle' in d||'siOartist' in d){const r=row(d.siOtitle??d.siOartist),card=cardOf(r),title=card.querySelector('[data-si-otitle]').value.trim(),artist=card.querySelector('[data-si-oartist]').value.trim();r.pick=title&&artist?{type:'own',title,artist}:null;card.classList.toggle('is-set',!!r.pick);counts();}
 }

 let styled=null;
 const style=()=>styled||=new Promise(done=>{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./song-import.css?v=12.28-IMP.1',import.meta.url).href;css.onload=css.onerror=()=>done();document.head.append(css);setTimeout(done,1500);});
 async function open(){
  if(!work||!work.adding&&(work.who!==identity()||work.step==='done'||Date.now()-work.at>KEEP_MS))work=fresh();
  await style();modal('批量匯入','<section class="si pa-slim" aria-label="批量匯入歌本"></section>');
  dialog=document.querySelector('#dialog');box=dialog.querySelector('.si');
  box.addEventListener('click',onClick);box.addEventListener('change',onChange);
  box.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();e.stopPropagation();e.target.blur();}});
  paint();if(work.step==='paste'&&!work.text)$('.si-text')?.focus({preventScroll:true});
 }
 return {open,reset(){work=null;known=null;},state:()=>work};
}
