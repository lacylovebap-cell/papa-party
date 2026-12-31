// 主播自己確認歌本裡的錯字（01.01-CONFIRM.1）：哪些要問、怎麼問。畫面和伺服器用同一套，只比對文字，不連網路。
// 核對過、系統沒辦法自己放進共同曲庫的歌分兩種：
//   ask  真的像打錯的 → 一張一張問，按一下就是答案
//   rest 只是查不到、或查到別人也唱過 → 看起來沒打錯，收成一行，一次確認
import {fold,loose,bareTitle,singersOf,distance,len,nearTitle,sameSinger} from './song-match.js?v=12.28-IMP.1';

const TYPED=['','其他'];
// 名字只差一個字，或其中一個是另一個少打了一段（石白／石白其、Jocelyn／Jocelyn 9.4.0）
export function nearName(a,b){
 const x=fold(a),y=fold(b);if(!x||!y||x===y)return false;const m=Math.min(len(x),len(y)),d=distance(x,y);
 if(/^[a-z0-9]+$/.test(x+y))return m>=4&&(d<=1||x.startsWith(y)||y.startsWith(x));
 return m>=2&&(d===1||m>=3&&(x.includes(y)||y.includes(x)));
}
const sameTitle=(a,b)=>loose(bareTitle(a))===loose(bareTitle(b));
// 歌名多了「·2024」這種年份、版本的，不算打錯
const onlyTail=(a,b)=>{const x=fold(a),y=fold(b),[s,l]=len(x)<len(y)?[x,y]:[y,x];return l.startsWith(s)&&/^[a-z0-9]+$/.test(l.slice(s.length));};

// 一首歌：{group:'ask'|'rest', kind, picks:[{title,artist,type,id}], sure}
//  kind：singer 歌手像打錯｜title 歌名像打錯｜person 別的主播也有這首，歌手寫法不一樣｜check 其他要看一眼的
export function sortSong(row){
 const f=row.found||{},one=singersOf(row.artist).length===1,all=(f.options||[]).filter(o=>o&&o.title&&o.artist);
 const near=one?all.filter(o=>sameTitle(o.title,row.title)&&singersOf(o.artist).length===1&&nearName(o.artist,row.artist)):[];
 // 查到的就是這位歌手、這首歌，只是跟別人一起掛名 → 沒打錯
 if(near.length){const x=fold(row.artist),y=fold(near[0].artist);return {group:'ask',kind:'singer',picks:near.slice(0,2),sure:near.length===1&&Math.max(len(x),len(y))>=3&&distance(x,y)===1};}
 const title=all.filter(o=>singersOf(o.artist).some(a=>singersOf(row.artist).some(b=>sameSinger(a,b)))&&!sameTitle(o.title,row.title)&&nearTitle(loose(bareTitle(o.title)),loose(bareTitle(row.title)))&&!onlyTail(o.title,row.title));
 if(title.length)return {group:'ask',kind:'title',picks:title.slice(0,2),sure:title.length===1&&distance(loose(title[0].title),loose(row.title))===1};
 // 曲庫已經有同名的歌、歌名又長到不太會撞名 → 可能是同一首，只是歌手寫法不一樣
 const person=all.filter(o=>o.id&&sameTitle(o.title,row.title)&&len(loose(row.title))>=6);
 if(person.length)return {group:'ask',kind:'person',picks:person.slice(0,1),sure:false};
 if(f.version||f.cover||f.kind==='twin')return {group:'ask',kind:'check',picks:all.slice(0,1),sure:false};
 return {group:'rest',kind:f.kind||'none',picks:[],sure:false};
}

// 整份：同一個錯字的好幾首併成一張（周信哲 → 周興哲，兩首一起改）
export function sortSongs(rows){
 const cards=[],rest=[];
 for(const row of rows||[]){
  const s=sortSong(row);if(s.group==='rest'){rest.push(row);continue;}
  const key=s.kind==='singer'&&s.sure?'s:'+fold(row.artist)+'>'+fold(s.picks[0].artist):'',same=key&&cards.find(c=>c.key===key);
  if(same)same.rows.push(row);else cards.push({...s,key,id:row.id,rows:[row]});
 }
 // 看起來一定是打錯的放前面，要想一下的放後面
 cards.sort((a,b)=>Number(b.sure)-Number(a.sure));
 return {cards,rest,asks:cards.reduce((n,c)=>n+c.rows.length,0)};
}
export const needType=(row,artistChanged,type='')=>!type&&!artistChanged&&TYPED.includes(row.performerType||'')&&singersOf(row.artist).length===1;

// 阿碧講的那一句：只講像打錯的；沒有像打錯的，才講要順手確認的
export const sayText=({asks,rest})=>asks?asks+' 首歌好像打錯字，看一下喵':rest?rest+' 首歌查不到，有空看一下喵':'';

// 打的跟查到的並排比，標出不一樣的字：[[字, 不一樣], …]
export function marks(a,b){
 const x=[...String(a||'')].slice(0,80),y=[...String(b||'')].slice(0,80),n=x.length,m=y.length,L=Array.from({length:n+1},()=>new Array(m+1).fill(0));
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=x[i]===y[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
 const A=x.map(c=>[c,true]),B=y.map(c=>[c,true]);let i=0,j=0;
 while(i<n&&j<m){if(x[i]===y[j]){A[i++][1]=false;B[j++][1]=false;}else if(L[i+1][j]>=L[i][j+1])i++;else j++;}
 return [A,B];
}
