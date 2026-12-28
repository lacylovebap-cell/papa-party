// 12.29-MUSEUM.2 阿碧遊戲屋「歷史博物館」：下架的遊戲收在這裡，大家的雪人、留言、被砸的紀錄都看得到。
// 不另外存一份：玩雪沿用它自己的三支（snowAll、snowHitters、snowRank），遊戲紀錄用 gameMuseum。
// 流量：進哪一間才讀哪一間；以前的版本點到才拿，看過的留在這次打開的記憶裡，不重複拿。
const V='12.29-MUSEUM.2';
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n0=v=>Math.round(Number(v)||0).toLocaleString('zh-TW'),two=n=>String(n).padStart(2,'0');
const day=s=>{const [,m,d]=s.split('-').map(Number);return m+'\u00a0月\u00a0'+d+'\u00a0日';},short=s=>{const [,m,d]=s.split('-').map(Number);return m+'/'+d;};
// 下架的遊戲：什麼時候開、怎麼玩、為什麼收起來。以後有遊戲下架，加一筆就會出現在這裡。
export const RETIRED={
 chain:{icon:'🔗',name:'歌名接龍',from:'2026-12-25',to:'2026-12-26',how:'上一首的最後一個字，接下一首的第一個字，同音也可以。',why:'看字就能答，太簡單，所以只開了一天。',ask:'「你」要接哪一首？同音也可以',clue:'突然好想<em>你</em>',opts:['你不知道的事','小情歌','晴天','後來'],key:0},
 find:{icon:'🔎',name:'歌名找東西',from:'2026-12-25',to:'2026-12-26',how:'題目說要找什麼，就從四個歌名裡找出來。',why:'看字就能答，太簡單，所以只開了一天。',ask:'哪一首的歌名裡有',clue:'數字？',opts:['小情歌','一千年以後','演員','晴天'],key:1}
};
export const SNOW={icon:'⛄',name:'玩雪',from:'2026-12-28',to:'2027-01-31'};
// 還在玩的：開始的日子和改過什麼。名字、圖示、玩法跟遊戲選單共用。
const SINCE={year:{note:'12 月 26 日以前叫「誰比較早」，兩首比一首。'},cards:{note:'12 月 26 日變難過一次。'},mask:{note:'12 月 26 日變難過一次。'},dice:{from:'2026-12-26'}};
const TABS=[['wall','大家的雪人'],['top','攻擊最多'],['made','堆最多'],['likes','最多讚']];
const RULE={made:'堆一個 100 分，再加重量，1 公斤 1 分。',likes:'每個人對一個作品可以按一個讚。',top:'一共砸了別人幾下。「砸到不見」算砸最後一下的人。'},UNIT={made:' 分',likes:' 讚',top:' 下'};
export const killed=list=>{const g=Array.isArray(list)?list:[];return g.length?'把'+g.slice(0,3).map(q=>q.name+(q.n>1?'（'+n0(q.n)+' 次）':'')).join('、')+(g.length>3?'等 '+n0(g.length)+' 人':'')+'砸到不見':'';};
// 一個人的每一版，照時間排：被砸光的、自己換掉的一版一版（swap＝自己換掉的，不算被砸光、沒有兇手），最後是還站著的那一個。
//  looks：這一版看得到哪幾張（before＝生前的樣貌、after＝被砸完的樣子）。
export function versionsOf(card,peek){
 const past=(Array.isArray(peek?.list)?peek.list:[]).map((x,i)=>({v:Number(x.v)||i+1,no:i+1,gone:!x.swap,swap:!!x.swap,at:x.at,by:x.by||'',words:x.words||'',has:x.has!==false}));
 if(peek?.w||card?.w)past.push({v:0,no:past.length+1,gone:false,words:card?.words||'',hurt:!!peek?.was});
 return past;
}

