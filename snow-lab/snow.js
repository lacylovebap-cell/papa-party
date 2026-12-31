// 12.28-SNOW.1 玩雪（12.28-SNOW.2：縮放、雪地變寬、叫回存好的、預設開聲音）：頁面最下面的積雪。自己的頁面（玩家中心、主播的待播頁）堆雪，別人的主頁打雪仗。
// 堆、畫、丟都在自己的裝置上算；只有打開頁面、存檔、按讚、砸完停手、看全部和排行榜才跟伺服器拿資料。
// 12.28-SNOW.8 怕怕：堆了要強制存檔。離開堆雪、切走 App、換頁都自動存好放到主頁；以前堆了沒存的，下次打開自動存好；要自己選或沒登入的，離開前叫他存。
// 畫面放在 shadow root 裡，樣式跟網站其他地方互不影響；名字和留言一律用 textContent。
import {PARTS,drawIcon,mix} from './snow-man.js?v=12.31-SNOW.22d';
import {GHOST,lifeOf,drawGhost,PAL,PALNAME,SHAPES,LIMIT,drawShape,cleanWork,stack,drawWork,workBox,fitWork,kgOf,sizeOf,isMold,helped,FIELD,TEXT,tooBig,roomOf,overOf} from './snow-work.js?v=12.31-SNOW.22d';
import {createSnow,stripGround,scenery} from './snow-field.js?v=12.31-SNOW.22d';
import {POWER} from './snow-fight.js?v=12.31-SNOW.22d';
import {GUIDE,playGuide} from './snow-guide.js?v=12.31-SNOW.22d';
import {SNOW_CSS,PAGE_CSS} from './snow-style.js?v=12.31-SNOW.22d';

const X='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',HEART='<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500S3.500 15.300 3.500 9.300A4.700 4.700 0 0 1 12 6.600a4.700 4.700 0 0 1 8.500 2.700c0 6-8.500 11.200-8.500 11.200z"/></svg>';
const HTML='<div class="root" data-n="root" lang="zh-Hant"><div class="stage" data-n="stage"><canvas class="sky" data-n="sky" aria-hidden="true"></canvas><canvas class="snow" data-n="snow" aria-label="雪地：左右拖動可以滾雪球"></canvas>'
 +'<div class="stand" data-n="stand" hidden><div class="over"><span class="say" data-n="words"></span><div class="plate"><span class="tag" data-n="owner"></span><button type="button" class="tag" data-n="like"></button><button type="button" class="tag" data-n="hits"></button><button type="button" class="tag" data-n="was" hidden>生前的樣貌</button></div><small class="drop" data-n="drop" hidden></small></div><button type="button" class="body" data-n="body"></button></div>'
 +'<div class="band" data-n="band"></div><div class="cam" data-n="cam" role="toolbar" aria-label="看雪地"><button type="button" class="round" data-z="in" aria-label="放大"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button><button type="button" class="round" data-z="out" aria-label="縮小"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button><button type="button" class="chip" data-z="all">看全身</button></div><p class="room" data-n="room" role="status" hidden></p><p class="tip" data-n="tip" hidden></p>'
 +'<div class="deck tools-deck" data-n="deck" role="toolbar" aria-label="堆雪工具"><div class="tools" data-n="tools"></div><div class="acts"><button type="button" class="chip" data-n="undo">上一步</button><button type="button" class="chip" data-go="all">看全部</button><button type="button" class="round" data-sound></button><span class="gap"></span><button type="button" class="go" data-n="save">存檔</button><button type="button" class="round" data-go="rest" aria-label="收起來">'+X+'</button></div><div class="opts row1" data-n="row1"></div><div class="opts row2" data-n="row2" hidden></div></div>'
 +'<div class="deck ring" data-n="ring" role="toolbar" aria-label="打雪仗"><div class="acts"><p><b data-n="foe"></b></p><button type="button" class="chip" data-n="cheer"></button><button type="button" class="round" data-sound></button><button type="button" class="round" data-go="rest" aria-label="收起來">'+X+'</button></div><p class="left"><span data-n="tally"></span><span data-n="rule"></span></p><div class="opts"><button type="button" class="chip" data-go="next">換下一個人</button><button type="button" class="chip" data-go="was" data-n="foewas" hidden>生前的樣貌</button><button type="button" class="chip" data-go="hits">誰砸的</button><button type="button" class="chip" data-go="all">看全部</button><button type="button" class="chip" data-go="build">堆我的</button></div></div>'
 +'<p class="hint" data-n="hint" aria-live="polite"></p></div>'
 +'<dialog class="sheet" data-n="sheet"><div class="bar"><div class="tabs" data-n="tabs" role="tablist"></div><h2 data-n="cap" hidden></h2><button type="button" class="round" data-go="shut" aria-label="關閉">'+X+'</button></div>'
 +'<div class="all" data-n="all"><canvas data-n="far" aria-hidden="true"></canvas><div class="row" data-n="row" tabindex="0" aria-label="大家堆的雪"></div><p class="none" data-n="none" hidden></p><button type="button" class="round arrow l" data-n="left" aria-label="往左看"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="round arrow r" data-n="right" aria-label="往右看"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>'
 +'<div class="board" data-n="board" hidden></div>'
 +'<form class="keep" data-n="keep" hidden><h3 data-n="which" id="snow-which"></h3><div class="picks" data-n="picks" role="radiogroup" aria-labelledby="snow-which"></div><label for="snow-msg">留一句話</label><div class="field"><input id="snow-msg" data-n="msg" type="text" autocomplete="off" enterkeyhint="done" placeholder="最多 10 個字，可以不寫"><span data-n="len">0／10</span></div><p class="sum" data-n="sum"></p><p class="sum toobig" data-n="over" role="status" hidden></p><button type="submit" class="go" data-n="keepgo">存好，放到我的主頁</button></form>'
 +'<div class="foot" data-n="foot"><p data-n="about"></p><div class="btns" data-n="btns"></div><div class="pager" data-n="turn" hidden></div></div></dialog>'
 +'<dialog class="card" data-n="learn" aria-labelledby="snow-learn"><h2 id="snow-learn" data-n="learntitle"></h2><ol data-n="steps"></ol><button type="button" class="go" data-n="learned"></button></dialog>'
 +'<p class="toast" data-n="toast" role="status"></p></div>';
const TIPS={hand:['左右拖，滾出雪球','再滾一顆，拖過去碰到就黏住，歪的也可以','想怎麼黏都行；點一下東西可以轉或拿掉'],pen:'直接畫，沒碰到東西的雪會掉下去',mold:'點哪裡就掉在哪裡。壓的不算公斤，雪球掉光後砸 10 下就掉',erase:'塗掉畫的雪；點一下可以拿走一件',dress:'點一下自動戴好，也可以拖到想放的地方',fight:'抓一顆雪球，在雪上滾大一點再甩，越大越痛'};
const ICON={hand:'<circle cx="12" cy="15" r="6"/><circle cx="12" cy="6.500" r="3.500"/>',pen:'<path d="M4 20c3 0 4.500-1 4.500-3.200A2.600 2.600 0 0 0 5.900 14C4 14 4 16 4 20z"/><path d="M8.500 15.500L19.500 4.500M10.500 17.500L20.500 6"/>',mold:'<path d="M12 20S4 15 4 9.300A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.300C20 15 12 20 12 20z"/>',erase:'<path d="M9 19l-5-5a1.500 1.500 0 0 1 0-2l7.500-7.500a1.500 1.500 0 0 1 2 0l5.500 5.500a1.500 1.500 0 0 1 0 2L12 19zM8 8.500l7 7M9 19h11"/>',dress:'<path d="M5 15a7 7 0 0 1 14 0"/><path d="M4 15h16v4H4z"/><circle cx="12" cy="6" r="2"/>'};
const TOOLS=[['hand','堆雪'],['pen','畫雪'],['mold','壓形狀'],['erase','擦掉'],['dress','配件']],TABS=[['all','大家的雪'],['made','堆最多'],['likes','最多讚'],['top','攻擊最多']];
const n0=v=>Math.round(Number(v)||0).toLocaleString('zh-TW'),short=s=>[...String(s||'').replace(/\s+/g,' ').trim()].slice(0,LIMIT.words).join('');
const lum=h=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255].map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);},ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
// 主播主題 → 這裡用的顏色。按鈕底色跟卡片太接近（例如深色主題配純藍）就調亮或調暗一點，字才看得清楚。
export function snowTheme(read,hex){
 const bg=hex(read('--home-background'),'#0f0c18'),panel=hex(read('--home-panel'),'#1b1622'),text=hex(read('--home-text'),'#eee8f3'),dark=lum(panel)<.35,title=hex(read('--theme-title'),mix(text,dark?'#ffffff':'#000000',.35));
 let accent=hex(read('--home-accent'),'#a681f8');for(let i=0;i<14&&ratio(accent,panel)<3.2;i++)accent=mix(accent,dark?'#ffffff':'#000000',.1);
 const on=ratio(accent,'#ffffff')>=ratio(accent,'#17121f')?'#ffffff':'#17121f';
 return {dark,accent,on,bg,panel,line:hex(read('--home-line'),mix(panel,text,.25)),text:ratio(text,panel)>=4.5?text:mix(text,dark?'#ffffff':'#000000',.4),title};
}
// kg、gain 只有自己堆的雪球；n＝幾顆雪球。只有壓的形狀、畫的雪不算一個雪人，也沒有公斤。
export function snowGain(now){const fresh=now.filter(o=>o.isNew&&o.n>=1&&o.kg>=20),more=now.filter(o=>!o.isNew);return {made:Math.min(12,fresh.length),kg:Math.min(60000,fresh.reduce((s,o)=>s+o.kg,0)+more.reduce((s,o)=>s+o.gain,0))};}

// 砸幾下掉一次（跟資料庫的 papa_snow_need 同一個規則）：先掉「幫我堆一個」堆的，再掉自己堆的雪球，雪球都沒了才掉壓的形狀；畫的雪砸不掉。toward＝離下一次掉已經累積幾下。
const molds=w=>(w?.p||[]).filter(isMold).length,oneBall=p=>(p?.w?.p||[]).filter(q=>q.t==='b').length===1;
const need=w=>helped(w)?5:(w?.p||[]).some(q=>q.t==='b')?500:molds(w)?10:0,toward=p=>Number.isFinite(p.toward)?p.toward:p.hits%500;
// 打雪仗上面只寫這一句，其他的在「誰砸的」裡按「看詳情」。
export function nextFall(p){const n=need(p.w);return !n?'只剩畫的雪，砸不掉':'再 '+n0(n-toward(p)%n)+' 下'+(n===10?'掉一個':n===500&&oneBall(p)?'變小':'掉一顆');}

