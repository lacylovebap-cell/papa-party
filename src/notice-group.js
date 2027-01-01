// 1.01-EASY.1 訊息清單：同一首歌只佔一行（收到 → 準備好 → 唱完，剛好扣的那筆存歌也收進來）。
// 只管畫面怎麼排，資料庫裡每一則都還在；推播、聲音、「準備好了」照響。取得勳章、許願、私訊、留言不合併。
const SONG=new Set(['live','saved','accepted','ready','call','completed','cancel','status']);
const STEP={live:'點歌',saved:'提歌',accepted:'收到',ready:'準備好',call:'主播呼叫',completed:'唱完',cancel:'取消',status:'轉存歌'};
const at=n=>Date.parse(n.created_at)||0;
const CREDIT_NEAR=15e3;
export function groupNotices(rows=[]){
 const groups=[],byKey=new Map();
 for(const n of rows){
  const key=SONG.has(n.type)&&n.entity_id?[n.streamer_id,n.recipient,n.entity_id].join('|'):'';
  const found=key&&byKey.get(key);
  if(found){found.rows.push(n);continue;}
  const group={rows:[n],credit:null};groups.push(group);if(key)byKey.set(key,group);
 }
 // 唱完那一刻扣的存歌：那個時間點剛好只有一首唱完、一筆扣歌才收進去，分不清楚就照舊各一行。
 const done=groups.filter(g=>g.rows.some(n=>n.type==='completed')),doneAt=g=>at(g.rows.find(n=>n.type==='completed')),same=(a,b)=>a.streamer_id===b.streamer_id&&a.recipient===b.recipient;
 const credits=groups.filter(g=>g.rows.length===1&&g.rows[0].type==='credit'&&/扣除 [\d.]+ 首存歌/.test(String(g.rows[0].body||'')));
 for(const c of credits){
  const row=c.rows[0],near=done.filter(g=>same(g.rows[0],row)&&Math.abs(doneAt(g)-at(row))<=CREDIT_NEAR);
  if(near.length!==1||credits.filter(x=>same(x.rows[0],row)&&Math.abs(doneAt(near[0])-at(x.rows[0]))<=CREDIT_NEAR).length!==1)continue;
  near[0].credit=row;groups.splice(groups.indexOf(c),1);
 }
 return groups.map(({rows:list,credit})=>{
  const sorted=[...list].sort((a,b)=>at(b)-at(a)),all=credit?[...sorted,credit]:sorted,steps=[];
  for(const n of [...sorted].reverse()){const name=STEP[n.type];if(name&&steps.at(-1)!==name)steps.push(name);}
  return {id:sorted[0].id,top:sorted[0],ids:all.map(n=>n.id),unread:all.filter(n=>!n.read_at).map(n=>n.id),
   steps:all.length>1&&steps.length>1?steps:[],credit:credit?String(credit.body).match(/扣除 ([\d.]+) 首存歌/)[1]:''};
 });
}
