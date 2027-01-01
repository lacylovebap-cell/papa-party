// 歌本「待確認」（01.01-CONFIRM.1）：系統核對不出來的歌，主播自己看一眼，按一下就好。
// 打開這一頁才下載、才讀一次；按完才存，不在背景查。確認好的直接進共同曲庫，不用等總裁。
// 只有兩位主播寫的不一樣，才留給總裁決定。主播只能動自己歌本裡的歌。
import {sortSongs,needType,marks} from './song-confirm-core.js?v=01.01-CONFIRM.1';

const TYPES=['女歌手','男歌手','團體／樂團'],UNDO_MS=8000;
const WHY={singer:'歌手好像打錯了',title:'歌名好像打錯了',maybe:'查到的寫法不太一樣，哪個才對？',check:'這首幫忙看一下'};
const CSS=`
.sc{display:grid;gap:14px;margin-top:12px;color:var(--qp-text)}
.sc :is(h3,p){margin:0}
.sc-top{display:grid;grid-template-columns:44px minmax(0,1fr);gap:2px 11px;align-items:center}
.sc-top img{grid-row:span 2;width:44px;height:46px;object-fit:contain}
.sc-top h3{font-size:17px;line-height:1.35}
.sc-top p{font-size:13.5px;line-height:1.5}
.sc-cards{display:grid;gap:10px}
.sc-card{display:grid;gap:9px;padding:13px;border-radius:18px;border:1px solid color-mix(in srgb,var(--qp-acc) 42%,transparent);background:linear-gradient(150deg,color-mix(in srgb,var(--qp-acc) 16%,transparent),color-mix(in srgb,var(--qp-acc) 5%,transparent))}
.sc-card h4{margin:0;font-size:16.5px;line-height:1.4;overflow-wrap:anywhere}
.sc-why{font-size:14px;line-height:1.5}
.sc-pair{display:grid;gap:4px;padding:9px 11px;border-radius:13px;background:color-mix(in srgb,var(--qp-text) 7%,transparent)}
.sc-pair div{display:grid;grid-template-columns:4em minmax(0,1fr);gap:8px;align-items:baseline;font-size:16px;line-height:1.5;overflow-wrap:anywhere}
.sc-pair span{font-size:13px}
html body #app#app .sc mark{padding:0 2px;border-radius:5px;background:color-mix(in srgb,#ff4d6d 30%,transparent);color:var(--qp-text)!important;font-weight:700}
html body #app#app .sc .ok mark{background:color-mix(in srgb,#22c98b 30%,transparent)}
.sc-do{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.sc-edit{display:grid;gap:8px}
html body #app#app .sc .sc-edit label{display:grid;grid-template-columns:3em minmax(0,1fr);gap:8px;align-items:center;margin:0;font-size:14px;color:var(--qp-text)!important}
html body #app#app .sc .sc-edit input{width:100%;min-height:44px!important;margin:0!important;padding:0 13px!important;border-radius:13px!important;font-size:16px!important}
.sc-rest{display:grid;gap:10px;padding:13px;border-radius:18px;border:1px solid var(--qp-line);background:var(--qp-fill)}
.sc-rest h3{font-size:15.5px;line-height:1.45}
.sc-rest summary{padding:9px 0;font-size:13.5px;cursor:pointer}
.sc-list{display:grid}
.sc-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--qp-line);font-size:14.5px;line-height:1.45}
.sc-row>span{flex:1;min-width:0;overflow-wrap:anywhere}
.sc-done{display:grid;gap:2px;font-size:13.5px;line-height:1.7}
.sc-done b{font-weight:700}
.sc-end{padding:22px 10px;text-align:center;font-size:15px;line-height:1.7}
.sc-end img{width:92px;height:96px;object-fit:contain}
html body #app#app .sc button{width:auto;margin:0!important;min-height:44px!important;padding:0 16px!important;border:1px solid color-mix(in srgb,var(--qp-acc) 48%,transparent)!important;border-radius:14px!important;background:color-mix(in srgb,var(--qp-text) 6%,transparent)!important;color:var(--qp-text)!important;font-size:14.5px!important;font-weight:700;line-height:1.3;white-space:normal;overflow-wrap:anywhere;box-shadow:none!important}
html body #app#app .sc button.main{border:0!important;background:var(--qp-main)!important;color:#fff!important}
html body #app#app .sc button.link{min-height:44px!important;padding:0 6px!important;border:0!important;background:none!important;font-size:13.5px!important;font-weight:400;text-decoration:underline;text-underline-offset:3px}
html body #app#app .sc button:focus-visible{outline:2px solid var(--qp-acc);outline-offset:2px}
@media(min-width:760px){.sc-cards{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}.sc-list{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:24px}}
`;

