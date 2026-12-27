// 12.28-IMP.1 批量匯入歌本：把整份歌單貼上來，自己認出每一首的歌名和歌手，再跟共同曲庫、自己的歌本比一次。
// 只在瀏覽器裡算，不用 AI。共同曲庫就是答案本：歌名歌手誰先誰後、用什麼隔開、有沒有編號，都拿曲庫裡的歌名和歌手來認。
// 認不出來的不猜：留給主播看一眼。
import {fold,loose,bareTitle,keys,singersOf,sameSinger,nearTitle,judgeSong,distance,len} from './song-match.js?v=12.28-IMP.1';

export const MAX_LINES=2000;
const book=(name,...list)=>list.map(w=>[fold(w),name]);
const LANGS=new Map([
 ...book('華語','華語','國語','中文','華文','普通話','國','mandarin','chinese'),...book('台語','台語','臺語','閩南語','閩南','台','taiwanese'),
 ...book('客語','客語','客家語','客家話','客家'),...book('粵語','粵語','廣東話','廣東','粵','cantonese'),...book('英語','英語','英文','西洋','英','english'),
 ...book('日語','日語','日文','日','japanese'),...book('韓語','韓語','韓文','韓','korean'),...book('泰語','泰語','泰文'),...book('越南語','越南語','越南','越語'),...book('印尼語','印尼語','印尼'),...book('西班牙語','西班牙語','西班牙文'),...book('法語','法語','法文')]);
const TYPES=new Map([
 ...book('女歌手','女歌手','女聲','女生','女','female'),...book('男歌手','男歌手','男聲','男生','男','male'),...book('團體／樂團','團體','樂團','團體樂團','組合','團','女團','男團','band','group'),
 ...book('男女合唱','合唱','對唱','男女合唱','男女對唱','duet'),...book('多人合唱','多人合唱')]);
// 常見的標題字（抒情、快歌…）：單獨一行、有括號框起來的時候是標題，不是歌
const STYLES=new Set(['抒情','慢歌','快歌','情歌','搖滾','嘻哈','饒舌','古風','抖音','影視','動漫','療癒','搞笑','可愛','經典','老歌','新歌','熱門','其他','輕快','中速','苦情','甜歌','勵志','節慶','聖誕','過年','兒歌','r&b','rap','新練','練習中'].map(fold));

// 「國語」「台語／女」「華語女歌手」→ 語言、歌手類型；不是就回 null。short：表格裡才認「國」「女」這種一個字的
export function metaOf(text,short=false){
 const bits=String(text??'').split(/[\s／/、,，+＋&·・|－-]+/).filter(Boolean),out={};if(!bits.length||bits.length>4)return null;
 for(const bit of bits){
  const key=fold(bit),core=key.replace(/(?:歌曲|歌单|歌|曲|类|区)$/,'')||key;if(!short&&len(core)<2)return null;
  let lang=LANGS.get(core),type=TYPES.get(key)||TYPES.get(core);
  if(!lang&&!type)for(const [w,name] of LANGS)if(len(w)>1&&key.startsWith(w)&&TYPES.has(key.slice(w.length))){lang=name;type=TYPES.get(key.slice(w.length));break;}
  if(!lang&&!type)return null;
  if(lang)out.lang=lang;if(type)out.type=type;
 }
 return out;
}
// 括號裡或單獨一欄的版本：翻唱、DJ版、現場版…；原版回空字串；不是版本回 null
export function versionOf(text){
 const t=String(text??'').trim(),f=fold(t);if(!f)return null;
 if(/^(?:cover|翻唱)/.test(f)||/(?:cover|翻唱|翻唱版)$/.test(f))return '翻唱';
 if(/^(?:原版|原唱|原唱版|original)$/.test(f))return '';
 if(/^(?:dj|remix|dj版|remix版|djremix)$/.test(f))return 'DJ版';
 if(/^(?:live|live版|现场|现场版|演唱会|演唱会版)$/.test(f))return '現場版';
 if(/^(?:伴奏|伴奏版|instrumental|karaoke)$/.test(f))return '伴奏版';
 return /版$/.test(f)&&len(f)<=12&&len(f)>1?t:null;
}
// 版本相不相容：原版＝沒寫；翻唱只是註明，同一位歌手的就算同一首；DJ、現場、伴奏、其他版要一樣才算
const kindOf=version=>{const f=fold(version);return !f||/^(?:原版|原唱|原唱版|original)$/.test(f)?'':/翻唱|cover/.test(f)?'cover':/dj|remix/.test(f)?'dj':/live|现场|演唱会/.test(f)?'live':/伴奏/.test(f)?'inst':f;};
// 把（cover張學友）（DJ版）（原唱：王菲）從文字裡拿出來。origin＝括號裡寫的原唱
function takeVersion(text){
 let version=null,origin='';
 let rest=String(text??'').replace(/[（(【[]([^（）()【】[\]]*)[）)】\]]/g,(all,inside)=>{
  const who=inside.match(/^\s*(?:cover|翻唱|原唱)(?:自|from|by)?\s*[.:：]?\s*(.+)$/i);
  if(who&&versionOf(inside)!=='')origin=origin||who[1].trim();else if(/^\s*原唱\s*[.:：]?\s*\S/.test(inside))origin=origin||inside.replace(/^\s*原唱\s*[.:：]?\s*/,'').trim();
  const v=origin&&/^\s*原唱/.test(inside)?'翻唱':versionOf(inside);if(v===null)return all;version=version||v;return ' ';});
 // 沒有括號、直接接在後面的：薩頂頂cover.毛不易、林志炫 cover 張學友
 const tail=rest.match(/^(.*[^\s])\s*(?:cover|翻唱)\s*[.:：]?\s*(\S.*)?$/i);
 if(tail&&fold(tail[1])&&!/^[a-z]/i.test(tail[2]||'')){rest=tail[1];version=version||'翻唱';origin=origin||(tail[2]||'').trim();}
 const end=rest.match(/^(.*\S)\s+((?:dj|remix|live|現場|现场|伴奏)版?)$/i);if(end&&version===null){rest=end[1];version=versionOf(end[2]);}
 return {text:rest.replace(/\s+/g,' ').trim(),version,origin};
}

