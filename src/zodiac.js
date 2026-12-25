// 12.06-ZODIAC.2 每日星座運勢 × 音樂指南 × 各主播獨立抽歌。
// 玩家：只看自己的星座（伺服器用登入者的生日換算，前端沒有星座選擇器）。
// 主播：十二星座總覽，點哪個才算哪個。抽歌／點歌／提歌全部沿用既有的跨主播 API（不另建流程）。
import {diceHtml} from './dice-cat.js?v=12.25-DICE.1';
import {SIGNS,signByName,taipeiDay,FACET_LABELS,relaxedTagSets,requestAbility,recommendReason} from './zodiac-core.js?v=12.11-ABI.1';
import {birthdayValue} from './welcome.js?v=12.06-WELCOME.1';

const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FACET_ICON={overall:'✦',love:'♡',work:'✎',money:'◈',social:'☺'};
const STATUS_NAME={idle:'空閒中',preparing:'準備中',busy:'忙碌中',paused:'暫停點歌'};
const MAX_ROOMS=10,DRAW_CALLS=6,ROOM_TTL=60000;
const starsHtml=n=>'<span class="zd-stars" role="img" aria-label="'+n+' 顆星">'+Array.from({length:5},(_,i)=>'<i class="'+(i<n?'on':'')+'">★</i>').join('')+'</span>';
const chips=(list,cls='')=>(list||[]).map(t=>'<span class="zd-chip '+cls+'">'+h(t)+'</span>').join('');
const dateLabel=day=>{const [y,m,d]=String(day).split('-').map(Number);return y?y+' 年 '+m+' 月 '+d+' 日':'';};

