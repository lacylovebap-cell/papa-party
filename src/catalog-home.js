// 共同曲庫（12.26-CAT.1）：一頁找歌、加歌；總裁多了「最近整理」，點開一首就能改。
// 新歌由資料庫自己判斷接到哪裡（要不要問 AI 也是資料庫決定），這裡不審核、不在背景查詢；
// 只有打開這一頁、搜尋、翻頁、按按鈕的時候才讀資料。樣式寫在這個檔案裡，沒打開這一頁就不會下載。
const KINDS={original:'原版',cover:'翻唱',live:'現場版',dj:'DJ版',remix:'改編版'};
const PLAIN=new Set(['','原版','原唱','原唱版','original']);
const KIND_FILTER=[['','所有版本'],['original','原版'],['cover','翻唱'],['dj','DJ版'],['live','現場版'],['remix','改編版'],['other','其他版本']];
const ISSUES={song_info:'歌曲資料有錯',artist_name:'歌手名稱有錯',performer_type:'歌手類型有錯',language:'語言有錯',version_type:'原唱／翻唱標錯',missing_version:'少了一個版本',version_relation:'版本放錯地方',duplicate:'同一首出現兩次',other:'其他問題'};
const ISSUE_DONE={processing:'處理中',fixed:'處理好了',declined:'看過了，不用改'};
const SIZE=20;

export const versionName=v=>String(v?.versionLabel||'').trim()||KINDS[v?.versionKind]||String(v?.versionKind||'').trim()||'原版';
export const isPlain=v=>PLAIN.has(versionName(v));
// 「原版」只在分得出來的時候標：同一首有好幾個版本、而且只有一個沒寫版本。兩個都沒寫，就不說誰是原版。
export const showVersion=(v,all=[v])=>!isPlain(v)||all.length>1&&all.filter(isPlain).length===1;
export const songName=v=>'《'+(v?.title||'')+'》'+(v?.artist||'')+(isPlain(v)?'':'（'+versionName(v)+'）');
// 清單用上面那個（歌名在前面好找）；一句話裡用這個：「陳奕迅的《聖誕結》」。
export const whose=v=>(v?.artist?v.artist+'的':'')+'《'+(v?.title||'')+'》'+(isPlain(v)?'':'（'+versionName(v)+'）');
// 一首歌底下那一行小字：只寫有用的，九成都是華語，所以華語不寫。
export const rowFacts=v=>[v.performerType&&v.performerType!=='其他'?v.performerType:'',v.language&&v.language!=='華語'&&v.language!=='其他'?v.language:'',v.streamerCount?v.streamerCount+' 位主播在唱':'還沒有主播在唱'].filter(Boolean);

const dayParts=at=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(at).map(p=>[p.type,p.value]));
export function shortTime(value,now=Date.now()){
 const at=new Date(value);if(!Number.isFinite(at.getTime()))return '';
 const p=dayParts(at),key=x=>[x.year,x.month,x.day].join('/'),clock=(p.hour==='24'?'00':p.hour)+':'+p.minute;
 if(key(p)===key(dayParts(new Date(now))))return '今天 '+clock;if(key(p)===key(dayParts(new Date(now-864e5))))return '昨天 '+clock;
 return (p.year===dayParts(new Date(now)).year?'':p.year+'/')+Number(p.month)+'/'+Number(p.day)+' '+clock;
}

// 「最近整理」每一筆的說明：用一句話講系統把它放到哪裡。
export function recentText(row){
 const v=row.variant,beside=row.beside,typed=v&&(row.title!==v.title||row.artist!==v.artist);
 if(row.rule==='skip')return '歌名或歌手沒寫清楚，沒有放進曲庫';
 if(row.rule==='off')return '這首之前從曲庫拿掉過，沒有再放回去';
 if(!v)return '後來又改過，這筆已經不在曲庫';
 if(row.rule==='new')return beside?'曲庫也有'+whose(beside)+'，歌手不同，分開放':'新歌，曲庫原本沒有';
 if(row.rule==='unsure')return beside?'跟'+whose(beside)+'很像，AI 不確定是不是同一首，先分開放':'AI 不確定是不是曲庫有的歌，先當成新歌';
 if(row.rule==='cover'||row.rule==='version')return '跟'+(beside?whose(beside):'原本那首')+'是同一首歌，放在一起了'+(isPlain(v)?'':'，標「'+versionName(v)+'」');
 if(row.rule==='fix')return '主播改了錯字，曲庫跟著改好';
 return typed?'曲庫本來就有，就是'+whose(v):'曲庫本來就有這首';
}

// 「改」：選完先用一句話講清楚會變怎樣。pick：variantId／new:作品／alone
export function fixResult({row,name,pick,items,draft}){
 const now=items.find(x=>x.current),mine=name+'的這首';
 if(!pick)return '';
 if(pick==='alone')return '曲庫會把它當成另一首歌，跟同名的歌分開。';
 if(pick.startsWith('new:')){const f=items.find(x=>'new:'+x.familyId===pick);return '曲庫的《'+(f?.title||row.title)+'》會多一個「'+[draft.artist,draft.versionLabel].filter(Boolean).join(' · ')+'」，'+mine+'就算這個。';}
 const target=items.find(x=>x.variantId===pick);if(!target)return '';
 return now?.variantId===pick?'現在就是這樣，不用改。':'曲庫會把'+mine+'算成'+whose(target)+'。';
}