// ── 答案本 ──
// v：[曲庫編號, 歌名, 歌手, 版本, 語言, 歌手類型, 幾位主播在用]；a：歌手別名 {打錯的或另外的名字: 正式名字}
export function createSongIndex({v=[],a={}}={}){
 const rows=v.map(([id,title,artist,version,lang,type,uses])=>({id,title:String(title),artist:String(artist),version:String(version||''),lang:String(lang||''),type:String(type||''),uses:Number(uses)||0,names:singersOf(artist)}));
 const titles=new Map(),people=new Map(),cjk=new Map(),latin=new Map(),entry=name=>{
  const f=fold(name);if(!f)return null;let p=people.get(f);if(p)return p;
  p={name,rows:[],aka:[]};people.set(f,p);const c=f.replace(/[a-z0-9]/g,''),l=f.replace(/[^a-z0-9]/g,'');if(len(c)>1&&!cjk.has(c))cjk.set(c,p);if(l.length>2&&!c&&!latin.has(l))latin.set(l,p);return p;};
 for(const r of rows){for(const k of keys(r.title)){const list=titles.get(k);if(!list)titles.set(k,[r]);else if(!list.includes(r))list.push(r);}for(const n of r.names)entry(n)?.rows.push(r);}
 for(const [alias,name] of Object.entries(a||{})){const p=entry(String(name));if(p){p.aka.push(alias);if(!people.has(fold(alias)))people.set(fold(alias),p);}}
 const remember=fn=>{const seen=new Map();return text=>{const k=String(text??'');let r=seen.get(k);if(r===undefined){r=fn(k);seen.set(k,r);}return r;};};
 // 曲庫認識的歌手；JJ林俊傑＝林俊傑
 const who=remember(text=>{const f=fold(text);if(!f)return null;const hit=people.get(f);if(hit)return hit;const c=f.replace(/[a-z0-9]/g,''),l=f.replace(/[^a-z0-9]/g,''),p=len(c)>1&&cjk.get(c)||l.length>2&&latin.get(l);return p&&sameSinger(p.name,text)?p:null;});
 const named=remember(text=>{const out=new Set();for(const k of keys(text))for(const r of titles.get(k)||[])out.add(r);return [...out];});
 // 2＝歌名歌手都對；1＝合唱只對到其中一位；0＝不是
 const pair=(title,artist)=>{
  const list=named(title);if(!list.length)return 0;const mine=singersOf(artist).map(x=>who(x)?.name||x);if(!mine.length)return 0;let best=0;
  for(const r of list){const n=mine.filter(x=>r.names.some(y=>sameSinger(x,y))||sameSinger(x,r.artist)).length;if(n===mine.length)return 2;if(n)best=1;}
  return best;};
 const singers=remember(text=>{const list=singersOf(text);if(!list.length)return 0;const n=list.filter(who).length;return n===list.length?2:n?1:0;});
 // 一整行就是歌手（標題行）：要一字不差，或是英文名直接黏著中文名（JJ林俊傑）。「摯友 A-Lin」是歌名加歌手，不算
 const person=remember(text=>{const list=singersOf(text);return list.length>0&&list.every(x=>people.has(fold(x))||/^[A-Za-z][A-Za-z.]{0,9}[\u3400-\u9fff]{2,4}$/.test(x)&&!!who(x));});
 const singersIn=text=>String(text).split(/[\s／/｜|\-－—–：:（()）]+/).some(x=>x&&person(x));
 return {rows,named,who,pair,singers,person,singersIn};
}

