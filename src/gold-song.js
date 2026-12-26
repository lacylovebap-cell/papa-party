// 12.26-GOLD.1 金牌綁學歌的畫面（主播端）：
//  1. 存歌 → 🥇 金牌：未綁定歌曲、已綁定歌曲、全部，一面一列；沒綁的旁邊按「綁定」。
//  2. 綁定歌曲：歌本（已經會唱）、待練區（還沒學，直接新增）、許願池（他許過的）三選一；新增存歌勾了金牌也是這一塊。
//  3. 從待練區、許願池那邊挑金牌。
// 規則都在 gold-learn.js（伺服器用同一份），這裡只有畫面。
import {goldCount,autoGoldCount,goldView} from './gold-learn.js?v=12.26-GOLD.1';
const STAGE={want:'💡 想學',listen:'🎧 聽熟中',sing:'🎤 練唱中',wish:'🌟 還沒開始練'};
const WAYS=[['book','🎵 歌本','已經會唱'],['zone','🎓 待練區','還沒學'],['wish','🌟 許願池','他許過的']];
const norm=x=>String(x??'').normalize('NFKC').trim().toLocaleLowerCase();
const song=x=>'《'+x.title+'》';
// 歌名用現在的寫法：歌本裡那首或待練區那首改過名字，這裡跟著改；都找不到才用綁定當時留底的。
const named=x=>x.song||x.item||x.link;
// 備註只留她自己打的：快捷自動帶的「🏅 金牌歌單」每一筆都有，不用再寫一次。
export const goldNote=l=>{const text=String(l?.note||'').trim().replace(/^(?:🏅|🥇)?\s*金牌歌單\s*/u,'').trim();return ['手動存歌','金牌'].includes(text)?'':text;};
// 台灣日期：今年的只寫 12/23，別年的才加年份。
const clockFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const parts=ms=>Object.fromEntries(clockFormat.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
export function createGoldSong({document,h,modal,toast,confirm=()=>true,getState,dispatch,render,playerName,findPlayers=()=>[],paginate,stamp=x=>Date.parse(x)||0,now=()=>Date.now(),catalog=null,months=()=>'',firstPage=()=>{},ledgerActions=()=>'',blank=t=>'<p class="muted">'+h(t)+'</p>'}){
 const $=x=>document.querySelector(x);let tab='free',cache=null;
 const view=()=>{const s=getState();if(cache?.s!==s)cache={s,v:goldView(s)};return cache.v;};
 const zone=()=>getState().settings?.practiceZone||[],wishes=()=>getState().wishes||[],books=()=>getState().songs||[];
 const day=t=>{const ms=stamp(t);if(!ms)return '時間待核對';const p=parts(ms);return (p.year===parts(now()).year?'':p.year+'/')+Number(p.month)+'/'+Number(p.day);},time=t=>{const ms=stamp(t);if(!ms)return day(t);const p=parts(ms);return day(t)+' '+p.hour+':'+p.minute;};
 const receipt=id=>(getState().ledger||[]).find(l=>l.id===id),learned=x=>!!x.learnedAt||x.learned===true;
 function style(){if($('#gold-song-style'))return;const css=document.createElement('link');css.id='gold-song-style';css.rel='stylesheet';css.href=new URL('./gold-song.css?v=12.26-GOLD.1',import.meta.url).href;document.head.append(css);}

 // ---------- 金牌清單 ----------
 const stateText=x=>x.state==='doing'?STAGE[x.stage]||STAGE.want:'✅ '+(x.at?day(x.at)+' 學會':'已經學會');
 const goneText=x=>x.wish?.status==='暫不學'?'原本要學'+song(x.link)+'，後來改成暫不學':'原本要學'+song(x.link)+'，已經不在待練區';
 function row({l,n,of,slot,was}){
  const note=goldNote(l),name=h(playerName(l.playerId)),where='data-ledger="'+h(l.id)+'"',saved='存 '+Number(l.amount)+' 首'+(of>1?'（第 '+n+' 面，共 '+of+' 面）':'')+(l.openingBalance===true?' · 以前就有的存歌':'');
  const main='<div class="gm-who"><b>'+name+'</b><small>'+h(time(l.at))+'</small></div>'+(slot?'<div class="gm-song"><b>'+h(song(named(slot)))+'</b><span>'+h(named(slot).artist)+'</span><i class="gm-state is-'+slot.state+'">'+stateText(slot)+'</i></div>'
   :'<small class="gm-note">'+saved+(note?' · '+h(note):'')+'</small>'+(was?'<small class="gm-was">'+h(goneText(was))+'</small>':''));
  const menu=(slot?'<button type="button" data-gs="swap" '+where+' data-link="'+h(slot.link.id)+'">換一首歌</button><button type="button" data-gs="free" '+where+' data-link="'+h(slot.link.id)+'">解除綁定</button>':'')+ledgerActions(l);
  return '<article class="gm-row is-'+(slot?slot.state:'free')+'" data-ledger-id="'+h(l.id)+'"><span class="gm-coin" aria-hidden="true">🥇</span><div class="gm-main">'+main+'</div><div class="gm-act">'+(slot?'':'<button type="button" class="gm-bind" data-gs="bind" '+where+' aria-label="'+name+' '+h(day(l.at))+' 的金牌：綁定歌曲">綁定</button>')+'<button type="button" class="gm-dots" data-gs="more" aria-expanded="false" aria-label="'+name+' '+h(day(l.at))+' 的金牌：更多">⋯</button></div><div class="gm-menu" hidden><p>'+saved+(note?' · '+h(note):'')+(slot?' · '+h(day(slot.link.at))+' 綁定':'')+'</p>'+menu+'</div></article>';
 }
 function list(rows,query=''){
  style();
  const q=norm(query),ids=q?new Set(findPlayers(query)):null;
  const all=view().medals(rows).filter(m=>!q||ids.has(m.l.playerId)||m.slot&&norm(named(m.slot).title+' '+named(m.slot).artist).includes(q)).sort((a,b)=>stamp(b.l.at)-stamp(a.l.at)||a.n-b.n);
  const free=all.filter(m=>!m.slot),used=all.filter(m=>m.slot),done=used.filter(m=>m.slot.state==='done').length;
  const shown=tab==='free'?free:tab==='used'?[...used].sort((a,b)=>stamp(b.slot.link.at)-stamp(a.slot.link.at)):all,p=paginate(shown,'ledger');
  const tabs='<div class="gm-tabs" role="group" aria-label="金牌分類">'+[['free','未綁定歌曲',free],['used','已綁定歌曲',used],['all','全部',all]].map(([id,name,x])=>'<button type="button" data-gs="tab" data-id="'+id+'" aria-pressed="'+(tab===id)+'"><b>'+x.length+'</b><span>'+name+'</span></button>').join('')+'</div>';
  const hint=tab==='free'?'一面金牌學一首歌。按「綁定」選歌，綁好會移到「已綁定歌曲」。':tab==='used'?(used.length?'還在學 '+(used.length-done)+' 面 · 學會了 '+done+' 面':''):'';
  const empty=q?'找不到符合的金牌':tab==='free'?(all.length?'🎉 每一面金牌都綁好歌了':'還沒有金牌紀錄'):tab==='used'?'還沒有綁定過的金牌，到「未綁定歌曲」按「綁定」就可以開始':'還沒有金牌紀錄';
  return tabs+(hint?'<p class="gm-hint">'+hint+'</p>':'')+(tab==='all'?months(rows):'')+(p.rows.map(row).join('')||blank(empty))+p.nav;
 }
 // 一般的存歌列表：綁過歌的金牌後面寫學哪首。
 const songTag=l=>goldCount(l)?view().slots(l).filter(x=>x.state!=='gone').map(x=>' <span class="ledger-gold-wish">學'+h(song(named(x)))+'</span>').join(''):'';

 // ---------- 選歌：歌本、待練區、許願池 ----------
 function chooser({playerId='',except='',optional=false}={}){
  let who=playerId,way='',pick=null,root=null,timer=0,seq=0,hits=[];const draft={title:'',artist:'',variantId:'',lang:''};let query='';
  const taken=x=>view().owner(x);// 換歌的時候，現在綁的那首也算有主，不用再列出來
  const wished=()=>wishes().filter(w=>w.playerId===who&&!taken({wishId:w.id,title:w.title,artist:w.artist})).sort((a,b)=>(a.status==='暫不學')-(b.status==='暫不學')||stamp(b.at)-stamp(a.at));
  const waiting=()=>zone().filter(x=>!learned(x)&&!taken({practiceId:x.id,title:x.title,artist:x.artist}));
  const match=(x,q)=>norm(x.title+' '+x.artist).includes(q);
  const option=(key,x,tag,off='')=>'<button type="button" class="gs-opt" data-gs-pick="'+h(key)+'" aria-pressed="'+(pick?.key===key)+'"'+(off?' disabled':'')+'><span><b>'+h(x.title)+'</b><small>'+h(x.artist)+'</small></span>'+(off||tag?'<i>'+h(off||tag)+'</i>':'')+'</button>';
  function rows(){
   if(way==='wish')return wished().map(w=>option('wish:'+w.id,w,w.status==='收到'?day(w.at)+' 許願':w.status)).join('')||'<p class="gs-none">'+(who?h(playerName(who))+'沒有還沒綁金牌的許願。':'先選玩家，才看得到他許過的歌。')+'</p>';
   if(way==='book'){
    const q=norm(query),found=q?books().filter(x=>match(x,q)).slice(0,30):books().filter(x=>x.createdAt&&!taken({songId:x.songId,title:x.title,artist:x.artist})).sort((a,b)=>stamp(b.createdAt)-stamp(a.createdAt)).slice(0,8);
    return (q||!found.length?'':'<p class="gs-cap">最近加進歌本的</p>')+found.map(x=>{const own=q?taken({songId:x.songId,title:x.title,artist:x.artist}):null;return option('book:'+x.songId,x,'',own?own.link.id===except?'現在綁的':'已綁'+playerName(own.l.playerId):'');}).join('')||'<p class="gs-none">'+(q?'歌本裡找不到。還沒學的歌請選「待練區」新增。':'打歌名或歌手，從歌本裡找。')+'</p>';
   }
   const q=norm(draft.title),mine=waiting().filter(x=>!q||match(x,q)),same=q?books().filter(x=>norm(x.title)===q&&!taken({songId:x.songId,title:x.title,artist:x.artist})).slice(0,2):[];
   return same.map(x=>option('book:'+x.songId,x,'歌本已經有')).join('')+hits.map((x,i)=>option('hit:'+i,x,'共同曲庫')).join('')
    +(mine.length?'<p class="gs-cap">已經在待練區的</p>'+mine.slice(0,30).map(x=>option('zone:'+x.id,x,(STAGE[x.stage]||STAGE.want).replace(/^\S+ /,''))).join(''):'');
  }
  function summary(){
   if(!pick)return optional?'先不選也可以，之後到「🥇 金牌」再綁。':'';
   const name='<b>'+h(song(pick))+'</b>',way=pick.way==='new'&&view().song(pick)?'book':pick.way==='new'&&view().item(pick)?'zone':pick.way;
   return way==='book'?name+'已經會唱，綁好就算學會了。':way==='wish'?(pick.status==='已學會'?name+'已經學會，綁好就記在這面金牌。':name+'會匯入待練區，許願改成「學習中」。'):way==='zone'?name+'會跟這面金牌綁在一起。':name+'會放進待練區，跟這面金牌綁在一起。';
  }
  const pane=()=>way==='book'?'<input type="search" class="gs-in" data-gs-in="query" value="'+h(query)+'" placeholder="打歌名或歌手" aria-label="從歌本找歌" autocomplete="off">'
   :way==='zone'?'<div class="gs-new"><input class="gs-in" data-gs-in="title" value="'+h(draft.title)+'" maxlength="80" placeholder="新的歌名" aria-label="要學的歌名" autocomplete="off"><input class="gs-in" data-gs-in="artist" value="'+h(draft.artist)+'" maxlength="60" placeholder="歌手" aria-label="歌手" autocomplete="off"></div>':'';
  const inner=()=>'<div class="gs-ways" role="group" aria-label="從哪裡選歌">'+WAYS.map(([id,name,sub])=>'<button type="button" data-gs-way="'+id+'" aria-pressed="'+(way===id)+'"><b>'+name+'</b><small>'+(id==='wish'&&wished().length?wished().length+' 首':sub)+'</small></button>').join('')+'</div><div class="gs-pane">'+pane()+'<div class="gs-list">'+rows()+'</div></div><p class="gs-sum" aria-live="polite">'+summary()+'</p>';
  const start=()=>{way=wished().length?'wish':'zone';};
  function paint(all=true){if(!root)return;if(all){root.querySelector('.gs').innerHTML=inner();return;}root.querySelector('.gs-list').innerHTML=rows();root.querySelector('.gs-sum').innerHTML=summary();}
  const typed=()=>{const title=draft.title.trim(),artist=draft.artist.trim();const v=view(),known=v.song({title,artist}),waits=known?null:v.item({title,artist});pick=title&&artist?{key:'new',way:'new',title,artist,payload:known?{songId:known.songId}:waits?{practiceId:waits.id}:{title,artist,...(draft.variantId?{variantId:draft.variantId,lang:draft.lang}:{})}}:null;};
  function choose(key){
   const at=key.indexOf(':'),kind=key.slice(0,at),id=key.slice(at+1);
   if(kind==='hit'){const x=hits[Number(id)];if(!x)return;Object.assign(draft,{title:x.title,artist:x.artist,variantId:x.variantId,lang:x.lang});hits=[];typed();paint();return;}
   const x=kind==='wish'?wishes().find(w=>w.id===id):kind==='zone'?zone().find(z=>z.id===id):books().find(b=>b.songId===id);if(!x)return;
   pick=pick?.key===key?null:{key,way:kind,title:x.title,artist:x.artist,status:x.status,payload:kind==='wish'?{wishId:id}:kind==='zone'?{practiceId:id}:{songId:id}};paint(false);
  }
  // 共同曲庫：打歌名的時候幫忙找，點了就把歌名、歌手一起填好（之後上架會直接接到共同曲庫那首）。
  function search(){
   clearTimeout(timer);const q=draft.title.trim(),mine=++seq;hits=[];if(!catalog||q.length<2)return;
   timer=setTimeout(async()=>{let found=[];try{found=await catalog(q);}catch{return;}if(mine!==seq||!root?.isConnected)return;hits=found.filter(x=>!books().some(b=>norm(b.title)===norm(x.title)&&norm(b.artist)===norm(x.artist))).slice(0,5);if(way==='zone')paint(false);},350);
  }
  function onInput(e){
   const key=e.target.dataset?.gsIn;if(!key)return;
   if(key==='query'){query=e.target.value;if(pick)pick=null;}
   else{draft[key]=e.target.value;draft.variantId='';draft.lang='';typed();if(key==='title')search();}
   paint(false);
  }
  function onClick(e){const w=e.target.closest?.('[data-gs-way]'),o=e.target.closest?.('[data-gs-pick]');if(w){way=w.dataset.gsWay;paint();const input=root.querySelector('.gs-in');if(input&&w.dataset.gsWay!=='wish'&&document.defaultView?.matchMedia?.('(hover:hover)').matches)input.focus();}else if(o)choose(o.dataset.gsPick);}
  start();
  return {html:'<div class="gs">'+inner()+'</div>',mount(el){root=el;el.addEventListener('click',onClick);el.addEventListener('input',onInput);el.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.gsIn)e.preventDefault();});},
   setPlayer(id){if(id===who)return;who=id;if(pick?.way==='wish')pick=null;if(way==='wish'||!pick&&!draft.title&&!query)start();paint();},
   value(){if(way==='zone'&&!pick&&(draft.title.trim()||draft.artist.trim()))throw Error(draft.title.trim()?'請填歌手':'請填歌名');return pick;}};
 }
 async function bind(ledgerId,linkId,pick){
  const before=zone().length,who=playerName(receipt(ledgerId)?.playerId);
  await dispatch('goldSong',{ledgerId,...(linkId?{linkId}:{}),...pick.payload});
  toast('🥇 綁好了：'+who+'的金牌學'+song(pick)+(zone().length>before?'，已放進待練區':''));
 }
 const medalLine=(l,n=1)=>'<p class="gs-who"><span aria-hidden="true">🥇</span><b>'+h(playerName(l.playerId))+'</b><small>'+h(day(l.at))+' 的金牌'+(goldCount(l)>1?'，這筆共 '+goldCount(l)+' 面':'')+'</small></p>';
 const slim=(...names)=>{const form=$('#modal-form');form?.classList.add('pa-slim',...names);return form;};
 function openBind(ledgerId,linkId=''){
  const l=receipt(ledgerId);if(!l)return;style();
  const now=linkId?view().slots(l).find(x=>x.link.id===linkId):null,box=chooser({playerId:l.playerId,except:linkId});
  modal(now?'換一首歌':'綁定歌曲',medalLine(l)+(now?'<p class="gs-old">現在綁的是 '+h(song(named(now)))+'，選好新的就會換掉。'+(now.item&&now.state==='doing'?'原本那首會留在待練區。':'')+'</p>':'')+box.html,async()=>{const pick=box.value();if(!pick)throw Error('請先選一首歌');await bind(ledgerId,linkId,pick);},now?'換這首':'綁定');
  const form=slim('gs-form');if(form)box.mount(form);
 }
 async function unbind(l,link){await dispatch('goldSong',{ledgerId:l.id,linkId:link.id,remove:true});toast('已解除，'+playerName(l.playerId)+'的這面金牌回到「未綁定歌曲」');}
 const askFree=(l,x)=>confirm('要解除'+song(named(x))+'和'+playerName(l.playerId)+' '+day(l.at)+' 的金牌嗎？\n'+(x.item&&x.state==='doing'?'歌會留在待練區，':'')+'這面金牌會回到「未綁定歌曲」。');

 // ---------- 從待練區、許願池挑金牌 ----------
 function openMedals({practiceId='',wishId=''}={}){
  const w=wishId?wishes().find(x=>x.id===wishId):null,it=practiceId?zone().find(x=>x.id===practiceId):null,x=w||it;if(!x)return;style();
  const own=view().owner({practiceId,wishId,title:x.title,artist:x.artist}),intro='<p class="gs-who"><span aria-hidden="true">🎓</span><b>'+h(song(x))+'</b><small>'+h(x.artist)+'</small></p>';
  if(own){
   const note=goldNote(own.l);
   modal('這首的金牌',intro+'<div class="gs-now"><span aria-hidden="true">🥇</span><div><b>'+h(playerName(own.l.playerId))+'</b><small>'+h(time(own.l.at))+' · 存 '+Number(own.l.amount)+' 首'+(note?' · '+h(note):'')+'</small><small>'+stateText(own)+'</small></div></div><p class="gs-sum">解除的話，歌還在，金牌會回到「未綁定歌曲」。</p>',async()=>unbind(own.l,own.link),'解除綁定');
   slim('gs-form');return;
  }
  const fans=new Set(wishes().filter(y=>norm(y.title)===norm(x.title)&&norm(y.artist)===norm(x.artist)).map(y=>y.playerId));
  const free=(getState().ledger||[]).map(l=>({l,left:goldCount(l)&&goldCount(l)-view().slots(l).filter(y=>y.state!=='gone').length})).filter(y=>y.left>0&&(!w||y.l.playerId===w.playerId)).sort((a,b)=>fans.has(b.l.playerId)-fans.has(a.l.playerId)||stamp(b.l.at)-stamp(a.l.at));
  if(!free.length){modal('綁金牌','<div class="pa-slim">'+intro+'<p class="gs-none">'+(w?h(playerName(w.playerId))+'目前沒有未綁定的金牌。':'目前沒有未綁定的金牌。')+'到「💾 存歌」把那筆勾「🥇 這筆是金牌」，就能在這裡選。</p></div>');return;}
  let picked=free.length===1?free[0].l.id:'',q='';
  const rows=()=>free.filter(({l})=>!q||norm(playerName(l.playerId)+' '+goldNote(l)).includes(q)).slice(0,40).map(({l,left})=>{const note=goldNote(l);return '<button type="button" class="gs-opt" data-gs-medal="'+h(l.id)+'" aria-pressed="'+(picked===l.id)+'"><span><b>'+h(playerName(l.playerId))+'</b><small>'+h(day(l.at))+(note?' · '+h(note):'')+'</small></span>'+(fans.has(l.playerId)&&!w?'<i>許過這首</i>':left>1?'<i>還有 '+left+' 面</i>':'')+'</button>';}).join('')||'<p class="gs-none">找不到這位玩家的金牌。</p>';
  modal('綁金牌',intro+'<div class="gs">'+(free.length>6?'<input type="search" class="gs-in" data-gs-in="medal" placeholder="找玩家" aria-label="找玩家的金牌" autocomplete="off">':'')+'<div class="gs-list">'+rows()+'</div>'+(w?'<p class="gs-sum">'+(w.status==='已學會'||view().song(x)?'已經學會，綁好就記在這面金牌。':view().item({title:x.title,artist:x.artist})?'':'綁好會匯入待練區，許願改成「學習中」。')+'</p>':'')+'</div>',async()=>{if(!picked)throw Error('請選一面金牌');await bind(picked,'',{title:x.title,payload:w?{wishId}:{practiceId}});},'綁定');
  const form=slim('gs-form');if(!form)return;const paint=()=>{form.querySelector('.gs-list').innerHTML=rows();};
  form.addEventListener('click',e=>{const b=e.target.closest('[data-gs-medal]');if(b){picked=b.dataset.gsMedal;paint();}});
  form.addEventListener('input',e=>{if(e.target.dataset.gsIn==='medal'){q=norm(e.target.value);paint();}});
  form.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.gsIn)e.preventDefault();});
 }
 // 待練區的卡片：同一個位置，綁過的寫是誰的金牌（按了看或解除），沒綁的是虛線的「綁金牌」。
 const medalTag=it=>{style();const own=view().owner({practiceId:it.id,title:it.title,artist:it.artist});return own?'<button type="button" class="pz-tag pz-gold" data-gs="medal" data-practice="'+h(it.id)+'" aria-label="看這首的金牌：'+h(playerName(own.l.playerId))+' '+h(day(own.l.at))+'">🥇 '+h(playerName(own.l.playerId))+' '+h(day(own.l.at))+'</button>':'<button type="button" class="pz-tag pz-gold is-empty" data-gs="medal" data-practice="'+h(it.id)+'">🥇 綁金牌</button>';};

 // ---------- 新增／編輯存歌：勾了金牌就跳出「搭配學歌」 ----------
 function mountLedger(form,{old=null,playerId=()=>''}={}){
  const slot=form?.querySelector('[data-gs-ledger]'),box=form?.querySelector('[name=gold]');if(!slot||!box)return {value:()=>null};style();
  const now=old?view().slots(old).filter(x=>x.state!=='gone'):[],full=now.length>0&&now.length>=goldCount(old);let pick=null;
  // 一次存好幾面的（20 首以上），寫這筆有幾面；以前一大筆搬進來的，可以改成實際幾面，首數不變。
  const amount=form.querySelector('[name=amount]');let own=old?.goldCount||null;
  const many=()=>Number(amount?.value)>=20||own!==null,countRow=()=>'<div class="gs-count"'+(many()?'':' hidden')+'><label>這筆有幾面金牌<input type="number" name="goldCount" min="1" max="99" step="1" inputmode="numeric" value="'+(own||autoGoldCount(amount?.value))+'"'+(many()?'':' disabled')+'></label><small>以前一次輸入的，改成實際幾面就好，首數不會變。</small></div>';
  const have=now.length?'<p class="gs-old">已經綁定：'+now.map(x=>h(song(named(x)))).join('、')+'</p>':'';
  const sync=()=>{
   slot.hidden=!box.checked&&!now.length;if(slot.hidden)return;
   if(!box.checked){slot.innerHTML='<p class="gs-old">取消金牌，'+now.map(x=>h(song(named(x)))).join('、')+'的綁定也會一起拿掉。</p>';pick=null;slot.dataset.ready='';return;}
   if(slot.dataset.ready!=='1'){slot.dataset.ready='1';pick=full?null:chooser({playerId:playerId(),optional:true});slot.innerHTML=countRow()+'<div class="gs-head"><b>🎓 搭配學歌</b><small>一面金牌學一首</small></div>'+have+(pick?pick.html:'');if(pick)pick.mount(slot);return;}
   const row=slot.querySelector('.gs-count'),input=row?.querySelector('input');if(input){row.hidden=!many();input.disabled=!many();if(own===null&&document.activeElement!==input)input.value=autoGoldCount(amount?.value);}
   pick?.setPlayer(playerId());
  };
  form.addEventListener('input',e=>{if(e.target.name==='goldCount')own=e.target.value;else if(e.target.name==='amount')sync();});
  form.addEventListener('change',sync);form.addEventListener('click',()=>setTimeout(()=>{if(form.isConnected)sync();},0));sync();
  return {value:()=>box.checked&&pick?pick.value():null};
 }
 async function click(e){
  const b=e.target.closest?.('[data-gs]');if(!b)return;const act=b.dataset.gs,l=b.dataset.ledger?receipt(b.dataset.ledger):null;
  if(act==='tab'){tab=b.dataset.id;firstPage();render();return;}
  if(act==='more'){const menu=b.closest('.gm-row')?.querySelector('.gm-menu');if(menu){menu.hidden=!menu.hidden;b.setAttribute('aria-expanded',String(!menu.hidden));}return;}
  if(act==='bind'&&l)return openBind(l.id);
  if(act==='swap'&&l)return openBind(l.id,b.dataset.link);
  if(act==='medal')return openMedals({practiceId:b.dataset.practice||'',wishId:b.dataset.wish||''});
  if(act==='free'&&l){const x=view().slots(l).find(y=>y.link.id===b.dataset.link);if(!x||!askFree(l,x))return;b.disabled=true;try{await unbind(l,x.link);}catch(error){b.disabled=false;toast(error.message||'沒有解除成功');}}
 }
 document.addEventListener('click',click);
 return {list,songTag,openBind,openMedals,medalTag,mountLedger,bind,view,style,reset:()=>{tab='free';}};
}