const CSS=`
.ch{display:grid;gap:12px}
.ch :is(h2,h3,p){margin:0}
html body #app#app .ch small,html dialog#dialog#dialog .chd small{color:inherit!important;opacity:.94}
.ch-top{display:grid;gap:9px}
.ch-search{display:flex;gap:8px}
.ch-tools{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
.ch-seg{display:flex;flex:1 1 auto;gap:3px;padding:3px;border-radius:999px;border:1px solid var(--qp-line);background:var(--qp-fill)}
.ch-filter{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:11px;border-radius:14px;border:1px solid var(--qp-line);background:var(--qp-fill)}
.ch-filter label{display:grid;gap:4px;margin:0;font-size:12.5px}
.ch-auto{display:flex;flex-wrap:wrap;gap:7px 10px;align-items:center;padding:11px 13px;border-radius:15px;border:1px solid color-mix(in srgb,var(--qp-acc) 38%,transparent);background:color-mix(in srgb,var(--qp-acc) 11%,transparent)}
.ch-auto p{flex:1 1 190px;font-size:14px;line-height:1.5}
.ch-auto p small{display:block;font-size:12.5px}
.ch-head{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:32px;padding:0 2px;font-size:13px}
.ch-list{display:grid}
.ch-song{padding:11px 2px;border-top:1px solid var(--qp-line)}
.ch-song:first-child{border-top:0}
.ch-song>h3{font-size:16px;line-height:1.4;overflow-wrap:anywhere}
.ch-row{display:flex;align-items:center;gap:10px;min-width:0}
.ch-row+.ch-row{margin-top:3px}
.ch-row>input{flex:none}
.ch-ver{display:inline-block;margin-left:7px;padding:1px 9px;border-radius:999px;background:color-mix(in srgb,var(--qp-acc) 24%,transparent);font-size:12px;font-weight:700;line-height:1.6;white-space:nowrap}
.ch-have{flex:none;font-size:12.5px;opacity:.78;white-space:nowrap}
.ch-note{padding:22px 6px;text-align:center;font-size:14px;opacity:.82}
.ch-back{display:flex;align-items:center;gap:10px}
.ch-back h2{font-size:17px}
.ch-intro{font-size:13.5px;line-height:1.65;opacity:.88}
.ch-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 12px;align-items:center;padding:12px 2px;border-top:1px solid var(--qp-line)}
.ch-item:first-child{border-top:0}
.ch-item b{font-size:15px;line-height:1.45;overflow-wrap:anywhere}
.ch-item p{font-size:13.5px;line-height:1.6;overflow-wrap:anywhere}
.ch-item small{font-size:12.5px}
.ch-item .ch-do{display:flex;flex-wrap:wrap;gap:7px;justify-content:flex-end}
.ch-item.wide{grid-template-columns:minmax(0,1fr)}
.ch-item.wide .ch-do{justify-content:flex-start;margin-top:5px}
.ch-foot{display:flex;justify-content:center;padding-top:2px}
.ch-tpl{display:grid;gap:16px}
.ch-tpl h3{display:flex;justify-content:space-between;align-items:center;font-size:15px;margin-bottom:8px}
.ch-tpl div{display:flex;flex-wrap:wrap;gap:7px}
.ch-bar{position:sticky;bottom:calc(10px + env(safe-area-inset-bottom));z-index:6;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 11px;border-radius:16px;border:1px solid color-mix(in srgb,var(--qp-acc) 55%,transparent);background:var(--home-panel,#1d1728);box-shadow:0 12px 28px -12px #0009}
.ch-bar b{flex:1 1 auto;font-size:14px}
html body #app#app .ch button{width:auto;margin:0!important;box-shadow:none!important}
html body #app#app .ch :is(.ch-seg,.ch-tools,.ch-head,.ch-back,.ch-do,.ch-bar,.ch-auto,.ch-foot,.ch-tpl)>button,html body #app#app .ch :is(.ch-tpl h3,.ch-tpl div)>button{min-height:34px!important;padding:0 13px!important;border-radius:999px!important;font-size:13px!important;font-weight:600;line-height:1.2;color:var(--qp-text)!important;border:1px solid var(--qp-line)!important;background:var(--qp-fill)!important}
html body #app#app .ch .ch-seg>button{flex:1 1 auto;min-height:32px!important;padding:0 11px!important;border-color:transparent!important;background:transparent!important}
html body #app#app .ch .ch-seg>button[aria-pressed=true],html body #app#app .ch .ch-tools>button.on{background:color-mix(in srgb,var(--qp-acc) 27%,transparent)!important;border-color:color-mix(in srgb,var(--qp-acc) 62%,transparent)!important;font-weight:700}
html body #app#app .ch button.ch-go{min-height:42px!important;padding:0 17px!important;border:0!important;border-radius:14px!important;background:var(--qp-main)!important;color:#fff!important;font-size:14px!important;font-weight:700}
html body #app#app .ch button.ch-add{flex:none;min-height:36px!important;padding:0 14px!important;border:0!important;border-radius:999px!important;background:var(--qp-main)!important;color:#fff!important;font-size:13px!important;font-weight:700}
html dialog#dialog#dialog .chd button.ch-link,html body #app#app .ch button.ch-link{min-height:32px!important;padding:0 4px!important;border:0!important;background:none!important;color:color-mix(in srgb,var(--qp-acc) 32%,var(--qp-text))!important;font-size:13px!important;text-decoration:underline;text-underline-offset:3px}
html body #app#app .ch button.ch-info{display:block;flex:1;min-width:0;min-height:44px!important;padding:5px 0!important;border:0!important;border-radius:10px!important;background:none!important;color:var(--qp-text)!important;text-align:left;font-size:14.5px!important;font-weight:400;line-height:1.5;white-space:normal;overflow-wrap:anywhere}
.ch-info strong{display:block;font-size:16px;line-height:1.4}
.ch-info small{margin-left:9px;font-size:12.5px}
.ch-info small::after{content:"›";margin-left:5px;font-size:14px}
html body #app#app .ch :is(input[type=search],select){width:100%;height:42px;min-height:42px!important;margin:0!important;padding:0 14px!important;border-radius:14px!important;font-size:14.5px!important}
html body #app#app .ch .ch-filter select{height:38px;min-height:38px!important;padding:0 10px!important;font-size:13.5px!important}
html body #app#app .ch .ch-row>input[type=checkbox]{width:20px!important;height:20px!important;min-height:0!important;margin:0!important;accent-color:var(--qp-acc)}
html body #app#app .ch button:focus-visible,html dialog#dialog#dialog .chd button:focus-visible{outline:2px solid var(--qp-acc);outline-offset:2px}
@media(pointer:coarse){html body #app#app .ch input[type=search]{font-size:16px!important}}
@media(max-width:350px){.ch-tools{gap:5px}html body #app#app .ch .ch-seg>button{padding:0 7px!important}html body #app#app .ch .ch-tools>button{padding:0 10px!important}}
@media(min-width:760px){.ch-seg{flex:0 1 auto}html body #app#app .ch .ch-seg>button{padding:0 18px!important}.ch-filter{grid-template-columns:repeat(4,minmax(0,1fr))}.ch-list.two{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:26px}.ch-list.two>.ch-song:nth-child(2){border-top:0}}
.chd{display:grid;gap:12px;color:var(--qp-text)}
.chd :is(h3,p){margin:0!important}
.chd-who{font-size:14.5px;line-height:1.6}
.chd-who b{font-size:16px}
.chd-main{display:flex;flex-wrap:wrap;gap:8px}
.chd-list{display:grid;gap:7px}
.chd-people{display:grid;gap:0;padding:2px 13px;border:1px solid var(--qp-line);border-radius:14px}
.chd-people>div{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--qp-line)}
.chd-people>div:first-child{border-top:0}
.chd-people span{flex:1;min-width:0;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
.chd-people small{display:block;font-size:12.5px}
html dialog#dialog#dialog .chd button{width:auto;margin:0!important;box-shadow:none!important}
html dialog#dialog#dialog .chd button.chd-act{position:relative;display:block;width:100%;min-height:52px!important;padding:9px 34px 9px 14px!important;border:1px solid var(--qp-line)!important;border-radius:14px!important;background:var(--qp-fill)!important;color:var(--qp-text)!important;text-align:left;font-size:14.5px!important;font-weight:700;line-height:1.45;white-space:normal}
.chd-act small{display:block;font-size:12.5px;font-weight:400}
.chd-act::after{content:"›";position:absolute;right:15px;top:50%;transform:translateY(-52%);font-size:18px;opacity:.7}
html dialog#dialog#dialog .chd-main button{flex:1 1 140px;min-height:44px!important;border:1px solid var(--qp-line)!important;border-radius:14px!important;background:var(--qp-fill)!important;color:var(--qp-text)!important;font-size:14.5px!important;font-weight:700}
html dialog#dialog#dialog .chd-main button.primary{border:0!important;background:var(--qp-main)!important;color:#fff!important}
html dialog#dialog#dialog .chd-people button{flex:none;min-height:34px!important;padding:0 14px!important;border:1px solid var(--qp-line)!important;border-radius:999px!important;background:var(--qp-fill)!important;color:var(--qp-text)!important;font-size:13px!important}
html dialog#dialog#dialog .chd label.chd-opt{display:flex!important;align-items:center;gap:11px;min-height:48px;margin:0!important;padding:8px 13px!important;border:1px solid var(--qp-line);border-radius:14px;background:var(--qp-fill);color:var(--qp-text)!important;font-size:14.5px;line-height:1.45;cursor:pointer}
html dialog#dialog#dialog .chd .chd-opt>input{flex:none;width:19px!important;height:19px!important;min-height:0!important;margin:0!important;accent-color:var(--qp-acc)}
.chd-opt>span{flex:1;min-width:0;overflow-wrap:anywhere}
.chd-opt small{display:block;font-size:12.5px}
.chd-opt em{flex:none;padding:1px 10px;border-radius:999px;background:color-mix(in srgb,var(--qp-acc) 20%,transparent);font-size:12px;font-style:normal;font-weight:700}
.chd-opt:has(input:checked){border-color:var(--qp-acc)!important;background:color-mix(in srgb,var(--qp-acc) 18%,transparent)!important}
.chd-new{display:grid;gap:8px;padding:2px 2px 4px 13px;border-left:2px solid var(--qp-acc)}
html dialog#dialog#dialog .chd-new label{display:grid!important;grid-template-columns:4em minmax(0,1fr);align-items:center;gap:8px;margin:0!important;font-size:13.5px}
.chd-result{font-size:14px;line-height:1.6}
.chd-result:empty{display:none}
.chd-more>summary{padding:8px 2px;cursor:pointer;font-size:13.5px}
.chd-pre{max-height:44vh;margin:8px 0 0;padding:10px 12px;overflow:auto;border-radius:12px;background:var(--qp-fill);font:inherit;font-size:13.5px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
.chd-pre:empty{display:none}
`;