export function createSongConfirm(ctx){
 const {api,h}=ctx,doc=ctx.document||document,FACE='<img src="'+(ctx.face||'./assets/abi/face.webp?v=4')+'" alt="" width="44" height="46">';
 if(!doc.querySelector('#sc-css')){const s=doc.createElement('style');s.id='sc-css';s.textContent=CSS;doc.head.append(s);}
 let rows=[],who='',loaded=false,loading=false,error='',mode=new Map(),done=[],held=null,order=new Map(),timer=0,open=false,dirty=false;
 const root=()=>doc.querySelector('[data-sc]');
 const btn=(label,verb,id='',v='',cls='')=>'<button type="button" class="'+cls+'" data-act="sc" data-id="'+verb+'" data-row="'+h(id)+'" data-v="'+h(v)+'">'+label+'</button>';
 const name=r=>'《'+h(r.title)+'》'+h(r.artist),split=()=>sortSongs(rows);
 const marked=list=>list.map(([c,off])=>off?'<mark>'+h(c)+'</mark>':h(c)).join('');

 async function load(){
  if(loading)return;loading=true;error='';const mine=who;
  try{const r=await api({op:'songConfirmList',management:true});if(mine!==who)return;rows=r.items||[];order=new Map(rows.map((x,i)=>[x.id,i]));}catch(e){if(mine===who)error=e.message;}
  finally{loading=false;}
  if(mine!==who)return;loaded=true;count();paint();
 }
 // 復原、或沒存成功：放回原本的位置
 const putBack=list=>{const have=new Set(rows.map(r=>r.id));rows=[...rows,...list.filter(r=>!have.has(r.id))].sort((a,b)=>(order.get(a.id)??0)-(order.get(b.id)??0));};
 const count=()=>{const s=split();ctx.onCount?.({asks:s.asks,rest:s.rest.length});};

 // ── 畫面 ──
 function cardHtml(c){
  const r=c.rows[0],p=c.picks[0],m=mode.get(c.id),id=c.id;
  const head='<h4>'+c.rows.map(x=>'《'+h(x.title)+'》').join('、')+(c.kind==='title'?h(r.artist):'')+'</h4>';
  if(m?.ask==='type')return '<article class="sc-card">'+head+'<p class="sc-why">'+h(m.artist)+'是哪一種？</p><div class="sc-do">'+TYPES.map(t=>btn(h(t.replace('／樂團','')),'type',id,t)).join('')+btn('不確定','type',id,'','link')+'</div></article>';
  if(m?.ask==='edit')return '<article class="sc-card">'+head+editHtml(r,id)+'</article>';
  if(c.kind==='person')return '<article class="sc-card">'+head+'<p class="sc-why">'+h((whoOf(p)?whoOf(p)+'的歌本':'曲庫')+'也有這首，歌手寫法不一樣。是同一個人嗎？')+'</p>'+pair([r.artist,p.artist],whoOf(p)||'曲庫')
   +'<div class="sc-do">'+btn('同一個人，用 '+h(p.artist),'use',id,'0')+btn('同一個人，我寫的才對','mine',id)+btn('不是同一個人','keep',id)+'</div></article>';
  const what=c.kind==='title'?'title':'artist',pairs=c.sure?pair([r[what],p[what]]):'';
  return '<article class="sc-card">'+head+'<p class="sc-why">'+h(c.kind==='check'?WHY.check:c.sure?WHY[c.kind]:WHY.maybe)+'</p>'+pairs
   +'<div class="sc-do">'+(c.sure?btn('改成 '+h(p[what]),'use',id,'0','main')+btn('我打的沒錯','keep',id):btn(h(r[what])+'，我打的沒錯','keep',id)+c.picks.map((x,i)=>btn(h(x[what]),'use',id,i)).join(''))+btn('自己改','edit',id,'','link')+'</div></article>';
 }
 function pair([a,b],label='查到是'){const [A,B]=marks(a,b);return '<div class="sc-pair"><div><span>我打的</span><b>'+marked(A)+'</b></div><div class="ok"><span>'+h(label)+'</span><b>'+marked(B)+'</b></div></div>';}
 const editHtml=(r,id)=>'<form class="sc-edit" data-sc-form="'+h(id)+'"><label>歌名<input name="title" maxlength="300" required autocomplete="off" value="'+h(r.title)+'"></label><label>歌手<input name="artist" maxlength="300" required autocomplete="off" value="'+h(r.artist)+'"></label><div class="sc-do"><button type="submit" class="main">改好了</button>'+btn('取消','back',id,'','link')+'</div></form>';
 function restHtml(rest,first){
  if(!rest.length)return '';const n=rest.length;
  return '<section class="sc-rest"><h3>'+(first?'':'另外 ')+n+' 首查不到，看起來沒打錯</h3><div class="sc-do">'+btn('都沒錯，全部確認','rest','','','main')+'</div>'
   +'<details data-sc-open '+(open?'open':'')+'><summary>看是哪 '+n+' 首</summary><div class="sc-list">'+rest.map(r=>mode.get(r.id)?.ask==='edit'?'<div class="sc-row"><span>'+editHtml(r,r.id)+'</span></div>':'<div class="sc-row"><span>'+name(r)+'</span>'+btn('打錯了','edit',r.id,'','link')+'</div>').join('')+'</div></details></section>';
 }
 function inner(){
  if(error)return '<p class="sc-end">'+h(error)+'<br>'+btn('再試一次','again')+'</p>';
  if(!loaded)return '<p class="sc-end">讀取中…</p>';
  const {cards,rest,asks}=split(),sure=cards.filter(c=>c.sure),sureN=sure.reduce((n,c)=>n+c.rows.length,0);
  const list=done.length?'<div class="sc-done">'+done.map(x=>'<div>✓ '+x+'</div>').join('')+'</div>':'';
  if(!rows.length)return '<div class="sc-end">'+FACE+'<br>'+(done.length?'都確認好了，謝謝喵 ♡':'沒有要確認的歌')+'</div>'+list;
  return '<div class="sc-top">'+FACE+'<h3>'+(asks?asks+' 首好像打錯字':'剩下這些，看一眼就好')+'</h3><p>確認完直接放進共同曲庫。先不管也可以，歌本照樣能用。</p></div>'
   +(sureN>=3?'<div class="sc-do">'+btn('明顯打錯的 '+sureN+' 首，一次改好','sure','','','main')+'</div>':'')
   +(cards.length?'<div class="sc-cards">'+cards.map(cardHtml).join('')+'</div>':'')+restHtml(rest,!cards.length)+list;
 }
 function html(){
  const now=ctx.identity();if(who!==now){void commit();who=now;rows=[];loaded=false;error='';mode=new Map();done=[];open=false;}
  if(!loaded&&!loading)queueMicrotask(()=>void load());
  return '<div class="sc" data-sc>'+inner()+'</div>';
 }
 function paint(){const el=root();if(el)el.innerHTML=inner();}

 // ── 按下去：先收起來，可以復原；過幾秒、按下一張、或離開這頁才真的存 ──
 async function commit(){
  if(!held)return;const x=held;held=null;clearTimeout(timer);
  try{
   const r=await api({op:'songConfirmAnswer',answers:x.answers,management:true}),list=r.songs||[],bad=new Set(list.filter(s=>s.failed).map(s=>s.id)),stale=list.some(s=>s.stale),dup=list.find(s=>s.dup);
   for(const s of list)if(s.songId&&s.catalogStatus){const {title,artist,version,catalogStatus}=s;if(s.fixed)dirty=true;ctx.patch?.(s.songId,{...(title?{title,artist,...(version?{version}:{})}:{}),catalogStatus});}
   if(bad.size){putBack(x.rows.filter(y=>bad.has(y.id)));done=done.filter(t=>t!==x.text);count();paint();ctx.toast?.('有 '+bad.size+' 首沒存好，請再按一次');}
   else if(stale){ctx.toast?.('有歌剛剛改過了，重新讀一次');if(root())void load();}
   else if(dup)ctx.toast?.('《'+dup.title+'》歌本裡本來就有一首一樣的，可以刪掉一首');
  }
  catch(e){putBack(x.rows);done=done.filter(t=>t!==x.text);count();paint();ctx.toast?.(e.message);}
 }
 function settle(list,answers,text,bar){
  void commit();const ids=new Set(list.map(r=>r.id));
  rows=rows.filter(r=>!ids.has(r.id));for(const id of ids)mode.delete(id);done=[text,...done];held={answers,rows:list,text};count();paint();
  timer=setTimeout(()=>void commit(),UNDO_MS);
  ctx.undo?.(bar||'已確認',()=>{if(held?.text!==text)return;held=null;clearTimeout(timer);putBack(list);done=done.filter(t=>t!==text);count();paint();});
 }
 const answer=(r,how,fields={},other='')=>({id:r.id,updatedAt:r.updatedAt,how,fields,...(other?{other}:{})});
 const whoOf=p=>p.who||ctx.streamerName?.(p.whoId)||'';
 // 曲庫（別的主播）也有一首幾乎一樣的，主播又說自己沒打錯：兩邊寫的不一樣，請總裁決定
 const clash=c=>c.picks.find(p=>p.id)?.id||'';
 const fieldsOf=(c,r,i)=>{const p=c.picks[i];return c.kind==='title'?{title:p.title}:{artist:p.artist,...(p.type?{performerType:p.type}:{})};};
 function use(c,i,type){
  const r=c.rows[0],f=fieldsOf(c,r,i);
  if(type===undefined&&needType(r,!!f.artist,f.performerType)){mode.set(c.id,{ask:'type',then:t=>use(c,i,t),artist:f.artist||r.artist});return paint();}
  const extra=type?{performerType:type}:{},to=f.title||f.artist;
  settle(c.rows,c.rows.map(x=>answer(x,'use',{...f,...extra})),c.rows.map(x=>'《'+h(f.title||x.title)+'》').join('、')+h(f.artist||r.artist)+'<b>（改好了）</b>','已改成「'+to+'」');
 }
 function act(verb,id,v){
  const {cards,rest}=split(),c=cards.find(x=>x.id===id),r=c?.rows[0]||rows.find(x=>x.id===id);
  if(verb==='again'){loaded=false;paint();return void load();}
  if(verb==='use'&&c)return use(c,Number(v)||0);
  if(verb==='type'&&c)return mode.get(id)?.then?.(v||'');
  if(verb==='mine'&&c||verb==='keep'&&c&&c.kind!=='person'&&clash(c))return settle(c.rows,c.rows.map(x=>answer(x,'mine',{},clash(c))),c.rows.map(name).join('、')+'<b>（請總裁決定）</b>','跟別的主播寫的不一樣，請總裁看一下');
  if(verb==='keep'&&c)return settle(c.rows,c.rows.map(x=>answer(x,'keep')),c.rows.map(name).join('、')+'<b>（沒打錯）</b>','好，不改');
  if(verb==='edit'&&r){mode.set(id,{ask:'edit'});paint();return root()?.querySelector('[data-sc-form="'+id+'"] input')?.focus();}
  if(verb==='back'){mode.delete(id);return paint();}
  if(verb==='rest'&&rest.length)return settle(rest,rest.map(x=>answer(x,'keep')),rest.length+' 首<b>（都沒打錯）</b>',rest.length+' 首都確認好了');
  if(verb==='sure'){const list=cards.filter(x=>x.sure);if(!list.length)return;return settle(list.flatMap(x=>x.rows),list.flatMap(x=>x.rows.map(y=>answer(y,'use',fieldsOf(x,y,0)))),list.map(x=>x.rows.map(y=>'《'+h(x.kind==='title'?x.picks[0].title:y.title)+'》').join('、')+h(x.kind==='title'?y0(x).artist:x.picks[0].artist)).join('　')+'<b>（改好了）</b>','一次改好了');}
 }
 const y0=x=>x.rows[0];
 function submit(form){
  const id=form.dataset.scForm,r=rows.find(x=>x.id===id);if(!r)return;const f=new FormData(form),title=String(f.get('title')||'').trim(),artist=String(f.get('artist')||'').trim();if(!title||!artist)return;
  const c=split().cards.find(x=>x.id===id),fields={...(title!==r.title?{title}:{}),...(artist!==r.artist?{artist}:{})};
  if(!Object.keys(fields).length)return settle([r],[answer(r,'keep')],name(r)+'<b>（沒打錯）</b>','好，不改');
  // 同一個錯字的好幾首：改的是歌手就一起改，改歌名只改這一首
  const list=c&&fields.artist&&!fields.title?c.rows:[r];
  settle(list,list.map(x=>answer(x,'use',fields)),list.map(x=>'《'+h(fields.title||x.title)+'》').join('、')+h(fields.artist||r.artist)+'<b>（改好了）</b>','改好了');
 }
 doc.addEventListener('submit',e=>{const f=e.target.closest?.('[data-sc-form]');if(f){e.preventDefault();e.stopPropagation();submit(f);}},true);
 doc.addEventListener('toggle',e=>{if(e.target.matches?.('[data-sc-open]'))open=e.target.open;},true);
 (ctx.window||globalThis).addEventListener?.('pagehide',()=>void commit());
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)void commit();});
 // 離開這一頁：還沒存的先存；有改過字，歌本重讀一次就好
 async function leave(){await commit();done=[];if(dirty){dirty=false;ctx.refresh?.();}}
 return {html,act,leave,reload:()=>{loaded=false;paint();return load();}};
}