// 「誰砸的」下面：say＝平常那一句；more＝按「看詳情」才看得到，一行一件事。沒掉雪、沒扣公斤就不寫。
// 存檔視窗下面那一句：最要緊的寫在外面，其他收進「看詳情」，一行一件事。member＝登入了；asking＝離開前要選一個。
export function saveNote({member,asking,made=0,kg=0,molds,auto,help}){
 const gain=made||kg?'排行榜加 '+[made?n0(made)+' 個':'',kg?n0(kg)+' 公斤':''].filter(Boolean).join('、'):'';
 const more=[!member&&'現在關掉的話，只記在這台裝置。',!member&&gain&&'登入後'+gain+'。',member&&asking&&'以前堆的之後還可以換回來。',molds&&'公斤只算自己堆的雪球，壓的形狀和畫的雪不算。',auto&&'「幫我堆一個」堆的不算進排行榜。',help&&'幫忙堆的比較脆，砸 5 下就掉一顆。'].filter(Boolean);
 return {say:!member?'登入才會放到主頁給大家看。':asking?(gain&&gain+'，')+'沒選到的收進「以前堆的」。':gain?gain+'。':more.length?'這次沒有加到排行榜。':'',more};
}
export function tollOf(p,gone=false){return {say:'一共被砸 '+n0(p.hits)+' 下'+(gone?'，整個砸光了':p.lost_n>0?'，掉了 '+n0(p.lost_n)+' 塊雪':'')+'。',
 more:['雪球越大越痛：'+POWER.slice().reverse().map(q=>q[2]+' '+q[1]+' 下').join('、'),'幫忙堆的先掉，5 下一顆','自己堆的 500 下一塊，剩最後一顆會先變小','壓的形狀最後掉，10 下一個',...(p.lost_kg>0?['一共扣了 '+n0(p.lost_kg)+' 公斤']:[])]};}

// 兩個作品是不是同一個樣子（讀回來再存，位置會差一點點，差一點點算一樣）。
export function sameWork(a,b){
 if(!a?.p?.length||!b?.p||a.p.length!==b.p.length)return false;const near=(x,y,d)=>Math.abs((Number(x)||0)-(Number(y)||0))<=d,[A,B]=[a.p[0],b.p[0]];
 return a.p.every((q,i)=>{const r=b.p[i];if(!Array.isArray(r)||q[0]!==r[0]||q[1]!==r[1]||!near(q[2]-A[2],r[2]-B[2],2)||!near(q[3]-A[3],r[3]-B[3],2))return false;
  return q[0]==='b'?near(q[4],r[4],1):q[0]==='a'?near(q[4],r[4],1)&&near(q[5],r[5],2)&&q[6]===r[6]&&q[7]===r[7]:near(q[4],r[4],2)&&near(q[5],r[5],3)&&JSON.stringify(q[6])===JSON.stringify(r[6]);});
}
// 像不像同一個雪人：舊的雪球、畫的、壓的，有一半以上還在（跟資料庫的 papa_snow_same 同一個算法）。
export function alike(a,b){
 const bag=w=>{const m=new Map();for(const q of w?.p||[])if(q[0]!=='a'){const k=q[0]==='b'?'b'+q[4]:JSON.stringify(q[6]);m.set(k,(m.get(k)||0)+1);}return m;},A=bag(a),B=bag(b);let all=0,hit=0;for(const [k,n] of A){all+=n;hit+=Math.min(n,B.get(k)||0);}return all>0&&hit*2>=all;
}
// 還沒存過的：新堆的、加了雪的、「幫我堆一個」剛堆的。
export const unsaved=o=>!o.id||o.id==='auto'||o.fresh>0||o.help>0;
// 自動存檔要存哪一個。o＝直接存；more＝還有沒存、要他自己選的。
//  沒有展示中的雪人 → 存最大的那個。有展示中的 → 只更新同一個；拆掉變小很多的、另外新堆的不會自動換上去。
export function pickAuto(list,{show='',now=null,nowSize=0,down=[],tooBig=()=>false}={}){
 if(!now){const o=list.find(q=>unsaved(q)&&!down.includes(q.id)&&!tooBig(q))||null;return {o,more:list.filter(q=>q!==o&&unsaved(q)&&!down.includes(q.id))};}
 const same=list.filter(q=>q.was?.[show]>0).sort((a,b)=>b.was[show]-a.was[show])[0],changed=same&&!sameWork(same.w,now),o=changed&&same.size>=nowSize*.7&&!tooBig(same)?same:null;
 return {o,more:list.filter(q=>q!==o&&(q===same?changed:unsaved(q)))};
}