// ── 讀歌單 ──
const BLANK=/[\u00a0\u3000\u2000-\u200a]/g,ZERO=/[\u200b-\u200f\u2060\ufeff\u00ad]/g;
const MARK=/(?:\p{Extended_Pictographic}[\ufe0f\u200d\u{1f3fb}-\u{1f3ff}]*)+|[★☆♪♫♬♩♥♡◆◇●○■□▲△▼▽※✦✧☞→⇒►◀◄•✓✔✘❖❥ღ❀✿◎⊙♛♔✨]+/gu;
const EDGE=/^[\s\-–—－~～*＊·・.．,，、;；:：|｜/／_=＝>＞]+|[\s\-–—－~～*＊·・,，、;；:：|｜/／_=＝<＜]+$/g;
const trim=s=>String(s??'').replace(EDGE,'').trim();
const NOISE=/^(?:https?:\/\/|www\.)|^(?:我的|新的?|全部|完整|最新)?(?:歌單|歌单|歌本|曲目|目錄|目录|清單|清单|點歌單|点歌单|歌曲清單|playlist|song\s*list)(?:更新|如下)?[^a-z]{0,8}$|^(?:共|總共|总共|合計)?\s*\d+\s*(?:首|songs?)$|^(?:以上|持續更新|持续更新|未完待續|(?:謝謝|谢谢|感謝)(?:大家|觀看|支持|點歌|聆聽|您|你們)?)[\s!！。.~～]*$/i;
// 「小L的歌單」「以下是幫你整理好的歌單」「歡迎大家點歌喔」：說明的話，不是歌
const CHAT=/(?:(?:歌單|歌单|歌本|清單|清单|曲目表?|playlist)|(?:會唱|会唱|能唱|可唱|常唱|想唱|可點|可点|能點|練過|练过)的?歌(?:曲|們)?)[^\p{L}\p{N}]*$/iu,TALK=/(?:大家|歡迎|欢迎|謝謝|谢谢|以下是|整理好|幫你|帮你|幫妳|希望|需要我|如果需要|點歌喔|点歌|陸續更新|持續更新|陆续更新)/;
const chatty=(text,index)=>{const t=String(text).trim();return !index.named(t).length&&(NOISE.test(t)||CHAT.test(t)&&len(t)<=30||TALK.test(t)&&(/[，。！？!?～~：:]/.test(t)||len(t)>14)&&!index.singersIn(t));};
const HEAD={title:/^(?:歌名|歌曲|歌曲名稱|歌曲名称|歌曲名|曲名|曲目|名稱|名称|title|song|songname|name)$/,artist:/^(?:歌手|歌手名|歌手名稱|演唱|演唱者|原唱|主唱|藝人|艺人|artist|singer|by)$/,lang:/^(?:語言|语言|語種|语种|語系|language|lang)$/,type:/^(?:歌手類型|歌手类型|歌手分類|歌手分类|歌手性別|歌手性别|性別|性别|男女)$/,tags:/^(?:標籤|标签|分類|分类|類型|类型|風格|风格|曲風|曲风|tag|tags|genre|style)$/,isNew:/^(?:新練|新练|新歌)$/,murmur:/^(?:主播碎碎念|碎碎念|備註|备注|註記|note|notes|memo)$/,version:/^(?:版本|version)$/,no:/^(?:編號|编号|序號|序号|no|no\.|#|項次|項目|号|號)$/};
const LEGACY=['title','artist','lang','type','tags','isNew','murmur','version'];
const headOf=cell=>{const t=String(cell).trim().toLowerCase().replace(/[\s*＊：:（(].*$/,'');return Object.keys(HEAD).find(k=>HEAD[k].test(t))||'';};
const yes=text=>/^(?:是|1|true|yes|y|v|✓|新練|新练|新歌|new)$/i.test(String(text??'').trim());
const listOf=text=>[...new Set(String(text??'').split(/[、,，;；/／#＃\s]+/).map(x=>x.trim()).filter(Boolean))];

// 開頭的編號：1.　01、　(3)　12)　①。後面緊接數字的（36.5度）、沒有符號的（99次我愛他）不是編號；整份都有編號的，「12 晴天」也算
const numberOf=(line,most=9999)=>{const m=line.match(/^\s*(?:第\s*|no\.?\s*)?[（(【[]?\s*(\d{1,4})\s*首?\s*([)）】\]]|[.．、:：>_-]|\s)\s*(?=\S)/i);if(!m||Number(m[1])>most)return null;const rest=line.slice(m[0].length);if(/[.．:：]/.test(m[2])&&/^\d/.test(rest)&&!/\s$/.test(m[0]))return null;return {n:Number(m[1]),mark:m[2].trim(),rest};};
const dropNumber=(line,counted,most)=>{const text=line.replace(/^\s*[\u2460-\u24ff\u2776-\u2793]+\s*/,''),no=numberOf(text,most);return no&&(no.mark&&no.mark!=='-'||counted)?no.rest:text;};

// text：貼上來的整份。回 {rows:[{line,raw,title,artist,lang,type,tags,isNew,murmur,version,hint}], skipped:[{line,raw}]}
export function readSongList(text,index){
 const source=String(text??'').replace(ZERO,'').replace(BLANK,' ').split(/\r\n|\r|\n/),lines=[];let gap=true;
 source.forEach((raw,i)=>{const t=raw.replace(/^ +| +$/g,'');if(!t.trim()){gap=true;return;}lines.push({line:i+1,raw:t,gap});gap=false;});
 const skipped=[],rows=[],skip=x=>{if(/[\p{L}\p{N}]/u.test(x.raw))skipped.push({line:x.line,raw:x.raw.trim()});};
 if(!lines.length)return {rows,skipped};
 const table=readTable(lines,index);
 if(table){for(const x of table.skipped)skip(x);return {rows:finish(table.rows),skipped};}
 const pairs=readStanzas(lines,index);
 if(pairs)return {rows:finish(pairs),skipped};
 // 有沒有編號：大部分的行都有、而且一直往上加
 const most=lines.length*2+60,nums=lines.map(x=>numberOf(x.raw,most)?.n).filter(n=>n!=null),up=nums.filter((n,i)=>i&&n>nums[i-1]&&n-nums[i-1]<4).length,counted=nums.length>=3&&nums.length>=lines.length*.5&&up>=nums.length*.6;
 const items=lines.map(x=>({...x,text:dropNumber(x.raw.replace(/^[\s\-–—*＊·・>＞]+(?=\S)/,''),counted,most)})).filter(x=>/[\p{L}\p{N}]/u.test(x.text));
 const habit=habitOf(items,index),blocks=blocksOf(items,index);
 let ctx={artist:'',lang:'',type:'',hint:''};
 for(const [i,x] of items.entries()){
  const put=r=>rows.push({line:x.line,raw:x.raw.trim(),lang:ctx.lang,type:ctx.type,tags:[],isNew:false,murmur:'',version:'',hint:'',...r});
  // 空了一行：上一位歌手的歌到這裡為止（標題自己獨立一段的不算）
  if(x.gap&&i&&!items[i-1].head)ctx={...ctx,artist:'',hint:''};
  if(chatty(x.text,index)&&!severalOf(x.text,index,ctx,habit)&&!(readLine(x.text,index,habit)?.pair)){skip(x);continue;}
  const head=blocks.has(x)?{artist:trim(x.text),lang:ctx.lang,type:ctx.type}:headingOf(x.text,index,items[i+1]?.text||'',ctx,habit);
  if(head){x.head=true;ctx={artist:'',lang:'',type:'',hint:'',...head};skip(x);continue;}
  const many=severalOf(x.text,index,ctx,habit);
  if(many){if(many.lang||many.type)ctx={...ctx,artist:'',lang:many.lang||ctx.lang,type:many.type||ctx.type};for(const one of many.items)put(one);continue;}
  const best=readLine(x.text,index,habit,!!ctx.artist);if(!best){skip(x);continue;}
  // 沒寫歌手，但上面有歌手的標題（周杰倫 → 底下一排歌名）
  const artist=best.artist||ctx.artist;
  put({title:best.title,artist,version:best.version||'',hint:artist?'':ctx.hint,...(best.lang?{lang:best.lang}:{}),...(best.type?{type:best.type}:{}),...(best.isNew?{isNew:true}:{}),tags:best.tags||[],odd:!!best.odd&&!ctx.artist});
 }
 return {rows:finish(rows),skipped};
}
// 一首歌寫成好幾行的：歌名一行、歌手一行；播放清單複製下來的還有編號、專輯、長度
function readStanzas(lines,index){
 const time=/^\d{1,2}:\d{2}(?::\d{2})?$/,num=/^\d{1,4}$/,isCut=x=>time.test(x.raw.trim())||num.test(x.raw.trim())||/^[•·▶►…\s]+$/.test(x.raw),cuts=lines.filter(isCut).length,body=lines.filter(x=>!isCut(x)&&/[\p{L}\p{N}]/u.test(x.raw));
 const groups=[];
 if(cuts>=3&&cuts>=lines.length*.15){let g=[];for(const x of lines){if(isCut(x)){if(g.length)groups.push(g);g=[];}else g.push(x);}if(g.length)groups.push(g);if(groups.filter(x=>x.length>1).length<groups.length*.6)return null;}
 else{
  // 歌手都要落在同一個位置（第 2、4、6 行…）；位置不固定的是「歌手當標題」，不是這種
  if(body.length<6)return null;const people0=body.map(x=>index.person(trim(x.raw))&&!index.named(trim(x.raw)).length),all=people0.filter(Boolean).length;let top=null;
  for(const p of [2,3])for(let t=0;t<p;t++)for(let a=0;a<p;a++){if(a===t)continue;const n=Math.floor(body.length/p);if(n<3)continue;let hit=0,people=0,wrong=0;for(let i=0;i<n;i++){const T=trim(body[i*p+t].raw),A=trim(body[i*p+a].raw);if(index.pair(T,A)===2)hit++;if(people0[i*p+a])people++;}
   wrong=all-people;
   if(hit>=Math.max(2,n*.25)&&people>=n*.5&&wrong<=n*.1&&(!top||hit>top.hit))top={p,t,a,hit};}
  if(!top)return null;
  // 每一行自己就有歌名和歌手的，不是這種
  if(body.filter(x=>readLine(x.raw,index,null)?.pair===2).length>body.length*.2)return null;
  for(let i=0;i<body.length;i+=top.p){const g=body.slice(i,i+top.p),T=g[top.t],A=g[top.a];if(T)groups.push([T,...(A?[A]:[])]);}
 }
 // 第一行是歌名還是歌手，看哪一種對得上曲庫的多
 let ta=0,at=0;for(const [x,y] of groups){if(!y)continue;if(index.pair(trim(x.raw),trim(y.raw))===2)ta++;if(index.pair(trim(y.raw),trim(x.raw))===2)at++;}
 if(ta+at<2)return null;
 return groups.map(([x,y])=>{const [t,a]=at>ta&&y?[y,x]:[x,y],v=takeVersion(trim(t.raw.replace(MARK,' ')));return {line:t.line,raw:[x,y].filter(Boolean).map(l=>l.raw.trim()).join(' '),title:v.text,artist:a?takeVersion(trim(a.raw.replace(MARK,' '))).text:'',version:v.version||'',lang:'',type:'',tags:[],isNew:false,murmur:'',hint:''};});
}
// 整份歌單的習慣：歌名在前還是歌手在前、用什麼隔開。先用曲庫認得出來的行決定，再套到認不出來的行
function habitOf(items,index){
 const votes={ta:0,at:0},seps={};let sure=0,glued=0,colon=0,lists=0;
 for(const x of items){
  const led=x.text.match(/^\s*([^：:]{1,30})[：:]\s*\S/);if(led){colon++;if(index.person(trim(led[1]))&&/[、，,;；／/]/.test(x.text.slice(led[0].length)))lists++;}
  const r=readLine(x.text,index,null);if(!r?.sure&&!(r&&!r.artist&&index.named(r.title).length))continue;sure++;if(r.artist)votes[r.dir]++;seps[r.sep]=(seps[r.sep]||0)+1;if(r.sep==='glue')glued++;}
 const twin=repeats(items);votes.ta+=twin.right;votes.at+=twin.left;
 return {lean:votes.ta+votes.at?(votes.ta-votes.at)/(votes.ta+votes.at):.3,seps:Object.fromEntries(Object.entries(seps).map(([k,n])=>[k,sure>=3?n/sure:0])),glued:glued>=3&&glued>=sure*.3,lists:lists>=2&&colon>=items.length*.5};
}
// 一段一位歌手（歌手寫在第一行、底下是他的歌、段落之間空一行）：認得出兩段以上，其他段的第一行也當成歌手
function blocksOf(items,index){
 const groups=[];for(const x of items){if(x.gap||!groups.length)groups.push([]);groups.at(-1).push(x);}
 const out=new Set(),big=groups.filter(g=>g.length>1),plainLine=x=>!/[－—–｜|\t]|\s-\s/.test(x.text)&&len(trim(x.text))<=40;
 const led=big.filter(g=>index.person(trim(g[0].text))&&!g.slice(1).some(x=>index.person(trim(x.text))&&!index.named(x.text).length));
 if(led.length>=2&&led.length>=big.length*.35)for(const g of big)if(plainLine(g[0])&&(index.person(trim(g[0].text))||!index.named(trim(g[0].text)).length&&!metaOf(trim(g[0].text))&&!g.slice(1).some(x=>readLine(x.text,index,null)?.pair===2)))out.add(g[0]);
 return out;
}

// 完全沒有認識的歌時：同一邊一直重複出現的，是歌手（一位歌手會唱好幾首，歌名很少重複）
function repeats(items){
 const left=[],right=[];for(const x of items){const m=x.text.split(/\s*[－—–｜|\t／/]\s*|\s+[-~～]\s+|\s{2,}|\s+/).map(trim).filter(Boolean);if(m.length===2){left.push(fold(m[0]));right.push(fold(m[1]));}}
 if(left.length<8)return {left:0,right:0};const same=list=>1-new Set(list).size/list.length,l=same(left),r=same(right);
 return Math.abs(l-r)<.12?{left:0,right:0}:l>r?{left:left.length*.3,right:0}:{left:0,right:left.length*.3};
}

// 「【台語】」「周杰倫：」「== 女歌手 ==」「#抒情」這種標題行。底下的歌照它的語言、歌手。
function headingOf(text,index,next,ctx={},habit=null){
 const m=text.match(/^\s*([【[（(<＜《「『＝=\-–—~～*＊#＃◆■●▍▌|｜]+)?\s*(.*?)\s*([】\]）)>＞》」』＝=\-–—~～*＊#＃:：|｜]+)?\s*$/u);if(!m||!m[2])return null;
 const quoted=/^[《「『<＜]/.test(m[1]||''),framed=!quoted&&(!!m[1]||/[:：=＝*＊#＃|｜\-–—]$/.test(m[3]||'')),core=trim(m[2].replace(MARK,' ').replace(/\s*[（(]?\s*共?\s*\d+\s*(?:首|songs?)\s*[）)]?\s*$/i,''));if(!core)return null;
 if(NOISE.test(core)&&!index.named(core).length)return {};
 const meta=metaOf(core);if(meta)return {lang:meta.lang||'',type:meta.type||''};
 if(quoted)return null;
 const person=index.person(core)||framed&&index.singers(core)===2&&!core.split(/\s+/).some(w=>index.named(w).length),song=index.named(core).length>0,keep={lang:ctx.lang||'',type:ctx.type||''};
 // 沒有框的歌手名字：整份大多有自己寫歌手的，就不當成標題
 if(person&&!song&&(framed||next&&!index.person(trim(next))&&(habit?.seps.none||0)>=.4))return {...keep,artist:core};
 if(person&&m[3]&&/[:：]/.test(m[3]))return {...keep,artist:core};
 if(!framed||song)return null;
 const words=core.split(/[\s／/、,，&＆+＋-]+/).filter(Boolean);
 if(words.every(w=>STYLES.has(fold(w).replace(/(?:歌曲|歌单|歌|曲|类|区)$/,''))||STYLES.has(fold(w))||metaOf(w,true)))return {};
 // 「【林小安】」曲庫不認識：可能是歌手，也可能是分類。不猜，留著當提示
 if(m[1]&&m[3]&&!/[:：]/.test(m[3])||/^[#＃]/.test(m[1]||'')||m[3]&&/[:：]$/.test(m[3])&&!/\s/.test(core))return len(core)<=14?{...keep,hint:core}:null;
 return null;
}
const readsAsSong=text=>/[－—–｜|\t／/]|\s-\s/.test(text);

// 一行好幾首：「A-Lin：有一種悲傷、給我一個理由忘記」「告白氣球、晴天、稻香」
function severalOf(text,index,ctx,habit){
 const colon=text.match(/^\s*([^：:]{1,40})[：:]\s*(\S.*)$/),head=colon&&trim(colon[1].replace(/[【】[\]「」]/g,'')),meta=head?metaOf(head):null,person=!!head&&index.person(head);
 const body=colon&&(meta||person||!index.named(head).length)?colon[2]:text,inHead=body!==text;
 const cut=[/[、，,;；｜|]\s*/,/\s*[／/]\s*/,/\s{2,}|\t/,/\s+/].map(re=>body.split(re).map(trim).filter(Boolean));
 for(const [k,parts] of cut.entries()){
  if(parts.length<2)continue;
  const known=parts.filter(p=>index.named(p).length&&index.singers(p)!==2).length,people=parts.filter(p=>index.singers(p)===2&&!index.named(p).length).length,pairs=parts.filter(p=>readLine(p,index,habit)?.pair===2).length;
  // 國語：告白氣球 周杰倫、小幸運 田馥甄
  if(pairs>=2&&pairs>=parts.length*.5)return {...(meta||{}),items:parts.map(p=>{const r=readLine(p,index,habit);return {title:r?.title||p,artist:r?.artist||'',version:r?.version||'',...(meta||{})};})};
  if(people&&!(inHead&&(person||habit?.lists)))continue;
  const enough=inHead&&!meta&&habit?.lists&&k===0?true:inHead&&person?k<2||known>=2&&known>=parts.length*.5:inHead&&!meta&&parts.length>=3&&k<2?known>=1||parts.length>=4:parts.length>=3&&known>=Math.max(2,parts.length*.5)||parts.length===2&&known===2&&k===0;
  if(!enough)continue;
  if(k===3&&!(known>=3&&known>=parts.length*.7||inHead&&person&&known===parts.length))continue;
  const artist=inHead&&!meta?(person||!/[歌曲唱點单單]|list|以下|推薦|擅長/i.test(head)&&len(head)<=20?head:''):ctx.artist;
  return {...(meta||{}),items:parts.map(p=>{const v=takeVersion(p);return {title:v.text,artist,version:v.version||'',...(meta||{})};})};
 }
 // 國語：告白氣球 周杰倫（冒號前面只是語言）
 if(meta&&inHead){const r=readLine(body,index,habit);if(r)return {...meta,items:[{title:r.title,artist:r.artist,version:r.version||'',...meta}]};}
 return null;
}

// 一行一首。列出每一種切法，拿曲庫算分數，最高的那種就是。habit：整份歌單的習慣（null＝還不知道）
function readLine(text,index,habit,titled=false){
 const marks=String(text).replace(/[\p{Extended_Pictographic}\ufe0f]+$/u,''),full=takeVersion(trim(marks.replace(MARK,' ').replace(/\s+/g,' '))),line=trim(full.text);if(!line||!/[\p{L}\p{N}]/u.test(line))return null;
 let best=null;const tilt=habit?.lean??.3,habits=habit?.seps||{};
 const offer=(sep,title,artist,base,dir,extra={})=>{
  const t=takeVersion(cleanEnds(title)),a=artist==null?null:takeVersion(cleanEnds(artist)),tags=[...(extra.tags||[])];let singer=a?a.text:'',more={};
  if(!fold(t.text))return;
  // 歌手後面多寫的語言、分類（音闕詩聽 國語）先拿掉
  if(singer&&index.singers(singer)!==2){const bits=singer.split(/\s+/);while(bits.length>1){const meta=metaOf(bits.at(-1),bits.length>2);if(meta){more={...meta,...more};bits.pop();}else if(STYLES.has(fold(bits.at(-1)))){tags.push(bits.pop());}else break;}singer=bits.join(' ');}
  if(artist!=null&&!fold(singer))return;
  // 只寫原唱的（離人（原唱：張學友））：原唱就是歌手
  const origin=full.origin||t.origin||a?.origin||'';let version=extra.version??full.version??t.version??a?.version??'';if(!singer&&origin){singer=origin;version='';}
  const T=index.named(t.text).length>0,A=singer?index.singers(singer):0,P=singer?index.pair(t.text,singer):0;
  let score=base+(P===2?100:P===1?60:0)+(T?14:0)+(A===2?22:A===1?10:0)+Math.max(habits[sep]||0,sep==='hyphen'?(habits.dash||0)*.7:0)*12;
  if(singer){if(index.singers(t.text)===2&&!T)score-=16;if(index.named(singer).length&&!A)score-=8;if(!P)score+=(dir==='ta'?1:-1)*tilt*9;if(len(fold(singer))>18&&!A)score-=8;}
  // 整行就是歌名：一字不差才給滿分；只是裡面有一段像歌名（《大風吹》王赫野）的不算
  else if(T)score+=index.named(t.text).some(r=>loose(r.title)===loose(t.text))?30:8;
  if(singer&&P!==2)score+=nameLike(singer)-nameLike(t.text)*.5;
  if(best&&score<=best.score)return;
  best={...extra,...more,title:t.text,artist:singer,version:version||'',pair:P,score,dir,sep,tags,sure:P>0||A===2&&index.singers(t.text)!==2||T&&!index.named(singer).length&&!!singer};
 };
 const both=(sep,parts,base)=>{
  const {rest,extra}=sortParts(parts);if(!rest.length)return;
  if(rest.length===1){offer(sep,rest[0],null,base,'ta',extra);return;}
  if(rest.length===2){offer(sep,rest[0],rest[1],base,'ta',extra);offer(sep,rest[1],rest[0],base,'at',extra);return;}
  if(rest.length>5)return;
  offer(sep,rest[0],rest.slice(1).join('/'),base-1,'ta',extra);offer(sep,rest.at(-1),rest.slice(0,-1).join('/'),base-1,'at',extra);
  offer(sep,rest.slice(0,-1).join(' '),rest.at(-1),base-2,'ta',extra);offer(sep,rest.slice(1).join(' '),rest[0],base-2,'at',extra);
 };
 offer('none',line,null,titled?25:5,'ta');
 // 《小幸運》田馥甄：書名號裡面是歌名
 const quote=line.match(/^(.*?)[《「『〈“"]([^》」』〉”"]+)[》」』〉”"](.*)$/);if(quote){const other=trim(quote[1]+' '+quote[3]);if(other)offer('quote',quote[2],other,15,quote[1].trim()?'at':'ta');else offer('quote',quote[2],null,20,'ta');}
 const by=line.match(/^(.+?)\s*(?:\bby\b|演唱|主唱|原唱|歌手(?=\s*[:：]))\s*[:：]?\s*(.+)$/i);if(by&&trim(by[1]))offer('by',trim(by[1]),trim(by[2]),13,'ta');
 const mark=marks.split(MARK).map(trim).filter(Boolean);if(mark.length>1&&mark.length<6)both('mark',mark,8);
 // 有空格、又有沒空格的符號（是心動啊 djkk/飯思思）：空格才是隔開歌名和歌手的，符號是名字裡面的
 const spaced=/[^\s]\s+[^\s]/.test(line);let main='';
 for(const [sep,re,base,loud] of [['bar',/[｜|\t]/,14],['dash',/\s*[－—–―]+\s*|\s+[-~～_]+\s+/,12,/\s[－—–―~～_-]+\s/],['slash',/\s*[／/]\s*/,9,/\s[／/]\s/],['colon',/\s*[：:]\s*/,8,/[：:]/],['comma',/\s*[，,;；]\s*/,6,/[，,;；]\s/],['pause',/\s*、\s*/,6,/、\s/]]){
  const parts=line.split(re).map(x=>x.trim()).filter(Boolean);if(parts.length>1){const clear=!loud||loud.test(line)||!spaced;both(sep,parts,main||!clear?3:base);if(clear&&sep!=='comma'&&sep!=='pause')main=main||sep;}}
 const wide=marks.split(/\s{2,}|\t/).map(trim).filter(Boolean);if(wide.length>1)both('wide',wide,9);
 // 沒有空格的減號：小幸運-田馥甄。英文名字中間的（A-Lin）分數低，曲庫認識才會贏
 for(const m of line.matchAll(/\s*[-~～_]\s*/g)){const l=line.slice(0,m.index),r=line.slice(m.index+m[0].length);if(l&&r)both('hyphen',[l,r],/[a-z0-9]$/i.test(l)&&/^[a-z0-9]/i.test(r)&&m[0].length===1?(/[a-z]{4}$/i.test(l)&&/^[a-z]{4}/i.test(r)?6:2):spaced&&m[0].length===1?4:10);}
 // 括號裡是歌手：小幸運（田馥甄）
 const paren=line.match(/^(.+?)\s*[（(【[]((?:[^（）()【】[\]]|[（(][^（）()]*[)）])+)[）)】\]]\s*$/);if(paren&&versionOf(paren[2])===null&&!metaOf(paren[2]))offer('paren',paren[1],paren[2],index.singers(paren[2])===2?12:/主題曲|主题曲|插曲|片頭|片头|片尾|電影|电影|電視|电视|劇|剧|動畫|动画|廣告|广告|ost|練習|练习|熱門|不熟/i.test(paren[2])?-20:9,'ta');
 // 只用空格隔開：每個空格都切切看。英文歌名配中文歌手（Fly Away 梁靜茹）切在換文字的地方；其他的歌手名字越短越好
 const words=line.split(' '),west=/^[\u0000-\u024f\u2000-\u206f]+$/,all=west.test(line);
 if(words.length>1&&words.length<=12){
  for(let i=1;i<words.length;i++){const l=words.slice(0,i).join(' '),r=words.slice(i).join(' ');if(all&&words.length>2&&index.singers(l)!==2&&index.singers(r)!==2)continue;
   const turn=west.test(words[i-1])!==west.test(words[i])&&(west.test(l)||west.test(r))?4:0,base=(words.length===2&&!all?6:3)+turn;
   const {rest}=sortParts([l,r]);if(rest.length<2){both('space',[l,r],base);continue;}
   offer('space',l,r,base-(words.length-i-1)*1.5,'ta');offer('space',r,l,base-(i-1)*1.5,'at');}
  if(words.length>2&&words.length<6&&!all)both('space',words,3);}
 // 全部黏在一起：小幸運田馥甄。歌名、歌手都要對得上曲庫才切；整份都是這樣寫的，認得歌手就切
 if(words.length===1&&!best.pair&&!index.named(line).length&&len(line)<=24){const c=[...line];for(let i=1;i<c.length;i++){const l=c.slice(0,i).join(''),r=c.slice(i).join('');if(index.pair(l,r)===2)offer('glue',l,r,3,'ta');if(index.pair(r,l)===2)offer('glue',r,l,3,'at');if(habit?.glued){if(len(r)>1&&index.person(r))offer('glue',l,r,3,'ta');if(len(l)>1&&index.person(l))offer('glue',r,l,3,'at');}}}
 // 一長串、完全沒認出來的句子（大家好這是我的歌單…）
 best.odd=!best.pair&&!index.named(best.title).length&&(!best.artist||index.singers(best.artist)<2)&&len(line)>26&&/[\u3400-\u9fff]/.test(line);
 return best;
}
const nameLike=text=>{const t=String(text).trim(),n=len(fold(t)),all=singersOf(t);if(all.length>1&&all.every(x=>/^[\u3400-\u9fff·・]{2,4}$/.test(x)))return 2;if(/^[\u3400-\u9fff·・]+$/.test(t))return n>=2&&n<=4?2:n>=6?-3:0;return /^[\u0000-\u024f]+$/.test(t)&&/\s(?:[a-z]|I\b|I')/.test(t)?-5:0;};
const cleanEnds=s=>trim(String(s??'').replace(/^[《「『〈“"]([^》」』〉”"]*)[》」』〉”"]$/,'$1'));
// 語言、歌手類型、版本、新練這幾欄先挑出來，剩下的才是歌名和歌手
function sortParts(parts){
 const rest=[],extra={tags:[]};
 for(const p of parts){
  const t=trim(p);if(!t)continue;
  if(parts.length>1){const meta=metaOf(t,parts.length>2);if(meta){Object.assign(extra,meta);continue;}const v=versionOf(t);if(v!==null){extra.version=v;continue;}if(/^(?:新練|新练|新歌|new)$/i.test(t)){extra.isNew=true;continue;}if(/^[#＃]/.test(p.trim())||parts.length>2&&STYLES.has(fold(t))){extra.tags.push(...listOf(t));continue;}if(parts.length>2&&/^\d{1,4}$/.test(t))continue;}
  rest.push(t);
 }
 // 全部都被當成語言、版本（歌名就叫「中文」）→ 當作沒挑
 return rest.length?{rest,extra}:{rest:parts.map(trim).filter(Boolean),extra:{tags:[]}};
}

// ── 表格（Excel、試算表、GPT 給的表）──
function readTable(lines,index){
 const pipes=lines.filter(x=>/[｜|\t]/.test(x.raw)).length;let split=null;
 if(pipes>=lines.length*.6)split=raw=>raw.replace(/^\s*[|｜]/,'').replace(/[|｜]\s*$/,'').split(/[｜|\t]/).map(c=>c.replace(/^"(.*)"$/s,'$1').trim());
 else if(/[,，]/.test(lines[0].raw)&&lines[0].raw.split(/[,，]/).filter(headOf).length>1)split=raw=>raw.split(/[,，]/).map(c=>c.replace(/^"(.*)"$/,'$1').trim());
 if(!split)return null;
 const legacy=/｜/.test(lines.find(x=>/[｜|\t]/.test(x.raw))?.raw||''),skipped=[];
 let grid=lines.map(x=>({...x,cells:split(x.raw)})).filter(x=>x.cells.some(c=>/[\p{L}\p{N}]/u.test(c)));
 if(!grid.length)return null;
 const width=Math.max(...grid.map(x=>x.cells.length));if(width<2)return null;
 // 標題列：前三列裡，至少兩格是「歌名、歌手…」，或第一格就是歌名
 let roles=null;const at=grid.slice(0,3).findIndex(x=>{const h=x.cells.map(headOf);return h.includes('title')&&(h.filter(Boolean).length>1||x.cells.filter(Boolean).length===1);});
 if(at>=0){roles=grid[at].cells.map(headOf);const seen=new Set();roles=roles.map(r=>r&&(r==='tags'||!seen.has(r))?(seen.add(r),r):'');grid=grid.slice(at+1);}
 const col=c=>grid.map(x=>x.cells[c]||'').filter(Boolean),share=(list,fn)=>list.length?list.filter(fn).length/list.length:0;
 const stats=Array.from({length:width},(_,c)=>{const list=col(c);return {n:list.length,title:share(list,t=>index.named(t).length>0),artist:share(list,t=>index.singers(t)===2),lang:share(list,t=>metaOf(t,true)?.lang),type:share(list,t=>{const m=metaOf(t,true);return m?.type&&!m.lang;}),no:share(list,t=>/^\d{1,4}[.、]?$/.test(t)),same:list.length?1-new Set(list.map(fold)).size/list.length:0};});
 if(!roles?.includes('title')||!roles.includes('artist')){
  const kept=roles||[];roles=Array.from({length:width},(_,c)=>kept[c]||(stats[c].no>=.8?'no':stats[c].lang>=.5&&stats[c].title<.3?'lang':stats[c].type>=.5&&stats[c].title<.3?'type':''));
  const free=roles.map((r,c)=>!r||r==='title'||r==='artist'?c:-1).filter(c=>c>=0&&stats[c].n);let top=null;
  for(const i of free)for(const j of free){if(i===j||roles[i]==='artist'||roles[j]==='title')continue;const hits=share(grid.filter(x=>x.cells[i]&&x.cells[j]),x=>index.pair(x.cells[i],x.cells[j])>0);const score=hits*3+stats[i].title+stats[j].artist*1.5+(stats[j].same-stats[i].same)*.8+(i<j?.12:0)-Math.abs(i-j)*.03;if(!top||score>top.score)top={i,j,score,hits};}
  // 一格一首、好幾欄都是歌的歌單（每一欄一種語言或一位歌手）
  const cells=grid.flatMap(x=>x.cells.filter(Boolean)),alone=cells.filter(c=>{const r=readLine(c,index,null);return r?.pair===2||index.named(c).length>0&&index.singers(c)!==2;}).length;
  // 曲庫大多不認識的：每一格裡面自己就隔成兩段（烏梅子醬 李榮浩），也是一格一首
  const inner=share(cells,c=>/[^\s][\s／/－—–(（-]+[^\s]/.test(c)&&/[^\u0000-\u024f]/.test(c));
  if(free.length>1&&(alone>grid.length*.8&&(!top||alone>(top.hits*grid.length)*1.6+grid.length*.4)||inner>=.6&&(top?.hits||0)<.1)){
   const flat=[];for(const c of free){const first=grid[0].cells[c]||'';for(const x of grid)if(x.cells[c])flat.push({line:x.line,raw:x.cells[c]});if(first&&flat.length)flat.push({line:0,raw:''});}
   const out=readSongList(flat.map(x=>x.raw).join('\n'),index),order=flat.filter(x=>x.raw);let k=0;for(const r of out.rows){const f=order.slice(k).findIndex(x=>x.raw.trim()===r.raw);if(f>=0){r.line=order[k+f].line;k+=f;}}
   return {rows:out.rows,skipped:out.skipped};
  }
  if(top){roles=roles.map((r,c)=>c===top.i?'title':c===top.j?'artist':r==='title'||r==='artist'?'':r);
   // 沒有標題列、照網站原本的順序（歌名｜歌手｜語言｜歌手類型｜標籤｜新練｜碎碎念｜版本）
   if(!kept.length&&top.i===0&&top.j===1&&(legacy||width>=5))roles=roles.map((r,c)=>r||LEGACY[c]||'');}
  else if(free.length===1)roles[free[0]]='title';
 }
 const T=roles.indexOf('title'),A=roles.indexOf('artist');if(T<0)return null;
 // 歌手那欄是合併儲存格（只有第一列有字）→ 往下補
 if(A>=0&&A<T){const gaps=share(grid,x=>!x.cells[A]);if(gaps>.3&&grid[0].cells[A]){let last='';for(const x of grid){if(x.cells[A])last=x.cells[A];else x.cells[A]=last;}}}
 const rows=[],habit=A<0?habitOf(grid.filter(x=>x.cells[T]).map(x=>({text:x.cells[T]})),index):null;let ctx={artist:'',lang:'',type:'',hint:''};
 for(const x of grid){
  const cell=k=>{const c=roles.indexOf(k);return c<0?'':x.cells[c]||'';},filled=x.cells.filter(Boolean);
  if(/^[\s:|｜-]+$/.test(x.raw))continue;
  // 只有一格有字的列：可能是標題（台語、周杰倫）
  if(filled.length===1){const head=headingOf(filled[0],index,'')||(metaOf(filled[0])?{...metaOf(filled[0])}:null);if(head){ctx={artist:'',lang:'',type:'',hint:'',...head};skipped.push(x);continue;}}
  let raw=dropNumber(cell('title'),false),typed=cell('artist');if(!raw&&!typed){skipped.push(x);continue;}
  if(!raw&&typed){raw=typed;typed='';}
  let r;
  if(!typed){const one=readLine(raw,index,habit);r=one?{title:one.title,artist:one.artist||ctx.artist,version:one.version,lang:one.lang,type:one.type}:{title:raw,artist:ctx.artist};}
  else{const t=takeVersion(cleanEnds(raw.replace(MARK,' '))),a=takeVersion(cleanEnds(typed.replace(MARK,' ')));let singer=a.text,more={};
   if(index.singers(singer)!==2){const bits=singer.split(/\s+/);while(bits.length>1){const meta=metaOf(bits.at(-1),bits.length>2);if(!meta)break;more={...meta,...more};bits.pop();}singer=bits.join(' ');}
   r={title:t.text||raw,artist:singer,version:t.version??a.version??'',...more};}
  const meta=metaOf(cell('lang'),true),kind=metaOf(cell('type'),true),typedLang=cell('lang');
  rows.push({line:x.line,raw:x.cells.filter(Boolean).join('｜'),title:r.title,artist:r.artist||'',lang:meta?.lang||r.lang||(typedLang&&len(typedLang)<=8&&!/[、,，/]/.test(typedLang)&&!STYLES.has(fold(typedLang))&&!TYPES.has(fold(typedLang))?typedLang:'')||ctx.lang,type:kind?.type||meta?.type||r.type||ctx.type,
   tags:roles.flatMap((role,c)=>role==='tags'?listOf(x.cells[c]):[]),isNew:yes(cell('isNew')),murmur:cell('murmur').slice(0,40),version:versionOf(cell('version'))??(cell('version')||r.version||''),hint:r.artist?'':ctx.hint});
 }
 return {rows,skipped};
}

// 收尾：歌名前後的符號拿掉；同一首貼兩次只算一次
function finish(rows){
 const seen=new Map(),out=[];
 for(const r of rows){
  r.title=cleanEnds(r.title).slice(0,200);r.artist=trim(r.artist).slice(0,200);if(!fold(r.title))continue;
  const key=loose(bareTitle(r.title))+'|'+singersOf(r.artist).map(fold).sort().join('/')+'|'+kindOf(r.version),old=seen.get(key);
  if(old){old.times=(old.times||1)+1;old.tags=[...new Set([...old.tags,...r.tags])];continue;}
  seen.set(key,r);out.push(r);
 }
 return out;
}

// ── 分堆 ──
// mine：這位主播歌本裡的歌 [{title,artist,version,catalogVariantId}]
// 回傳 state：have 歌本已經有｜same 曲庫有｜ask 要看一下｜new 曲庫沒有
//  ask 的原因 why：title 歌名像打錯｜singer 歌手像打錯｜others 曲庫這首是別人唱的｜which 沒寫歌手、有好幾位唱過｜artist 沒寫歌手、曲庫也沒有｜odd 看不懂這一行
export function createSongSorter(index,mine=[]){
 const own=new Map(),ids=new Set(mine.map(s=>s.catalogVariantId).filter(Boolean));
 for(const s of mine)for(const k of keys(s.title)){const list=own.get(k);if(list)list.push(s);else own.set(k,[s]);}
 const canon=name=>index.who(name)?.name||name;
 const have=(title,artist,version)=>{const list=new Set();for(const k of keys(title))for(const s of own.get(k)||[])list.add(s);const names=singersOf(artist).map(canon);
  return [...list].find(s=>{const other=singersOf(s.artist).map(canon);return names.length&&names.every(n=>other.some(o=>sameSinger(n,o)))&&same(kindOf(s.version),kindOf(version));});};
 const same=(a,b)=>a===b||(!a||a==='cover')&&(!b||b==='cover');
 const order=(a,b)=>(kindOf(a.version)?1:0)-(kindOf(b.version)?1:0)||b.uses-a.uses;
 // 同一首歌（同歌名、同歌手）的幾個版本裡，挑主播要的那個；沒寫版本就拿原版
 const pick=(list,version)=>{const want=kindOf(version),ok=list.filter(r=>same(kindOf(r.version),want));return ok.sort((a,b)=>(kindOf(a.version)===want?0:1)-(kindOf(b.version)===want?0:1)||order(a,b))[0]||(want?null:[...list].sort(order)[0]||null);};
 const show=r=>({id:r.id,title:r.title,artist:r.artist,version:r.version,...(ids.has(r.id)?{mine:true}:{})});
 const groups=list=>{const out=new Map();for(const r of list){const k=singersOf(r.artist).map(fold).sort().join('/');if(!out.has(k))out.set(k,[]);out.get(k).push(r);}return [...out.values()].sort((a,b)=>Math.max(...b.map(x=>x.uses))-Math.max(...a.map(x=>x.uses)));};
 // 曲庫裡跟這首有關的：同歌名的，加上同一位（或名字很像的）歌手、歌名很像的
 function related(title,artist){
  const out=new Set(index.named(title)),near=loose(bareTitle(title));
  for(const n of singersOf(artist)){const p=index.who(n);if(p)for(const r of p.rows)out.add(r);}
  for(const r of index.rows)if(!out.has(r)&&close(near,r))out.add(r);
  return [...out];
 }
 const bare=new Map(),letters=text=>new Set(text);
 const close=(near,r)=>{let b=bare.get(r);if(!b){const t=loose(bareTitle(r.title));b={t,n:len(t),set:letters(t)};bare.set(r,b);}const n=len(near);if(n<3||Math.abs(b.n-n)>2)return false;let hit=0;for(const c of new Set(near))if(b.set.has(c))hit++;return hit>=Math.min(n,b.n)-2&&nearTitle(near,b.t);};
 return function sort(row){
  const {title,artist,version=''}=row,done=(state,more={})=>({state,...more}),found=r=>ids.has(r.id)||have(r.title,r.artist,r.version)?done('have',{match:show(r)}):null;
  if(row.odd)return done('ask',{why:'odd',options:[]});
  if(!artist){
   const list=index.named(title),sets=groups(list);
   if(sets.length===1){const r=pick(sets[0],version);if(r)return found(r)||done('same',{match:show(r),filled:true,lang:r.lang});}
   // 沒寫歌手，但歌本裡剛好就一首同名的 → 就是那首
   if(sets.length>1){const mineToo=sets.map(s=>s.find(r=>ids.has(r.id))).filter(Boolean);if(mineToo.length===1)return done('have',{match:show(mineToo[0])});return done('ask',{why:'which',options:sets.map(s=>pick(s,version)||s[0]).slice(0,8).map(show)});}
   const own1=have1(title);if(own1)return done('have',{match:{title:own1.title,artist:own1.artist,version:own1.version||''}});
   const near=loose(bareTitle(title)),alike=index.rows.filter(r=>close(near,r)).sort((a,b)=>distance(near,bare.get(a).t)-distance(near,bare.get(b).t)||b.uses-a.uses);
   return done('ask',{why:'artist',options:groups(alike).map(s=>pick(s,version)||s[0]).slice(0,3).map(show)});
  }
  const names=singersOf(artist),aka=Object.fromEntries(names.map(n=>[n,index.who(n)?[index.who(n).name,...index.who(n).aka]:[]])),list=related(title,artist),verdict=judgeSong({title,artist,aka},list.map(r=>[r.title,r.artist,r.id]));
  const byId=id=>list.find(r=>r.id===id),options=(verdict.options||[]).map(o=>byId(o.id)).filter(Boolean);
  if(verdict.kind==='ok'){
   const hit=byId(verdict.match.id),family=index.named(hit.title).filter(r=>singersOf(r.artist).map(fold).sort().join('/')===singersOf(hit.artist).map(fold).sort().join('/')),r=pick(family.length?family:[hit],version);
   if(r)return found(r)||done('same',{match:show(r)});
   // 曲庫有這首，但沒有這個版本（DJ版、現場版）→ 當成新的版本
   return have(title,artist,version)?done('have',{}):done('new',{version:true,near:show(hit)});
  }
  if(have(title,artist,version))return done('have',{});
  if(verdict.kind==='none')return done('new');
  const sets=groups(options).map(s=>pick(s,version)||s[0]).map(show);
  return done('ask',{why:verdict.kind,...(verdict.typo?{typo:true}:{}),options:sets.slice(0,5)});
 };
 function have1(title){const list=new Set();for(const k of keys(title))for(const s of own.get(k)||[])list.add(s);return list.size===1?[...list][0]:null;}
}

// 新歌的語言、歌手類型：主播寫了就照她的；沒寫就看文字，再看這位歌手在曲庫裡大多唱什麼
export function guessDetails(row,index){
 const text=row.title+' '+row.artist,people=singersOf(row.artist).map(index.who).filter(Boolean),most=(pick,n=2)=>{const count=new Map();for(const p of people)for(const r of p.rows){const v=pick(r);if(v)count.set(v,(count.get(v)||0)+1);}const [top]=[...count].sort((a,b)=>b[1]-a[1]);return top&&top[1]>=n&&top[1]>=[...count.values()].reduce((a,b)=>a+b,0)*.7?top[0]:'';};
 const lang=row.lang||(/[ぁ-ゖァ-ヺ]/.test(text)?'日語':/[\uac00-\ud7a3]/.test(text)?'韓語':'')||most(r=>r.lang)||(/^[\u0000-\u024f\u2000-\u206f]+$/.test(row.title)&&/^[\u0000-\u024f\u2000-\u206f]*$/.test(row.artist)?'英語':'華語');
 const names=singersOf(row.artist),solo=names.length===1&&people.length===1?most(r=>r.names.length===1?r.type:'',1):'';
 return {lang,type:row.type||(['男歌手','女歌手','團體／樂團'].includes(solo)?solo:'其他')};
}
// 曲庫認識的歌手用曲庫的寫法（aMEI張惠妹 → 張惠妹）；不認識的照原字
export const officialArtist=(artist,index)=>{const names=singersOf(artist);return names.length&&names.every(n=>index.who(n))?names.map(n=>index.who(n).name).join('/'):String(artist).trim();};