export function createCatalogHome(ctx){
 const {api,h,modal,toast,field,nativeSelect,area,check}=ctx;
 const doc=ctx.document||document,$=s=>doc.querySelector(s);
 if(!$('#ch-css')){const style=doc.createElement('style');style.id='ch-css';style.textContent=CSS;doc.head.append(style);}
 const btn=(label,verb,value='',cls='',extra='')=>'<button type="button" class="'+cls+'" data-act="cat" data-id="'+verb+'" data-v="'+h(value)+'" '+extra+'>'+label+'</button>';
 const page=()=>({page:0,items:[],total:0,hasMore:false,loaded:false,loading:false,error:'',gen:0});
 const fresh=()=>({section:'home',auto:null,filters:{},home:{...page(),q:'',member:'all',language:'',kind:'',lyrics:'all',sort:'newest',open:false,picking:false,picked:new Map()},
  recent:{...page(),kind:''},issues:{...page(),status:'pending'},off:{...page(),q:''},history:page(),templates:page()});
 let view=fresh(),owner='',found=new Map();
 const superAdmin=()=>ctx.isSuper();
 const who=id=>ctx.streamerName(id)||'主播';
 const home=()=>view.home,at=()=>view[view.section];
 const root=()=>$('[data-ch]');

 // ── 讀資料 ──
 const READ={
  home:s=>api({op:'catalogReviewList',status:'families',withAuto:true,q:s.q,language:s.language,versionKind:s.kind,versionLabel:'',membership:s.member,sort:s.sort,lyricsFilter:s.lyrics,limit:SIZE,offset:s.page*SIZE,management:true}),
  recent:s=>api({op:'catalogRecent',kind:s.kind,limit:SIZE,offset:s.page*SIZE,management:true}),
  issues:s=>api({op:'catalogIssues',status:s.status,limit:SIZE,offset:s.page*SIZE,management:true}),
  off:s=>api({op:'catalogSearch',inactive:true,q:s.q,limit:SIZE,offset:s.page*SIZE,management:true}),
  history:s=>api({op:'catalogReviewList',status:'history',limit:SIZE,offset:s.page*SIZE,management:true}),
  templates:async()=>{const t=await api({op:'catalogTemplates',management:true});ctx.setTemplates(t);return {items:[t],total:1};}
 };
 async function load(){
  const name=view.section,s=view[name],mine=view,gen=++s.gen;s.loading=true;s.error='';paint();
  try{
   if(ctx.offline())throw Error('預覽模式看不到正式的共同曲庫');
   const r=await READ[name](s);if(mine!==view||gen!==s.gen)return;
   Object.assign(s,{items:r.items||[],total:r.total||0,hasMore:!!r.hasMore});
   if(name==='home'){for(const f of s.items)for(const v of f.variants||[]){const id=String(v.variantId||v.id);found.set(id,{...v,variantId:id,title:v.title||f.title,tagged:showVersion(v,f.variants)});}if(r.filters)view.filters=r.filters;if(r.auto)view.auto=r.auto;}
   if(name==='off')for(const v of s.items)found.set(String(v.variantId||v.id),v);
   if(name==='recent'&&r.summary)view.auto=r.summary;
  }catch(error){if(mine!==view||gen!==s.gen)return;s.error=error.message;}
  s.loaded=true;s.loading=false;paint();
 }
 function invalidate(){for(const key of Object.keys(READ))view[key].loaded=false;}
 // 改完資料：手上這一頁重讀，其他頁等打開再讀。
 async function reload(){invalidate();await load();}

 // ── 畫面 ──
 const facts=v=>rowFacts(v).map(h).join(' · ');
 const chip=v=>'<span class="ch-ver">'+h(versionName(v))+'</span>';
 function songHtml(f){
  const vs=f.variants||[],many=vs.length>1,s=home();
  const row=v=>{const id=String(v.variantId||v.id);
   const label=showVersion(v,vs)?chip(v):'';
   return '<div class="ch-row">'+(s.picking?'<input type="checkbox" data-ch-pick="'+h(id)+'" '+(s.picked.has(id)?'checked':'')+(v.alreadyAdded&&!superAdmin()?' disabled':'')+' aria-label="選 '+h(f.title+' '+(v.artist||''))+'">':'')
    +btn((many?'':'<strong>'+h(f.title)+'</strong>')+h(v.artist||'沒有寫歌手')+label+'<small>'+facts(v)+'</small>','song',id,'ch-info')
    +(s.picking?'':v.alreadyAdded?'<span class="ch-have">✓ 我有了</span>':btn('＋ 加入','add',id,'ch-add','aria-label="把 '+h(f.title)+' 加入我的歌本"'))+'</div>';};
  return '<section class="ch-song">'+(many?'<h3>'+h(f.title)+'</h3>':'')+vs.map(row).join('')+'</section>';
 }
 function autoHtml(){
  if(!superAdmin()||!view.auto||home().q)return '';const a=view.auto;
  return '<div class="ch-auto"><p>'+(a.waiting?'還有 '+a.waiting+' 首新歌，AI 正在看<small>其他的都自動放好了，這'+(a.waiting>1?'幾':'')+'首看完也會自己放進去':'✓ 新歌都自動整理好了<small>主播加的歌會自己放進曲庫，不用審核')+'</small></p>'
   +btn('最近新加 '+(a.total||0)+' 首 ›','go','recent')+(a.issues?btn('主播回報 '+a.issues+' 則 ›','go','issues'):'')+'</div>';
 }
 function pager(s){
  const pages=Math.max(1,Math.ceil(s.total/SIZE));if(pages<2&&!s.page)return '';
  return '<div class="pagination" data-total-pages="'+pages+'">'+btn('上一頁','page','-1','tiny',s.page?'':'disabled')+'<label class="page-jump">第 <input type="number" min="1" max="'+pages+'" value="'+(s.page+1)+'" data-ch-page aria-label="頁碼"> 頁'+btn('跳頁','jump','','tiny')+'</label><span>共 '+pages+' 頁</span>'+btn('下一頁','page','1','tiny',s.page+1<pages?'':'disabled')+'</div>';
 }
 const note=(s,empty)=>'<p class="ch-note'+(s.error?' error':'')+'">'+h(s.error||(s.loaded?empty:'讀取中…'))+(s.error?' '+btn('再試一次','again','','ch-link'):'')+'</p>';
 function homeTop(){
  const s=home(),option=(rows,value)=>rows.map(([id,label])=>'<option value="'+h(id)+'" '+(value===id?'selected':'')+'>'+h(label)+'</option>').join(''),on=[s.language,s.kind,s.lyrics!=='all'&&s.lyrics,s.sort!=='newest'&&s.sort].filter(Boolean).length;
  return '<div class="ch-search"><input type="search" id="ch-q" data-ch-q placeholder="找歌名或歌手" aria-label="在共同曲庫找歌" enterkeyhint="search" value="'+h(s.q)+'">'+btn('搜尋','search','','ch-go')+'</div>'
   +'<div class="ch-tools"><div class="ch-seg" role="group" aria-label="顯示哪些歌">'+[['all','全部'],['missing','我沒有的'],['added','我有的']].map(([id,label])=>btn(label,'member',id,'','aria-pressed="'+(s.member===id)+'"')).join('')+'</div>'
   +btn('篩選'+(on?' '+on:''),'filter','',on||s.open?'on':'','aria-expanded="'+s.open+'"')+(superAdmin()?btn('⋯','menu','','','aria-label="更多"'):'')+'</div>'
   +(s.open?'<div class="ch-filter">'
    +'<label>語言<select data-ch-set="language">'+option([['','所有語言'],...(view.filters.languages||[]).map(x=>[x,x])],s.language)+'</select></label>'
    +'<label>版本<select data-ch-set="kind">'+option(KIND_FILTER,s.kind)+'</select></label>'
    +'<label>共同歌詞<select data-ch-set="lyrics">'+option([['all','都可以'],['with','有歌詞'],['without','還沒有歌詞'],...(superAdmin()?[['proposals','有主播歌詞可以採用']]:[])],s.lyrics)+'</select></label>'
    +'<label>順序<select data-ch-set="sort">'+option([['newest','新加的在前面'],['oldest','舊的在前面']],s.sort)+'</select></label></div>':'');
 }
 function homeBody(){
  const s=home();
  return autoHtml()+'<div class="ch-head"><span>'+(s.loaded&&!s.error?'共 '+Number(s.total).toLocaleString('zh-TW')+' 首':'')+'</span>'+(s.items.length?btn(s.picking?'選好了':'一次選好幾首','picking','','ch-link'):'')+'</div>'
   +(s.items.length?'<div class="ch-list two">'+s.items.map(songHtml).join('')+'</div>':note(s,s.q?'找不到「'+s.q+'」，換個字試試看':'沒有符合的歌'))
   +(s.picking&&s.items.length?barHtml():'')+pager(s)+(superAdmin()?'':'<div class="ch-foot">'+btn('我回報過的問題','go','issues','ch-link')+'</div>');
 }
 function barHtml(){
  const rows=[...home().picked.values()],fresh=rows.filter(v=>!v.alreadyAdded).length;
  return '<div class="ch-bar" role="region" aria-label="選好的歌"><b>選了 '+rows.length+' 首</b>'+btn('這頁全選','pickPage')+(rows.length?btn('加入歌本','pickAdd','','ch-add',fresh?'':'disabled')+btn('加入待練','pickPractice','','',fresh?'':'disabled')+(superAdmin()&&rows.length>1?btn('合併','pickMerge'):'')+btn('清掉','pickClear','','ch-link'):'')+'</div>';
 }
 const back=title=>'<div class="ch-back">'+btn('‹ 回曲庫','go','home')+'<h2>'+h(title)+'</h2></div>';
 function recentHtml(){
  const s=view.recent,a=view.auto||{};
  return back('最近整理')+'<p class="ch-intro">主播加的歌，系統已經自己放好了。覺得放錯，按「改」就好。'+(a.waiting?'還有 '+a.waiting+' 首 AI 正在看，看完會自己放好。':'')+'</p>'
   +'<div class="ch-tools"><div class="ch-seg" role="group" aria-label="看哪一種">'+[['','新加的'],...(a.unsure||s.kind==='unsure'?[['unsure','AI 不確定的']]:[]),['same','本來就有的']].map(([id,label])=>btn(label+(id==='unsure'&&a.unsure?' '+a.unsure:''),'kind',id,'','aria-pressed="'+(s.kind===id)+'"')).join('')+'</div></div>'
   +(s.items.length?'<div class="ch-list">'+s.items.map(row=>{const v=row.variant||row;return '<div class="ch-item"><div><b>'+h(v.title)+'</b> '+h(v.artist||'')+(isPlain(v)?'':chip(v))+'<p>'+h(recentText(row))+'</p><small>'+h(who(row.streamerId))+'加的 · '+h(shortTime(row.at))+'</small></div><div class="ch-do">'+btn('改','fix',row.id,'','aria-label="改《'+h(v.title)+'》"')+'</div></div>';}).join('')+'</div>':note(s,s.kind==='unsure'?'沒有不確定的歌':'最近沒有新加的歌'))+pager(s);
 }
 function issuesHtml(){
  const s=view.issues,boss=superAdmin();
  return back(boss?'主播回報的問題':'我回報過的問題')+'<div class="ch-tools"><div class="ch-seg" role="group" aria-label="看哪些">'+[['pending','還沒處理'],['all','全部']].map(([id,label])=>btn(label,'issueKind',id,'','aria-pressed="'+(s.status===id)+'"')).join('')+'</div></div>'
   +(s.items.length?'<div class="ch-list">'+s.items.map(r=>'<div class="ch-item wide"><div><b>'+h(r.title)+'</b> '+h(ISSUES[r.issueType]||'其他問題')+(r.description?'<p>'+h(r.description)+'</p>':'')+(r.suggestion?'<p>建議：'+h(r.suggestion)+'</p>':'')+'<small>'+h(who(r.streamerId))+' · '+h(shortTime(r.createdAt))+(r.status!=='pending'?' · '+h(ISSUE_DONE[r.status]||''):'')+'</small></div>'
    +(boss?'<div class="ch-do">'+btn('看這首','issueSong',r.id)+(r.status==='pending'?btn('處理好了','issueDone',r.id)+btn('不用改','issueSkip',r.id):'')+'</div>':'')+'</div>').join('')+'</div>':note(s,s.status==='pending'?'沒有還沒處理的問題':'還沒有人回報過'))+pager(s);
 }
 function offHtml(){
  const s=view.off;
  return back('從曲庫拿掉的歌')+'<p class="ch-intro">拿掉的歌，主播歌本裡還在，只是別人從曲庫找不到。</p><div class="ch-search"><input type="search" id="ch-off-q" data-ch-q placeholder="找歌名或歌手" aria-label="在拿掉的歌裡面找" enterkeyhint="search" value="'+h(s.q)+'">'+btn('搜尋','search','','ch-go')+'</div>'
   +(s.items.length?'<div class="ch-list">'+s.items.map(v=>'<div class="ch-item"><div><b>'+h(v.title)+'</b> '+h(v.artist||'')+(isPlain(v)?'':chip(v))+'</div><div class="ch-do">'+btn('放回曲庫','on',v.variantId||v.id)+'</div></div>').join('')+'</div>':note(s,'沒有拿掉過的歌'))+pager(s);
 }
 function templatesHtml(){
  const s=view.templates,t=s.items[0];
  return back('語言和歌手類型')+'<p class="ch-intro">主播加歌時可以選的項目。點一下可以改名字，或先不給選。</p>'+(t?'<div class="ch-tpl">'+[['language','語言',t.languages||[]],['performerType','歌手類型',t.performerTypes||[]]].map(([kind,label,rows])=>'<section><h3>'+label+btn('＋ 新增','tplAdd',kind,'ch-link')+'</h3><div>'+rows.map(r=>btn(h(r.name)+(r.active===false?'（不給選）':''),'tplEdit',kind+':'+r.id)).join('')+'</div></section>').join('')+'</div>':note(s,'還沒有項目'));
 }
 function historyHtml(){
  const s=view.history;
  return back('變更紀錄')+(s.items.length?'<div class="ch-list">'+s.items.map(r=>'<div class="ch-item wide"><div>'+h(ctx.eventText(r))+'<br><small>'+h(shortTime(r.createdAt||r.created_at))+'</small></div></div>').join('')+'</div>':note(s,'還沒有紀錄'))+pager(s);
 }
 const BODY={recent:recentHtml,issues:issuesHtml,off:offHtml,templates:templatesHtml,history:historyHtml};
 const inner=()=>view.section==='home'?'<div class="ch-top" data-ch-top>'+homeTop()+'</div><div class="ch" data-ch-body>'+homeBody()+'</div>':BODY[view.section]();
 function html(){
  // 換帳號、換主播就從頭來過，不留上一位的搜尋和勾選。
  const now=ctx.identity();if(owner!==now){owner=now;view=fresh();found=new Map();}
  if(!superAdmin()&&!['home','issues'].includes(view.section))view.section='home';
  if(!at().loaded&&!at().loading)queueMicrotask(()=>{if(!at().loaded&&!at().loading)void load();});
  return '<div class="ch" data-ch="'+view.section+'">'+inner()+'</div>';
 }
 // 只重畫這一塊；正在打字的搜尋框不動。
 function paint({top=false}={}){
  const el=root();if(!el)return;
  if(el.dataset.ch!==view.section||view.section!=='home'){const typing=doc.activeElement?.matches?.('[data-ch-q]')&&el.contains(doc.activeElement)&&el.dataset.ch===view.section?doc.activeElement.selectionStart:null;el.dataset.ch=view.section;el.innerHTML=inner();if(typing!=null){const q=el.querySelector('[data-ch-q]');q?.focus();try{q?.setSelectionRange(typing,typing);}catch{}}return;}
  const head=el.querySelector('[data-ch-top]');
  if(head&&(top||!head.contains(doc.activeElement)))head.innerHTML=homeTop();
  el.querySelector('[data-ch-body]').innerHTML=homeBody();
 }
 function go(section){
  if(!READ[section]||!superAdmin()&&!['home','issues'].includes(section))return;
  view.section=section;if(section!=='home'){view[section].page=0;view[section].loaded=false;}
  if(at().loaded)paint({top:true});else void load();
  try{root()?.scrollIntoView({block:'start',behavior:'auto'});}catch{}
 }
 function setHome(change){Object.assign(home(),change,{page:0,picked:new Map()});paint({top:true});void load();}
 async function turn(next){const s=at(),last=Math.max(0,Math.ceil(s.total/SIZE)-1);s.page=Math.min(last,Math.max(0,next));await load();try{root()?.scrollIntoView({block:'start',behavior:'auto'});}catch{}}

 // ── 點開一首 ──
 const shared=v=>[v.artist,v.performerDetail].filter(Boolean).join(' · ');
 function openSong(id){
  const v=found.get(id);if(!v)return;const boss=superAdmin(),act=(label,tip,verb)=>btn(label+'<small>'+tip+'</small>',verb,id,'chd-act');
  modal(v.title,'<div class="chd"><p class="chd-who"><b>'+h(shared(v)||'沒有寫歌手')+'</b>'+(v.tagged||!isPlain(v)?' '+chip(v):'')+'<br>'+h([v.performerType,v.language,v.versionNote].filter(Boolean).join(' · '))+(v.suggestedTags?.length?'<br><small>建議標籤：'+h(v.suggestedTags.join('、'))+'</small>':'')+'</p>'
   +'<div class="chd-main">'+(v.alreadyAdded?'<p class="chd-who">✓ 已經在我的歌本</p>':btn('＋ 加入我的歌本','add',id,'primary')+btn('先放待練區','practice',id))+'</div>'
   +'<div class="chd-list">'+act('誰在唱',v.streamerCount?v.streamerCount+' 位主播':'還沒有主播在唱','people')+'<div data-ch-people></div>'
   +(boss?act('改資料','歌名、歌手、版本、男女歌手、語言','edit')+act('共同歌詞',(v.hasSharedLyrics?'已經有了，可以看或修改':'還沒有')+(v.lyricProposalCount?'；有 '+v.lyricProposalCount+' 位主播的歌詞可以採用':''),'lyrics')
    +act('跟另一首合併','同一首歌出現兩次，或原唱和翻唱沒放在一起時用','merge')+act('從曲庫拿掉','主播歌本照樣留著，之後可以放回來','off'):act('這首資料有錯','告訴總裁哪裡要改','report'))+'</div></div>');
 }
 async function people(id,offset=0){
  const box=$('#dialog [data-ch-people]');if(!box)return;if(box.innerHTML&&!offset&&box.dataset.open){box.innerHTML='';delete box.dataset.open;return;}
  box.innerHTML='<p class="chd-who">讀取中…</p>';box.dataset.open='1';
  const r=await api({op:'catalogRooms',variantId:id,limit:50,offset,management:true});if(!box.isConnected)return;
  const rows=(r.items||[]).flatMap(room=>(room.songs||[]).map(s=>'<div><span>'+h(room.streamerName||who(room.streamerId))+(s.hidden?'（藏起來了）':'')+'<small>歌本寫的是：'+h(ctx.songLabel(s))+'</small></span>'+(superAdmin()&&s.candidateId?btn('不是這首','fix',s.candidateId):'')+'</div>'));
  const pages=Math.max(1,Math.ceil((r.total||0)/50));
  box.innerHTML=(rows.length?'<div class="chd-people">'+rows.join('')+'</div>':'<p class="chd-who">還沒有主播在唱</p>')+(pages>1?'<div class="pagination" data-total-pages="'+pages+'" data-jump-ready="true">'+btn('上一頁','peoplePage',id+':'+(offset-50),'tiny',offset?'':'disabled')+'<label class="page-jump">第 <input type="number" min="1" max="'+pages+'" value="'+(offset/50+1)+'" data-ch-people-page="'+h(id)+'" aria-label="頁碼"> 頁'+btn('跳頁','peopleJump',id,'tiny')+'</label><span>共 '+pages+' 頁</span>'+btn('下一頁','peoplePage',id+':'+(offset+50),'tiny',r.hasMore?'':'disabled')+'</div>':'');
 }

 // ── 改一筆的判斷 ──
 async function openFix(candidateId){
  const r=await api({op:'catalogRedecideOptions',candidateId,management:true}),row=r.row,items=r.items||[],now=items.find(x=>x.current),alone=!!r.alone,name=who(row.streamerId);
  const templates=ctx.templates()||await api({op:'catalogTemplates',management:true}).then(t=>{ctx.setTemplates(t);return t;}).catch(()=>null);
  const types=[...new Set([now?.performerType,...(templates?.performerTypes||[]).filter(t=>t.active!==false).map(t=>t.name)].filter(Boolean))];
  const draft={artist:now?.artist||row.artist,versionLabel:now&&!isPlain(now)?versionName(now):'翻唱',performerType:now?.performerType||''};
  const add=list=>{for(const v of list)if(!items.some(x=>x.variantId===v.variantId))items.push(v);};
  const families=()=>[...new Map(items.filter(x=>x.familyId!==now?.familyId).map(x=>[x.familyId,x])).values()];
  let pick='';
  const option=(value,label,tip='',current=false)=>'<label class="chd-opt"><input type="radio" name="pick" value="'+h(value)+'" '+(value===pick?'checked':'')+'><span>'+label+(tip?'<small>'+tip+'</small>':'')+'</span>'+(current?'<em>現在</em>':'')+'</label>';
  const extra=()=>'<div class="chd-new"><label>誰唱的<input name="artist" maxlength="300" autocomplete="off" value="'+h(draft.artist)+'"></label><label>版本<input name="versionLabel" maxlength="100" autocomplete="off" placeholder="翻唱、DJ版、現場版…" value="'+h(draft.versionLabel)+'"></label><label>類型<select name="performerType"><option value="">不知道</option>'+types.map(t=>'<option '+(t===draft.performerType?'selected':'')+'>'+h(t)+'</option>').join('')+'</select></label></div>';
  const body=()=>'<div class="chd"><p class="chd-who">'+h(name)+'的歌本寫的是：<b>《'+h(row.title)+'》'+h(row.artist)+'</b>'+(row.versionLabel?'，版本「'+h(row.versionLabel)+'」':'')+'</p><p class="chd-who">這首應該是哪一首？</p><div class="chd-list">'
   +items.map(x=>option(x.variantId,x.current&&alone?'曲庫沒有的新歌，單獨放':'就是'+h(whose(x)),x.current&&alone?h(whose(x)):h([x.performerType,x.language].filter(Boolean).join(' · ')),x.current)).join('')
   +[...(now&&!alone?[now]:[]),...families()].map((f,i,all)=>option('new:'+f.familyId,'跟《'+h(f.title)+'》'+(all.filter(x=>x.title===f.title).length>1?h(f.artist):'')+'是同一首歌，但是別的版本','別人翻唱、DJ版、現場版…')+(pick==='new:'+f.familyId?extra():'')).join('')
   +(alone?'':option('alone','都不是，是另一首歌','只是歌名一樣或很像')+(pick==='alone'?extra():''))
   +'</div><p class="chd-result" aria-live="polite">'+h(fixResult({row,name,pick,items,draft}))+'</p><div>'+btn('曲庫裡有，我自己找','fixFind','','ch-link')+'</div></div>';
  const show=()=>{
   modal('改這一首',body(),async f=>{
    if(!pick||pick===now?.variantId)throw Error('先選這首應該是哪一首');
    const isNew=pick.startsWith('new:'),label=String(f.get('versionLabel')||'').trim(),artist=String(f.get('artist')||'').trim();
    if((isNew||pick==='alone')&&!artist)throw Error('請寫是誰唱的');if(isNew&&!label)throw Error('請寫是什麼版本，例如翻唱、DJ版');
    const target=items.find(x=>x.variantId===pick);
    await api({op:'catalogRedecide',candidateId:row.id,expectedUpdated:row.updatedAt,decision:isNew?'create_variant':pick==='alone'?'independent':'link_variant',...(isNew?{familyId:pick.slice(4)}:target?{variantId:target.variantId}:{}),
     ...(isNew||pick==='alone'?{variantLabel:PLAIN.has(label)?'':label,commonMetadata:{artist,...(f.get('performerType')?{performerType:f.get('performerType')}:{})}}:{}),management:true});
    toast('改好了');ctx.refresh();await reload();
   },'確定');
   const form=$('#modal-form');if(!form)return;form.elements.pick&&form.addEventListener('change',e=>{if(e.target.name!=='pick')return;keep(form);pick=e.target.value;if(pick==='alone'&&!row.versionLabel)draft.versionLabel='';else if(pick.startsWith('new:')&&!draft.versionLabel)draft.versionLabel='翻唱';show();$('#modal-form [name=pick]:checked')?.focus();});
   form.addEventListener('input',e=>{if(['artist','versionLabel'].includes(e.target.name)){keep(form);$('#dialog .chd-result').textContent=fixResult({row,name,pick,items,draft});}});
   $('#dialog [data-id=fixFind]').onclick=e=>{e.stopPropagation();keep(form);findSong({title:'曲庫裡是哪一首？',q:row.title,skip:[],pick:v=>{add([v]);pick=v.variantId;show();}});};
  };
  const keep=form=>{for(const key of ['artist','versionLabel','performerType'])if(form.elements[key])draft[key]=form.elements[key].value;};
  show();
 }

 // ── 從曲庫挑一首（合併、改接時用）──
 function findSong({title,q='',skip=[],pick}){
  let page=0,rows=[],total=0,text=q,gen=0,timer;
  modal(title,'<div class="chd"><input type="search" name="find" placeholder="找歌名或歌手" aria-label="找歌" enterkeyhint="search" value="'+h(q)+'"><div class="chd-list" data-ch-find></div></div>');
  const box=$('#dialog [data-ch-find]'),input=$('#dialog [name=find]'),pages=()=>Math.max(1,Math.ceil(total/10));
  const read=async next=>{const mine=++gen;page=next;box.innerHTML='<p class="chd-who">找找看…</p>';
   try{const r=await api({op:'catalogSearch',q:text.trim(),membership:'all',limit:10,offset:page*10,management:true});if(mine!==gen||!box.isConnected)return;rows=(r.items||[]).map(v=>({...v,variantId:String(v.variantId||v.id)})).filter(v=>!skip.includes(v.variantId));total=r.total||0;
    box.innerHTML=(rows.map((v,i)=>'<button type="button" class="chd-act" data-ch-choose="'+i+'">'+h(songName(v))+'<small>'+h([v.performerType,v.language].filter(Boolean).join(' · '))+'</small></button>').join('')||'<p class="chd-who">找不到，換個字試試看</p>')
     +(pages()>1?'<div class="pagination" data-total-pages="'+pages()+'" data-jump-ready="true"><button type="button" class="tiny" data-ch-step="-1" '+(page?'':'disabled')+'>上一頁</button><label class="page-jump">第 <input type="number" min="1" max="'+pages()+'" value="'+(page+1)+'" aria-label="頁碼"> 頁<button type="button" class="tiny" data-ch-step="0">跳頁</button></label><span>共 '+pages()+' 頁</span><button type="button" class="tiny" data-ch-step="1" '+(page+1<pages()?'':'disabled')+'>下一頁</button></div>':'');
   }catch(error){if(mine===gen&&box.isConnected)box.innerHTML='<p class="error">'+h(error.message)+'</p>';}};
  const jump=()=>{const n=Number(box.querySelector('.page-jump input')?.value);if(Number.isSafeInteger(n)&&n>=1)void read(Math.min(pages(),n)-1);};
  box.addEventListener('click',e=>{const choose=e.target.closest('[data-ch-choose]'),step=e.target.closest('[data-ch-step]');if(choose)pick(rows[Number(choose.dataset.chChoose)]);else if(step){if(step.dataset.chStep==='0')jump();else void read(page+Number(step.dataset.chStep));}});
  box.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.page-jump input')){e.preventDefault();jump();}});
  const later=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(input.value.trim()!==text.trim()){text=input.value;void read(0);}},450);};
  input.addEventListener('input',e=>{if(!e.isComposing)later();});input.addEventListener('compositionend',later);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();clearTimeout(timer);text=input.value;void read(0);}});
  void read(0);
 }
 const versionsOf=rows=>{const v=Object.fromEntries(rows.map(r=>[String(r.variantId||r.id),r.updatedAt]));if(Object.values(v).some(x=>!x))throw Error('資料剛剛有變動，請重新整理');return v;};
 const info=id=>api({op:'catalogVariantInfo',variantId:id,management:true});
 async function merge(ids){
  if(ids.length===1){const v=found.get(ids[0])||await info(ids[0]);findSong({title:'跟哪一首合併？',q:v.title,skip:ids,pick:other=>void merge([ids[0],other.variantId]).catch(e=>toast(e.message))});return;}
  const rows=await Promise.all(ids.map(info));if(rows.some(r=>!r?.active))throw Error('有一首已經不在曲庫，請重新整理');
  const count=r=>found.get(r.variantId)?.streamerCount||0,first=[...rows].sort((a,b)=>count(b)-count(a))[0],families=[...new Map(rows.map(r=>[r.familyId,r])).values()];
  const names=rows.map(r=>[r.variantId,songName(r)]),one=ids.length===2?'這兩筆':'這 '+ids.length+' 筆',alike=new Set(rows.map(r=>String(r.artist||'').toLowerCase().replace(/\s+/g,'')+'|'+versionName(r))).size===1||families.length<2;
  modal('合併','<div class="chd"><ul class="chd-list" style="margin:0;padding-left:20px">'+rows.map(r=>'<li>'+h(songName(r))+(count(r)?'<small> · '+count(r)+' 位主播在唱</small>':'')+'</li>').join('')+'</ul><p class="chd-who">'+one+'是？</p><div class="chd-list">'
   +'<label class="chd-opt"><input type="radio" name="how" value="same" '+(alike?'checked':'')+'><span>完全一樣，重複了<small>只留一筆，用另外幾筆的主播會自動接過來，歌名照留下的那筆</small></span></label>'+'<div data-ch-keep '+(alike?'':'hidden')+'>'+nativeSelect('keep','留下哪一筆',names,first.variantId)+'</div>'
   +(families.length>1?'<label class="chd-opt"><input type="radio" name="how" value="versions" '+(alike?'':'checked')+'><span>同一首歌，只是不同人唱或不同版本<small>都留著，放在同一首底下</small></span></label>':'')+'</div><p class="chd-who">主播自己的標籤、歌詞和備註都不會變。</p></div>',async f=>{
   if(ctx.offline())throw Error('預覽模式不能改正式的共同曲庫');
   const expectedVersions=versionsOf(rows);
   if(f.get('how')==='versions'){
    // 整首一起搬：這首原本就有別的版本，也要跟著過去。
    const target=families.find(r=>r.familyId===first.familyId)||families[0],moving=[];
    for(const fam of families.filter(r=>r.familyId!==target.familyId)){const all=await api({op:'catalogReviewList',status:'families',q:fam.title,membership:'all',lyricsFilter:'all',sort:'newest',limit:50,offset:0,management:true});
     moving.push(...((all.items||[]).find(x=>x.id===fam.familyId)?.variants||rows.filter(r=>r.familyId===fam.familyId)));}
    await api({op:'catalogGovernance',action:'merge_family',variantIds:moving.map(v=>String(v.variantId||v.id)),targetFamilyId:target.familyId,expectedVersions:versionsOf(moving),management:true});
   }else await api({op:'catalogMergeSame',variantIds:ids,targetVariant:f.get('keep'),expectedVersions,management:true});
   home().picked.clear();home().picking=false;toast('合併好了');ctx.refresh();await reload();
  },'合併');
  const form=$('#modal-form');form?.addEventListener('change',()=>{const keep=form.querySelector('[data-ch-keep]');if(keep)keep.hidden=form.elements.how.value!=='same';});
 }
 async function edit(id){
  const row=await info(id);if(!row)throw Error('這首已經不在曲庫，請重新整理');
  const templates=ctx.templates()||await api({op:'catalogTemplates',management:true});ctx.setTemplates(templates);
  const options=(rows,current,id)=>[['__keep__',current||'沒有選'],...rows.filter(r=>r.active!==false&&String(r.id)!==String(id||'')).map(r=>[r.id,r.name])];
  modal('改資料',field('title','歌名',row.title,'text','required maxlength="300"')+field('artist','歌手',row.artist,'text','maxlength="300"')+field('versionLabel','版本',PLAIN.has(row.versionLabel||'')?'':row.versionLabel,'text','maxlength="120" placeholder="原版不用寫；翻唱、DJ版、現場版…"')
   +nativeSelect('performerTypeId','歌手類型',options(templates.performerTypes||[],row.performerType,row.performerTypeId),'__keep__')+nativeSelect('languageId','語言',options(templates.languages||[],row.language,row.languageId),'__keep__')
   +'<details class="chd-more full"><summary>其他，可以不填</summary>'+field('suggestedTags','建議標籤',(row.suggestedTags||[]).join('、'),'text','maxlength="300" placeholder="用頓號分開，別人加入歌本時可以直接勾"')+field('performerDetail','歌手補充',row.performerDetail||'','text','maxlength="300"')+field('versionNote','備註',row.versionNote||'','text','maxlength="500"')+'</details>'
   +'<p class="muted full">改歌名或歌手，正在唱這首的主播歌本會一起改；他們自己的標籤、歌詞和備註不會變。</p>',async f=>{
   if(ctx.offline())throw Error('預覽模式不能改正式的共同曲庫');
   const label=String(f.get('versionLabel')||'').trim(),metadata={title:f.get('title'),artist:f.get('artist'),versionLabel:label||(PLAIN.has(row.versionLabel||'')?row.versionLabel||'':'')};
   for(const key of ['languageId','performerTypeId'])if(f.get(key)!=='__keep__')metadata[key]=f.get(key)||null;
   const kept=versionName({versionLabel:'',versionKind:row.versionKind}),details={versionKind:label===(row.versionLabel||'')||!label&&PLAIN.has(kept)?row.versionKind||'original':'original',...Object.fromEntries(['performerDetail','versionNote','suggestedTags'].map(k=>[k,f.get(k)||'']))};
   const saved=await api({op:'catalogGovernance',action:'update_variant',variantIds:[id],metadata,details,expectedVersions:versionsOf([row]),management:true}),sync=saved?.sync||{};
   toast('改好了'+(sync.synced?'，'+sync.synced+' 位主播的歌本一起改了':'')+(sync.conflicts?'；'+sync.conflicts+' 位主播的歌本已經有同名的歌，沒有動':'')+(sync.failed?'；'+sync.failed+' 位沒有改成功':''));
   ctx.refresh();await reload();
  });
 }
 async function setActive(id,active){
  const v=found.get(id)||await info(id);if(!v)return;
  if(ctx.offline())throw Error('預覽模式不能改正式的共同曲庫');
  if(!active&&!ctx.confirm('把'+whose(v)+'從曲庫拿掉？\n'+(v.streamerCount?v.streamerCount+' 位主播歌本裡的這首都會留著，':'')+'之後可以在「⋯ → 拿掉的歌」放回來。'))return;
  await api({op:'catalogGovernance',action:'update_variant',variantIds:[id],metadata:{active},expectedVersions:versionsOf([v]),management:true});
  $('#dialog')?.close();toast(active?'放回曲庫了':'已經從曲庫拿掉');await reload();
 }

 // ── 共同歌詞 ──
 async function lyrics(id){
  const r=await api({op:'catalogLyrics',variantId:id,management:true}),v=found.get(id);
  modal('共同歌詞'+(v?'：'+v.title:''),'<p class="muted full">主播選「跟著共同歌詞」時會看到這份；他們自己寫的歌詞不會被蓋掉。</p>'+area('body','歌詞',r.body||'')+check('active','給主播使用',r.active!==false)
   +'<div class="chd-main full chd">'+(v?.lyricProposalCount?btn('看主播的歌詞（'+v.lyricProposalCount+'）','adopt',id):'')+btn('以前的版本','lyricOld',id)+'</div>',async f=>{
   if(r.body&&r.body!==f.get('body')&&!ctx.confirm('換掉現在的共同歌詞？跟著共同歌詞的主播會看到新的。'))throw Error('還沒換');
   await api({op:'catalogLyricSave',variantId:id,body:f.get('body'),active:f.has('active'),management:true});toast('歌詞存好了');ctx.refresh();await reload();
  });
 }
 async function lyricOld(id,at=0){
  const r=await api({op:'catalogLyrics',variantId:id,includeHistory:true,limit:10,offset:at*10,management:true}),rows=r.history||[],pages=Math.max(1,Math.ceil((r.historyTotal||rows.length)/10));
  modal('以前的共同歌詞','<div class="chd">'+(rows.map((x,i)=>'<details class="chd-more"><summary>第 '+h(x.revision||x.version)+' 版 · '+h(shortTime(x.createdAt||x.created_at))+'</summary><pre class="chd-pre">'+h(x.body||'')+'</pre><div class="chd-main"><button type="button" data-ch-restore="'+i+'">改回這一版</button></div></details>').join('')||'<p class="chd-who">還沒有改過</p>')+'</div>'
   +(pages>1?'<div class="pagination" data-total-pages="'+pages+'" data-jump-ready="true">'+btn('上一頁','lyricPage',id+':'+(at-1),'tiny',at?'':'disabled')+'<label class="page-jump">第 <input type="number" min="1" max="'+pages+'" value="'+(at+1)+'" data-ch-lyric-page="'+h(id)+'" aria-label="頁碼"> 頁'+btn('跳頁','lyricJump',id,'tiny')+'</label><span>共 '+pages+' 頁</span>'+btn('下一頁','lyricPage',id+':'+(at+1),'tiny',r.historyHasMore?'':'disabled')+'</div>':''));
  for(const b of $('#dialog').querySelectorAll('[data-ch-restore]'))b.onclick=async()=>{try{if(!ctx.confirm('把共同歌詞改回這一版？'))return;await api({op:'catalogLyricSave',variantId:id,body:String(rows[Number(b.dataset.chRestore)].body||''),active:true,management:true});toast('改回來了');$('#dialog').close();ctx.refresh();await reload();}catch(error){toast(error.message);}};
 }
 async function adopt(id,at=0){
  const r=await api({op:'catalogLyricSources',variantId:id,limit:3,offset:at*3,management:true}),rows=r.rows||[],pages=Math.max(1,Math.ceil((r.total||0)/3));
  modal('主播的歌詞','<div class="chd"><p class="chd-who">選一份當共同歌詞。只會複製一份過來，主播自己的不會變。</p>'+(rows.map((x,i)=>'<section class="chd-list"><p class="chd-who"><b>'+h(who(x.streamerId))+'</b> · '+h(shortTime(x.updatedAt))+'</p><div class="chd-main"><button type="button" data-ch-lyric="view:'+i+'">看歌詞</button><button type="button" class="primary" data-ch-lyric="use:'+i+'">用這份</button><button type="button" data-ch-lyric="skip:'+i+'">不用</button></div><pre class="chd-pre" data-ch-text="'+i+'"></pre></section>').join('')||'<p class="chd-who">沒有可以用的歌詞</p>')+'</div>'
   +(pages>1?'<div class="pagination" data-total-pages="'+pages+'" data-jump-ready="true">'+btn('上一頁','adoptPage',id+':'+(at-1),'tiny',at?'':'disabled')+'<label class="page-jump">第 <input type="number" min="1" max="'+pages+'" value="'+(at+1)+'" data-ch-adopt-page="'+h(id)+'" aria-label="頁碼"> 頁'+btn('跳頁','adoptJump',id,'tiny')+'</label><span>共 '+pages+' 頁</span>'+btn('下一頁','adoptPage',id+':'+(at+1),'tiny',at+1<pages?'':'disabled')+'</div>':''));
  for(const b of $('#dialog').querySelectorAll('[data-ch-lyric]'))b.onclick=async()=>{const [what,i]=b.dataset.chLyric.split(':'),x=rows[Number(i)];try{
   if(what==='view'){const data=await api({op:'catalogLyrics',streamer:x.streamerId,streamerSongId:x.songId,management:true});$('#dialog [data-ch-text="'+i+'"]').textContent=data.body||'（空白）';return;}
   if(what==='use'&&!ctx.confirm('用這份當共同歌詞？'))return;
   await api({op:'catalogLyricAdopt',variantId:id,sourceStreamer:x.streamerId,streamerSongId:x.songId,expectedUpdated:x.updatedAt,skip:what==='skip',management:true});toast(what==='use'?'已經用這份當共同歌詞':'好，這份不用');invalidate();void load();await adopt(id);
  }catch(error){toast(error.message);}};
 }

 // ── 更多 ──
 function menu(){
  const row=(label,tip,section)=>btn(label+'<small>'+tip+'</small>','go',section,'chd-act'),a=view.auto||{};
  modal('共同曲庫','<div class="chd"><div class="chd-list">'+row('最近整理','系統最近自動放好的歌，放錯可以改','recent')+row('主播回報的問題',a.issues?a.issues+' 則還沒處理':'目前沒有新的','issues')+row('拿掉的歌','可以放回曲庫','off')+row('語言和歌手類型','主播加歌時可以選的項目','templates')+row('變更紀錄','誰在什麼時候改了什麼','history')+'</div></div>');
 }
 function template(kind,id=''){
  const t=ctx.templates(),rows=(kind==='language'?t?.languages:t?.performerTypes)||[],row=id?rows.find(x=>String(x.id)===id):null;
  modal((row?'改':'新增')+(kind==='language'?'語言':'歌手類型'),field('name','名稱',row?.name||'','text','required')+field('sortOrder','順序，數字小的在前面',row?.sort_order??row?.sortOrder??0,'number')+check('active','主播加歌時可以選',row?.active!==false),async f=>{
   await api({op:'catalogTemplateChange',kind,action:row?'update':'create',id:row?.id,name:f.get('name'),sortOrder:Number(f.get('sortOrder')),active:f.has('active'),management:true});toast('存好了');view.templates.loaded=false;await load();
  });
 }
 async function issueSong(id){
  const r=view.issues.items.find(x=>x.id===id);if(!r)return;
  if(r.variantId){const v=await info(r.variantId);if(v?.active){found.set(v.variantId,{...found.get(v.variantId),...v});openSong(v.variantId);return;}}
  Object.assign(home(),{q:r.title||'',member:'all',language:'',kind:'',lyrics:'all',page:0,loaded:false});go('home');
 }

 // ── 按鈕 ──
 const addRows=rows=>ctx.addRows(rows,async()=>{$('#dialog')?.open&&$('#dialog').close();home().picked.clear();home().picking=false;await reload();});
 const picked=()=>[...home().picked.values()];
 async function act(verb,value=''){switch(verb){
  case 'go':$('#dialog')?.open&&$('#dialog').close();return go(value);
  case 'again':return load();
  case 'search':{const s=at(),q=(root()?.querySelector('[data-ch-q]')?.value??s.q).trim();if('picked' in s)s.picked=new Map();s.q=q;s.page=0;return load();}
  case 'member':return ['all','missing','added'].includes(value)&&home().member!==value?setHome({member:value}):undefined;
  case 'filter':home().open=!home().open;return paint({top:true});
  case 'menu':return menu();
  case 'kind':view.recent.kind=value;view.recent.page=0;return load();
  case 'issueKind':view.issues.status=value;view.issues.page=0;return load();
  case 'page':return turn(at().page+Number(value));
  case 'jump':{const n=Number(root()?.querySelector('[data-ch-page]')?.value);if(!Number.isSafeInteger(n)||n<1)throw Error('請輸入第幾頁');return turn(n-1);}
  case 'song':if(home().picking){toggle(value);return paint();}return openSong(value);
  case 'add':{const v=found.get(value);return v&&!v.alreadyAdded?addRows([v]):undefined;}
  case 'practice':{const v=found.get(value);if(v&&await ctx.practice([v]))$('#dialog')?.close();return;}
  case 'picking':home().picking=!home().picking;if(!home().picking)home().picked.clear();return paint();
  case 'pickPage':for(const f of home().items)for(const v of f.variants||[]){const id=String(v.variantId||v.id);if(!v.alreadyAdded||superAdmin())home().picked.set(id,found.get(id));}return paint();
  case 'pickClear':home().picked.clear();return paint();
  case 'pickAdd':return addRows(picked().filter(v=>!v.alreadyAdded));
  case 'pickPractice':if(await ctx.practice(picked().filter(v=>!v.alreadyAdded))){home().picked.clear();home().picking=false;paint();}return;
  case 'pickMerge':if(home().picked.size>50)throw Error('一次最多合併 50 首');return merge([...home().picked.keys()]);
  case 'people':return people(value);
  case 'peoplePage':{const [id,n]=value.split(':');return people(id,Math.max(0,Number(n)));}
  case 'peopleJump':return people(value,(Math.max(1,Number($('#dialog [data-ch-people-page]')?.value)||1)-1)*50);
  case 'report':return ctx.report(found.get(value));
  case 'on':return setActive(value,true);
  case 'issueDone':case 'issueSkip':await api({op:'catalogIssueStatus',issueId:value,status:verb==='issueDone'?'fixed':'declined',management:true});if(view.auto?.issues)view.auto.issues--;return load();
  default:
   if(!superAdmin())return;
   if(verb==='fix')return openFix(value);if(verb==='edit')return edit(value);if(verb==='lyrics')return lyrics(value);if(verb==='lyricOld')return lyricOld(value);if(verb==='adopt')return adopt(value);
   if(verb==='lyricPage'||verb==='adoptPage'){const [id,n]=value.split(':');return (verb==='lyricPage'?lyricOld:adopt)(id,Math.max(0,Number(n)));}
   if(verb==='lyricJump')return lyricOld(value,Math.max(1,Number($('#dialog [data-ch-lyric-page]')?.value)||1)-1);if(verb==='adoptJump')return adopt(value,Math.max(1,Number($('#dialog [data-ch-adopt-page]')?.value)||1)-1);
   if(verb==='merge')return merge([value]);if(verb==='off')return setActive(value,false);if(verb==='issueSong')return issueSong(value);
   if(verb==='tplAdd')return template(value);if(verb==='tplEdit'){const i=value.indexOf(':');return template(value.slice(0,i),value.slice(i+1));}
 }}
 const toggle=id=>{const v=found.get(id);if(!v||v.alreadyAdded&&!superAdmin())return;home().picked.has(id)?home().picked.delete(id):home().picked.set(id,v);};
 let timer;const composing=new WeakSet(),mine=e=>e.target?.closest?.('[data-ch]');
 const later=input=>{clearTimeout(timer);timer=setTimeout(()=>{if(input.isConnected&&input.value.trim()!==at().q)void act('search');},600);};
 doc.addEventListener('compositionstart',e=>{composing.add(e.target);});
 doc.addEventListener('compositionend',e=>{composing.delete(e.target);if(mine(e)&&e.target.matches('[data-ch-q]'))later(e.target);});
 doc.addEventListener('input',e=>{if(mine(e)&&e.target.matches('[data-ch-q]')&&!e.isComposing&&!composing.has(e.target))later(e.target);});
 doc.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.keyCode===229||composing.has(e.target)||e.defaultPrevented)return;
  if(mine(e)&&e.target.matches('[data-ch-q]')){e.preventDefault();clearTimeout(timer);act('search').catch(x=>toast(x.message));}
  else if(mine(e)&&e.target.matches('[data-ch-page]')){e.preventDefault();act('jump').catch(x=>toast(x.message));}
  else for(const [attr,verb] of [['chPeoplePage','peopleJump'],['chLyricPage','lyricJump'],['chAdoptPage','adoptJump']])if(e.target.dataset?.[attr]){e.preventDefault();act(verb,e.target.dataset[attr]).catch(x=>toast(x.message));}});
 doc.addEventListener('change',e=>{if(!mine(e))return;
  if(e.target.dataset.chSet)setHome({[e.target.dataset.chSet]:e.target.value});
  if(e.target.dataset.chPick){toggle(e.target.dataset.chPick);paint();}});
 return {html,act:(verb,value)=>Promise.resolve(act(verb,value)),invalidate,go,state:()=>view};
}
