// 新歌核對（12.26-CAT.1）：主播加的新歌，拿歌名和歌手去公開音樂資料庫查一次，看有沒有打錯。
// 只用免費、不用金鑰的公開查詢：Apple 的 iTunes Search（歌名、歌手）、維基資料（男歌手／女歌手／團體）。不用 AI，不花錢。
// 只送歌名和歌手，不送主播、玩家的任何資料；只比對文字，不存封面、試聽、歌詞。
// 規則只有一條：查到的跟主播打的一樣才自動加；有一點不一樣、或查不到，就留給總裁看，這裡不替她猜。
import {toSimple,hasSimple,toTraditional,usual} from './han-simple.js';

const PAIR=/[（(【〈《<\[「『“"][^()（）【】〈〉《》<>\[\]「」『』“”"]*[）)】〉》>\]」』”"]/gu;
const SPLIT=/[／\/、,，;；&＆+＋×|]|\s(?:feat|ft|with|and|和|與|x|vs)\.?\s/iu;
const TYPES=['男歌手','女歌手','團體／樂團'];
const len=s=>[...s].length,latin=s=>/^[a-z0-9]+$/.test(s);
// 大小寫、標點、空格、重音符號（Céline＝Celine）都不算
export const plain=s=>String(s??'').normalize('NFKC').toLowerCase().normalize('NFD').replace(/([a-z])\p{M}+/gu,'$1').normalize('NFC').replace(/[\p{P}\p{S}\s]/gu,'');
// 只差在繁簡、你妳、數字寫法的，算同一個字：痴＝癡、三十六＝36
const DIGIT={零:0,〇:0,一:1,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9},UNIT={十:10,百:100,千:1000};
const number=run=>{const c=[...run];if(!c.some(x=>UNIT[x]))return c.map(x=>DIGIT[x]).join('');let total=0,one=0;for(const x of c){if(UNIT[x]){total+=(one||1)*UNIT[x];one=0;}else one=DIGIT[x];}return String(total+one);};
export const fold=s=>toSimple(plain(s)).replace(/[妳着衞褔]/g,c=>({妳:'你',着:'著',衞:'卫',褔:'福'})[c]);
const loose=s=>fold(String(s??'').replace(/℃|°\s*[cC]?/g,'度')).replace(/[零〇一二三四五六七八九十百千]{2,}/gu,number);
// 去掉括號裡的說明：《I Do (電視劇《微笑pasta》插曲)》→ I Do
export const bareTitle=title=>{let a=String(title??''),b;for(let i=0;i<6;i++){b=a.replace(PAIR,' ');if(b===a)break;a=b;}a=a.replace(/[（(【\[][^）)】\]]*$/u,' ').replace(/\s-\s.*$/,'').trim();return fold(a)?a:String(title??'');};
// 兩種文字一起寫的歌名（유리구슬 Glass Bead）：其中一種就是正式歌名，不算打錯
const halves=title=>String(title??'').match(/[\p{Script=Latin}\d'’.\- ]+|[^\p{Script=Latin}\d'’.\- ]+/gu)?.map(loose).filter(x=>len(x)>1)||[];
const inside=title=>[...String(title??'').matchAll(/[（(【〈《<\[「『]([^()（）【】〈〉《》<>\[\]「」『』]+)[）)】〉》>\]」』]/gu)].map(m=>m[1]);
const keys=(title,f=loose)=>new Set([bareTitle(title),title,...inside(title)].map(f).filter(Boolean));
// 歌手拆開；名字後面括號的補充先拿掉：小峯峯(陳峯) → 小峯峯
export const singersOf=artist=>{const all=String(artist??''),bare=all.replace(PAIR,' ');return (fold(bare)?bare:all).split(SPLIT).map(x=>x.trim()).filter(x=>fold(x));};
const guests=title=>{const m=String(title??'').match(/(?:feat|ft|with)\.?\s+([^()（）\[\]【】]+)/iu);return m?singersOf(m[1]):[];};
const distance=(x,y)=>{const a=[...x],b=[...y];let p=[0,...b.map((_,i)=>i+1)];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(q[j-1]+1,p[j]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q;}return p[b.length];};
// 歌名很像：短的只差一個字，長的最多差兩三個字，或是多寫、少寫了一段
export const nearTitle=(a,b)=>{if(!a||!b||a===b)return false;const m=Math.min(len(a),len(b)),M=Math.max(len(a),len(b)),d=distance(a,b);
 if(latin(a)&&latin(b))return m>=4&&d<=Math.max(1,Math.floor(M*.2));
 if((a.includes(b)||b.includes(a))&&m>=2&&M-m<=Math.max(2,m))return true;
 return m>=2&&d<=(m<=2?1:m<=5?2:3)&&d/M<=.5;};
const parts=s=>{const f=fold(s);return {f,cjk:f.replace(/[a-z0-9]/g,''),lat:f.replace(/[^a-z0-9]/g,'')};};
// 同一個名字：一樣，或只是多寫了英文名（JOLIN蔡依林＝蔡依林、A-Lin 黃麗玲＝A-Lin）
export const sameSinger=(a,b)=>{const x=parts(a),y=parts(b);if(!x.f||!y.f)return false;if(x.f===y.f)return true;
 if(len(x.cjk)>1&&x.cjk===y.cjk){const n=v=>v.lat.replace(/\D/g,'');return !n(x)||!n(y)||n(x)===n(y);}
 return x.lat.length>2&&x.lat===y.lat&&(!x.cjk||!y.cjk);};
export const nearSinger=(a,b)=>{const x=fold(a),y=fold(b);if(!x||!y||x===y)return false;const m=Math.min(len(x),len(y)),M=Math.max(len(x),len(y)),d=distance(x,y);return latin(x)&&latin(y)?m>=4&&d<=2:m>=2&&M>=3&&d===1;};

// 比一比。rows：[歌名, 歌手, 曲庫編號?]，曲庫的放前面。
//  ok 歌名歌手都對｜title 歌名可能打錯｜singer 歌手可能打錯｜others 查到的是別人唱的｜twin 沒打錯，但曲庫有一首幾乎一樣的｜none 查不到
//  aka：同一位歌手的別名（李千那＝李千娜、張惠妹＝aMEI）
export function judgeSong({title,artist,aka={}},rows){
 const near=loose(bareTitle(title)),K=keys(title),mine=singersOf(artist);
 const all=rows.map(([t,a,id])=>({title:String(t),artist:String(a),id,bare:loose(bareTitle(t)),keys:keys(t),names:[...singersOf(a),...guests(t)]}));
 const has=(r,x)=>[x,...(aka[x]||[])].some(z=>r.names.some(y=>sameSinger(z,y))||sameSinger(z,r.artist)),every=r=>mine.length>0&&mine.every(x=>has(r,x)),some=r=>mine.some(x=>has(r,x)),close=r=>mine.some(x=>r.names.some(y=>nearSinger(x,y)));
 const same=all.filter(r=>[...K].some(x=>r.keys.has(x)));
 const show=r=>({title:bareTitle(r.title),artist:r.artist,...(r.id?{id:r.id}:{})}),unique=list=>list.filter((r,i)=>list.findIndex(x=>loose(x.title)===loose(r.title)&&fold(x.artist)===fold(r.artist))===i);
 const hit=same.find(r=>r.id&&every(r))||same.find(every);
 // 查得到，但曲庫已經有同一位歌手、歌名幾乎一樣的（你的眼睛背叛了你的心／你的眼睛背叛你的心）→ 可能是同一首，問一下
 // 歌名後面多打了東西（雞拔毛<1:30>）→ 當作歌名要看一下；（保庇）這種正式歌名也有的不算
 if(hit&&inside(title).some(x=>loose(x)&&!hit.keys.has(loose(x))))return {kind:'title',extra:true,options:[show(hit)]};
 const twin=hit&&!hit.id&&all.find(r=>r.id&&every(r)&&nearTitle(r.bare,near));
 if(hit)return twin?{kind:'twin',match:show(hit),options:[show(twin)]}:{kind:'ok',match:show(hit)};
 const closest=(a,b)=>distance(a.bare,near)-distance(b.bare,near);
 // 一起唱的只對到其中一位，也當作歌手要看一下
 const singer=same.filter(r=>close(r)||some(r)),alike=all.filter(r=>some(r)&&nearTitle(r.bare,near)).sort(closest),both=all.filter(r=>nearTitle(r.bare,near)&&close(r)).sort(closest);
 const kind=singer.length?'singer':alike.length?'title':both.length?'title':same.length?'others':'none';
 return {kind,...(singer.some(close)?{typo:true}:{}),options:unique([...singer,...alike,...both,...same].map(show)).slice(0,5)};
}

// 查到的歌手名字整理成曲庫的寫法：JOLIN蔡依林 → 蔡依林、新樂塵符 & 李思雨 → 新樂塵符/李思雨
export const tidySinger=artist=>singersOf(artist).map(x=>{const m=x.match(/^[A-Za-z][A-Za-z .'-]*\s*([\u3400-\u9fff]{2,})$/u)||x.match(/^([\u3400-\u9fff]{2,})\s*[A-Za-z][A-Za-z .'-]*$/u);return m&&!/^(dj|mc)\s*[\u3400-\u9fff]/i.test(x)?m[1]:x;}).join('/');

// ── 主播貼簡體字（告白气球 周杰伦）──
// 曲庫都是繁體，照原字放進去就會多出一首一樣的。查到的正式寫法只差在繁簡 → 照正式的；
// 沒有正式的繁體寫法（guess）→ 照對照表換，但不自動加，給總裁看一眼。曲庫認識的歌手、日文歌都不動。
const HAN=/\p{Script=Han}/u,KANA=/[ぁ-ゖァ-ヺ]/u;
// 這些字平常也會用，但正式寫法是右邊這個的時候，照正式的才對（以后的以后 → 以後的以後）
const CLEAR=new Set('後幾於雲裡麵隻乾幹醜鬥穀鬆餘係繫徵製準衝睏嚮傭僕捨願託築範錶鬱莊');
const formalOf=(typed,right)=>{const a=[...typed],b=[...right].filter(c=>HAN.test(c));let i=0;if(a.filter(c=>HAN.test(c)).length!==b.length)return '';const out=a.map(c=>HAN.test(c)?b[i++]:c);return a.every((c,k)=>!HAN.test(c)||c===out[k]||c===toSimple(out[k]))?usual(out.join('')):'';};
export function traditional({title,artist,known={}},rows){
 if(KANA.test(title+artist))return null;
 let guess=false,wrong=hasSimple(title+artist);
 const titles=rows.flatMap(r=>[bareTitle(r[0]),String(r[0])]),names=rows.flatMap(r=>singersOf(tidySinger(r[1]))),mine=singersOf(artist);
 const turn=(text,list)=>{
  const right=list.map(x=>formalOf(text,x)).find(x=>x&&!hasSimple(x));
  if(right){const from=[...text];if([...right].some((c,i)=>c!==from[i]&&CLEAR.has(c)))wrong=true;return right;}
  if(hasSimple(text)){guess=true;return toTraditional(text);}
  return text;
 };
 const t=turn(title,titles),who=mine.map(x=>known[x]?x:turn(x,names)),a=who.every((x,i)=>x===mine[i])?artist:who.join('/');
 return wrong&&(t!==title||a!==artist)?{title:t,artist:a,guess}:null;
}

// ── 維基資料：這位歌手是男生、女生還是團體 ──
const MALE='Q6581097',FEMALE='Q6581072',HUMAN='Q5';
const GROUPS=new Set(['Q215380','Q216337','Q641066','Q5741069','Q2088357','Q9212979','Q56816954','Q109940','Q7628270','Q105756498','Q1141470','Q4438121','Q14073567','Q98807719','Q281643','Q19464263']);
const MUSIC=new Set(['Q177220','Q639669','Q488205','Q753110','Q36834','Q855091','Q2252262','Q130857','Q183945','Q2405480','Q947873','Q245068','Q1028181','Q55960555','Q15981151','Q12800682','Q5716684','Q622807','Q2259451','Q33999','Q10800557','Q10798782','Q4610556']);
const askable=name=>/[\u3040-\u9fff\uac00-\ud7a3]{2,}/u.test(name)||/^[\x20-\x7e]{4,40}$/.test(name);
export function singerQuery(names){
 const text=(s,l)=>JSON.stringify(s)+'@'+l;
 const values=[...new Set(names.filter(askable).slice(0,20).flatMap(n=>{const s=toSimple(n);return [...['zh','zh-tw','zh-hant','zh-hk'].map(l=>text(n,l)),...['zh','zh-hans','zh-cn'].map(l=>text(s,l)),...(/^[\x20-\x7e]+$/.test(n)?[text(n,'en')]:[]),...(/[\u3040-\u30ff]/.test(n)?[text(n,'ja')]:[]),...(/[\uac00-\ud7a3]/.test(n)?[text(n,'ko')]:[])];}))];
 return values.length?'SELECT ?n ?i ?g (GROUP_CONCAT(DISTINCT ?t;separator=" ") AS ?ts) (GROUP_CONCAT(DISTINCT ?o;separator=" ") AS ?os) WHERE { VALUES ?n {'+values.join(' ')+'} ?i rdfs:label|skos:altLabel ?n . OPTIONAL{?i wdt:P21 ?g} OPTIONAL{?i wdt:P31 ?t} OPTIONAL{?i wdt:P106 ?o} } GROUP BY ?n ?i ?g LIMIT 400':'';
}
// 同名的人有男有女、或有人有團就當作不知道，不猜。
export function readSingerTypes(names,bindings){
 const ids=v=>String(v?.value||'').split(' ').map(x=>x.split('/').pop()).filter(Boolean),rows=(bindings||[]).map(b=>({n:String(b.n?.value||''),i:ids(b.i)[0],g:ids(b.g)[0]||'',t:ids(b.ts),o:ids(b.os)})),out={};
 for(const name of names){
  const simple=toSimple(name),mine=[...new Map(rows.filter(r=>r.n===name||r.n===simple).map(r=>[r.i,r])).values()],people=mine.filter(r=>r.t.includes(HUMAN)),music=people.filter(r=>r.o.some(x=>MUSIC.has(x)));
  const kinds=new Set([...(music.length?music:people).map(r=>r.g===MALE?'男歌手':r.g===FEMALE?'女歌手':''),...mine.filter(r=>!r.t.includes(HUMAN)&&r.t.some(x=>GROUPS.has(x))).map(()=>'團體／樂團')]);
  if(kinds.size===1&&!kinds.has(''))out[name]=[...kinds][0];
 }
 return out;
}

const AGENT='PAParty-song-check/1.0 (https://paparty.app)';
// Apple 規定大約一分鐘 20 次；隔 3.3 秒查一次。排程一分鐘叫一次，每次最多忙 45 秒，不會疊在一起。
const GAP_MS=3300,BUDGET_MS=45000;
export function createSongCheck({api,env=()=>undefined,fetchImpl=(...a)=>fetch(...a),now=()=>Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 const rpc=(f,b)=>api('/rest/v1/rpc/'+f,b);let last=0;
 const read=async(url,init={})=>{const r=await fetchImpl(url,{...init,headers:{'User-Agent':AGENT,...init.headers},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP_'+r.status);return await r.json();};
 async function songs(term,limit,lang='zh_tw'){
  const wait=last+GAP_MS-now();if(wait>0)await sleep(wait);last=now();
  const j=await read('https://itunes.apple.com/search?'+new URLSearchParams({term:term.slice(0,120),country:'tw',lang,entity:'song',limit:String(limit)}));
  return (Array.isArray(j?.results)?j.results:[]).map(x=>[String(x?.trackName||'').slice(0,200),String(x?.artistName||'').slice(0,200)]).filter(x=>x[0]&&x[1]);
 }
 async function wiki(names){
  const query=singerQuery(names);if(!query)return {};
  const j=await read('https://query.wikidata.org/sparql',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/sparql-results+json'},body:new URLSearchParams({query}).toString()});
  return readSingerTypes(names,j?.results?.bindings);
 }
 // 查一首。只有「都對」才回 ok。given：總裁的手機代查的結果（伺服器被 Apple 擋的時候用），有給就不再查。
 // formal：主播打的是簡體字，已經換成繁體再比一次（typed 是他原本打的）
 async function look(item,given=null,formal=null){
  const hints=item.hints||{},title=String(item.title||''),artist=String(item.artist||''),song={title,artist,aka:hints.aka||{}},bare=bareTitle(title),mine=singersOf(artist);
  let rows=[...(hints.rows||[]).filter(r=>Array.isArray(r)&&r[0]),...(given||[])],result=judgeSong(song,rows);
  const more=async(term,limit,lang)=>{rows=[...rows,...await songs(term,limit,lang)];result=judgeSong(song,rows);};
  // 英文歌用英文查：台灣的資料會把歌手翻成中文（Susan Boyle 變成蘇珊波爾），對不起來
  const western=[bare,...mine].every(x=>/^[\u0000-\u024f\u2000-\u206f]+$/.test(x)),lang=western?'en_us':'zh_tw';
  const sure=()=>!!given||['ok','twin'].includes(result.kind);
  if(!sure())await more(bare+' '+mine.join(' '),10,lang);
  if(!sure()&&western)await more(bare+' '+mine.join(' '),10);
  if(!sure())await more(bare,25,lang);
  if(!sure()&&hints.near?.length)await more(bare+' '+hints.near[0],5);
  if(!given&&result.kind==='none')await more(mine.join(' '),25);
  // 簡體字：換成正式的繁體寫法再比一次；曲庫有的就接上，沒有的就用繁體放進去
  if(item.rule!=='library'&&item.language!=='日語'){
   const from=formal?.typed||{title,artist},right=!formal||formal.guess&&formal.pass<2?traditional({...from,known:hints.types||{}},rows):null;
   if(right&&(right.title!==title||right.artist!==artist)){
    const use={...(right.title!==from.title?{title:right.title}:{}),...(right.artist!==from.artist?{artist:right.artist}:{})},again=await rpc('papa_catalog_check_hints',{title_text:right.title,artist_text:right.artist});
    return await look({...item,title:right.title,artist:right.artist,hints:again||{}},result.kind==='none'&&!given?null:rows.filter(r=>!r[2]),{typed:from,use,guess:right.guess,pass:(formal?.pass||0)+1});
   }
   if(right&&!right.guess)formal={...formal,guess:false};
  }
  const guess=!!formal?.guess&&!result.match?.id&&(result.kind==='none'||result.kind==='ok');
  if(guess&&result.kind==='ok')result={kind:formal.use.title?'title':'singer'};
  const options=[...(guess?[{title,artist}]:[]),...(result.options||[]).map(o=>({title:o.title,artist:o.id?o.artist:tidySinger(o.artist),...(o.id?{id:o.id}:{})})).filter((o,i,all)=>all.findIndex(x=>loose(x.title)===loose(o.title)&&fold(x.artist)===fold(o.artist))===i&&!(plain(o.title)===plain(title)&&plain(o.artist)===plain(artist)))].slice(0,4);
  // 曲庫本來就有的歌：總裁都審過了，只有很像打錯字的才拿出來問；查不到、別人也唱過的不吵她
  if(item.rule==='library'){const wrong=result.kind==='singer'&&result.typo||result.kind==='title'&&!result.extra&&!halves(bare).includes(loose(result.options?.[0]?.title));return {ok:!wrong,fields:{},official:'',found:{kind:result.kind,...(wrong?{options}:{})}};}
  // 歌手類型：曲庫認識這位歌手就照曲庫的；不認識才查維基資料
  const types={...(hints.types||{})},ask=[...new Set([...(mine.length===1?mine:[]),...options.filter(o=>singersOf(o.artist).length===1).map(o=>o.artist)])].filter(n=>!types[n]);
  if(ask.length)Object.assign(types,await rpc('papa_catalog_singer_types',{names:ask}).catch(()=>({})));
  const unknown=ask.filter(n=>!types[n]);
  if(unknown.length)Object.assign(types,await wiki(unknown).catch(()=>({})));
  for(const o of options)if(types[o.artist])o.type=types[o.artist];
  const typed=TYPES.includes(item.performer)?item.performer:'',known=mine.length===1?types[mine[0]]||'':'';
  const type=mine.length!==1||result.match?.id||hints.types?.[mine[0]]||known&&(!typed||typed===known)?null:{typed,found:known};
  const version=item.versionClear===false,ok=result.kind==='ok'&&!type&&!version;
  // 版本寫在歌名裡的（告白气球DJ版）：歌名換掉的時候，版本要留著；版本寫簡體字的（粤语版）也換
  const turned=formal&&!formal.guess?formal.use:{},label=item.rule!=='cover'?toTraditional(item.label||''):'',withLabel=x=>label&&(x.title||hasSimple(item.label))?{title,...x,versionLabel:label}:x;
  // 曲庫其實有這首，只是寫法不同（癡心絕對＝痴心絕對）→ 接到曲庫那首
  const fields={...withLabel({...turned,...(result.match?.id?{title:result.match.title,artist:result.match.artist}:{})})};
  // 要給總裁看的：不管她按哪個答案，簡體字都換成繁體，寫在歌名裡的版本也留著
  const use={...(label&&!item.typed?.versionLabel?{versionLabel:label}:{}),...withLabel(turned)};
  if(mine.length===1&&known&&!typed)fields.performerType=known;
  return {ok,fields,official:result.match&&!result.match.id&&plain(result.match.title)!==plain(bare)?result.match.title:'',
   found:{kind:result.kind,...(item.rule==='cover'&&item.original?{cover:{singer:artist,original:String(item.original)}}:{}),...(options.length&&result.kind!=='ok'?{options}:{}),...(type?{type}:{}),...(version?{version:true}:{}),...(!ok&&Object.keys(use).length?{use}:{})}};
 }
 const save=(item,answer)=>rpc('papa_catalog_check_save',{check_id:item.id,source:item.source||'',ok:answer.ok,fields:answer.fields,found_data:answer.found,official_title:answer.official});
 // 總裁打開頁面時，手機幫忙查好的那一首
 async function device(id,given){
  const [item]=await rpc('papa_catalog_check_claim',{max_rows:1,only_id:id})||[];if(!item)return {ok:true,state:'stale'};
  return {ok:true,state:await save(item,await look(item,given))};
 }
 async function run(){
  if(env('SONG_CHECK_DISABLED')==='true')return {ok:true,skipped:'disabled'};
  // 同一時間只有一個在查：已經有人在查，新歌他會接著查到
  if(!await rpc('papa_catalog_check_begin',{}))return {ok:true,busy:true};
  const started=now();let passed=0,asked=0,later=0,again=false;
  const back=async(item,error)=>{const note=String(error?.message||error).slice(0,80);later++;console.warn('song check later',note);await rpc('papa_catalog_check_later',{check_id:item.id,note}).catch(()=>null);};
  try{
   while(now()-started<BUDGET_MS){
    const items=await rpc('papa_catalog_check_claim',{max_rows:2});if(!Array.isArray(items)||!items.length)break;
    for(const item of items){
     let answer;
     // 查詢服務忙線或暫時連不上：放回去，等一下再查；這一輪先停，不一直敲
     try{answer=await look(item);}catch(error){await back(item,error);return {ok:true,passed,asked,later};}
     // 只有這一首存不進去：放回去，別首照樣查
     let state='';try{state=await save(item,answer);}catch(error){await back(item,error);}
     if(state==='passed')passed++;else if(state==='look')asked++;
    }
   }
   again=true;
  }finally{await rpc('papa_catalog_check_end',{again}).catch(()=>null);}
  return {ok:true,passed,asked,later};
 }
 return {run,look,device};
}
