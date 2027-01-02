// 新增玩家時，名單裡有沒有很像的人。只比文字，不連網路；名單是這台手上本來就有的那一份。
// 比得出來：名字或以前的名字一樣、多打少打幾個字、大小寫、繁簡、表情符號、念起來一樣、有一個少見的字一樣（鴨餅＝大鴨買二送一）。
// 比不出來：換了一個完全不一樣的名字，而且以前的名字也沒記。那種只有填平台 ID 才對得到。
import {toSimple} from './han-simple.js?v=12.28-IMP.1';
import {soundOf} from './han-sound.js?v=1.3-SAME.1';
const size=s=>[...s].length,han=s=>/^\p{Script=Han}+$/u.test(s),latin=s=>/^[a-z0-9]+$/.test(s);
// 看不見的字、標點、表情符號、裝飾用的 ฅ 都不算；整個名字都是符號就照原樣比
export const nameKey=value=>{const text=toSimple(String(value??'').normalize('NFKC').toLowerCase().normalize('NFD').replace(/([a-z])\p{M}+/gu,'$1').normalize('NFC'));return text.replace(/[^\p{L}\p{N}]|ฅ/gu,'')||text.replace(/\s+/g,'');};
const idKey=value=>String(value??'').normalize('NFKC').trim().toLowerCase();
// 一格裡寫好幾個名字的（Kevin/凱文）拆開來比；後面註記的男女不算名字
const NOTE=new Set(['女','男','女生','男生']);
const parts=value=>{const all=[String(value??''),...String(value??'').split(/[\/／\\、,，;；|｜_＿]+/)].map(nameKey).filter(Boolean);return [...new Set(all)].filter((x,i)=>!i||!NOTE.has(x));};
// 多打幾個一樣的字：Mooo、MOO、mo 算同一個；整個名字重複：LaLa＝La
const squeeze=key=>key.replace(/(.)\1+/gu,'$1'),unit=key=>/^(.{2,}?)\1+$/u.exec(key)?.[1]||key;
// 台灣常常不分的音：ㄓㄗ、ㄔㄘ、ㄕㄙ、ㄣㄥ
const blur=sound=>sound.replace(/^([zcs])h/,'$1').replace(/([ei])ng$/,'$1n');
const sounds=key=>{const list=[...key].map(soundOf);return han(key)&&list.every(Boolean)?list:null;};
/** 差幾個字（相鄰兩個字打反算一個）；超過 limit 就不用再算 */
function apart(a,b,limit){
 const x=[...a],y=[...b];if(Math.abs(x.length-y.length)>limit)return limit+1;
 let prev=[],row=Array.from({length:y.length+1},(_,i)=>i);
 for(let i=1;i<=x.length;i++){const next=[i];for(let j=1;j<=y.length;j++){next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(x[i-1]===y[j-1]?0:1));if(i>1&&j>1&&x[i-1]===y[j-2]&&x[i-2]===y[j-1])next[j]=Math.min(next[j],prev[j-2]+1);}prev=row;row=next;}
 return row[y.length];
}
const TITLE=/(?:先生|小姐|哥哥|姐姐|弟弟|妹妹|老师|大叔|阿姨)$/u;
/** 兩個名字有多像：0 不像，越大越像 */
export function nameScore(a,b){
 if(!a||!b)return 0;if(a===b)return 100;
 const [short,long]=size(a)<=size(b)?[a,b]:[b,a],n=size(short);
 if(squeeze(a)===squeeze(b)||unit(a)===unit(b))return 90;
 if(n>=(latin(short)?3:2)&&long.includes(short))return 80;
 const sa=sounds(a),sb=sounds(b);
 if(sa&&sb&&sa.length===sb.length&&sa.every((s,i)=>blur(s)===blur(sb[i])))return 75;
 if(latin(a)!==latin(b)){const word=latin(a)?a:b,said=(latin(a)?sb:sa)?.join('');if(said&&said.length>2&&said===word)return 70;}
 const bare=short.replace(TITLE,''),other=long.replace(TITLE,'');
 if(size(bare)>=(latin(short)?4:3)&&apart(bare,other,1)<=1)return 65;
 if(n>=8&&apart(a,b,2)<=2)return 60;
 return 0;
}
// 太常見的字，一樣也不代表什麼
const COMMON=new Set(toSimple('小大老阿子仔兒哥姐弟妹爸媽公主王先生人的了是不我你妳他她有在一二三四五六七八九十又也就要會來去很好喵貓狗寶'));
const rare=keys=>new Set(keys.flatMap(k=>[...k]).filter(c=>/\p{Script=Han}/u.test(c)&&!COMMON.has(c)));
/**
 * 名單裡很像的人，最像的排前面。
 * players：玩家名單（封存的不算）；name、names：正在填的名字和曾用名；ids：正在填的平台 ID；except：正在編輯的那一位
 * 回 [{player, by:'id'|'same'|'near'|'sound'|'char', hit:對到的那個名字, typed:正在填的那個, chars:一樣的字}]
 * 有一模一樣的，就不再列「只有一個字一樣」的。
 */