export function createZodiac({document,api,toast=()=>{},context,saveSelf,songSelection,revision,refresh,confirmText=t=>globalThis.confirm(t),liveFeeText=()=>''}){
 const dialog=document.createElement('dialog');dialog.className='zd-dialog';document.body.append(dialog);
 const ctx=()=>context()||{};
 const cache=new Map();           // 當日已取得的運勢（切換主播、重新抽歌都不會再問伺服器）
 let view={mode:'',status:'',day:'',sign:'',fortune:null,ready:new Set(),message:''};
 let rooms={at:0,identity:'',rows:[],error:'',loading:false};
 let selected=new Set(),results=new Map(),generation=0,drawing=false;
 const identity=()=>String(ctx().identity||'');
 const mgmt=()=>ctx().manager?{management:true}:{};
 const close=()=>{generation++;if(dialog.open)dialog.close();};

 async function fetchFortune(sign){
  const key=identity()+'|'+taipeiDay()+'|'+(sign||'self');
  if(cache.has(key))return cache.get(key);
  const mine=generation;
  for(let tries=0;tries<5;tries++){
   const res=await api({op:'zodiacDaily',...(sign?{sign}:{}),...mgmt()});
   if(mine!==generation)return null;
   if(res.status==='ready'){cache.set(key,res);if(sign)view.ready.add(sign);return res;}
   if(res.status!=='generating')return res;
   view.status='generating';paint();
   await new Promise(r=>setTimeout(r,3500));
   if(mine!==generation)return null;
  }
  return {status:'unavailable'};
 }

 /* ───────── 畫面 ───────── */
 function head(title,sub=''){return '<header class="zd-head"><div><b>'+h(title)+'</b>'+(sub?'<small>'+h(sub)+'</small>':'')+'</div><button type="button" class="zd-x" data-zd="close" aria-label="關閉">✕</button></header>';}
 function note(text,action=''){return '<div class="zd-note"><span class="zd-orb" aria-hidden="true"></span><p>'+text+'</p>'+action+'</div>';}
 function fortuneHtml(f,day,{player}={}){
  const sign=signByName(f.sign);
  const facets=['love','work','money','social'].map(k=>'<div class="zd-facet"><div class="zd-facet-top"><span>'+FACET_ICON[k]+' '+h(FACET_LABELS[k].replace('工作／學業運勢','工作／學業').replace('運勢',''))+'</span>'+starsHtml(f[k].stars)+'</div><p>'+h(f[k].text)+'</p></div>').join('');
  return '<section class="zd-hero"><small>'+h(dateLabel(day))+(player?' · 我的星座運勢':' · 今日運勢')+'</small><div class="zd-sign"><span class="zd-glyph" aria-hidden="true">'+h(sign?.symbol||f.symbol||'✦')+'&#xFE0E;</span><div><h2>'+h(f.sign)+'</h2><p class="zd-headline">'+h(f.headline)+'</p></div></div>'+
   '<p class="zd-quiet">僅供娛樂參考，不是預測或保證。</p></section>'+
   '<section class="zd-card"><div class="zd-facet-top"><h3>'+FACET_ICON.overall+' 今日整體運勢</h3>'+starsHtml(f.overall.stars)+'</div><p>'+h(f.overall.text)+'</p></section>'+
   '<div class="zd-grid">'+facets+'</div>'+
   '<section class="zd-card"><h3>☾ 今日情緒小解讀</h3><p>'+h(f.mood)+'</p><small class="zd-quiet">娛樂性解讀，不是心理診斷。</small></section>'+
   '<section class="zd-card zd-two"><div><h3>⚠ 今日注意事項</h3><p>'+h(f.caution)+'</p></div><div><h3>✿ 今日建議</h3><p>'+h(f.advice)+'</p></div></section>'+
   '<section class="zd-lucky"><div><small>幸運色</small><b>'+h(f.luckyColor)+'</b></div><div><small>幸運數字</small><b>'+h(f.luckyNumber)+'</b></div></section>'+
   musicHtml(f.music);
 }
 function musicHtml(m){
  return '<section class="zd-music"><h3>♪ 今日音樂指南</h3><div class="zd-mood"><b>'+h(m.mood)+'</b><span>'+h(m.atmosphere)+'</span></div>'+
   '<dl><div><dt>曲風</dt><dd>'+chips(m.genres)+'</dd></div><div><dt>節奏</dt><dd>'+h(m.tempo)+'</dd></div>'+
   '<div><dt>優先匹配</dt><dd>'+(chips(m.prefer,'on')||'<span class="zd-quiet">—</span>')+'</dd></div>'+
   '<div><dt>不優先</dt><dd>'+(chips(m.exclude,'off')||'<span class="zd-quiet">—</span>')+'</dd></div></dl><p class="zd-why">'+h(m.why)+'</p></section>';
 }
 function pickerHtml(){
  const rows=rooms.rows;
  const list=rooms.loading&&!rows.length?'<p class="zd-quiet">讀取主播中…</p>':rooms.error?'<p class="zd-err">'+h(rooms.error)+'</p>':!rows.length?'<p class="zd-quiet">目前沒有可以選的主播。</p>':
   rows.map(r=>{const on=selected.has(r.streamerId),off=r.status==='paused';return '<label class="zd-room '+(on?'on':'')+(off?' off':'')+'"><input type="checkbox" data-zd-room="'+h(r.streamerId)+'" '+(on?'checked':'')+'><span class="zd-room-name">'+h(r.name)+'</span><span class="zd-state '+(off?'off':'on')+'">'+(off?'暫停點歌':h(STATUS_NAME[r.status]||'在線'))+'</span><small>存歌 '+h(r.storedCredits)+' 首</small></label>';}).join('');
  const listHtml=rows.length&&!rooms.error?'<div class="zd-rooms">'+list+'</div>':list;
  return '<section class="zd-card"><div class="zd-row"><h3>♬ 選擇想聽的主播</h3><span class="zd-tools"><button type="button" data-zd="all">全選</button><button type="button" data-zd="none">清除</button></span></div>'+listHtml+
   '<button type="button" class="zd-go" data-zd="draw" '+(selected.size&&!drawing?'':'disabled')+'>'+(drawing?'抽歌中…':diceHtml({cls:'is-tiny'})+'為已選主播抽歌')+'</button><small class="zd-quiet">每位主播只會從自己的歌本抽，最多 '+MAX_ROOMS+' 位。</small></section>';
 }
 function resultHtml(){
  const cards=[...selected].map(id=>({room:rooms.rows.find(r=>r.streamerId===id),r:results.get(id)})).filter(x=>x.room&&x.r);
  if(!cards.length)return '';
  return '<section class="zd-results"><h3>✦ 今日專屬抽歌結果</h3>'+cards.map(({room,r})=>cardHtml(room,r)).join('')+'</section>';
 }
 function cardHtml(room,r){
  const off=room.status==='paused';
  const head='<div class="zd-rc-head"><b>'+h(room.name)+'</b><span class="zd-state '+(off?'off':'on')+'">'+(off?'離線':'在線')+'</span></div>';
  if(r.loading)return '<article class="zd-rc">'+head+'<p class="zd-quiet">正在擲骰子…</p></article>';
  if(r.error)return '<article class="zd-rc">'+head+'<p class="zd-err">'+h(r.error)+'</p><button type="button" data-zd="redraw" data-room="'+h(room.streamerId)+'">再試一次</button></article>';
  if(!r.row)return '<article class="zd-rc">'+head+'<p class="zd-empty">這位主播的歌本裡，目前沒有符合今天音樂方向的歌曲。</p><small class="zd-quiet">不會硬塞不合的歌，你可以明天再來或換一位主播。</small><button type="button" data-zd="redraw" data-room="'+h(room.streamerId)+'">重新找找</button></article>';
  const s=r.row,a=requestAbility({status:room.status,storedCredits:room.storedCredits,creditCost:s.creditCost}),busy=r.busy||!!r.done;
  const pair=Number(s.creditCost)===.5?'<label class="zd-pair">演唱方式<select data-zd-pair="'+h(room.streamerId)+'"><option value="">請選擇：唱兩次或搭配半首歌</option>'+(s.shortMode!=='pair'?'<option value="'+h(s.songId)+'">本首唱兩次（1 首）</option>':'')+(s.pairOptions||[]).map(p=>'<option value="'+h(p.songId)+'">搭配 '+h(p.title)+'</option>').join('')+'</select></label>':'';
  return '<article class="zd-rc">'+head+'<div class="zd-song"><span class="zd-disc" aria-hidden="true"></span><div><b>《'+h(s.title)+'》</b><small>'+h(s.artist||'')+'</small></div></div>'+
   '<div class="zd-tags">'+chips(r.matched,'on')+'</div><p class="zd-reason">'+h(r.reason)+(r.relaxed?'（已放寬部分條件）':'')+'</p>'+pair+
   (r.message?'<p class="zd-msg '+(r.ok?'ok':'bad')+'">'+h(r.message)+'</p>':'')+
   '<div class="zd-actions"><button type="button" data-zd="redraw" data-room="'+h(room.streamerId)+'" '+(r.busy?'disabled':'')+'>'+diceHtml({cls:'is-tiny'})+'重抽</button>'+
   '<button type="button" class="primary" data-zd="live" data-room="'+h(room.streamerId)+'" '+(a.live&&!busy?'':'disabled')+'>點歌</button>'+
   '<button type="button" class="primary" data-zd="saved" data-room="'+h(room.streamerId)+'" '+(a.saved&&!busy?'':'disabled')+'>提歌</button></div>'+
   (!a.live||!a.saved?'<small class="zd-quiet">'+h(!a.live?a.reason:'提歌：'+a.reason)+'</small>':'')+'</article>';
 }
 function overviewHtml(){
  return '<section class="zd-hero"><small>'+h(dateLabel(view.day||taipeiDay()))+' · 主播專用</small><h2>十二星座運勢</h2><p class="zd-headline">直播時可以查看任何星座，點到哪個才會產生哪個。</p></section><div class="zd-signs">'+
   SIGNS.map(s=>'<button type="button" class="zd-signbtn '+(view.ready.has(s.name)?'ready':'')+'" data-zd="sign" data-sign="'+h(s.name)+'"><span aria-hidden="true">'+s.symbol+'&#xFE0E;</span><b>'+s.name+'</b><small>'+(view.ready.has(s.name)?'今日已產生':'點開查看')+'</small></button>').join('')+'</div>';
 }
 function paint(){
  const keep=dialog.querySelector('.zd-body')?.scrollTop||0;
  let body='';
  if(view.status==='loading')body=note('正在翻開今天的星象…');
  else if(view.status==='generating')body=note('今天的運勢正在準備中，請稍候一下 ♡');
  else if(view.status==='unavailable')body=note('今天的運勢暫時沒辦法產生，請稍後再試。',view.mode==='manager'?'<button type="button" data-zd="retry">再試一次</button>':'<button type="button" data-zd="retry">再試一次</button>');
  else if(view.status==='needBirthday')body='<div class="zd-note"><span class="zd-orb" aria-hidden="true"></span><p>先設定生日，就能看到你的星座運勢。只填月和日。</p><form class="zd-bday" data-zd-form="bday"><select name="m" aria-label="月"><option value="">月</option>'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' 月</option>').join('')+'</select><select name="d" aria-label="日"><option value="">日</option>'+Array.from({length:31},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' 日</option>').join('')+'</select><button class="primary" type="submit">儲存生日</button></form><p class="zd-err" data-zd-err></p></div>';
  else if(view.status==='overview')body=overviewHtml();
  else if(view.status==='ready'&&view.fortune){
   const back=view.mode==='manager'?'<button type="button" class="zd-back" data-zd="back">‹ 返回十二星座</button>':'';
   body=back+fortuneHtml(view.fortune,view.day,{player:view.mode==='player'})+(view.mode==='player'?pickerHtml()+resultHtml():'');
  }
  dialog.innerHTML=head(view.mode==='manager'?'星座運勢':'今日星座運勢','PA Party · Zodiac Music')+'<div class="zd-body">'+body+'</div>';
  const b=dialog.querySelector('.zd-body');if(b)b.scrollTop=keep;
 }

 /* ───────── 載入 ───────── */
 async function loadRooms(force=false){
  if(!force&&rooms.identity===identity()&&Date.now()-rooms.at<ROOM_TTL&&rooms.rows.length)return;
  const mine=identity();rooms={at:0,identity:mine,rows:[],error:'',loading:true};paint();
  try{
   const rows=[];let total=0;
   for(let page=0;page<4;page++){
    const res=await api({op:'playerStreamerSummary',page,limit:50});
    if(identity()!==mine)return;
    if(!Array.isArray(res.rows)||!Number.isSafeInteger(res.total))throw Error('主播資料不正確');
    rows.push(...res.rows);total=res.total;if(rows.length>=total||!res.rows.length)break;
   }
   rooms={at:Date.now(),identity:mine,rows:rows.filter(r=>r&&typeof r.streamerId==='string'&&typeof r.slug==='string'),error:'',loading:false};
  }catch(error){rooms={at:0,identity:mine,rows:[],error:error.message||'讀取主播失敗',loading:false};}
  if(dialog.open)paint();
 }
 async function openPlayer(){
  const c=ctx();if(!c.loggedIn)return c.login?.();
  if(c.demo)return toast('預覽模式不會產生運勢');
  generation++;selected=new Set();results=new Map();
  view={mode:'player',status:'loading',day:taipeiDay(),sign:'',fortune:null,ready:new Set(),message:''};
  paint();if(!dialog.open)dialog.showModal();
  await loadPlayer();
 }
 async function loadPlayer(){
  const mine=++generation;view.status='loading';view.day=taipeiDay();paint();
  try{
   const res=await fetchFortune('');if(!res||mine!==generation)return;
   view.status=res.status;view.day=res.day||view.day;view.fortune=res.fortune||null;
   paint();if(res.status==='ready')loadRooms();
  }catch(error){if(mine!==generation)return;view.status='unavailable';paint();toast(error.message||'讀取失敗');}
 }
 async function openManager(){
  const c=ctx();if(c.demo)return toast('預覽模式不會產生運勢');
  generation++;
  view={mode:'manager',status:'loading',day:taipeiDay(),sign:'',fortune:null,ready:new Set(),message:''};
  paint();if(!dialog.open)dialog.showModal();
  const mine=generation;
  try{const res=await api({op:'zodiacDaily',...mgmt()});if(mine!==generation)return;view.status='overview';view.day=res.day||view.day;view.ready=new Set(res.ready||[]);paint();}
  catch(error){if(mine!==generation)return;view.status='unavailable';paint();toast(error.message||'讀取失敗');}
 }
 async function showSign(name){
  if(!signByName(name))return;
  const mine=++generation;view.sign=name;view.status='loading';paint();
  try{
   const res=await fetchFortune(name);if(!res||mine!==generation)return;
   view.status=res.status;view.day=res.day||view.day;view.fortune=res.fortune||null;paint();
  }catch(error){if(mine!==generation)return;view.status='unavailable';paint();toast(error.message||'讀取失敗');}
 }

 /* ───────── 抽歌（每位主播獨立；沿用既有的 playerSongChoices 骰子） ───────── */
 // 12.11：先用歌曲情緒資料挑（AI 判讀的心情＋節奏）；沒有情緒方向、找不到或舊後端時，沿用原本的標籤抽法。
 async function drawByMood(room,previousId){
  const m=view.fortune.music;if(!m.songMoods?.length)return null;
  try{const res=await api({op:'playerSongMatch',streamer:room.slug,want:{moods:m.songMoods,tempos:m.songTempos||[]},exclude:previousId?[previousId]:[]});
   const row=Array.isArray(res.rows)?res.rows[0]:null;if(!row)return null;
   const hit=[...new Set([...(row.moods||[]).filter(x=>m.songMoods.includes(x)),...(row.tags||[]).filter(x=>m.songMoods.some(y=>String(x).includes(y)))])];
   if((row.tags||[]).some(t=>(m.exclude||[]).includes(t)))return null;
   return {row,matched:hit.length?hit:m.songMoods.slice(0,1),relaxed:false,reason:recommendReason(m,hit)};
  }catch{return null;}
 }
 async function drawFor(room,previousId){
  const byMood=await drawByMood(room,previousId);if(byMood)return byMood;
  const m=view.fortune.music,sets=relaxedTagSets(m.prefer),avoid=new Set(m.exclude||[]);let calls=0;
  for(const [index,tags] of sets.entries()){
   for(let again=0;again<2&&calls<DRAW_CALLS;again++){
    calls++;
    const res=await api({op:'playerSongChoices',streamer:room.slug,q:'',tags,random:true,page:0,limit:1});
    const row=Array.isArray(res.rows)?res.rows[0]:null;
    if(!row)break;
    const own=Array.isArray(row.tags)?row.tags:[];
    if(own.some(t=>avoid.has(t))||row.songId===previousId)continue;
    const matched=own.filter(t=>m.prefer.includes(t));
    return {row,matched:matched.length?matched:tags,relaxed:index>0,reason:recommendReason(m,matched.length?matched:tags)};
   }
   if(calls>=DRAW_CALLS)break;
  }
  return null;
 }
 async function drawRoom(id,previousId=''){
  const room=rooms.rows.find(r=>r.streamerId===id);if(!room)return;
  const mine=identity();results.set(id,{loading:true});paint();
  try{
   const found=await drawFor(room,previousId);if(identity()!==mine||!selected.has(id))return;
   results.set(id,found?{...found}:{row:null});
  }catch(error){if(identity()!==mine)return;results.set(id,{error:error.message||'抽歌失敗'});}
  paint();
 }
 async function drawSelected(){
  if(drawing)return;
  if(view.day!==taipeiDay()){toast('已經跨日了，正在更新今天的運勢');results=new Map();return loadPlayer();}
  const ids=[...selected].filter(id=>!results.get(id)?.row&&!results.get(id)?.loading);
  if(!ids.length)return;
  drawing=true;paint();
  try{await Promise.all(ids.map(id=>drawRoom(id)));}finally{drawing=false;paint();}
 }

 /* ───────── 點歌／提歌（沿用 requestBatchQuote + requestsBatch；每筆只送給指定主播） ───────── */
 async function request(id,kind){
  const room=rooms.rows.find(r=>r.streamerId===id),r=results.get(id);
  if(!room||!r?.row||r.busy||r.done)return;
  const s=r.row,ability=requestAbility({status:room.status,storedCredits:room.storedCredits,creditCost:s.creditCost});
  if(!ability[kind]){toast(ability.reason||'目前不能這樣操作');return;}
  const pair=[...dialog.querySelectorAll('[data-zd-pair]')].find(x=>x.dataset.zdPair===id)?.value||'';
  if(Number(s.creditCost)===.5&&!pair){toast('請先選擇演唱方式');return;}
  const mine=identity();
  r.busy=true;r.message='';paint();
  try{
   const pairRow=pair?[s,...(s.pairOptions||[])].find(p=>p.songId===pair):null;
   if(pair&&!pairRow)throw Error('演唱方式已更新，請重新選擇');
   const job={streamer:room.slug,rows:[{songId:s.songId,expectedSong:songSelection(s),...(pairRow?{expectedPair:songSelection(pairRow)}:{}),kind,selfProvided:true,source:'cross_draw',pairSongId:pair,giftConfirmed:true}]};
   const rev=revision();
   const quote=await api({op:'requestBatchQuote',revision:rev,jobs:[job]});
   const item=quote.results?.[0];
   if(identity()!==mine)return;
   if(!item||item.streamer!==job.streamer||!item.ok||!Array.isArray(item.quotes)||item.quotes.length!==1)throw Error(item?.error||'無法確認點歌金額');
   const q=item.quotes[0];
   if(!Number.isFinite(q.creditCost)||q.creditCost<=0||q.kind==='live'&&(!Number.isFinite(q.price)||!Number.isFinite(q.double)))throw Error('點歌金額資料不正確');
   const line=q.kind==='live'?liveFeeText({price:q.price,double:q.double,fees:q.fees||{units:q.creditCost,singer:q.price,host:q.double,hall:q.double}})+'（不占提歌名額）':'使用 '+q.creditCost+' 首存歌及提歌額度';
   if(!confirmText(room.name+'\n'+q.title+'：'+line+'\n\n確認送出？')){r.busy=false;paint();return;}
   const res=await api({op:'requestsBatch',revision:rev,jobs:[job]});
   if(identity()!==mine)return;
   const out=res.results?.[0];
   if(!out)throw Error('送出結果未確認，請先查看待播，避免重複送出');
   if(out.unknown){r.done=kind;r.ok=false;r.message='結果待確認，請先查看待播，避免重複送出';}
   else if(out.ok){r.done=kind;r.ok=true;r.message=kind==='live'?'已送出點歌 ♡':'已送出提歌 ♡';}
   else{r.ok=false;r.message=out.error||'未送出';}
   r.busy=false;paint();
   try{await refresh();}catch{}
   loadRooms(true);
  }catch(error){r.busy=false;r.ok=false;r.message=error.message||'送出失敗';paint();}
 }

 /* ───────── 事件 ───────── */
 dialog.addEventListener('click',e=>{
  const b=e.target.closest('[data-zd]');if(!b)return;const a=b.dataset.zd,id=b.dataset.room;
  if(a==='close')return close();
  if(a==='sign')return showSign(b.dataset.sign);
  if(a==='back'){generation++;view.status='overview';view.fortune=null;paint();return;}
  if(a==='retry')return view.mode==='manager'&&view.sign?showSign(view.sign):view.mode==='manager'?openManager():loadPlayer();
  if(a==='all'){selected=new Set(rooms.rows.slice(0,MAX_ROOMS).map(r=>r.streamerId));if(rooms.rows.length>MAX_ROOMS)toast('一次最多選 '+MAX_ROOMS+' 位主播');return paint();}
  if(a==='none'){selected=new Set();results=new Map();return paint();}
  if(a==='draw')return drawSelected();
  if(a==='redraw')return drawRoom(id,results.get(id)?.row?.songId||'');
  if(a==='live'||a==='saved')return request(id,a);
 });
 dialog.addEventListener('change',e=>{
  const id=e.target.dataset?.zdRoom;
  if(id){if(e.target.checked){if(selected.size>=MAX_ROOMS){e.target.checked=false;toast('一次最多選 '+MAX_ROOMS+' 位主播');return;}selected.add(id);}else{selected.delete(id);results.delete(id);}paint();}
 });
 dialog.addEventListener('submit',async e=>{
  if(e.target.dataset.zdForm!=='bday')return;e.preventDefault();
  const f=e.target,v=birthdayValue(f.m.value,f.d.value),err=dialog.querySelector('[data-zd-err]');
  if(!v){if(err)err.textContent='請選擇生日的月和日';return;}
  try{await saveSelf({birthday:v});generation++;await loadPlayer();}catch(error){if(err)err.textContent=error.message||'儲存失敗，請再試一次';}
 });
 dialog.addEventListener('cancel',()=>{generation++;});
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-zodiac]');if(!b)return;e.preventDefault();
  (b.dataset.zodiac==='manager'?openManager():openPlayer()).catch(error=>toast(error.message||'開啟失敗'));
 });
 return {openPlayer,openManager,close};
}