export function createSnowSite({document,window=globalThis,api,toast=()=>{},context}){
 const doc=document,html=doc.documentElement,reduce=!!window.matchMedia?.('(prefers-reduced-motion:reduce)').matches,SIDE=window.matchMedia?.('(max-height:480px) and (min-width:600px)')||{matches:false};
 let host=null,root=null,$=null,snow=null,colors=null,shown=false,mode='',foe=null,sfx=false,stepNo=0,dragging=false,loginHint=false,seat='';
 const S={place:'',room:'',kind:'',who:'',key:'',mine:false,boss:false,host:null,me:null,known:false,at:0,loadKey:'',loading:''};
 const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;},button=(text,f,go)=>{const b=el('button',go?'go':'',text);b.type='button';b.addEventListener('click',f);return b;};
 const get=k=>{try{return JSON.parse(window.localStorage.getItem('pa-snow-'+k)||'null');}catch{return null;}},put=(k,v)=>{try{v==null?window.localStorage.removeItem('pa-snow-'+k):window.localStorage.setItem('pa-snow-'+k,JSON.stringify(v));return true;}catch{return false;}};
 const seen=k=>!!get('seen')?.[k],see=k=>put('seen',{...get('seen'),[k]:1});
 const call=(op,data={})=>api({op,...data,...(S.kind==='streamer'?{management:true}:S.kind==='player'?{playerSession:true}:{})});
 const card=c=>c&&{...c,id:Number(c.id),raw:c.w,w:c.w?cleanWork(c.w):null,gone:!!c.gone&&!c.w,past:Number(c.past)||0,swap:Number(c.swap)||0,name:String(c.name||'玩家'),words:short(c.words)};
 const say=(()=>{let k;return x=>{const t=$?.('toast');if(!t||host.hidden)return toast(x);t.textContent=x;try{if(t.hidePopover){t.setAttribute('popover','manual');if(t.matches(':popover-open'))t.hidePopover();t.showPopover();}}catch{}clearTimeout(k);k=setTimeout(()=>{t.textContent='';try{t.hidePopover?.();}catch{}},2400);};})();
 // 被砸光了還沒重新堆；looks＝看得到以前的樣子（這一個被砸過、以前有被砸光的，或自己換掉的）；lookName＝按鈕寫什麼；built＝堆過幾個。past＝被砸光幾次、swap＝自己換掉幾個。
 const hollow=p=>!!p?.gone&&!p.w,died=p=>!!(p?.was||p?.past>0),looks=p=>died(p)||p?.swap>0,lookName=p=>died(p)?'生前的樣貌':'以前的雪人',built=p=>Math.max(Number(p.made)||0,(p.past||0)+(p.swap||0)+(p.w?1:0));
 const theme=()=>colors,subject=()=>S.mine?S.me:S.host,needLogin=text=>{if(S.kind)return false;say(text);context().login?.();return true;};

 // ── 聲音：沙沙的踩雪聲直接用程式做，不用下載。預設開，自己按掉才關，會記住。
 // 手機瀏覽器規定要先碰一下螢幕才能出聲，所以第一次碰雪地就把聲音叫醒。
 let ac=null;const noise=(ms,lo,hi,v)=>{if(!sfx)return;try{ac||=new window.AudioContext();const n=Math.round(ac.sampleRate*ms/1000),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**1.6;const s=ac.createBufferSource(),h=ac.createBiquadFilter(),l=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;h.type='highpass';h.frequency.value=lo;l.type='lowpass';l.frequency.value=hi;g.gain.value=v;s.connect(h).connect(l).connect(g).connect(ac.destination);s.start();}catch{}};
 const tone=(a,b,ms,v)=>{if(!sfx)return;try{ac||=new window.AudioContext();const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+ms/1000);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+ms/1000);o.connect(g).connect(ac.destination);o.start();o.stop(t+ms/1000);}catch{}};
 const wakeUp=()=>{if(!sfx)return;try{ac||=new window.AudioContext();if(ac.state!=='running')ac.resume?.();const b=ac.createBuffer(1,1,22050),s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start();}catch{}};
 const sound=(k,v=0)=>({roll:()=>noise(70,1500,5200,.16),drop:()=>noise(150,200,1400,.35),stick:()=>{noise(110,400,2600,.3);tone(420,640,130,.05);},pop:()=>tone(520,980,110,.07),throw:()=>noise(190,700,3200,.14),smack:()=>{noise(170+v*70,180-v*35,2300-v*350,.55+v*.08);tone(260-v*40,90-v*14,150+v*70,.12+v*.03);},grow:()=>tone(360+v*60,560+v*110,120,.06)})[k]?.();

 function mount(){
  if(host)return;const css=doc.createElement('style');css.textContent=PAGE_CSS;doc.head.append(css);
  host=doc.createElement('div');host.id='pa-snow';const sh=host.attachShadow({mode:'open'});sh.innerHTML='<style>'+SNOW_CSS+'</style>'+HTML;doc.body.append(host);
  root=sh.querySelector('[data-n=root]');$=name=>sh.querySelector('[data-n='+name+']');colors=paintTheme();sfx=get('sound')!=='off';
  for(const n of ['pointerdown','touchend','keydown'])sh.addEventListener(n,wakeUp,{capture:true,passive:true});
  const cat=new window.Image();cat.src=new URL('../assets/abi/face.webp',import.meta.url).href;
  snow=createSnow({canvas:$('snow'),theme,reduce,cat,start:16,on:{sound,frame:()=>place(),change:marks,ball:()=>{if(!stepNo){stepNo=1;hint();}},stack:n=>{if(n>1&&stepNo<2){stepNo=2;hint();}},drew:()=>{$('hint').textContent='';},full:()=>say('雪地放不下了，先拿掉一些再堆'),view:camLabel,tall:()=>{if(!seen('tip-tall')){see('tip-tall');say('太高看不到？按「看全身」，或兩根手指、滾輪縮放');}},cat:()=>{tone(700,1150,160,.06);say('喵！被你發現了');},hit:struck}});
  wire(sh);
 }
 function paintTheme(){
  const style=window.getComputedStyle(html),pen=doc.createElement('canvas').getContext('2d'),hex=(v,f)=>{v=String(v||'').trim();if(!v)return f;pen.fillStyle='#010203';pen.fillStyle=v;const c=pen.fillStyle;if(/^#[0-9a-f]{6}$/i.test(c))return c==='#010203'?f:c;const m=c.match(/[\d.]+/g);return m&&m.length>=3?'#'+m.slice(0,3).map(x=>Math.round(+x).toString(16).padStart(2,'0')).join(''):f;};
  const t=snowTheme(k=>style.getPropertyValue(k),hex);for(const [k,v] of Object.entries({acc:t.accent,on:t.on,bg:t.bg,panel:t.panel,line:t.line,text:t.text,title:t.title}))host.style.setProperty('--'+k,v);host.style.colorScheme=t.dark?'dark':'light';return t;
 }

 // ── 每次頁面重畫都會叫一次：該不該出現、是誰的頁面、換人就重讀
 function sync(){
  const c=context();if(!c.on){hide();return;}mount();if(mode&&(c.who!==S.who||c.kind!==S.kind))stop(!!S.who||!c.who);
  const key=[c.place,c.room,c.who].join('|'),was=S.who;Object.assign(S,{place:c.place,room:c.room,kind:c.kind,boss:!!c.boss,mine:c.place!=='home'||c.kind==='streamer'&&c.ownRoom===c.room});
  if(was!==c.who){flush();S.who=c.who;S.me=null;S.known=false;S.host=null;tried='';if(shown){if(mode)stop();if(was&&!snow.playing()){snow.clear();snow.fresh();}}}
  if(S.key!==key){S.key=key;S.host=null;if(mode)stop();if(sheetOpen())shut();}
  const next=paintTheme(),changed=JSON.stringify(next)!==JSON.stringify(colors);colors=next;if(changed)snow.redraw();
  if(!shown){shown=true;host.hidden=false;html.classList.add('snow-ground');snow.start();}
  snow.calm(S.place==='admin');low();if(!mode)showStand();load();
 }
 function hide(){if(!shown)return;stop();flush();shut();shown=false;host.hidden=true;html.classList.remove('snow-ground');snow.stop();}
 async function load(force=false){
  const key=S.key;if(!force&&S.loadKey===key&&Date.now()-S.at<300000||S.loading===key)return;S.loading=key;const seen0=saves;
  try{const r=await call('snowHome',{room:S.place==='home'?S.room:''});if(S.key!==key)return;S.host=card(r.host);if(!S.known||seen0===saves&&!job)S.me=card(r.me);S.known=true;S.at=Date.now();landed();track();}catch{S.at=Date.now()-240000;}finally{if(S.loading===key)S.loading='';}
  if(S.key!==key)return;S.loadKey=key;if(!mode)showStand();clearTimeout(soon);soon=setTimeout(rescue,900);
 }

 // ── 站在底下的那個雪人和名字
 function showStand(){
  const own=S.mine||!S.host?.w&&!hollow(S.host),draft=own&&snow.draft()&&snow.any(),q=draft?null:subject();snow.guest(q?.w||null,hollow(q));plate(draft);
  const k=S.mine||!S.host?.w?'build':'fight';$('tip').hidden=seen(k);$('tip').textContent=k==='build'?'左右拖拖看，雪可以直接堆':'左右拖雪，滾一顆砸它';place(true);
 }
 const likeHtml=p=>HEART+n0(p.likes),likeLabel=p=>p.name+'有 '+p.likes+' 個讚';
 // 被砸掉的雪：幫忙堆的 5 下一顆；自己堆的雪球 500 下一塊、公斤一起扣；壓的形狀 10 下一個。
 const dropLine=p=>hollow(p)?'雪人被砸光了'+(p.lost_kg?'，一共扣了 '+n0(p.lost_kg)+' 公斤':''):p?.lost_n?'掉了 '+n0(p.lost_n)+' 塊雪':'';
 // 在還沒有雪人的主播頁堆：底下站的是自己剛堆好的，名字、讚也要是自己的。
 const standing=()=>subject()||(snow?.any()&&!snow.draft()?S.me:null);
 function plate(draft=false){
  const p=mode==='fight'?foe:standing();$('owner').textContent=draft||!p?(draft&&huge?'太大，還沒存到':S.kind?'還沒存檔':'還沒存檔，登入就會存'):p.name+(hollow(p)?'的雪人':'堆的');$('words').textContent=p?.words||'';$('words').hidden=draft||!p?.words;for(const k of ['like','hits','was'])$(k).hidden=draft||!p;if(!p)return;
  $('like').innerHTML=likeHtml(p);$('like').setAttribute('aria-pressed',!!p.liked);$('like').setAttribute('aria-label',likeLabel(p));$('hits').textContent='被砸 '+n0(p.hits);$('hits').hidden=draft||!p.hits;$('drop').textContent=dropLine(p);$('drop').hidden=draft||!p.lost_n;$('was').hidden=draft||!looks(p);$('was').textContent=lookName(p);if(hollow(p))$('like').hidden=true;$('body').setAttribute('aria-label',S.mine||draft||p===S.me?hollow(p)?'重新堆一個':'繼續堆':hollow(p)?'看'+p.name+'的雪人生前的樣貌':'拿雪球砸'+p.name+'的雪人');
 }
 function place(force){const b=$('stand'),s=snow?.stand();if(!s){if(!b.hidden){b.hidden=true;seat='';}return;}const k=[s.x,s.w,s.h,(s.sink||0)>.5?1:0].map(Math.round).join();if(k===seat&&!force)return;seat=k;b.hidden=false;const w=Math.max(60,s.w);Object.assign(b.style,{left:s.x-w/2+'px',width:w+'px',height:Math.max(40,(s.h-44)*((s.sink||0)>.5?.32:1))+'px'});b.classList.toggle('sunk',(s.sink||0)>.5);}
 // 往下捲時雪人先縮進雪裡，不擋內容；待播頁一直只露出頭，不擋歌單。
 const low=()=>snow?.low(S.place==='admin'||(window.scrollY||0)>36);

 // ── 打開、收起來
 const spot=e=>{const r=$('stage').getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
 function paintSky(){const c=$('sky'),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;const s=scenery(w,h,Math.min(2,window.devicePixelRatio||1),colors,true);c.width=s.width;c.height=s.height;c.getContext('2d').drawImage(s,0,0);}
 function deckTop(){window.requestAnimationFrame(()=>{const h=$(mode==='fight'?'ring':'deck').offsetHeight;if(h){$('stage').style.setProperty('--deck',h+8+'px');$('stage').style.setProperty('--camtop',(SIDE.matches?8:h+8)+'px');snow.top(SIDE.matches?0:h,SIDE.matches&&mode==='build'?328:0);}});}
 function open(m,fresh=false){
  if(mode==='build'&&m!=='build')wrapUp(true);mode=m;root.classList.remove('build','fight');root.classList.add('on',m);html.classList.add('snow-on');see(m);shut();if(m==='fight')snow.fight(foe.w);snow.wake(m);
  if(m==='build'){$('save').textContent=S.kind?'存檔':'登入存檔';if(S.who)load(true);if(fresh){stash();snow.clear();stepNo=0;}else if(!snow.any()){if(snow.undump(get('draft:'+(S.who||'guest')))||S.who&&snow.undump(get('draft:guest')))stepNo=2;else if(S.me?.raw&&S.me.w){snow.load(S.me.raw,album().show);stepNo=2;}}mend();bar();options();}else{tally();plate();}
  paintSky();deckTop();hint();place(true);if(!dragging)learn(m);
 }
 const fight=p=>{if(!p?.w||p.id===S.me?.id)return;foe=p;open('fight');};
 function stop(away=true){if(!mode)return;const was=mode;mode='';clearTimeout(calm);root.classList.remove('on','build','fight');html.classList.remove('snow-on');$('hint').textContent='';if(was==='build')wrapUp(away);flush();snow.rest();low();}
 const rest=()=>{stop(false);showStand();};
 // 雪地先記在這台裝置：只要不是「整片就是現在展示的那一個」都記，重新整理、換頁回來還在。
 const draft=(f=snow)=>{if(!f)return;const d=f.dump(),at=S.who&&S.me?.w?album().show:'';const ok=put('draft:'+(S.who||'guest'),d&&(d.old.some(o=>!o||o==='auto'||o!==at)||S.me?.raw&&!sameWork(d.w,S.me.raw))?d:null);if(S.who&&d&&ok)put('draft:guest',null);
  if(!ok&&!full){full=true;say('這台裝置的空間滿了，雪人記不下來，先存檔再離開');}};

 // ── 自動存檔（12.28-SNOW.8）
 // 一次只送一個；先記在這台裝置再送，送出去沒等到回答（例如 App 被滑掉）的，下次打開跟伺服器對帳，不會算兩次。
 let job=null,left=0,asking=false,told=false,deny='',tried='',soon=0,calm=0,changed=0,saves=0,fails=0,ready=null,huge=0,full=false;
 // 「以前堆的」最多記 12 個；太大、別的地方都沒有的留著，先拿掉比較舊的。
 const twelve=l=>{const a=[...l];while(a.length>12){let i=a.length-1;while(i>0&&big(a[i]))i--;a.splice(i>0?i:a.length-1,1);}return a;};
 const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,5),still=()=>!!S.kind&&context().ids?.[S.kind]===S.who;
 // 「幫我堆一個」堆的雪球一顆一顆帶著記號（見 snow-work.js 的 packWork）：不算排行榜，被砸 5 下掉一顆，不會連自己堆的一起不見。
 // 換掉站著的雪人時，資料庫會把舊的留一版：第一塊最後面多帶一格，'new'＝換另一個，'same:上次存檔的編號'＝還是同一個（資料庫看完就拿掉）。
 const parcel=(o,swap=false)=>{const p=[...o.raw.p];const t=JSON.stringify(o.raw);if(S.me?.w&&t.length+80<=LIMIT.size&&t.length+(t.match(/[,:]/g)||[]).length+90<=TEXT)p[0]=[...p[0],swap?'new':'same:'+(S.me.save||'')];return {v:3,p};};
 const flag=id=>(get('album:'+S.who)?.list||[]).find?.(x=>x?.id===id)?.auto||0,shelve=(s,auto)=>{const a=get('album:'+S.who)||{list:[]},list=(Array.isArray(a.list)?a.list:[]).filter(x=>x?.id&&x.id!==s.as);put('album:'+S.who,{list:twelve([{id:s.as,raw:s.raw,kg:s.kg,...(auto?{auto}:{})},...list])});};
 function choose(f){const now=S.me?.raw&&S.me.w?S.me.raw:null,m=S.who&&get('mine:'+S.who)||{},r=pickAuto(f.works(),{show:now?album().show:'',now,nowSize:now?sizeOf(S.me.w):0,down:Array.isArray(m.down)?m.down:[],tooBig:o=>big({raw:o.w})});left=r.more.length;huge=r.more.filter(o=>big({raw:o.w})).length;return r;}
 function autosave(f=snow,again=0){
  if(job||!S.who||!S.known||deny===S.who||view==='save'||!still())return null;
  const d=f.dump();if(!d)return null;const {o,more}=ready&&f===snow?ready:choose(f);left=more.length;huge=more.filter(q=>big({raw:q.w})).length;if(!o)return null;
  const who=S.who,as=o.id&&o.id!=='auto'?o.id:newId(),raw=JSON.parse(JSON.stringify(o.w)),before=get('send:'+who),was=flag(o.id),first=!o.id||o.id==='auto'||was===2,g=snowGain([{...o,isNew:o.isNew&&first}]);
  const s={id:before&&JSON.stringify(before.raw)===JSON.stringify(raw)?before.id:uuid(),as,raw,kg:o.kg,u:o.ps.map(p=>p.uid),auto:first&&!g.made?2:1,lost:Number(S.me?.lost_n)||0,at:Date.now()};
  put('draft:'+who,d);put('send:'+who,s);
  job=(async()=>{try{
    const r=await call('snowSave',{saveId:s.id,work:parcel({raw,now:o}),words:short(get('words')||S.me?.words||''),made:g.made,kg:g.kg});if(S.who!==who)return 'gone';
    S.me=card(r);S.at=Date.now();saves++;fails=0;put('send:'+who,null);put('words',null);
    if(r.stale){track();if(f!==snow){mend(f);draft(f);}return 'stale';}
    shelve(s,s.auto);f.counted([{ps:o.ps,id:as}]);if(f!==snow)snow.own(s.u,as);track();if(mode==='build'&&snow.held())tidySoon();else draft(mode==='build'||snow.any()?snow:f);if(!mode)showStand();return 'ok';
   }catch(e){const x=e?.message||'';if(/還不能玩雪/.test(x))deny=who;if(/資料不正確/.test(x)){put('send:'+who,null);return 'bad';}fails++;return 'fail';}finally{job=null;}})();
  return job.then(r=>{if(r==='stale'&&!again)return autosave(f,1)||r;if(r==='fail'&&deny!==who&&fails<4){clearTimeout(soon);soon=setTimeout(()=>{tried='';load(true);},25000);}return r;});
 }
 // 上次送出去、沒等到回答的：伺服器記得最後一次存檔的編號，對得上就是有存到。
 function landed(){
  const s=S.who&&get('send:'+S.who);if(!s||job)return;
  if(S.me?.save&&S.me.save===s.id){shelve(s,s.auto||1);put('mine:'+S.who,{...get('mine:'+S.who),key:JSON.stringify(s.raw.p),id:s.as,n:s.lost});const d=get('draft:'+S.who),u=new Set(s.u);if(Array.isArray(d?.u)&&Array.isArray(d.old)){d.u.forEach((x,i)=>{if(u.has(x)){d.old[i]=s.as;if(d.k0)d.k0[i]=null;}});put('draft:'+S.who,d);}snow?.own(s.u,s.as);}
  else if(Date.now()-s.at<15000)return;
  put('send:'+S.who,null);
 }
 // 看不見的雪地：把記在裝置上的草稿讀回來算有幾個雪人，不動畫面上的。
 function quiet(d){if(!d)return null;try{const c=doc.createElement('canvas');Object.defineProperty(c,'clientWidth',{value:1200});Object.defineProperty(c,'clientHeight',{value:600});const f=createSnow({canvas:c,theme,reduce:true,start:16});f.wake('build');f.stop();if(!f.undump(d))return null;f.seat();return f;}catch{return null;}}
 // 以前堆了沒存的（這台裝置還記著的）：不用打開堆雪，自動存好展示出來。沒登入時堆的，登入後算他的。
 async function rescue(){
  if(mode||job||!shown||!S.who||!S.known||deny===S.who||sheetOpen()||doc.hidden)return;const mine=get('draft:'+S.who),guest=get('draft:guest');if(!mine&&!guest)return;
  const s=get('send:'+S.who);if(s&&Date.now()-s.at<15000){clearTimeout(soon);soon=setTimeout(()=>load(true),8000);return;}
  const sig=[mine,guest,S.me?.raw?.p].map(x=>JSON.stringify(x||0).length).join();if(tried===sig)return;tried=sig;
  const f=quiet(mine||guest);if(!f)return;
  if(mine&&guest){const have=new Set(mine.u||[]);for(const o of (quiet(guest)?.works()||[]).filter(o=>unsaved(o)&&!o.ps.some(p=>have.has(p.uid))))if(!f.recall(o.w,o.id==='auto'?'auto':null))shelve({as:newId(),raw:JSON.parse(JSON.stringify(o.w)),kg:o.kg});if(snow.any()){snow.clear();snow.fresh();}}
  mend(f);put('draft:'+S.who,f.dump());put('draft:guest',null);const r=await autosave(f);if(!r&&!left)draft(f);if(r==='ok')say('上次堆的雪人幫你存好了，大家都看得到');if(huge&&Date.now()-(Number(get('huge'))||0)>43200000){put('huge',Date.now());say('有一個雪人太大，還沒存到，先記在這台裝置。拿掉一些就能存');}
 }
 // 離開堆雪：能自動存的存好；沒登入或還有要他自己選的，跟他說。
 function wrapUp(away){
  draft();if(!snow.any())return;if(!S.who){if(away&&snow.draft())say('雪人還沒存檔！先登入，就會自動存好');return;}
  left=0;const p=autosave();if(p)p.then(r=>{if(doc.hidden)return;if(r==='ok')say(huge?'幫你存好了。還有一個太大沒存到，先記在這台裝置':away&&left?'幫你存好了。還有別的雪人沒存，回來按「存檔」選一個':'幫你存好了，大家都看得到');if(r==='bad')say('這個雪人自動存不起來，回來按「存檔」再試一次');if(r==='fail'&&deny!==S.who)say('還沒存到，雪人先記在這台裝置，等一下自動再存');});
  else{if(job)job.finally(()=>{tried='';clearTimeout(soon);soon=setTimeout(rescue,300);});else if(huge)say('這個雪人太大，還沒存到，先記在這台裝置。回來拿掉一些就能存');else if(left)say(away?'還有雪人沒存檔，回來按「存檔」選一個放主頁':'還沒選的先記在這台裝置，下次打開還在');}
 }
 // 按收起來：還有要他自己選的、或還沒登入，就先跳出存檔；關掉視窗才離開（不會不見，記在這台裝置）。
 function leave(){if(mode!=='build'||asking||!snow.any()||S.who&&(!S.known||deny===S.who))return rest();const r=S.who?choose(snow):null;if(r?r.more.length:snow.draft()){asking=true;show('save');return;}ready=r;try{rest();}finally{ready=null;}}
 // 堆到一半：一停手就記在這台裝置；還沒有雪人展示的人，停手 20 秒先幫他放上去，之後離開時再更新。
 const tidySoon=(ms=1500)=>{clearTimeout(calm);calm=setTimeout(tidy,ms);};
 function tidy(){if(mode!=='build'||!shown)return;if(snow.held())return tidySoon();draft();if(!S.who||S.me?.w||!snow.any())return;const wait=20000-(Date.now()-changed);if(wait>0)return tidySoon(wait+100);autosave()?.then(r=>{if(r==='ok'&&!told&&mode==='build'){told=true;say('先幫你存好了，可以繼續堆');}});}
 // 「再堆一個」會把雪地清空：還沒存的先放進「以前堆的」，不會不見。
 function stash(){if(!S.who||!snow.any())return;const a=album().list,kept=o=>a.find(x=>x.id===o.id)?.raw;for(const o of snow.works().filter(o=>unsaved(o)||!sameWork(kept(o),o.w)).reverse())shelve({as:newId(),raw:JSON.parse(JSON.stringify(o.w)),kg:o.kg});}

 // 教學每一種只跳一次；如果是拖著打開的，等手指放開再跳，不打斷。
 let halt=null;
 function learn(k){if(seen('card-'+k))return;see('card-'+k);$('learntitle').textContent=GUIDE[k].title;$('learned').textContent=GUIDE[k].go;halt=playGuide($('steps'),k,theme,reduce);try{$('learn').showModal();}catch{learned();}}
 const learned=()=>{halt?.();halt=null;if($('learn').open)$('learn').close();hint();};
 const lift=e=>{snow.up(e.pointerId);if(mode&&!seen('card-'+mode))setTimeout(()=>{if(mode)learn(mode);},650);};
 let bye=0;const hint=()=>{clearTimeout(bye);if(!mode)return;const x=mode==='fight'?TIPS.fight:TIPS[snow.tool()],s=Array.isArray(x)?x[stepNo]:x;$('hint').textContent=s||'';if(!Array.isArray(x)||stepNo===2)bye=setTimeout(()=>{$('hint').textContent='';},4600);};

 // ── 堆雪的工具
 const bar=()=>{$('tools').innerHTML=TOOLS.map(([k,n])=>'<button type="button" data-t="'+k+'" aria-pressed="'+(snow.tool()===k)+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[k]+'</svg>'+n+'</button>').join('');};
 const dots=on=>PAL.map((c,i)=>'<button type="button" class="dot" data-c="'+i+'" style="--c:'+c+'" aria-label="'+PALNAME[i]+'" aria-pressed="'+(i===on)+'"></button>').join(''),pens=on=>['細','中','粗'].map((n,i)=>'<button type="button" class="pen" data-s="'+i+'" style="--d:'+[7,13,21][i]+'px" aria-label="'+n+'" aria-pressed="'+(i===on)+'"></button>').join('');
 function options(){
  const k=snow.tool(),{color,size,mold}=snow.ink(),a=$('row1'),b=$('row2'),keep=b.dataset.k===k?b.scrollLeft:0;b.hidden=k!=='mold'&&k!=='dress';b.dataset.k=k;
  if(k==='hand')a.innerHTML='<button type="button" class="chip" data-do="auto">幫我堆一個</button><button type="button" class="chip" data-do="storm">下大雪</button>'+(S.me?.raw&&S.me.w?'<button type="button" class="chip" data-do="recall">叫回存好的</button>':'')+(looks(S.me)?'<button type="button" class="chip" data-do="was">看'+lookName(S.me)+'</button>':'')+'<button type="button" class="chip" data-do="clear">清空</button>';
  if(k==='pen')a.innerHTML=pens(size)+'<hr>'+dots(color);if(k==='erase')a.innerHTML=pens(size)+'<hr><button type="button" class="chip" data-do="clear">清空</button>';
  if(k==='mold'){a.innerHTML=pens(size)+'<hr>'+dots(color);b.innerHTML=SHAPES.map(([id,n])=>'<button type="button" class="part" data-m="'+id+'" aria-pressed="'+(id===mold)+'"><canvas width="80" height="80"></canvas>'+n+'</button>').join('');for(const x of b.children){const g=x.firstChild.getContext('2d');g.translate(40,68);drawShape(g,x.dataset.m,28,PAL[color],false);}}
  if(k==='dress'){const c=snow.hue();a.innerHTML=dots(c);b.innerHTML=PARTS.map(p=>'<button type="button" class="part" data-p="'+p.id+'"><canvas width="80" height="80"></canvas>'+p.name+'</button>').join('');for(const x of b.children)drawIcon(x.firstChild.getContext('2d'),x.dataset.p,80,PAL[c]);}
  b.scrollLeft=keep;deckTop();
 }
 // 看全身／回原本：雪人頂端超出畫面的時候亮起來。
 function camLabel(){const v=snow?.view(),b=$?.('cam')?.querySelector('[data-z=all]');if(!v||!b)return;const t=v.home?'看全身':'回原本';if(b.textContent!==t)b.textContent=t;b.classList.toggle('need',v.home&&v.cut);}
 function marks(){$?.('undo')?.setAttribute('aria-disabled',!snow?.canUndo());if(mode==='build'){changed=Date.now();tidySoon();roomSoon();}}
 // 12.31-SNOW.22d 這一個雪人還能放多少：停一下才算，全部在這台裝置上算；還很多就不出現。快滿、超過各提醒一次。
 let roomTimer=0,roomLv=0;const roomSoon=()=>{clearTimeout(roomTimer);roomTimer=setTimeout(roomNow,260);};
 function roomNow(){
  if(mode!=='build'||!shown)return;if(snow.held())return roomSoon();const o=roomOf(snow.room()),b=$('room'),lv=o?.lv||0;b.hidden=!o;if(!o){roomLv=0;return;}
  if(b.textContent!==o.text)b.textContent=o.text;b.dataset.lv=lv;if(lv>1&&lv>roomLv)say(lv>2?'這個雪人太大，存不下了。拿掉一些，或分成兩個':'這個雪人快放滿了');roomLv=lv>1?Math.max(roomLv,lv):0;
 }
 const any=a=>a[Math.floor(Math.random()*a.length)],slot=s=>any(PARTS.filter(x=>x.slot===s)).id;
 const random=()=>{const b=[{r:44+Math.random()*8,x:0},{r:32+Math.random()*7,x:Math.random()*16-8}];if(Math.random()<.7)b.push({r:23+Math.random()*7,x:Math.random()*16-8});const d={face:slot('face'),hat:slot('hat'),neck:slot('neck'),hand:any(['mic','stick','cane','branch'])};if(d.face!=='cat')d.nose='carrot';if(Math.random()<.2)d.eyes='shades';if(Math.random()<.6)d.body='buttons';return stack({b,d,c:1+Math.floor(Math.random()*9)});};

 // ── 打雪仗：手停下來才一起送出幾下（大顆的一次算好幾下，見 snow-fight.js 的 POWER）
 let waiting=0,sendTimer=0;
 function tally(){$('foe').textContent=foe.name+'堆的';$('cheer').innerHTML=likeHtml(foe);$('cheer').setAttribute('aria-pressed',!!foe.liked);$('cheer').setAttribute('aria-label',likeLabel(foe));$('tally').textContent=foe.mine?'你砸了 '+n0(foe.mine)+' 下・':'';$('rule').textContent=nextFall(foe);$('foewas').hidden=!looks(foe);}
 function struck(p=1){const n=need(foe.w),t=n?toward(foe)+p:0;foe.toward=n?t%n:0;foe.hits+=p;foe.mine=(foe.mine||0)+p;$('hint').textContent='';tally();plate();if(!S.kind){if(!loginHint){loginHint=true;say('登入後才會記下你砸了幾下');}return;}waiting+=p;clearTimeout(sendTimer);waiting>=40||n&&t>=n?flush():sendTimer=setTimeout(flush,2500);}
 function flush(){clearTimeout(sendTimer);if(!waiting||!foe)return;const n=Math.min(60,waiting),p=foe;waiting=0;p.out=(p.out||0)+n;call('snowHit',{id:p.id,times:n}).finally(()=>{p.out-=n;}).then(r=>{if(r.hits<(p.top||0))return;p.top=r.hits;const more=(foe===p?waiting:0)+p.out;p.hits=r.hits+more;p.mine=r.mine+more;
   // 掉了雪：幫忙堆的 5 下一顆、自己堆的雪球 500 下一塊（公斤也扣掉）、壓的形狀 10 下一個，畫面換成掉了之後的樣子。晚到的舊回答不用。
   if(r.lost_n!=null){p.lost_n=r.lost_n;p.lost_kg=r.lost_kg;}if(r.lost>0)p.was=true;
   if(r.gone){p.raw=null;p.w=null;p.gone=true;p.was=false;p.past=(p.past||0)+1;p.kg=Math.max(0,(p.kg||0)-(r.kg_lost||0));say(p.name+'的雪人被砸到不見了！');if(mode==='fight'&&foe===p){rest();return;}}
   else if(r.lost>0&&r.w){const w=cleanWork(r.w);if(w){p.raw=r.w;p.w=w;p.kg=Math.max(0,(p.kg||0)-(r.kg_lost||0));const m=r.molds||0,k=r.helps||0,b=r.lost-m-k;if(mode==='fight'&&foe===p)snow.refoe(w,k?'掉了 '+k+' 顆！':m?'掉了 '+m+' 個形狀！':'');if(b)say('砸掉'+(b>1?' '+b+' 塊':'一塊')+'雪了！'+p.name+'要自己補回來');}}
   {const n=need(p.w),t=Number.isFinite(r.toward)?r.toward+more:r.hits%500+more;p.toward=n?Math.min(t,n-1):0;}
   if(mode==='fight'&&foe===p){tally();if(r.lost>0)plate();}}).catch(e=>{const x=e?.message||'';if(mode==='fight')say(x||'剛剛那幾下沒記到');if(/不在了/.test(x)){if(mode==='fight'&&foe===p)rest();load(true);}});}
 async function nextFoe(){flush();let list=G.rows,i=list.findIndex(p=>p.id===foe.id);if(i<0){await fetchAll({focus:foe.id});list=G.rows;i=list.findIndex(p=>p.id===foe.id);}
  for(let k=0;k<2;k++){const next=list.slice(i+1).find(p=>p.w&&p.id!==S.me?.id);if(next)return fight(next);if(k)break;await fetchAll({page:G.page<G.pages?G.page+1:1});list=G.rows;i=-1;}say('目前只有這一個可以砸');}

 // ── 按讚：一個人對同一個作品按一次，再按一次收回；自己的不能按
 async function like(p,b){
  if(!p||p.busy)return;if(p.id===S.me?.id)return say('自己的不能按讚');if(needLogin('先登入才能按讚'))return;const on=!p.liked,was=p.likes;p.busy=true;p.liked=on;p.likes=Math.max(0,was+(on?1:-1));
  const paint=()=>{for(const q of new Set([b,p===subject()?$('like'):null,p===foe?$('cheer'):null]))if(q){q.innerHTML=likeHtml(p);q.setAttribute('aria-pressed',!!p.liked);q.setAttribute('aria-label',likeLabel(p));}};paint();
  if(on){tone(620,1200,140,.06);if(!reduce){const r=b.getBoundingClientRect(),into=b.closest('dialog')||root;for(let i=0;i<5;i++){const f=el('span','fly');f.innerHTML=HEART;f.style.cssText='left:'+(r.left+r.width/2-10)+'px;top:'+(r.top-6)+'px;--dx:'+((i-2)*17)+'px;animation-delay:'+i*45+'ms';into.append(f);setTimeout(()=>f.remove(),1300);}}}
  try{const r=await call('snowLike',{id:p.id,want:on});p.likes=r.likes;p.liked=r.liked;}catch(e){p.liked=!on;p.likes=was;say(e.message||'剛剛沒按到，再試一次');}p.busy=false;for(const q of [S.host,foe,...G.rows])if(q&&q!==p&&q.id===p.id){q.likes=p.likes;q.liked=p.liked;}paint();
 }

 // ── 大視窗：大家的雪／堆最多／最多讚／存檔／誰砸的
 let view='',focusOn=null,ask=0;const G={rows:[],page:1,pages:1,total:0},sheetOpen=()=>!!$?.('sheet')?.open,shut=()=>{view='';if(sheetOpen())$('sheet').close();};
 async function fetchAll(o){const r=await call('snowAll',o);Object.assign(G,{rows:(r.rows||[]).map(card).filter(p=>p.w||p.gone).map(p=>p.id===S.me?.id&&S.me.w?S.me:p.id===S.host?.id?Object.assign(S.host,p):p.id===foe?.id?Object.assign(foe,p):p),page:r.page,pages:r.pages,total:r.total});return G;}
 function show(v,arg){
  const tab=TABS.some(t=>t[0]===v);view=v;flush();$('sheet').classList.toggle('small',v==='save'||v==='hits'||v==='was');$('tabs').hidden=!tab;$('cap').hidden=tab;$('all').hidden=v!=='all';$('board').hidden=!['made','likes','top','hits','was'].includes(v);$('keep').hidden=v!=='save';$('foot').hidden=v==='save';$('turn').hidden=true;
  $('tabs').innerHTML=TABS.map(([k,n])=>'<button type="button" role="tab" data-v="'+k+'" aria-selected="'+(k===v)+'">'+n+'</button>').join('');$('sheet').setAttribute('aria-label',tab?TABS.find(t=>t[0]===v)[1]:v==='save'?'存檔':v==='was'?'以前的樣子':'誰砸的');if(!sheetOpen())$('sheet').showModal();
  if(v==='all')gallery(arg||{});if(v==='made'||v==='likes'||v==='top')board(1);if(v==='hits')blame(arg,1);if(v==='was')before(arg);if(v==='save')keep();
 }
 const badge=p=>{const b=el('b','who-is',p.name),t=p.me||p.id===S.me?.id?'我':p.kind==='streamer'?'主播':'';if(t)b.append(el('em','',t));return b;};
 // 頁碼可以直接打字跳過去（按 Enter 也可以）。
 function pager(page,pages,go){const p=$('turn');p.hidden=pages<2;p.replaceChildren();if(pages<2)return;const x=el('input');x.type='text';x.inputMode='numeric';x.value=page;x.setAttribute('aria-label','第幾頁');const jump=()=>go(Math.min(pages,Math.max(1,+x.value.replace(/\D/g,'')||1)));x.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();jump();}});const b=button('跳頁',jump);b.className='chip';p.append(el('span','','第'),x,el('span','','／'+pages+' 頁'),b);}
 const wait=text=>{const n=$('none');n.textContent=text;n.hidden=!text;};

 async function gallery({page=1,focus=null}={}){
  const no=++ask;$('row').replaceChildren();$('btns').replaceChildren();$('about').textContent='';paintFar();wait('讀取中…');
  try{await fetchAll(focus?{focus}:{page});}catch(e){if(no===ask&&view==='all')wait(e.message||'讀不到，再試一次');return;}
  if(no!==ask||view!=='all')return;wait(G.rows.length?'':'還沒有人堆，當第一個吧！');if(!G.rows.length){$('btns').replaceChildren(button('我來堆第一個',()=>open('build',true),true));return;}
  const pick=Math.max(0,focus?G.rows.findIndex(p=>p.id===focus):0);pager(G.page,G.pages,n=>gallery({page:n}));tell(G.rows[pick],null,true);rowOf(pick);
 }
 function paintFar(){const box=$('all').getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1),far=$('far');if(!box.width||!box.height)return box;far.width=box.width*d;far.height=Math.round(box.height)*d;far.getContext('2d').drawImage(scenery(Math.round(box.width),Math.round(box.height),d,colors),0,0);return box;}
 function rowOf(pick){
  const list=G.rows,row=$('row'),box=paintFar(),h=Math.round(box.height),d=Math.min(2,window.devicePixelRatio||1),deep=Math.max(84,Math.round(h*.22)),low=h<330;if(!h)return;
  // 頭上要放得下：看生前的樣貌、留言、名字、被砸光了；畫面很矮（手機橫放）就排成一排。
  const tall=q=>Math.max(44,Math.min(230,h-deep-(low&&looks(q)?56:104+(looks(q)?44:0)+(q.w?0:30))));
  const pen=doc.createElement('canvas').getContext('2d');pen.font='700 14.5px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
  const size=list.map(q=>{const k=Math.min(q.w?1.35:1,fitWork(q.w,250,tall(q))),b=q.w?workBox(q.w):GHOST;const say=pen.measureText(q.words||'').width+42,tag=pen.measureText(q.name).width+84;return {k,b,w:Math.max(132,Math.round(low&&looks(q)?say+tag+(q.w?140:230):Math.max(say,tag)),Math.round(b.w*k+22))};}),sum=size.reduce((s,q)=>s+q.w,0),side=Math.max(46,Math.ceil((box.width-sum)/2));let x0=0;const mid=[];
  row.replaceChildren(...[null,...list,null].map((q,i)=>{const s=size[i-1],w=q?s.w:side,e=el('div','one');e.style.setProperty('--w',w+'px');const c=el('canvas');c.width=w*d;c.height=h*d;const g=c.getContext('2d');g.scale(d,d);const y=stripGround(g,x0,w,h,colors,deep)(w/2)+4;mid.push(x0+w/2);x0+=w;e.append(c);if(!q)return e;
   const m=el('canvas','man'),mw=Math.ceil(s.b.w*s.k+70);e.style.setProperty('--m',mw+'px');m.width=mw*d;m.height=h*d;const z=m.getContext('2d');z.scale(d,d);q.w?drawWork(z,q.w,{x:mw/2,y,k:s.k,t:9+i,dark:colors.dark,D:d}):drawGhost(z,{x:mw/2,y,k:s.k,dark:colors.dark});
   // 腳邊補一點雪，看起來站在雪裡。
   z.beginPath();z.ellipse(mw/2,y+3,s.b.w*s.k*.46,7,0,0,Math.PI*2);z.fillStyle='#fbfdff';z.fill();
   const over=el('div','over'+(low&&looks(q)?' flat':'')),tag=el('span','tag',q.name),t=q.id===S.me?.id?'我':q.kind==='streamer'?'主播':'';if(t)tag.append(el('i','',t));if(looks(q)){const o=button('看'+lookName(q),()=>show('was',q));o.className='past';over.append(o);}if(q.words)over.append(el('span','say',q.words));over.append(tag);if(!q.w)over.append(el('small','drop','被砸光了'));over.style.bottom=h-y+s.b.h*s.k+7+'px';
   const hold=button('',()=>tell(q,e));hold.className='hold';hold.setAttribute('aria-label',q.name+(q.w?'堆的雪':'的雪人，被砸光了'));if(!q.w){e.append(m,over,hold);return e;}const l=button('',()=>like(q,l));l.className='tag like';l.innerHTML=likeHtml(q);l.setAttribute('aria-pressed',!!q.liked);l.setAttribute('aria-label',likeLabel(q)+'，按一下給讚');e.append(m,over,hold,l);return e;}));
  row.scrollLeft=mid[pick+1]-box.width/2;
 }
 function tell(p,e,quiet){
  focusOn=p;$('about').replaceChildren(badge(p),el('small','','堆過 '+n0(built(p))+' 個，共 '+n0(p.kg)+' 公斤；被砸 '+n0(p.hits)+' 下'+(p.past?'，被砸光 '+n0(p.past)+' 次':'')));
  const mine=p.id===S.me?.id,list=!p.w?[...(mine?[button('重新堆一個',()=>open('build'),true)]:[]),button(mine?'誰砸我':'誰砸的',()=>show('hits',p))]:mine?[button('再堆一個',()=>open('build',true),true),button('誰砸我',()=>show('hits',p))]:[button('砸雪球',()=>fight(p),true),button('誰砸的',()=>show('hits',p))];
  if(!mine&&p.slug&&!(S.place==='home'&&p.id===S.host?.id))list.push(button('去主頁',()=>context().visit?.(p.slug)));if(S.boss&&!mine){const b=button('拿掉',async()=>{if(!b.dataset.sure){b.dataset.sure='1';b.textContent='確定拿掉？';return;}b.disabled=true;try{await call('snowTakeDown',{id:p.id});say('拿掉了，他可以再存新的');gallery({page:G.page});}catch(x){b.disabled=false;say(x.message);}});list.push(b);}
  $('btns').replaceChildren(...list);if(!quiet&&e){e.classList.remove('hop');void e.offsetWidth;e.classList.add('hop');tone(420,700,120,.05);}
 }
 const line=(place,p,small,end)=>{const r=el(end.nodeType===1&&end.tagName==='STRONG'?'button':'div','rk'+(p.me?' me':'')),no=el('i','no'+(place<4?' n'+place:''),place),mid=el('span');if(r.tagName==='BUTTON')r.type='button';mid.append(badge(p),el('small','',small));r.append(no,mid,end);return r;};
 // 攻擊最多：把誰砸到不見（算砸最後一下的人），最近的在前，最多寫三個名字。
 const killed=list=>{const g=Array.isArray(list)?list:[];return g.length?'把'+g.slice(0,3).map(q=>q.name+(q.n>1?'（'+n0(q.n)+' 次）':'')).join('、')+(g.length>3?'等 '+n0(g.length)+' 人':'')+'砸到不見':'還沒把誰砸到不見';};
 const RULE={made:'堆一個 100 分，再加重量，1 公斤 1 分。只算自己堆的雪球，壓的形狀和畫的雪不算。',likes:'每個人對一個作品可以按一個讚，換新的可以再按。',top:'一共砸了別人幾下，越大顆算越多下。「砸到不見」算砸最後一下的人。'},UNIT={made:' 分',likes:' 讚',top:' 下'};
 async function board(page){
  const kind=view,no=++ask,b=$('board'),likes=kind==='likes',top=kind==='top';b.replaceChildren(el('p','rule','讀取中…'));$('about').textContent='';$('btns').replaceChildren();let r;
  // 攻擊最多走同一支：第 50001 頁起就是它的第 1 頁起（資料庫 papa_snow_rank）。
  try{r=await call('snowRank',top?{board:'made',page:50000+page}:{board:kind,page});}catch(e){if(no===ask)b.replaceChildren(el('p','rule',e.message||'讀不到，再試一次'));return;}if(no!==ask||view!==kind)return;
  const small=p=>top?killed(p.gone):likes?p.words||'':'堆了 '+n0(p.made)+' 個，共 '+n0(p.kg)+' 公斤'+(p.gone?'，現在被砸光了':'');
  b.replaceChildren(el('p','rule',RULE[kind]),...r.rows.map(p=>{const x=line(p.place,p,small(p),el('strong','',n0(p.score)+UNIT[kind]));x.addEventListener('click',()=>p.show?show('all',{focus:Number(p.id)}):lost(p));return x;}));if(!r.rows.length)b.append(el('p','rule',likes?'還沒有人收到讚。':top?'還沒有人砸過別人。':'還沒有人上榜，當第一個吧！'));b.scrollTop=0;pager(r.page,r.pages,board);
  const m=r.mine,a=$('about');if(!m)a.textContent=likes?S.me?'你還沒收到讚。':'堆一個放上去，就能收讚。':top?'你還沒砸過別人，去砸一個就會上榜。':'你還沒上榜，堆一個存起來就會上榜。';else a.replaceChildren(el('b','','你是第 '+n0(m.place)+' 名'),el('small','',m.above?'再 '+n0(m.above.score-m.score+1)+(likes?' 個讚':UNIT[kind])+'就超過'+m.above.name:'現在最高的就是你'));
 }
 // 下面平常只有一句；規則和扣了幾公斤收在「看詳情」裡，一行一件事，按了才展開。
 // 一句話＋「看詳情」：按了在原地展開，再按收起來。誰砸的、存檔都用這個。
 function fold(a,t){
  const box=el('span','toll'),more=el('span','more'),b=button('看詳情',()=>{const on=more.hidden;more.hidden=!on;b.textContent=on?'收起來':'看詳情';b.setAttribute('aria-expanded',on);});b.className='chip';b.setAttribute('aria-expanded','false');more.hidden=true;
  box.append(el('span','',t.say.replace(/(\d) /g,'$1\u00a0')),...(t.more.length?[b]:[]));more.append(...t.more.map(x=>el('span','',x)));a.replaceChildren(...(t.say?[box,more]:[]));
 }
 function toll(p){
  if(!p.hits)$('about').textContent='';else fold($('about'),tollOf(p,hollow(p)));
 }
 async function blame(p,page){
  const no=++ask,b=$('board'),own=p.id===S.me?.id;$('cap').textContent=own?'誰砸我':'誰砸了'+p.name;b.replaceChildren(el('p','rule','讀取中…'));$('about').textContent='';$('btns').replaceChildren();let r;
  try{r=await call('snowHitters',{id:p.id,page});}catch(e){if(no===ask)b.replaceChildren(el('p','rule',e.message||'讀不到，再試一次'));return;}if(no!==ask||view!=='hits')return;p.hits=r.hits;
  b.replaceChildren(...r.rows.map(q=>{const h=q.me||!q.show?el('span'):button(own?'砸回去':'砸他',()=>chase(Number(q.id)));if(!q.me&&q.show)h.className='hit';return line(q.place,q,'砸了 '+n0(q.n)+' 下',h);}));if(!r.rows.length)b.append(el('p','rule',own?'還沒有人砸你。':'還沒有人砸過，要當第一個嗎？'));b.scrollTop=0;pager(r.page,r.pages,n=>blame(p,n));
  toll(p);$('btns').replaceChildren(...(looks(p)?[button(lookName(p),()=>show('was',p))]:[]),...(own||hollow(p)?[]:[button('我也要砸',()=>fight(p.w?p:S.host),true)]));
 }
 // 生前的樣貌，跟現在的排在一起看（同一個比例）。兇手＝砸最後一下的人，跟「攻擊最多」同一個算法；沒記到的寫查不到。
 // 每被砸光一次、每自己換掉一個就留一個樣子，下面照時間一行一個：幾點堆好、幾點被誰砸光（不寫第幾版），按了看那時候的樣子。自己換掉的不算被砸光、沒有兇手。
 // 內容按了才跟伺服器拿，一次一個。只能看，不能拿來補。
 const peek=(p,v=0)=>call('snowHitters',{id:Number(p.id),page:v?90000+v:100000});
 async function lost(p){try{const r=await peek(p);r.was||r.list?.length?show('was',{...p,id:Number(p.id),got:r}):say('他現在沒有放雪人');}catch(e){say(e.message||'讀不到，再試一次');}}
 async function before(p){
  const no=++ask,b=$('board'),own=p.id===S.me?.id,q=G.rows.find(x=>x.id===p.id)||[S.host,S.me,foe].find(x=>x?.id===p.id)||p,live=()=>no===ask&&view==='was';$('cap').textContent=own?'我的雪人':p.name+'的雪人';b.replaceChildren(el('p','rule','讀取中…'));$('about').textContent='';$('btns').replaceChildren();let r=p.got;
  try{r||=await peek(p);}catch(e){if(live())b.replaceChildren(el('p','rule',e.message||'讀不到，再試一次'));return;}if(!live())return;
  const list=Array.isArray(r.list)?r.list:[],cur=r.was&&cleanWork(r.was),now=r.w&&cleanWork(r.w),gone=!now&&!!list.length;if(!cur&&!list.length){b.replaceChildren(el('p','rule','他已經補好了，現在就是完整的樣子。'));return;}
  // got：看過的就不用再拿一次。0＝現在這一個被砸之前。
  const got=new Map(),raw=new Map(),keep=(v,l)=>{got.set(v,l?cleanWork(l):null);raw.set(v,l||{});};keep(0,r.was);const old=l=>l?.w&&(l.now?{...l.w,hurt:true}:l.w);if(r.look)keep(Number(r.look.v),old(r.look));
  // late：第一次掉雪沒趕上留；about：沒有存到、照怕怕記得的大概還原的，要寫清楚。
  const d=Math.min(2,window.devicePixelRatio||1),w=Math.max(120,Math.min(250,Math.floor((b.clientWidth-40)/2))),h=Math.round(w*1.2),duo=el('div','duo'),lives=el('div','lives'),fit=o=>fitWork(o,w-16,h-34);
  const killer=x=>'兇手：'+(x?.by||'查不到'),fell=list.filter(x=>!x.swap);
  const pic=(o,k,title,note,ghost,about)=>{const f=el('figure'),c=el('canvas');c.width=w*d;c.height=h*d;c.style.cssText='width:'+w+'px;height:'+h+'px';const g=c.getContext('2d');g.scale(d,d);g.drawImage(scenery(290,348,1,colors),0,0,w,h);const y=stripGround(g,title==='現在'?w:0,w,h,colors,22)(w/2);if(o||ghost){g.save();g.beginPath();g.rect(0,0,w,y+3);g.clip();o?drawWork(g,o,{x:w/2,y:y+3,k,dark:colors.dark,D:d}):drawGhost(g,{x:w/2,y:y+2,k:Math.min(.8,fit(null)),dark:colors.dark});g.restore();}const t=el('figcaption');t.append(el('b','',title),note);f.append(c,t);if(ghost)f.append(el('strong','killer',killer(fell.at(-1))));if(about)f.append(el('strong','killer soft','大概長這樣'));return f;};
  const count=o=>[balls(o)?n0(kgOf(o))+' 公斤':'',molds(o)?n0(molds(o))+' 個壓的形狀':''].filter(Boolean).join('、')||'只有畫的雪';
  const draw=v=>{
   const o=got.get(v),x=list.find(q=>Number(q.v)===v),{late,about,hurt}=raw.get(v)||{},k=Math.min(1,...[o,now].filter(Boolean).map(fit),...(about&&o?[fitWork(o,w-16,h-60)]:[]));
   duo.replaceChildren(pic(o,k,x?.swap?'換掉的雪人':'生前的樣貌',o?about?'憑印象還原':count(o):'沒有留下樣子',false,about),pic(now,k,'現在',now?count(now):'整個不見了',gone));for(const c of lives.querySelectorAll('button'))c.setAttribute('aria-pressed',+c.dataset.v===v);
   $('about').textContent=(x?.words?'留言「'+x.words+'」。':'')+(hurt?'換掉的時候已經被砸掉一些雪，這是掉雪前的樣子。':'')+(x&&!o?'那時候還沒有開始留樣子，看不到了。':about?'當時沒有存到，這是憑印象還原的，跟原本會有一點不一樣。':late?'12 月 29 日以前就掉的雪沒有留下樣子，這裡看不到。':'')+(x?'':own?'照著它補雪吧，要自己一顆一顆堆回來。':'只能看，要變回來得'+p.name+'自己補。');
  };
  let want=-1;const pick=async v=>{want=v;if(!got.has(v)){try{const l=(await peek(p,v)).look;keep(v,old(l));}catch(e){if(live())say(e.message||'讀不到，再試一次');return;}if(!live()||want!==v)return;}draw(v);duo.scrollIntoView({block:'nearest'});};
  const all=[...list.map(x=>({...x,v:Number(x.v)})),...(now?[{v:0,built:r.built||q.at}]:[])],many=all.filter(x=>x.v||cur).length>1;
  lives.append(...all.map((x,i)=>{const [from,end]=lifeOf(x,all[i-1]),c=many&&(x.v||cur)?button('',()=>pick(x.v)):el('p');c.className='life';c.dataset.v=x.v;c.append(el('span','',from),el('b','','→ '+end));return c;}));
  b.replaceChildren(el('p','rule','堆過 '+n0(built({made:r.made,past:list.length,w:now}))+' 個雪人，被砸光 '+n0(fell.length)+' 次'+(fell.length<list.length?'，自己換掉 '+n0(list.length-fell.length)+' 個':'')+'。'),duo,...(many?[el('p','rule','點一個，看它的樣子：')]:[]),lives);b.scrollTop=0;draw(cur?0:Number(list.at(-1).v));
  $('btns').replaceChildren(...(own?[button(gone?'重新堆一個':cur?'去補雪':'去堆雪',()=>open('build'),true)]:[...(q.w?[button('砸雪球',()=>fight(q),true)]:[button('誰砸的',()=>show('hits',q))]),button('看大家的雪',()=>show('all',{focus:Number(p.id)}))]));
 }
 async function chase(id){try{const p=G.rows.find(q=>q.id===id)||(await fetchAll({focus:id})).rows.find(q=>q.id===id);p?.w?fight(p):say(p?'他的雪人被砸光了，還沒重新堆':'他現在沒有放雪人');}catch(e){say(e.message);}}

 // ── 存檔：堆了好幾個就選一個放主頁，可以留一句話。以前堆的記在這台裝置，最多 12 個。
 let picks=[],picked=0,now=[],saveId='',typing=false,headline='';
 function album(){const a=get('album:'+(S.who||'guest'))||{list:[]};a.list=(Array.isArray(a.list)?a.list:[]).filter(x=>x?.raw&&cleanWork(x.raw));a.list=twelve(a.list);a.show='';if(S.me?.raw&&S.me.w){const k=JSON.stringify(S.me.raw.p),hit=a.list.find(x=>JSON.stringify(x.raw.p)===k);if(hit)a.show=hit.id;else{a.show='now';a.list=[{id:'now',raw:S.me.raw,kg:kgOf(S.me.w)},...a.list.filter(x=>x.id!=='now')];a.list=twelve(a.list);}}return a;}
 const uuid=()=>window.crypto?.randomUUID?.()||'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^window.crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));
 const big=o=>tooBig(o.raw);
 // 雪人被砸過以後，這台裝置上舊的（雪地上、草稿、存好的清單）都換成伺服器上現在的樣子，舊畫面不能把雪蓋回去。
 const balls=w=>(w?.p||[]).reduce((n,p)=>n+(p.t==='b'?Math.PI*p.r*p.r/100:0),0);
 function mend(f=snow){if(!S.who||!f)return false;const s=get('mine:'+S.who)||{},dead=Array.isArray(s.dead)?s.dead:[];let did=false;
  for(const id of dead)if(f.swap(id,null))did=true;
  if(S.me?.raw&&S.me.w){const id=album().show;if(id&&(f.mass(id)>balls(S.me.w)+2||f.molds(id)>molds(S.me.w))&&f.swap(id,S.me.raw))did=true;}
  if(did&&f===snow)say(S.me?.w?'妳的雪人被砸掉一些雪，雪地上換成現在的樣子了，要變大得自己再堆':'妳的雪人被砸到不見了，可以重新堆一個');return did;}
 function track(){const c=S.me;if(!S.who||!c)return;const k='mine:'+S.who,s=get(k)||{},key=c.raw?JSON.stringify(c.raw.p):'',n=Number(c.lost_n)||0,dead=(Array.isArray(s.dead)?s.dead:[]).slice(-12),down=(Array.isArray(s.down)?s.down:[]).slice(-12);
  // 被總裁拿掉的（沒有掉雪、直接不見）：不自動再放上去，他自己存才算。
  if(s.key&&!key&&n<=(Number(s.n)||0)&&s.id&&!down.includes(s.id))down.push(s.id);
  if(s.key!=null&&s.key!==key&&n>(Number(s.n)||0)&&s.id){const a=get('album:'+S.who)||{list:[]},list=(Array.isArray(a.list)?a.list:[]).filter(x=>x?.id);const i=list.findIndex(x=>x.id===s.id);
   if(c.raw&&c.w){if(i>=0)list[i]={id:s.id,raw:c.raw,kg:kgOf(c.w)};}else{if(i>=0)list.splice(i,1);if(!dead.includes(s.id))dead.push(s.id);}put('album:'+S.who,{list});}
  put(k,{key,id:c.raw?album().show:'',n,dead,down});mend();}
 const LABEL=(o,at)=>big(o)?'太大存不下':o.now?.isNew?'剛堆的':o.now?.id==='auto'?'幫你堆的':o.now?.fresh||o.now?.help?'改過的':o.id===at?'現在放的':o.now?'存過的':'以前堆的';
 function keep(){
  now=snow.works();const a=album(),mine=new Map(a.list.filter(x=>x.auto).map(x=>[x.id,x.auto]));for(const o of now)if(mine.get(o.id)===1)o.isNew=false;const got=new Set(now.map(o=>o.id));saveId=uuid();picks=[...now.map((o,i)=>({id:o.isNew&&!mine.has(o.id)||!o.id||o.id==='auto'?Date.now().toString(36)+i:o.id,raw:JSON.parse(JSON.stringify(o.w)),kg:o.kg,now:o})),...a.list.filter(x=>!got.has(x.id))].map(o=>({...o,w:cleanWork(o.raw,FIELD)})).filter(o=>o.w).map(o=>({...o,kg:kgOf(o.w)}));picked=0;
  $('cap').textContent=asking?'離開前先存檔':'存檔';headline=!S.kind?'還沒登入，雪人還沒存':picks.length>1?(asking?'還有雪人沒存，選一個放在主頁':'選一個放在主頁'):'這個會放在主頁';$('msg').value=S.me?.words||'';count();
  $('picks').replaceChildren(...picks.map((o,i)=>{const b=el('button');b.type='button';b.setAttribute('role','radio');const c=el('canvas'),d=Math.min(2,window.devicePixelRatio||1);c.width=116*d;c.height=124*d;const g=c.getContext('2d');g.scale(d,d);g.drawImage(scenery(290,310,1,colors),0,0,116,124);const y=stripGround(g,i*50,116,124,colors,18)(58);g.save();g.beginPath();g.rect(0,0,116,y+3);g.clip();drawWork(g,o.w,{x:58,y:y+3,k:Math.min(1,fitWork(o.w,102,96)),dark:colors.dark,D:d});g.restore();b.append(c,el('b','',n0(o.kg)+' 公斤'),LABEL(o,a.show));b.addEventListener('click',()=>{picked=i;mark();});return b;}));mark();
  const g=snowGain(now);fold($('sum'),saveNote({member:!!S.kind,asking:!!asking,made:g.made,kg:g.kg,molds:now.some(o=>o.size>o.kg+1),auto:now.some(o=>o.id==='auto'),help:now.some(o=>helped(o.ps?{p:o.ps}:null))}));mark();
 }
 // 選的這個太大：說超過多少、怎麼辦，按鈕改成回去拿掉一些。
 const mark=()=>{[...$('picks').children].forEach((b,i)=>b.setAttribute('aria-checked',i===picked));const o=picks[picked],t=o?overOf(o.raw):'';$('over').hidden=!t;$('over').textContent=t&&t+(o.now?'先記在這台，不會不見。':'');$('sum').hidden=!!t||!$('sum').textContent;$('which').textContent=t?'這個太大，存不下':headline;$('keepgo').textContent=t?'回去拿掉一些':S.kind?'存好，放到我的主頁':'登入並存檔';},count=()=>{$('len').textContent=[...$('msg').value].length+'／10';},trim=()=>{if(!typing&&[...$('msg').value].length>LIMIT.words)$('msg').value=[...$('msg').value].slice(0,LIMIT.words).join('');count();};
 // 選的不是現在放的那一個＝換了。這台裝置認不出現在放的是哪一個時（在別台存的），樣子差很多才算。
 const swapped=(o,a)=>!!S.me?.w&&o.id!==a.show&&(a.show!=='now'||!alike(S.me.raw,o.raw));
 function back(o){asking=false;shut();if(mode!=='build')open('build');if(!o.now&&!snow.has(o.id)&&!snow.recall(o.raw,o.id))return say('雪地放不下了，先存好或清掉別的');snow.tool('erase');bar();options();hint();if(snow.view().home)snow.whole();camLabel();roomSoon();}
 async function submit(e){
  e.preventDefault();const o=picks[picked],b=$('keepgo');if(!o||b.disabled)return;if(big(o))return back(o);if(!S.kind)put('words',short($('msg').value)||null);if(needLogin('先登入，才存得起來'))return;b.disabled=true;if(job)await job.catch(()=>{});const g=snowGain(now),a=album();
  try{const r=await call('snowSave',{saveId,work:parcel(o,swapped(o,a)),words:short($('msg').value),made:g.made,kg:g.kg});S.me=card(r);S.known=true;saves++;put('send:'+S.who,null);asking=false;if(r.stale){track();mend();shut();return say('被砸過的雪人不能用以前的樣子存回去，雪地上已經換成現在的樣子，要變大得自己再堆');}const fresh=picks.filter(q=>q.now),got=new Set(fresh.map(q=>q.id));
   put('album:'+S.who,{list:twelve([...fresh.map(q=>({id:q.id,raw:q.raw,kg:q.kg})),...a.list.filter(q=>!got.has(q.id))])});snow.counted(now.map(q=>({...q,id:picks.find(p=>p.now===q)?.id||q.id})));track();
   rest();show('all',{focus:S.me.id});say('存好了，大家都看得到');}catch(x){say(x.message||'沒有存成功，再試一次');}finally{b.disabled=false;}
 }

 // ── 按鈕和手指
 function wire(sh){
  {// 收著的時候：左右拖＝開始玩；上下滑＝照樣捲頁面；點一下＝打開。
   let s=null;const b=$('band'),begin=()=>{const p=S.mine?null:S.host;p?.w?fight(p):open('build');};b.addEventListener('pointerdown',e=>{if(e.button>0||mode)return;s={x:e.clientX,y:e.clientY,id:e.pointerId,go:false};});
   b.addEventListener('pointermove',e=>{if(!s||s.id!==e.pointerId)return;if(!s.go&&Math.abs(e.clientX-s.x)>7&&Math.abs(e.clientX-s.x)>Math.abs(e.clientY-s.y)){s.go=true;dragging=true;snow.tool('hand');begin();dragging=false;try{$('snow').setPointerCapture(e.pointerId);}catch{}const r=$('stage').getBoundingClientRect();snow.down(s.x-r.left,Math.max(s.y-r.top,r.height-snow.height(s.x-r.left)-14),e.pointerId);}if(s.go)snow.move(...spot(e),e.pointerId);});
   const end=e=>{if(!s||s.id!==e.pointerId)return;const q=s;s=null;if(q.go)lift(e);else if(e.type==='pointerup')begin();};b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);$('body').addEventListener('click',()=>{const p=S.mine?null:S.host;hollow(p)?show(looks(p)?'was':'hits',p):begin();});}
  {const c=$('snow');c.addEventListener('pointerdown',e=>{if(e.button>0||!mode)return;try{c.setPointerCapture(e.pointerId);}catch{}snow.down(...spot(e),e.pointerId);e.preventDefault();});c.addEventListener('pointermove',e=>{const l=e.getCoalescedEvents?.()||[];for(const q of l.length?l:[e])snow.move(...spot(q),e.pointerId);});for(const n of ['pointerup','pointercancel'])c.addEventListener(n,lift);}
  $('tools').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;snow.tool(b.dataset.t);bar();options();hint();});
  // 配件和形狀可以直接從清單拖出來放；順著清單滑還是在翻清單。
  let pull=null,skip=0;$('row2').addEventListener('pointerdown',e=>{const b=e.target.closest('.part');if(b&&!(e.button>0))pull={id:e.pointerId,x:e.clientX,y:e.clientY,b,go:false};});
  window.addEventListener('pointermove',e=>{if(!pull||pull.id!==e.pointerId)return;if(!pull.go){let a=e.clientY-pull.y,b=e.clientX-pull.x;if(SIDE.matches)[a,b]=[b,a];if(a<9||a<Math.abs(b)*.7)return;pull.go=true;snow.bring(pull.b.dataset.p?{part:pull.b.dataset.p}:{mold:pull.b.dataset.m},...spot(e),e.pointerId);if(pull.b.dataset.m)options();}snow.move(...spot(e),e.pointerId);});
  for(const n of ['pointerup','pointercancel'])window.addEventListener(n,e=>{if(!pull||pull.id!==e.pointerId)return;if(pull.go){snow.up(e.pointerId);skip=Date.now();}pull=null;});
  $('row2').addEventListener('wheel',e=>{if(!e.deltaX&&e.deltaY){$('row2').scrollLeft+=e.deltaY;e.preventDefault();}},{passive:false});
  $('deck').addEventListener('click',e=>{const b=e.target.closest('.opts button');if(!b||Date.now()-skip<350)return;const d=b.dataset;
   if(d.do==='auto'){snow.auto(random());stepNo=2;hint();}if(d.do==='storm'){snow.blizzard();say('下大雪了');}if(d.do==='clear'){const any=snow.any();snow.clear();stepNo=0;hint();if(any)say('清空了，按「上一步」可以拿回來');}
   if(d.do==='recall'){const a=album();if(!S.me?.raw)say('還沒有存好的雪人');else if(snow.has(a.show))say('它已經在雪地上了，按「看全身」找找看');else if(snow.recall(S.me.raw,a.show)){stepNo=2;hint();say('叫回來了，可以接著疊');}}if(d.do==='was'&&S.me)show('was',S.me);
   if(d.s!==undefined){snow.ink(undefined,+d.s);options();}if(d.m){snow.ink(undefined,undefined,d.m);options();}if(d.c!==undefined){snow.tool()==='dress'?snow.hue(+d.c):snow.ink(+d.c);options();}if(d.p)snow.dress(d.p);});
  $('undo').addEventListener('click',()=>{if(!snow.undo())say('沒有可以退回的了');});$('save').addEventListener('click',async()=>{if(!snow.any())return say('還沒堆東西，先玩一下');if(job){say('正在自動存檔，等一下下');await job.catch(()=>{});}if(mode==='build')show('save');});
  $('like').addEventListener('click',()=>like(standing(),$('like')));$('cheer').addEventListener('click',()=>like(foe,$('cheer')));$('hits').addEventListener('click',()=>{const p=standing();if(p)show('hits',p);});$('was').addEventListener('click',()=>{const p=standing();if(p)show('was',p);});
  $('keep').addEventListener('submit',submit);$('msg').addEventListener('compositionstart',()=>{typing=true;});$('msg').addEventListener('compositionend',()=>{typing=false;trim();});$('msg').addEventListener('input',trim);
  $('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)show(b.dataset.v);});
  sh.addEventListener('click',e=>{const k=e.target.closest?.('[data-go]')?.dataset.go;if(k==='rest')leave();if(k==='shut')shut();if(k==='all')show('all',mode==='fight'?{focus:foe.id}:{});if(k==='hits')show('hits',foe);if(k==='was')show('was',foe);if(k==='build')open('build');if(k==='next')nextFoe().catch(x=>say(x.message));});
  const spk='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z"/><path d="',ears=()=>{for(const b of sh.querySelectorAll('[data-sound]')){b.innerHTML=spk+(sfx?'M16 8.500a5 5 0 0 1 0 7M18.500 6a8.500 8.500 0 0 1 0 12':'M16 9l5 6M21 9l-5 6')+'"/></svg>';b.setAttribute('aria-pressed',sfx);b.setAttribute('aria-label',sfx?'關掉聲音':'打開聲音');}};
  for(const b of sh.querySelectorAll('[data-sound]'))b.addEventListener('click',()=>{sfx=!sfx;put('sound',sfx?null:'off');if(sfx)wakeUp();ears();sound('pop');});ears();
  $('cam').addEventListener('click',e=>{const z=e.target.closest('button')?.dataset.z;if(z==='in')snow.zoom(1.35);if(z==='out')snow.zoom(1/1.35);if(z==='all'&&!snow.whole())say('還沒堆東西');camLabel();});
  $('sheet').addEventListener('click',e=>{if(e.target===$('sheet')){const r=$('sheet').getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)shut();}});$('sheet').addEventListener('close',()=>{view='';if(asking){asking=false;if(mode==='build')rest();}if(!mode&&shown){showStand();clearTimeout(soon);soon=setTimeout(rescue,600);}});
  $('learned').addEventListener('click',learned);$('learn').addEventListener('close',()=>{halt?.();halt=null;});$('learn').addEventListener('click',e=>{if(e.target===$('learn')&&e.detail){const r=$('learn').getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)learned();}});
  const slide=n=>$('row').scrollBy({left:n*270,behavior:reduce?'auto':'smooth'});$('left').addEventListener('click',()=>slide(-1));$('right').addEventListener('click',()=>slide(1));$('sheet').addEventListener('keydown',e=>{if(view==='all'&&/^Arrow(Left|Right)$/.test(e.key)&&e.target.tagName!=='INPUT'){e.preventDefault();slide(e.key==='ArrowLeft'?-1:1);}});
  doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&mode&&!sheetOpen()&&!$('learn').open&&!doc.querySelector('dialog[open]'))leave();});
  window.addEventListener('scroll',low,{passive:true});let rs=0;window.addEventListener('resize',()=>{clearTimeout(rs);rs=setTimeout(()=>{if(!shown)return;if(mode){paintSky();deckTop();}if(view==='all'&&G.rows.length)rowOf(Math.max(0,G.rows.indexOf(focusOn)));place(true);},140);});
  // 切走 App、鎖屏、關掉分頁：先記在這台裝置，再直接送出去存（送到一半被關掉，下次打開會對帳）。
  const away=()=>{if(shown&&mode==='build'){draft();autosave();}};doc.addEventListener('visibilitychange',()=>{if(!shown)return;if(doc.hidden){flush();away();}else if(S.who&&!job){if(get('send:'+S.who))load(true);else if(!mode)rescue();}});window.addEventListener('pagehide',away);
  // 電腦上關分頁：沒辦法自動存的（沒登入、還要他自己選）才擋一下。放著沒動超過 55 秒就不擋，自動換新版不受影響。
  window.addEventListener('beforeunload',e=>{if(!shown||mode!=='build'||doc.hidden||Date.now()-changed>55000||sheetOpen()||deny&&deny===S.who||doc.querySelector('dialog[open]')||!snow.any())return;if(S.who?S.known&&choose(snow).more.length:snow.draft()){e.preventDefault();e.returnValue='';}});
 }
 // 12.28-SNOW.9 點「雪人被砸掉」的通知進來：先拿伺服器上最新的樣子，再打開堆雪，整個雪人都看得到，馬上可以補。
 async function repair(){
  const until=Date.now()+15000,nap=()=>new Promise(r=>setTimeout(r,150)),ready=()=>shown&&S.who&&!S.loading;
  while(!ready()&&Date.now()<until)await nap();if(!shown||!S.who)return false;
  await load(true);if(!shown||!S.who)return false;
  if(mode!=='build'){if(mode)stop(false);open('build');}else{shut();mend();}
  await nap();if(mode==='build'&&snow.any()&&snow.view().home)snow.whole();camLabel();return true;
 }
 // 畫面開著時收到這種通知：把站著的、正在堆的都換成現在的樣子；手上正拿著東西就等他放下。
 let later=0;function renew(){clearTimeout(later);if(!shown||!S.who)return;if(mode==='build'&&snow.held()||S.loading){later=setTimeout(renew,1500);return;}load(true);}
 return {sync,hide,repair,renew,test:{S,G,job:()=>job,rescue:()=>rescue(),leave:()=>leave(),load:f=>load(f),tidy:()=>tidy(),open:(...a)=>open(...a),fight:p=>fight(p),show:(...a)=>show(...a),rest:()=>rest(),snow:()=>snow,random,mode:()=>mode}};
}
