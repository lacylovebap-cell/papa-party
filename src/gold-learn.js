// 12.26-GOLD.1 金牌綁學歌（怕怕 2026-12-26）：一面金牌學一首歌，綁過的那面就不能再拿去學別首。
// 綁定記在那筆存歌上（ledger.learn），歌名、歌手一起留底，以後歌改名、搬走都還查得到。
// 「練到哪、哪天學會」不另外存，直接看待練區、許願池、歌本現在的樣子，三個地方才不會各說各話。
// 這個檔只有規則，沒有畫面；網頁和伺服器用同一份。
export const GOLD_UNIT=10;
const songKey=x=>{const part=v=>String(v??'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');return part(x?.title)+'|'+part(x?.artist);};
export const sameSong=(a,b)=>!!a?.title&&!!b?.title&&songKey(a)===songKey(b);
// 這筆存歌是幾面金牌：10 首一面，一次存 20、30 首就是 2、3 面；8、9、11 首那種也算一面。
// 以前一次輸入一大筆的，可以自己寫裡面有幾面（goldCount），首數不變；有些歌早就唱掉了，所以面數可以比首數算出來的多。
export const autoGoldCount=amount=>Math.max(1,Math.floor(Number(amount)/GOLD_UNIT)||0);
export const goldCount=l=>l?.gold===true&&!l.voided_at&&Number(l.amount)>0?(Number.isInteger(l.goldCount)&&l.goldCount>0?l.goldCount:autoGoldCount(l.amount)):0;
// 這筆存歌綁了哪些歌。12/24 起在許願池標過「附金牌」、還沒寫進存歌的，也算在裡面。
export function goldLinks(s,l){
 const own=Array.isArray(l?.learn)?l.learn:[],old=(s.wishes||[]).filter(w=>l&&w.gold?.ledgerId===l.id&&!own.some(x=>x.wishId===w.id));
 return [...own,...old.map(w=>({id:'w:'+w.id,wishId:w.id,title:w.title,artist:w.artist,at:w.gold.at}))];
}
const wishLearned=w=>w?.status==='已學會'?[...(w.events||[])].reverse().find(e=>e.to==='已學會')?.at||'':null;
const itemLearned=x=>!!x&&(!!x.learnedAt||x.learned===true);
// 一次把待練區、許願池、歌本排好索引，再看每一面金牌。state 可以是主播端的畫面資料，也可以是伺服器的整份資料。
export function goldView(s){
 const zone=s.settings?.practiceZone||[],wishes=s.wishes||[],songs=s.songs||[],index=(rows,key)=>{const map=new Map();for(const x of rows){const k=key(x);if(!map.has(k))map.set(k,x);}return map;};
 const zoneId=index(zone,x=>x.id),zoneKey=index(zone,songKey),wishId=index(wishes,x=>x.id),songId=index(songs,x=>x.songId),songByKey=index(songs,songKey);
 // done 學會了（by 看哪裡知道的；歌本裡的歌不知道哪天學會，不亂寫日期）、doing 還在學、gone 歌已經不在待練區也沒學會（金牌回到還沒綁）。
 function progress(link){
  const item=zoneId.get(link.practiceId)||zoneKey.get(songKey(link))||null,wish=wishId.get(link.wishId)||null,wished=wishLearned(wish);
  if(itemLearned(item))return {state:'done',by:'practice',at:item.learnedAt||'',item,wish};
  if(wished!==null)return {state:'done',by:'wish',at:wished,item,wish};
  if(link.songId)return {state:'done',by:'song',at:'',item,wish,song:songId.get(link.songId)||null};
  if(item)return {state:'doing',stage:item.stage==='ready'?'sing':item.stage||'want',item,wish};
  const song=songByKey.get(songKey(link));
  if(song)return {state:'done',by:'song',at:'',item,wish,song};
  if(wish&&wish.status!=='暫不學')return {state:'doing',stage:'wish',item,wish};
  return {state:'gone',item,wish};
 }
 const slots=l=>goldLinks(s,l).map(link=>({link,...progress(link)}));
 // 一面一面攤開：{l 那筆存歌, n 第幾面, of 這筆共幾面, slot 綁的歌（沒綁是 null）, was 原本要學、後來拿掉的}
 function medals(rows=s.ledger||[]){
  const out=[];
  for(const l of rows){const of=goldCount(l);if(!of)continue;
   const all=slots(l),on=all.filter(x=>x.state!=='gone'),was=all.filter(x=>x.state==='gone').at(-1)||null,total=Math.max(of,on.length);
   for(let i=0;i<total;i++)out.push({l,n:i+1,of:total,slot:on[i]||null,was:!on[i]&&i===on.length?was:null});}
  return out;
 }
 // 這首歌已經用掉哪一面金牌（一首歌只配一面）。先把綁過的列一次，待練區每張卡片都要問，不用每次重算。
 let bound=null;
 function owner({practiceId='',wishId:w='',songId:id='',title='',artist=''}={}){
  bound||=(s.ledger||[]).filter(goldCount).flatMap(l=>slots(l).filter(x=>x.state!=='gone').map(x=>({l,...x,key:songKey(x.link)})));
  const want=title?songKey({title,artist}):'';
  return bound.find(x=>practiceId&&(x.link.practiceId===practiceId||x.item?.id===practiceId)||w&&x.link.wishId===w||id&&x.link.songId===id||want&&x.key===want)||null;
 }
 return {progress,slots,medals,owner,item:x=>zoneId.get(x.practiceId)||zoneKey.get(songKey(x))||null,song:x=>songId.get(x.songId)||songByKey.get(songKey(x))||null};
}
// 還有空位可以綁的存歌（同一位玩家）；exceptWishId＝這個許願自己現在配的那筆也要列出來。
export function freeGoldReceipts(s,playerId=null,exceptWishId=null){
 const view=goldView(s);
 return (s.ledger||[]).filter(l=>(!playerId||l.playerId===playerId)&&goldCount(l)>view.slots(l).filter(x=>x.state!=='gone'&&!(exceptWishId&&x.link.wishId===exceptWishId)).length).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}