export function likePlayers(players,{name='',names=[],ids=[],except='',limit=4}={}){
 const typed=[name,...names].map(x=>String(x??'').trim()).filter(Boolean),want=typed.flatMap(t=>parts(t).map(key=>({key,text:t}))),wantIds=new Set(ids.map(idKey).filter(x=>x&&x!=='未知'));
 if(!want.length&&!wantIds.size)return [];
 const rows=(players||[]).filter(p=>p&&!p.archived&&p.playerId!==except).map(p=>{const all=[...new Set([p.name,...(p.names||[])].map(x=>String(x??'').trim()).filter(Boolean))];return {p,names:all.map(text=>({text,keys:parts(text)}))};}),out=[];
 // 「少見的字」：名單裡只有三位以內有這個字
 const mine=rare(want.map(w=>w.key)),count=new Map();
 for(const r of rows)for(const c of rare(r.names.flatMap(x=>x.keys)))if(mine.has(c))count.set(c,(count.get(c)||0)+1);
 for(const r of rows){
  const owner=(r.p.ids||[]).some(id=>wantIds.has(idKey(id)));let best={score:0,hit:'',typed:''};
  for(const x of r.names)for(const k of x.keys)for(const w of want){const score=nameScore(w.key,k);if(score>best.score)best={score,hit:x.text,typed:w.text};}
  if(!best.score)for(const x of r.names)for(const k of x.keys)for(const w of want){
   const same=[...rare([k])].filter(c=>w.key.includes(c)&&count.get(c)<=3);
   if(same.length&&same.length*2>=Math.min(size(k),size(w.key))&&same.length*10>best.score)best={score:Math.min(40,same.length*10),hit:x.text,typed:w.text,chars:[...x.text].filter(c=>same.includes(nameKey(c))).filter((c,i,a)=>a.indexOf(c)===i).join('')};}
  if(owner||best.score)out.push({player:r.p,by:owner?'id':best.score===100?'same':best.score===75||best.score===70?'sound':best.score>=50?'near':'char',hit:best.hit,typed:best.typed,chars:best.chars||'',score:owner?200:best.score});
 }
 const exact=out.some(x=>x.score>=100);
 return out.filter(x=>!exact||x.by!=='char').sort((a,b)=>b.score-a.score||size(a.hit)-size(b.hit)).slice(0,limit).map(({score,...row})=>row);
}
/** 選了原本那位，要幫他補上什麼：沒記過的名字、沒記過的平台 ID、他還沒有的認證 */
export function playerAddition(player,{name='',names=[],ids=[],certification=''}={}){
 const have=new Set([player.name,...(player.names||[])].map(x=>String(x??'').trim())),haveIds=new Set((player.ids||[]).map(idKey)),fresh=(list,seen,key=x=>x)=>[...new Set(list.map(x=>String(x??'').trim()).filter(Boolean))].filter(x=>!seen.has(key(x)));
 return {names:fresh([name,...names],have),ids:fresh(ids,haveIds,idKey).filter(x=>x!=='未知'),certification:!player.certification&&String(certification||'').trim()||''};
}