export function createMuseum({document,call,sticker,face,games,kind,snowOpen,note}){
 const win=document.defaultView||globalThis;
 let root=null,ask=0,snow=null,colors=null;
 const S={room:'lobby',game:'',tab:'wall',page:1,person:0,v:-1,side:'before',error:''};
 // 這次打開看過的：一頁一頁的牆、每個人、每一版的樣子。
 let memo=new Map(),line=[];
 const once=(key,read)=>{if(!memo.has(key)){const p=read();memo.set(key,p);p.catch(()=>memo.delete(key));}return memo.get(key);};
 const wall=page=>once('wall'+page,()=>call({op:'snowAll',page})),rank=(board,page)=>once(board+page,()=>call(board==='top'?{op:'snowRank',board:'made',page:50000+page}:{op:'snowRank',board,page}));
 const peek=id=>once('p'+id,()=>call({op:'snowHitters',id,page:100000})),hitters=id=>once('h'+id,()=>call({op:'snowHitters',id,page:1})),look=(id,v)=>once('p'+id+'v'+v,()=>call({op:'snowHitters',id,page:90000+v}));
 const records=()=>once('games',()=>call({op:'gameMuseum'}));

 /* ── 畫雪人：畫圖的程式跟玩雪同一套，進展區才載 ── */
 const tools=()=>snow?Promise.resolve(snow):Promise.all([import('./snow-work.js?v=12.29-SNOW.16'),import('./snow-field.js?v=12.29-SNOW.16')]).then(([w,f])=>snow={...w,...f});
 function palette(){
  const css=win.getComputedStyle(root),pen=document.createElement('canvas').getContext('2d');
  const hex=(name,back)=>{const v=css.getPropertyValue(name).trim();pen.fillStyle='#010203';if(v)pen.fillStyle=v;const c=pen.fillStyle;if(/^#[0-9a-f]{6}$/i.test(c))return c==='#010203'?back:c;const m=c.match(/[\d.]+/g);return m?.length>=3?'#'+m.slice(0,3).map(x=>Math.round(+x).toString(16).padStart(2,'0')).join(''):back;};
  const panel=hex('--home-panel','#1b1622'),n=parseInt(panel.slice(1),16),light=((n>>16)*.3+(n>>8&255)*.59+(n&255)*.11)/255;
  return {dark:light<.55,panel,bg:hex('--home-background','#0f0c18'),accent:hex('--home-accent','#a681f8')};
 }
 // things：一個或好幾個作品排在同一片雪地上；null＝被砸光的虛線。
 function picture(canvas,things,{x0=0,deep=.16,max=1.1,sky=.86}={}){
  const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H||!snow)return;
  const D=Math.min(2,win.devicePixelRatio||1),g=canvas.getContext('2d');canvas.width=W*D;canvas.height=H*D;g.scale(D,D);
  g.drawImage(snow.scenery(W,H,1,colors),0,0,W,H);const floor=snow.stripGround(g,x0,W,H,colors,H*deep),each=W/things.length;
  things.forEach((w,i)=>{const x=each*(i+.5),y=floor(x)+4,k=Math.min(w?max:.9,snow.fitWork(w,each*.86,(y)*sky));
   g.save();g.beginPath();g.rect(0,0,W,y);g.clip();w?snow.drawWork(g,w,{x,y,k,dark:colors.dark,D}):snow.drawGhost(g,{x,y:y-1,k,dark:colors.dark});g.restore();
   g.beginPath();g.ellipse(x,y+1,(w?snow.workBox(w).w:snow.GHOST.w)*k*.42,Math.max(2,5*k),0,0,Math.PI*2);g.fillStyle='#fbfdff';g.fill();});
 }

 /* ── 畫面 ── */
 const set=html=>{root.innerHTML='<div class="mu">'+html+'</div>';},$=x=>root.querySelector(x);
 const back=(to,label)=>'<button type="button" class="gm-back" '+(to==='hub'?'data-gm="hub"':'data-gm="mu" data-go="'+to+'"')+'>← '+label+'</button>';
 const tag=k=>k==='streamer'?'<small class="gm-tag">主播</small>':'';
 const loading=()=>'<div class="gm-loading"><img src="'+sticker('cat-zaima')+'" alt=""><p>阿碧館長去拿鑰匙…</p></div>';
 const failed=message=>'<p class="gm-error" role="alert">'+h(message||'讀不到，再試一次')+'</p><button type="button" class="gm-b gm-go gm-full" data-gm="mu" data-go="again">再試一次</button>';
 const span=x=>short(x.from)+(x.to?'–'+short(x.to):' 開始');
 function lobby(){
  const open=snowOpen(),mine=games().filter(g=>g.id!=='sneak'||kind()==='player');
  const row=(id,x)=>'<button type="button" class="gm-b mu-row" data-gm="mu" data-go="game" data-v="'+id+'"><i aria-hidden="true">'+x.icon+'</i><span>'+h(x.name)+'<small>'+span(x)+'</small></span><b aria-hidden="true">›</b></button>';
  const card='<button type="button" class="mu-hall" data-gm="mu" data-go="snow"><canvas data-mu="hero" aria-hidden="true"></canvas><span class="mu-stamp">'+(open?'還在玩':'已下架')+'</span><span class="mu-plate"><b>⛄ 玩雪展區</b><small>'+span(SNOW)+'・大家的雪人、留言、誰砸了誰</small></span></button>';
  set(back('hub','回遊戲屋')+'<div class="mu-door">'+HOUSE+'<img src="'+face+'" alt=""><p>玩過的、堆過的，都收在這裡</p></div>'
   +(open?'<h3 class="gm-sec">特展</h3>'+card:'')+'<h3 class="gm-sec">下架的遊戲</h3>'+(open?'':card)+'<div class="mu-rows">'+Object.entries(RETIRED).map(([id,x])=>row(id,x)).join('')+'</div>'
   +'<h3 class="gm-sec">還在玩的遊戲</h3><div class="gm-shelf mu-live">'+mine.map(g=>'<button type="button" class="gm-b gm-tile" data-gm="mu" data-go="game" data-v="'+g.id+'"><i aria-hidden="true">'+g.icon+'</i><span>'+h(g.name)+'</span></button>').join('')+'</div>');
  tools().then(()=>{const c=$('[data-mu=hero]');if(!c)return;const make=(b,d,k)=>snow.cleanWork(snow.packWork(snow.stack({b,d,c:k}).p));
   picture(c,[make([{r:40,x:0},{r:29,x:3}],{face:'smile',hat:'beanie',neck:'scarf',hand:'mic',nose:'carrot'},2),make([{r:46,x:0},{r:35,x:-4},{r:25,x:3}],{face:'cat',hat:'crown',neck:'bow',hand:'stick',body:'buttons'},4),null],{deep:.26,max:.95,sky:.92});}).catch(()=>{});
 }
 async function game(){
  const id=S.game,old=RETIRED[id],now=games().find(g=>g.id===id),x=old||{...now,from:'2026-12-25',...SINCE[id]};
  const sample=old?'<div class="mu-quiz" role="img" aria-label="題目長這樣：'+h(old.ask)+'"><small>題目長這樣</small><p class="gm-ask">'+(id==='find'?h(old.ask):'')+'</p><div class="gm-song">'+old.clue+'</div>'+(id==='chain'?'<p class="gm-ask">'+h(old.ask)+'</p>':'')+'<div class="mu-opts">'+old.opts.map((o,i)=>'<span class="'+(i===old.key?'mu-yes':'')+'">'+h(o)+(i===old.key?' ✓':'')+'</span>').join('')+'</div></div>':'';
  set(back('lobby','回博物館')+'<section class="gm-panel mu-card"><div class="mu-top"><i aria-hidden="true">'+x.icon+'</i><div><h3>'+h(x.name)+'</h3><small>'+(old?day(x.from)+'到 '+day(x.to):day(x.from)+'開始')+'</small></div><span class="mu-state">'+(old?'已下架':'還在玩')+'</span></div>'
   +'<p>'+h(x.how.replace(/。?$/,'。'))+'</p>'+(x.why?'<p>'+h(x.why)+'</p>':'')+(x.note?'<p>'+h(x.note)+'</p>':'')+sample+(old?'':'<button type="button" class="gm-b gm-go gm-full" data-gm="'+(id==='dice'?'dice':'game')+'" data-v="'+id+'">去玩這個</button>')+'</section>'
   +'<section class="gm-panel gm-board"><h3>玩過的人</h3><div data-mu="people"><p class="gm-cap">讀取中…</p></div></section>');
  if(id==='dice'){$('[data-mu=people]').innerHTML='<p class="gm-cap">骰子不記成績，所以沒有名單。</p>';return;}
  const no=++ask;try{const r=await records(),box=$('[data-mu=people]');if(no!==ask||!box)return;const found=(r.games||[]).find(g=>g.game===id),list=found?.people||[],more=(Number(found?.total)||0)-list.length;
   box.innerHTML=list.length?'<ol>'+list.map(p=>'<li class="'+(p.me?'gm-me':'')+'"><span>'+h(p.name)+tag(p.kind)+(p.me?'（你）':'')+'</span><span>玩了 '+n0(p.rounds)+' 場'+(old&&p.best!=null?'・最高 '+n0(p.best)+' 分':'')+'</span></li>').join('')+'</ol>'+(more>0?'<p class="gm-cap">還有 '+n0(more)+' 位也玩過。</p>':''):'<p class="gm-cap">還沒有人玩完過一場。</p>';}
  catch(e){const box=$('[data-mu=people]');if(no===ask&&box)box.innerHTML='<p class="gm-cap">'+h(e.message||'讀不到，再試一次')+'</p>';}
 }
 // 頁碼可以直接打字跳過去（按 Enter 也可以）。
 const pager=r=>r.pages<2?'':'<form class="mu-pager" data-mu="pager"><button type="button" class="gm-b gm-mini" data-gm="mu" data-go="page" data-v="'+(r.page-1)+'" '+(r.page<2?'disabled':'')+'>上一頁</button><label>第 <input inputmode="numeric" value="'+r.page+'" aria-label="第幾頁" data-max="'+r.pages+'"> ／ '+r.pages+' 頁</label><button type="submit" class="gm-b gm-mini">跳頁</button><button type="button" class="gm-b gm-mini" data-gm="mu" data-go="page" data-v="'+(r.page+1)+'" '+(r.page>=r.pages?'disabled':'')+'>下一頁</button></form>';
 const built=p=>Math.max(Number(p.made)||0,(Number(p.past)||0)+(Number(p.swap)||0)+(p.w?1:0));
 async function hall(){
  const open=snowOpen();
  set(back('lobby','回博物館')+'<p class="gm-lead mu-lead">'+(open?'玩雪還開著，這裡會跟著變；下架那天就停在最後的樣子。':'玩雪在 '+day(SNOW.to)+'下架，大家的雪人都留在這裡。')+'</p><div class="mu-tabs" role="tablist" aria-label="玩雪展區">'+TABS.map(([k,name])=>'<button type="button" class="gm-b gm-mini" role="tab" data-gm="mu" data-go="tab" data-v="'+k+'" aria-selected="'+(k===S.tab)+'">'+name+'</button>').join('')+'</div><div data-mu="box">'+loading()+'</div>');
  const no=++ask,tab=S.tab,page=S.page,box=$('[data-mu=box]');
  try{
   const [r]=await Promise.all([tab==='wall'?wall(page):rank(tab,page),tab==='wall'?tools():null]);if(no!==ask||!box.isConnected)return;
   if(tab==='wall'){
    const rows=(r.rows||[]).filter(p=>p.w||p.gone);line=rows.map(p=>Number(p.id));for(const p of rows)memo.set('c'+p.id,Promise.resolve(p));
    box.innerHTML=rows.length?'<div class="mu-wall">'+rows.map(p=>'<button type="button" class="mu-item" data-gm="mu" data-go="person" data-v="'+p.id+'"><span class="mu-pic"><canvas aria-hidden="true"></canvas>'+(p.w?'':'<em>被砸光了</em>')+'</span><span class="mu-plate"><b>'+h(p.name)+tag(p.kind)+'</b><span>'+(p.words?'「'+h(p.words)+'」':'沒有留言')+'</span><small>堆過 '+n0(built(p))+' 個'+(p.past?'・被砸光 '+n0(p.past)+' 次':'')+'</small></span></button>').join('')+'</div>'+pager(r):'<p class="gm-cap">還沒有人堆雪人。</p>';
    paintWall(rows);
   }else{
    const small=p=>tab==='top'?killed(p.gone):tab==='likes'?(p.words?'「'+p.words+'」':''):'堆過 '+n0(p.made)+' 個，共 '+n0(p.kg)+' 公斤';
    box.innerHTML='<p class="gm-cap mu-rule">'+RULE[tab]+'</p>'+((r.rows||[]).length?'<ol class="mu-rank">'+r.rows.map(p=>'<li><button type="button" class="gm-b '+(p.me?'gm-picked':'')+'" data-gm="mu" data-go="person" data-v="'+p.id+'"><i aria-hidden="true">'+(['🥇','🥈','🥉'][p.place-1]||p.place)+'</i><span><b>'+h(p.name)+tag(p.kind)+(p.me?'（你）':'')+'</b><small>'+h(small(p))+'</small></span><strong>'+n0(p.score)+UNIT[tab]+'</strong></button></li>').join('')+'</ol>'+pager(r):'<p class="gm-cap">還沒有人上榜。</p>');
   }
  }catch(e){if(no===ask&&box.isConnected)box.innerHTML=failed(e.message);}
 }
 // 牆上的畫：捲到才畫，一次畫一張，手機不會卡。
 function paintWall(rows){
  const list=[...root.querySelectorAll('.mu-pic canvas')],go=i=>picture(list[i],[rows[i].w&&snow.cleanWork(rows[i].w)],{x0:i*170,sky:.9});
  if(!win.IntersectionObserver)return list.forEach((_,i)=>go(i));
  const eye=new win.IntersectionObserver(all=>{for(const e of all)if(e.isIntersecting){eye.unobserve(e.target);win.requestAnimationFrame(()=>e.target.isConnected&&go(list.indexOf(e.target)));}},{root,rootMargin:'160px'});list.forEach(c=>eye.observe(c));
 }
 // 名單上的卡片：從牆上點進來的已經有了；從排行榜點進來的再拿一次他在的那一頁。
 const card=id=>memo.get('c'+id)||call({op:'snowAll',focus:id}).then(r=>{const p=(r.rows||[]).find(q=>Number(q.id)===id);if(!p)throw Error('他沒有留下雪人');memo.set('c'+id,Promise.resolve(p));return p;});
 async function person(){
  const id=S.person,no=++ask;set(back('snow','回展區')+loading());
  let p,seen;try{[p,seen]=await Promise.all([card(id),peek(id),tools()]);}catch(e){if(no===ask&&root.isConnected)set(back('snow','回展區')+failed(e.message));return;}
  if(no!==ask||!root.isConnected)return;
  const list=versionsOf(p,seen),at=line.indexOf(id);if(!list.some(x=>x.v===S.v))S.v=list.at(-1)?.v??0;
  const cell=(name,value)=>'<div><dt>'+name+'</dt><dd>'+value+'</dd></div>';
  set(back('snow','回展區')+'<h3 class="mu-name">'+h(p.name)+tag(p.kind)+'</h3><figure class="mu-big"><div class="mu-pic"><canvas role="img" aria-label="'+h(p.name)+'的雪人"></canvas><p class="mu-say" hidden></p><p class="mu-about" hidden>大概長這樣</p></div></figure><div class="mu-sides" data-mu="sides"></div>'
   +(list.length>1?'<div class="mu-vers" role="group" aria-label="選第幾版">'+list.map(x=>'<button type="button" class="gm-b gm-mini" data-gm="mu" data-go="ver" data-v="'+x.v+'">第 '+x.no+' 版<small>'+(x.v?stamp(x.at,true):snowOpen()?'現在':'最後')+'</small></button>').join('')+'</div>':'')
   +'<p class="mu-tell" data-mu="tell" aria-live="polite"></p><dl class="mu-nums">'+cell('堆過',n0(built(p))+' 個')+cell('被砸光',n0(p.past)+' 次')+cell('收到讚',n0(p.likes)+' 個')+cell('這個重','<span data-mu="kg">…</span>')+cell('被砸',n0(p.hits)+' 下')+cell('掉了',n0(p.lost_n)+' 塊雪')+'</dl>'
   +'<section class="gm-panel gm-board"><h3>誰砸的</h3><div data-mu="who"><p class="gm-cap">讀取中…</p></div></section>'
   +(line.length>1&&at>=0?'<div class="gm-row"><button type="button" class="gm-b" data-gm="mu" data-go="person" data-v="'+line[(at+line.length-1)%line.length]+'">← 上一位</button><button type="button" class="gm-b" data-gm="mu" data-go="person" data-v="'+line[(at+1)%line.length]+'">下一位 →</button></div>':''));
  draw(p,seen,list);
  try{const r=await hitters(id),box=$('[data-mu=who]');if(no!==ask||!box)return;const top=(r.rows||[]).slice(0,5);
   box.innerHTML=top.length?'<ol>'+top.map(q=>'<li class="'+(q.me?'gm-me':'')+'"><span>'+(['🥇','🥈','🥉'][q.place-1]||h(q.place)+'.')+' '+h(q.name)+tag(q.kind)+(q.me?'（你）':'')+'</span><span>'+n0(q.n)+' 下</span></li>').join('')+'</ol>'+(r.total>5?'<p class="gm-cap">還有 '+n0(r.total-5)+' 位也砸過。</p>':''):'<p class="gm-cap">沒有人砸過。</p>';
  }catch{const box=$('[data-mu=who]');if(no===ask&&box)box.innerHTML='<p class="gm-cap">讀不到是誰砸的。</p>';}
 }
 const stamp=(at,brief)=>{const t=new Date(at);return Number.isNaN(+t)?'':brief?(t.getMonth()+1)+'/'+t.getDate():(t.getMonth()+1)+' 月 '+t.getDate()+' 日 '+two(t.getHours())+':'+two(t.getMinutes());};
 // 換一版或換邊看：只重畫圖和那兩行字。
 async function draw(p,seen,list){
  const x=list.find(q=>q.v===S.v)||list.at(-1),no=ask;if(!x)return;
  for(const b of root.querySelectorAll('.mu-vers button'))b.setAttribute('aria-pressed',Number(b.dataset.v)===x.v);
  const now=(seen.w||p.w)&&snow.cleanWork(seen.w||p.w);let kept=seen.was,left=null;
  if(x.v){kept=null;try{const l=(await look(p.id,x.v)).look;kept=l?.w;left=l?.now&&snow.cleanWork(l.now);}catch(e){note('cat-wuwu',e.message||'讀不到，再試一次');}if(no!==ask||S.v!==x.v||!root.isConnected)return;}
  // late：第一次掉雪沒趕上留；about：沒有存到、憑印象還原的，要寫清楚。
  const before=kept?snow.cleanWork(kept):null,{late,about}=kept||{};
  // 自己換掉的：被砸過才有兩張（掉雪前、換掉那時候），沒被砸過就一張。
  const both=x.gone?!!before:x.swap?!!(before&&left):x.hurt,side=both?S.side:'after',lost=x.v>0&&!before,show=side==='before'?before:x.gone?null:x.swap?left||before:now;
  $('[data-mu=sides]').innerHTML=both?[['before','生前的樣貌'],['after',x.gone?'被砸光之後':x.swap?'換掉的時候':snowOpen()?'現在':'最後的樣子']].map(([k,name])=>'<button type="button" class="gm-b gm-mini" data-gm="mu" data-go="side" data-v="'+k+'" aria-pressed="'+(k===side)+'">'+name+'</button>').join(''):'';
  picture($('.mu-big canvas'),[show],{x0:x.no*230,deep:.15,max:1.3,sky:x.words?.73:.88});
  const heavy=before||(x.v?null:now);$('[data-mu=kg]').textContent=heavy?(about?'約 ':'')+n0(snow.kgOf(heavy))+' 公斤':'沒留到';// 被砸之前的重量，跟著選的那一版
  $('.mu-about').hidden=!(about&&show&&show===before);
  const say=$('.mu-say');say.hidden=!x.words;say.textContent=x.words;
  const up=snowOpen()?'還站著。':'站到了最後。';
  $('[data-mu=tell]').textContent=(x.swap?(list.length>1?'第 '+x.no+' 版在 ':'在 ')+stamp(x.at)+' 自己換掉，換了新的雪人。'+(left?'那時候已經被砸掉一些雪。':''):x.gone?(list.length>1?'第 '+x.no+' 版在 ':'在 ')+stamp(x.at)+' 被砸光，'+(x.by?'最後一下是'+x.by+'砸的。':'最後一下查不到是誰。'):x.hurt?'被砸掉一些雪，'+up:p.lost_n?(list.length<2?'掉過雪，後來又補好了，':'')+up:'沒有掉過雪，'+up)+(lost?'那時候還沒開始留樣子，看不到了。':about?'當時沒有存到，這是憑印象還原的，跟原本會有一點不一樣。':late?'12 月 29 日以前就掉的雪沒有留下樣子。':'');
 }

 const go={
  lobby:()=>{S.room='lobby';},
  game:({v})=>{S.room='game';S.game=v;},
  snow:()=>{S.room='snow';},
  tab:({v})=>{S.tab=v;S.page=1;},
  page:({v})=>{S.page=Math.max(1,Number(v)||1);},
  person:({v})=>{S.room='person';S.person=Number(v);S.v=-1;S.side='before';},
  again:()=>{}
 };
 const paint=()=>{colors=palette();return {lobby,game,snow:hall,person}[S.room]();};
 async function act(data){
  if(data.go==='ver'||data.go==='side'){if(data.go==='ver')S.v=Number(data.v);else S.side=data.v;const p=await card(S.person),seen=await peek(S.person);if(S.room==='person'&&root?.isConnected)draw(p,seen,versionsOf(p,seen));return;}
  go[data.go]?.(data);paint();
  if(data.go!=='tab')root.scrollTop=0;
  (data.go==='tab'?root.querySelector('[role=tab][aria-selected=true]'):root.querySelector('.gm-back'))?.focus({preventScroll:true});
 }
 return {
  mount(el){root=el;paint();},
  act,
  // 換帳號、重新打開：從大廳開始，重新讀。
  reset(room='lobby'){ask++;memo=new Map();line=[];Object.assign(S,{room,tab:'wall',page:1,person:0,v:-1,side:'before'});},
  title:()=>S.room==='game'?(RETIRED[S.game]||games().find(g=>g.id===S.game))?.name||'歷史博物館':S.room==='lobby'?'歷史博物館':'玩雪展區',
  submit(form){const i=form.querySelector('input'),n=Math.min(Number(i.dataset.max)||1,Math.max(1,Number(i.value.replace(/\D/g,''))||1));act({go:'page',v:n});},
  get mounted(){return !!root?.querySelector('.mu');}
 };
}
// 有貓耳朵的博物館：屋頂、柱子跟著主播主題的顏色。
const HOUSE='<svg viewBox="0 0 320 104" aria-hidden="true"><path class="a" d="M52 52 78 8Q83 2 90 7L122 26H198L230 7Q237 2 242 8L268 52Z"/><path class="b" d="M78 40 88 20 108 34ZM242 40 232 20 212 34Z"/><path class="a" d="M42 52H278V62H42Z"/><path class="c" d="M58 62H78V94H58ZM96 62H112V94H96ZM208 62H224V94H208ZM242 62H262V94H242Z"/><path class="a" d="M34 94H286V104H34Z"/></svg>';
export const MUSEUM_VERSION=V;
