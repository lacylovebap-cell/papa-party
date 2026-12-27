// 歌名、歌手是不是同一個（12.28-IMP.1 從 song-check.js 搬出來）：批量匯入（瀏覽器）和新歌核對（伺服器）用同一套，不會一邊說一樣、一邊說不一樣。
// 只比對文字，不連網路。改這裡，兩邊都會變；伺服器要重新打包才會用到新的。
import {toSimple} from './han-simple.js?v=12.28-IMP.1';

const PAIR=/[（(【〈《<\[「『“"][^()（）【】〈〉《》<>\[\]「」『』“”"]*[）)】〉》>\]」』”"]/gu;
const SPLIT=/[／\/、,，;；&＆+＋×|]|\s(?:feat|ft|with|and|和|與|x|vs)\.?\s/iu;
export const len=s=>[...s].length;
const latin=s=>/^[a-z0-9]+$/.test(s);
// 大小寫、標點、空格、重音符號（Céline＝Celine）都不算
export const plain=s=>String(s??'').normalize('NFKC').toLowerCase().normalize('NFD').replace(/([a-z])\p{M}+/gu,'$1').normalize('NFC').replace(/[\p{P}\p{S}\s]/gu,'');
// 只差在繁簡、你妳、數字寫法的，算同一個字：痴＝癡、三十六＝36
const DIGIT={零:0,〇:0,一:1,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9},UNIT={十:10,百:100,千:1000};
const number=run=>{const c=[...run];if(!c.some(x=>UNIT[x]))return c.map(x=>DIGIT[x]).join('');let total=0,one=0;for(const x of c){if(UNIT[x]){total+=(one||1)*UNIT[x];one=0;}else one=DIGIT[x];}return String(total+one);};
export const fold=s=>toSimple(plain(s)).replace(/[妳着衞褔]/g,c=>({妳:'你',着:'著',衞:'卫',褔:'福'})[c]);
export const loose=s=>fold(String(s??'').replace(/℃|°\s*[cC]?/g,'度')).replace(/[零〇一二三四五六七八九十百千]{2,}/gu,number);
// 去掉括號裡的說明：《I Do (電視劇《微笑pasta》插曲)》→ I Do
export const bareTitle=title=>{let a=String(title??''),b;for(let i=0;i<6;i++){b=a.replace(PAIR,' ');if(b===a)break;a=b;}a=a.replace(/[（(【\[][^）)】\]]*$/u,' ').replace(/\s-\s.*$/,'').trim();return fold(a)?a:String(title??'');};
// 兩種文字一起寫的歌名（유리구슬 Glass Bead）：其中一種就是正式歌名，不算打錯
export const halves=title=>String(title??'').match(/[\p{Script=Latin}\d'’.\- ]+|[^\p{Script=Latin}\d'’.\- ]+/gu)?.map(loose).filter(x=>len(x)>1)||[];
const inside=title=>[...String(title??'').matchAll(/[（(【〈《<\[「『]([^()（）【】〈〉《》<>\[\]「」『』]+)[）)】〉》>\]」』]/gu)].map(m=>m[1]);
export const keys=(title,f=loose)=>new Set([bareTitle(title),title,...inside(title)].map(f).filter(Boolean));
// 歌手拆開；名字後面括號的補充先拿掉：小峯峯(陳峯) → 小峯峯
export const singersOf=artist=>{const all=String(artist??''),bare=all.replace(PAIR,' ');return (fold(bare)?bare:all).split(SPLIT).map(x=>x.trim()).filter(x=>fold(x));};
const guests=title=>{const m=String(title??'').match(/(?:feat|ft|with)\.?\s+([^()（）\[\]【】]+)/iu);return m?singersOf(m[1]):[];};
export const distance=(x,y)=>{const a=[...x],b=[...y];let p=[0,...b.map((_,i)=>i+1)];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(q[j-1]+1,p[j]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q;}return p[b.length];};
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
