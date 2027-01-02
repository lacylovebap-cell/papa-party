import {accountingStats,reservationAllocation} from './accounting.js?v=11.01-VOID.1';
import {validateHome} from './home-settings.js?v=10.19-WEB.1';
import {themeValidate} from './theme-engine.js?v=10.31-THEME.1';
import {requestSource} from './request-source.js?v=10.19-WEB.1';
import {newPracticeReorder,newPracticeRanks,NEW_PRACTICE_TAG,isNewPracticeSong,newPracticeSongTags,newPracticeDate,setNewPracticeSong} from './new-practice.js?v=10.19-WEB.1';
import {venuePolicySettings,venuePolicyRequestVenue,venuePolicyHistoryVenue,venuePolicyLedgerPool,venuePolicyConsumedPool,venuePolicyBalance,venuePolicyReservedCredits,venuePolicyAvailableCredits,venuePolicySavedSnapshot} from './venue-policy.js?v=10.19-WEB.1';
import {cardMediaInput,orderedCards} from './card-media.js?v=10.19-WEB.1';
import {pricingFromSettings,quoteLive} from './pricing-engine.js?v=10.29-SPACE.1';
import {goldCount,autoGoldCount,goldLinks,goldView,sameSong,freeGoldReceipts} from './gold-learn.js?v=12.26-GOLD.1';
// 12.24-WISH.3 金牌學歌：一面金牌＝照常存 10 首（存歌紀錄標 gold），另外標記一首要學的歌；一金只配一首。
export const wishGoldReceipts=(s,playerId,exceptWishId=null)=>freeGoldReceipts(s,playerId,exceptWishId);
export const TABLES=['players','songs','ledger','queue','crowns','cards','wishes'];
export const TIERS=[{name:'金卡',fee:55599,price:4200,months:1},{name:'鉑金卡',fee:125000,price:9999,months:1},{name:'鑽石卡',fee:375000,price:18188,months:1},{name:'黑卡',fee:500000,price:27999,months:3},{name:'至尊卡',fee:925000,price:55599,months:0}];
export const DEFAULTS={status:'空閒中',hourlyLimit:2,opening:'19:00～01:00（可能加班）',audition:387,livePrice:2990,liveDouble:500,crownDouble:18188,tiers:TIERS,plans:[{name:'一般 2 首',amount:2,fee:5555,double:990},{name:'一般 3 首',amount:3,fee:7299,double:1399},{name:'一般 6 首',amount:6,fee:13999,double:2799},{name:'🏅 金牌歌單',amount:10,fee:22887,double:4200}],tags:['嗨歌','傷感','甜歌','怪歌','慢歌'],manual:'1. 先登入玩家，再挑首喜歡的歌 ♡\n2. 提歌扣存歌，每小時有上限。\n3. 現點送出後，等{streamer}確認禮物。\n4. 冠歌主人照一般規則；其他玩家依卡別現點。'};
let mutationIds=null;
export const uid=()=>{if(!mutationIds)return crypto.randomUUID();if(mutationIds.replay){if(mutationIds.index>=mutationIds.ids.length)throw Error('草稿操作識別碼不足');return mutationIds.ids[mutationIds.index++];}const id=crypto.randomUUID();mutationIds.ids.push(id);return id;};
// Core mutations are synchronous. Record their generated identities so later
// draft operations can refer to the same rows when the server replays them.
function withMutationIds(context,run){const previous=mutationIds;mutationIds=context;try{const value=run();if(value&&typeof value.then==='function')throw Error('草稿操作必須同步完成');return value;}finally{mutationIds=previous;}}
export function captureMutationIds(run){const context={ids:[],replay:false};const value=withMutationIds(context,run);return {value,ids:context.ids};}
export function replayMutationIds(ids,run){if(!Array.isArray(ids)||ids.length>2000||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)))throw Error('草稿操作識別碼不正確');const context={ids:[...ids],index:0,replay:true},value=withMutationIds(context,run);if(context.index!==ids.length)throw Error('草稿操作識別碼與操作不符');return value;}
export const list=x=>[...new Set((Array.isArray(x)?x:String(x||'').split(/[,，、；;]/)).map(x=>String(x).trim()).filter(Boolean))];
export const norm=x=>String(x??'').trim().toLocaleLowerCase();
export function empty(){return {schemaVersion:2,revision:0,settings:structuredClone(DEFAULTS),...Object.fromEntries(TABLES.map(k=>[k,[]]))};}
export function stamp(t=Date.now()){return new Date(t).toISOString();}
// New requests require acknowledgment; missing flags preserve existing queues.
export const queueConfirmed=q=>q.status==='waiting'&&q.awaitingAcknowledgment!==true;
export const queuePrepared=q=>queueConfirmed(q)&&q.awaitingPreparation!==true;
export function queuePreparation(q,t=stamp()){if(q.awaitingAcknowledgment)return q.kind==='saved'?'收到提歌，等待回應':'等待確認禮物';if(q.awaitingPreparation)return '已確認，等待設定準備時間';if(q.preparationEndsAt){const remaining=Math.max(0,Math.ceil((timeValue(q.preparationEndsAt)-timeValue(t))/60000));return remaining?'準備中 · 約 '+remaining+' 分鐘':'已準備好';}return '已準備好';}
export function timeValue(x){if(typeof x==='number')return x;if(!x)return NaN; if(/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[ T]\d/.test(x)&&!/(Z|[+-]\d\d:\d\d)$/.test(x)){const m=x.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);return Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]-8,+m[5],+(m[6]||0));}return Date.parse(x);}
export const hourKey=t=>Math.floor(timeValue(t)/3600000);
export const queueCrossedHour=(q,at)=>Number.isFinite(timeValue(q.quota_original_at||q.at))&&hourKey(at)>hourKey(q.quota_original_at||q.at);
export const queueUsesQuota=q=>!q.voided_at&&!q.quota_exempt&&(q.kind==='saved'||q.kind==='live'&&q.status==='completed'&&q.quota_carried===true);
function carryQueueQuota(q,at,carry,t,historyCorrection=false){
 requireThat(typeof carry==='boolean','請選擇是否過檔');
 requireThat(!carry||['saved','live'].includes(q.kind)&&queueCrossedHour(q,at),'只有跨小時的提歌或現點可以過檔');
 q.quota_original_at??=q.at;q.quota_carried=carry;q.quota_effective_at=carry||historyCorrection&&q.kind==='saved'?at:q.at;q.quota_decided_at=t;
}
// A show day starts at the Space's daily rollover hour (聲瑪 19:00, Taipei time).
export const roomRollover=s=>{const h=s?.summary?.rolloverHour;return Number.isInteger(h)&&h>=0&&h<24?h:(s?.currentStreamer?.spaceId&&s.currentStreamer.spaceId!=='space-001'?0:19);};
export const liveDay=(t,rolloverHour=19)=>new Date(timeValue(t)+8*3600000-rolloverHour*3600000).toISOString().slice(0,10);
export function addMonths(t,n){const d=new Date(timeValue(t)+8*3600000),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,end));return stamp(d.getTime()-8*3600000);}
export const balance=(s,id,pool=venuePolicySettings(s.settings).current_space)=>venuePolicyBalance(s,id,pool);
export const playerSearch=(s,q,includeArchived=false)=>s.players.filter(p=>(includeArchived===true||!p.archived)&&[p.name,p.playerId,...p.ids,...p.names].some(v=>norm(v).includes(norm(q))));
export const isActive=(c,t)=>!!c.activatedAt&&timeValue(c.activatedAt)<=timeValue(t)&&(!c.expiresAt||timeValue(c.expiresAt)>timeValue(t));
// Crown.double is the card-opening fee, never the per-request fee.
// Live gift values come from the shared pricing engine: singer, host and hall
// each multiply by the slots the song occupies, a song occupying several slots
// takes the cheapest legal save-song plan combination, and a crowned song keeps
// its own crown price. `price` (singer) and `double` (host) stay for older
// screens; `fees` records every party and the plans used.
// Hall pricing (one per Space) wins over the streamer's legacy price fields.
export const roomPricing=s=>pricingFromSettings(s.settings,{shengma:(s.currentStreamer?.spaceId||'space-001')==='space-001',hall:s.hallPricing||null});
export function requestFees(s,c,playerId,cost=1){
 const quote=quoteLive(roomPricing(s),{units:Number(cost),crown:c&&c.playerId!==playerId?c:null,playerId});
 return {price:quote.singer,double:quote.host,fees:{version:1,units:quote.units,singer:quote.singer,host:quote.host,hall:quote.hall,source:quote.source,
  plans:quote.pieces.map(p=>({kind:p.kind,name:p.name,units:p.units,count:p.count}))}};
}
export const crownFor=(s,id,t)=>s.crowns.find(c=>c.songId===id&&isActive(c,t));
export const songPlays=(s,id)=>s.queue.filter(q=>q.status==='completed'&&!q.voided_at&&!q.test&&!q.selfProvided).reduce((n,q)=>n+(q.items?q.items.filter(i=>i.songId===id).reduce((v,i)=>v+i.performances,0):q.songId===id?1:0),0)+(s.songs.find(x=>x.songId===id)?.playAdjustment||0);
export const stats=accountingStats;
export function achievements(s,id,t){const p=s.players.find(p=>p.playerId===id),qs=s.queue.filter(q=>q.playerId===id&&q.acceptedAt&&!q.voided_at&&!q.test&&!q.selfProvided),done=qs.filter(q=>q.status==='completed'),tags=done.flatMap(q=>s.songs.find(x=>x.songId===q.songId)?.tags||[]),counts=done.reduce((a,q)=>(a[q.songId]=(a[q.songId]||0)+1,a),{}),artists=done.map(q=>s.songs.find(x=>x.songId===q.songId)?.artist),first=s.queue.filter(q=>q.acceptedAt&&!q.test&&!q.selfProvided&&liveDay(q.acceptedAt,roomRollover(s))===liveDay(t,roomRollover(s))).sort((a,b)=>timeValue(a.acceptedAt)-timeValue(b.acceptedAt))[0];return [qs.length&&'🌱 初來乍到',first?.playerId===id&&'🥇 今日第一麥',qs.some(q=>new Date(timeValue(q.at)+8*3600000).getUTCHours()<6)&&'🌙 夜貓點唱機',tags.filter(x=>x==='嗨歌').length>=3&&'🔥 嗨歌製造機',tags.filter(x=>x==='傷感').length>=3&&'💔 失戀專業戶',tags.filter(x=>x==='甜歌').length>=3&&'🍬 甜歌供應商',Object.values(counts).some(n=>n>=3)&&'🔁 這首是真愛',artists.length>=5&&new Set(artists).size===1&&'❤️ 專情派',s.crowns.some(c=>c.playerId===id&&isActive(c,t))&&'👑 冠歌守護者',balance(s,id)>=10&&'💾 存歌大戶'].filter(Boolean);}
function setPreparation(q,value,t){const minutes=integer(value,'準備分鐘',0);requireThat(minutes<=120,'準備時間最多 120 分鐘');q.awaitingPreparation=false;q.preparationMinutes=minutes;q.preparationStartedAt=t;q.preparationEndsAt=stamp(timeValue(t)+minutes*60000);q.readyAt=minutes===0?t:null;q.stage=minutes===0?'已準備好':'準備中';}
function requireThat(ok,message){if(!ok)throw new Error(message);}
function requestNoteText(value){
 requireThat(typeof value==='string'&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value),'點歌備註請填單行文字');
 const text=value.trim();requireThat([...text].length<=30,'點歌備註最多 30 個字');return text;
}
function integer(v,label,min=-1000000){const n=Number(v);requireThat(Number.isSafeInteger(n)&&n>=min&&n<=1000000000,`${label}請填有效整數`);return n;}
function requirePlayer(s,id){const p=s.players.find(p=>p.playerId===id);requireThat(p,'找不到玩家');return p;}
function log(s,p,amount,note,t,extra={}){s.ledger.push({id:uid(),playerId:p,amount,note,at:t,storage_pool:venuePolicySettings(s.settings).current_space,...extra});}
const allocated=q=>q.kind==='live'&&!!q.allocation_id;
const queueCost=q=>Number(q.creditCost??1);
const allocationPool=q=>venuePolicyLedgerPool({storage_pool:q.allocation_storage_pool});
function protectedSettlement(s,l){return !!l.queueId||!!l.allocationSettlement||!!l.reversal_of;}
function returnAllocation(s,q,t){
 if(!allocated(q)||reservationAllocation(q))return;
 requireThat(q.status!=='completed','已完成演唱不可退回');
 q.receivedCreditCost??=queueCost(q);
 if(q.allocationReturnedAt||s.ledger.some(l=>l.queueId===q.id&&l.allocationSettlement==='return'))return;
 const amount=queueCost(q);
 log(s,q.playerId,amount,'未演唱分配退回存歌：'+q.title,t,{queueId:q.id,allocation_id:q.allocation_id,allocationSettlement:'return',storage_pool:allocationPool(q),conversion:true,excludeStats:true,test:q.test,openingBalance:!!q.openingBalance});
 q.allocationReturnedAt=t;q.allocationReturnedCredits=amount;
}
function voidReceiptAllocation(s,source,t){
 const queues=s.queue.filter(q=>q.playerId===source.playerId&&(q.source_transaction_id===source.id||source.allocation_id&&q.allocation_id===source.allocation_id));
 requireThat(!queues.some(q=>q.status==='completed'||q.completedAt),'已完成演唱的收歌須使用可追溯更正，不能直接撤銷');
 const ids=new Set(queues.map(q=>q.id));
 requireThat(!source.allocation_id||queues.length,'原分配來源不完整，請先核對');
 for(const q of queues){if(['pending','waiting'].includes(q.status))cancelQueue(s,q,t,undefined,'receipt-void');if(q.status==='stored'){q.status='cancelled';q.cancelledAt=t;}q.receipt_voided_at=t;}
 const linked=s.ledger.filter(l=>l.id!==source.id&&!l.reversal_of&&!l.voided_at&&(l.source_transaction_id===source.id||source.allocation_id&&l.allocation_id===source.allocation_id));
 requireThat(linked.every(l=>l.playerId===source.playerId&&venuePolicyLedgerPool(l)===venuePolicyLedgerPool(source)&&ids.has(l.queueId)&&['return','adjustment'].includes(l.allocationSettlement)),'關聯結算不完整，請先核對');
 for(const row of [source,...linked]){log(s,row.playerId,-row.amount,'撤銷：'+row.note,t,{reversal_of:row.id,reversal_source_transaction_id:source.id,accounting_kind:'reversal',conversion:true,excludeStats:true,test:row.test,storage_pool:venuePolicyLedgerPool(row)});row.voided_at=t;row.reversal_id=s.ledger.at(-1).id;if(row!==source)row.void_source_transaction_id=source.id;}
 requireThat(venuePolicyAvailableCredits(s,source.playerId,venuePolicyLedgerPool(source))>=0,'可用存歌不足，不能撤銷已使用額度');
}
// 連動：把已存在的現點歌（待播或已完成）接到同玩家的一筆收歌／存歌紀錄上。
// 未唱的變成該筆的分配保留；已唱的用「現點→提歌」更正補一筆扣款，並記下連動來源。
const receiptLinkedCost=(s,r)=>s.queue.filter(q=>!['cancelled','stored'].includes(q.status)&&!q.voided_at&&(q.source_transaction_id===r.id||q.linked_receipt_id===r.id)).reduce((n,q)=>n+queueCost(q),0);
// 同一個整點小時內收到的存歌＝現點：提歌可連動到同小時的存歌，照扣存歌但不佔提歌額度。
export const linkSameHour=(q,r)=>hourKey(quotaTime(q))===hourKey(r.effective_at||r.at);
function linkRowsToReceipt(s,receipt,ids,t,at,group=uid()){
 const rows=ids.map(id=>s.queue.find(x=>x.id===id));
 requireThat(rows.every(q=>!q||q.kind!=='saved'||linkSameHour(q,receipt)),'提歌只能連動同一個整點小時內收到的存歌');
 requireThat(rows.length&&rows.every(q=>q&&q.playerId===receipt.playerId&&(q.kind==='live'||q.kind==='saved')&&['pending','waiting','completed'].includes(q.status)&&!q.allocation_id&&!q.source_transaction_id&&!q.linked_receipt_id&&!q.voided_at),'所選歌曲不符或已連動');
 requireThat(receipt.amount>0&&!receipt.queueId&&!receipt.conversion&&!receipt.voided_at&&!receipt.allocation_id,'請選此玩家可連動的存歌紀錄');
 const cost=rows.reduce((n,q)=>n+queueCost(q),0),quantity=Number(receipt.receipt_quantity??receipt.amount),pool=venuePolicyLedgerPool(receipt);
 requireThat(receiptLinkedCost(s,receipt)+cost<=quantity,'連動的首數超過這筆存歌的剩餘首數');
 receipt.accounting_kind='receipt';receipt.receipt_quantity??=receipt.amount;
 for(const q of rows){
  if(q.kind==='saved'){q.linked_receipt_id=receipt.id;q.link_group=group;q.quota_exempt={at:t,receiptId:receipt.id};q.linked_existing_at=t;continue;}
  if(q.status==='completed'){changeQueueKind(s,q,'saved',t);q.linked_receipt_id=receipt.id;q.link_group=group;if(linkSameHour(q,receipt))q.quota_exempt={at:t,receiptId:receipt.id};}
  else{requireThat(venuePolicyAvailableCredits(s,q.playerId,pool)>=queueCost(q),'可用存歌不足');
   q.status='waiting';q.giftConfirmed=true;q.awaitingAcknowledgment=false;q.awaitingPreparation=q.awaitingPreparation??true;if(!q.acceptedAt)q.acceptedAt=at;
   q.allocation_id=group;q.allocation_model='reservation-v1';q.source_transaction_id=receipt.id;q.allocation_storage_pool=pool;q.receivedCreditCost=queueCost(q);q.openingBalance=!!receipt.openingBalance;}
  q.linked_existing_at=t;
 }
}
// One cancellation path for every unsung row, whatever button started it. The
// settlement snapshot records what this cancellation actually released, once.
function cancelQueue(s,q,t,playerId,via='cancel'){
 requireThat(['pending','waiting'].includes(q.status),'這筆已結束');
 requireThat(!q.cancel_settlement,'這首已取消');
 const cost=queueCost(q),base={version:1,at:t,via,cost};let settlement=null,pool=null;
 if(q.kind==='saved'){
  const at=quotaTime(q),split=new Map();if(at)savedQuota(s,at,q.playerId,split);const share=split.get(q.id)||{common:0,personal:0};
  pool=venuePolicyConsumedPool(q);settlement={...base,kind:'saved-reservation',credits:cost,storage_pool:pool,quota_hour:at?hourKey(at):null,quota_common:share.common,quota_personal:share.personal};
 }else if(reservationAllocation(q)){pool=allocationPool(q);settlement={...base,kind:'allocation-reservation',credits:cost,storage_pool:pool,source_transaction_id:q.source_transaction_id||null};}
 else if(allocated(q))pool=allocationPool(q);
 const before=pool&&q.playerId?venuePolicyAvailableCredits(s,q.playerId,pool):null;
 returnAllocation(s,q,t);q.status='cancelled';q.cancelledAt=t;
 if(playerId)q.cancelled_by=playerId;
 if(allocated(q)&&!reservationAllocation(q)){
  const row=s.ledger.find(l=>l.queueId===q.id&&l.allocationSettlement==='return'&&!l.voided_at);
  settlement=row?{...base,kind:'allocation-return',credits:Number(row.amount),storage_pool:pool,ledger_id:row.id}:{...base,kind:'allocation-return',credits:0,storage_pool:pool,ledger_id:null,unverified:true};
 }
 settlement??={...base,kind:'none',credits:0};
 if(before!==null)Object.assign(settlement,{available_before:before,available_after:venuePolicyAvailableCredits(s,q.playerId,pool)});
 q.cancel_settlement=settlement;
}
function deleteQueue(s,q,t,via='delete'){
 if(['pending','waiting'].includes(q.status)){cancelQueue(s,q,t,undefined,via);return;}
 // Old allocated terminal rows were already protected.
 if(allocated(q)&&!reservationAllocation(q))return;
 // Archive is presentation only. Completion, source and debit remain facts.
 q.archived_at??=t;
}
// 提歌⇄現點 correction for a row keyed in the wrong way (manager only).
// Unsung rows just switch kind. A completed row keeps its single consumption
// debit; the difference is settled with linked correction rows so the player's
// stored-song balance ends exactly where the right choice would have left it.
function changeQueueKind(s,q,kind,t){
 requireThat(!q.linked_receipt_id,'已連動存歌的歌不能再改點歌方式');
 requireThat(['saved','live'].includes(kind),'請選擇提歌或現點');
 requireThat(['saved','live'].includes(q.kind),'主播自帶的歌不能改');
 requireThat(q.kind!==kind,kind==='live'?'這首已經是現點':'這首已經是提歌');
 requireThat(!q.allocation_id&&!q.source_transaction_id,'分配來的歌請用分配功能更正');
 requireThat(q.playerId&&['pending','waiting','completed'].includes(q.status),'已取消或已轉存的紀錄不能改');
 const from=q.kind,cost=queueCost(q),title=q.title||'',record={at:t,from,to:kind};
 if(q.status!=='completed'){
  if(kind==='saved'){
   const snap=venuePolicySavedSnapshot(s,q.playerId,cost,{venue:q.venue,allowOverride:true});
   q.consumed_storage_pool=snap.consumed_storage_pool;
   if(q.status==='pending'){q.status='waiting';q.acceptedAt??=t;}
  }else delete q.consumed_storage_pool;
  q.kind=kind;q.kind_corrections=[...(q.kind_corrections||[]),record];return;
 }
 const linked=s.ledger.filter(l=>l.queueId===q.id&&!l.voided_at),net=linked.reduce((n,l)=>n+Number(l.amount),0);
 const consumption=s.ledger.find(l=>l.queueId===q.id&&l.accounting_kind==='consumption');
 if(kind==='saved'){
  const pool=consumption?venuePolicyLedgerPool(consumption):venuePolicySavedSnapshot(s,q.playerId,cost,{venue:q.venue,allowOverride:true}).consumed_storage_pool;
  requireThat(venuePolicyAvailableCredits(s,q.playerId,pool)>=cost+net,'玩家存歌不足，無法改成提歌');
  if(!consumption){
   log(s,q.playerId,-cost,'完成演唱：'+title,q.completedAt||t,{queueId:q.id,performance_id:q.id,source_transaction_id:null,allocation_id:null,accounting_kind:'consumption',test:q.test,storage_pool:pool,venue:venuePolicyHistoryVenue(q)});
   const debit=s.ledger.at(-1);debit.settlement_id=debit.id;q.performance_id=q.id;q.settlement_id=debit.id;record.ledger_id=debit.id;
  }else if(net!==-cost){
   log(s,q.playerId,-cost-net,'更正為提歌：'+title,t,{queueId:q.id,accounting_kind:'kind_correction',conversion:true,excludeStats:true,test:q.test,storage_pool:pool,venue:venuePolicyHistoryVenue(q)});record.ledger_id=s.ledger.at(-1).id;
  }
  q.consumed_storage_pool=pool;
 }else{
  if(net){
   const pool=venuePolicyLedgerPool(consumption||linked[0]);
   log(s,q.playerId,-net,'更正為現點，退回存歌：'+title,t,{queueId:q.id,accounting_kind:'kind_correction',conversion:true,excludeStats:true,test:q.test,storage_pool:pool,venue:venuePolicyHistoryVenue(q)});record.ledger_id=s.ledger.at(-1).id;
  }
  delete q.consumed_storage_pool;
 }
 q.kind=kind;record.credits=s.ledger.filter(l=>l.queueId===q.id&&!l.voided_at).reduce((n,l)=>n+Number(l.amount),0)-net;q.kind_corrections=[...(q.kind_corrections||[]),record];
}
// 刪除紀錄 (manager): a completed performance entered by mistake. The row stays
// in storage as a voided fact (accounting guards keep status, player, song and
// debit), every view and count drops it, its hourly slot is freed, and any
// stored song it consumed comes back through one linked correction row.
function voidQueue(s,q,t,reason){
 requireThat(q.status==='completed','只有已完成的紀錄可以刪除；未演唱的請用「取消」');
 requireThat(!q.voided_at,'這筆紀錄已刪除');
 requireThat(!q.allocation_id&&!q.source_transaction_id,'分配來的歌請用分配功能更正');
 requireThat(!s.queue.some(row=>row.performance_duplicate_of===q.id&&!row.voided_at),'另有紀錄標記為這筆的重登，請先處理那一筆');
 const linked=s.ledger.filter(l=>l.queueId===q.id&&!l.voided_at),net=linked.reduce((n,l)=>n+Number(l.amount),0);
 const record={at:t,reason:String(reason||'').slice(0,200),credits:0};
 if(net){
  const source=linked.find(l=>l.accounting_kind==='consumption')||linked[0],pool=venuePolicyLedgerPool(source);
  log(s,q.playerId,-net,'刪除演唱紀錄，退回存歌：'+(q.title||''),t,{queueId:q.id,accounting_kind:'void_correction',conversion:true,excludeStats:true,test:q.test,storage_pool:pool,venue:venuePolicyHistoryVenue(q)});
  record.ledger_id=s.ledger.at(-1).id;record.credits=-net;
 }
 q.voided_at=t;q.void_record=record;
}
// Archiving history never settles anything: no ledger row, status or debit changes.
function archiveQueue(s,q,t){
 requireThat(['completed','cancelled','stored'].includes(q.status),'尚未演唱的歌曲請使用「取消歌曲」');
 q.archived_at??=t;
}
// Read-only view of what a cancellation released. Old rows are inferred only from
// facts that prove the result; anything else stays "review" and is never backfilled.
export function cancelRecovery(s,q){
 if(q?.status!=='cancelled')return null;
 const ledger=s?.ledger||[],linked=ledger.filter(l=>l.queueId===q.id),st=q.cancel_settlement;
 const review=reason=>({state:'review',credits:null,kind:st?.kind||null,reason});
 if(st&&typeof st==='object'){
  if(st.kind==='allocation-return'){
   const row=ledger.find(l=>l.id===st.ledger_id);
   if(st.unverified||!row||row.voided_at||row.queueId!==q.id||Number(row.amount)!==Number(st.credits))return review('找不到對應回補紀錄');
   return {state:'restored',credits:Number(st.credits),kind:st.kind,storage_pool:st.storage_pool,ledger_id:row.id};
  }
  if(['saved-reservation','allocation-reservation'].includes(st.kind)&&Number(st.credits)>0){
   if(linked.some(l=>!l.voided_at&&!l.reversal_of))return review('取消後仍有關聯扣歌紀錄');
   return {state:'restored',credits:Number(st.credits),kind:st.kind,storage_pool:st.storage_pool,quota_common:st.quota_common,quota_personal:st.quota_personal,available_before:st.available_before,available_after:st.available_after};
  }
  if(st.kind==='none')return linked.length?review('有未預期的存歌紀錄'):{state:'none',credits:0,kind:'none'};
  return review('結算紀錄不完整');
 }
 if(q.receipt_voided_at)return review('原收歌已撤銷');
 if(q.kind==='saved'){
  if(linked.length)return review('有關聯存歌紀錄');
  return {state:'restored',credits:queueCost(q),kind:'saved-reservation',storage_pool:venuePolicyConsumedPool(q),legacy:true};
 }
 if(reservationAllocation(q)){
  if(linked.length)return review('有關聯存歌紀錄');
  return {state:'restored',credits:queueCost(q),kind:'allocation-reservation',storage_pool:allocationPool(q),legacy:true};
 }
 if(allocated(q)){
  const returns=linked.filter(l=>l.allocationSettlement==='return'),live=returns.filter(l=>!l.voided_at);
  if(!q.allocationReturnedAt||returns.length!==1||live.length!==1)return review(returns.length>1?'重複回補紀錄':'找不到回補紀錄');
  const amount=Number(live[0].amount);
  if(!(amount>0)||q.allocationReturnedCredits!=null&&Number(q.allocationReturnedCredits)!==amount)return review('回補首數不一致');
  return {state:'restored',credits:amount,kind:'allocation-return',storage_pool:venuePolicyLedgerPool(live[0]),ledger_id:live[0].id,legacy:true};
 }
 if(linked.length)return review('有未預期的存歌紀錄');
 return {state:'none',credits:0,kind:'none'};
}

function editQueue(s,q,p,t,quoteAt){
 requireThat(['pending','waiting'].includes(q.status),'僅待確認或待唱紀錄可以編輯');
 requireThat(Object.keys(p).every(k=>['id','operation','songId','pairSongId','selfProvided','note','at','effective_at'].includes(k)),'只能修改待播歌曲、演唱方式、備註與實際時間');
 const songId=p.songId??q.songId,oldPair=q.items?.[1]?.songId||(q.items?.[0]?.performances===2?q.songId:''),pairSongId=p.pairSongId??(songId===q.songId?oldPair:'');
 const changed=songId!==q.songId||pairSongId!==oldPair||quoteAt!==undefined;
 const editedTime=p.effective_at!==undefined?p.effective_at:p.at;
 const at=editedTime===undefined?q.at:validTime(editedTime,t);
 if(allocated(q))q.receivedCreditCost??=queueCost(q);
 if(changed){
  const song=s.songs.find(x=>x.songId===songId);requireThat(song,'找不到目前主播的歌曲');
  const quoteTime=quoteAt??(at||t),crown=crownFor(s,songId,quoteTime),other=crown&&crown.playerId!==q.playerId;
  requireThat(!other||q.kind==='live','這首是冠歌，請依卡別現點 👑');
  const quote=quoteSong(s,songId,{pairSongId},q.playerId,quoteTime),oldCost=queueCost(q),delta=oldCost-quote.creditCost;
  if(q.kind==='saved')requireThat(venuePolicyAvailableCredits(s,q.playerId,venuePolicyConsumedPool(q),{excludeQueueId:q.id})>=quote.creditCost,'存歌不足，請先核對玩家餘額');
  if(reservationAllocation(q)){
   requireThat(venuePolicyAvailableCredits(s,q.playerId,allocationPool(q),{excludeQueueId:q.id})>=quote.creditCost,'可用存歌不足，無法增加分配首數');
   const source=s.ledger.find(l=>l.id===q.source_transaction_id),held=s.queue.filter(row=>row.id!==q.id&&row.source_transaction_id===q.source_transaction_id&&['pending','waiting','completed'].includes(row.status)).reduce((n,row)=>n+queueCost(row),0);
   requireThat(source&&!source.voided_at&&held+quote.creditCost<=source.amount,'原始收歌可分配額度不足');
  }
  if(allocated(q)&&!reservationAllocation(q)&&delta){
   requireThat(delta>0||venuePolicyAvailableCredits(s,q.playerId,allocationPool(q))>=-delta,'可用存歌不足，無法增加分配首數');
   log(s,q.playerId,delta,'分配歌曲更換差額：'+q.title+' → '+song.title,t,{queueId:q.id,allocation_id:q.allocation_id,allocationSettlement:'adjustment',storage_pool:allocationPool(q),conversion:true,excludeStats:true,test:q.test,openingBalance:!!q.openingBalance});
  }
  Object.assign(q,quote,{songId,title:song.title,artist:song.artist,...requestFees(s,crown,q.playerId,quote.creditCost),crownId:other?crown.id:null});
 }
 if(q.kind==='self'&&p.selfProvided===false)throw Error('主播自帶不能轉為玩家來源');
 if(p.selfProvided!==undefined){requireThat(typeof p.selfProvided==='boolean','自帶設定不正確');q.selfProvided=p.selfProvided;}
 if(p.note!==undefined)q.note=String(p.note).trim().slice(0,1000);
 if(editedTime!==undefined){if(at!==q.at)q.quota_original_at??=q.at;q.at=at;if(q.recordedAt)q.recordedAt=at;}
}
export function ownQueueReplacementQuote(s,p,actor,t=stamp()){
 requireThat(actor?.role==='player'&&actor.playerId,'請先登入玩家');
 requireThat(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>['id','songId','pairSongId','giftConfirmed','expectedSong','expectedPair'].includes(k))&&typeof p.id==='string'&&typeof p.songId==='string'&&p.songId.length>0&&p.songId.length<=128&&(p.pairSongId===undefined||typeof p.pairSongId==='string'&&p.pairSongId.length<=128)&&(p.giftConfirmed===undefined||typeof p.giftConfirmed==='boolean'),'換歌資料不正確');
 const q=s.queue.find(row=>row.id===p.id&&row.playerId===actor.playerId&&(!row.streamer_id||row.streamer_id===s.currentStreamer?.id));
 requireThat(q&&['pending','waiting'].includes(q.status)&&['saved','live'].includes(q.kind),'只能更換自己尚未演唱的點歌');
 requireThat(!requirePlayer(s,actor.playerId).archived,'玩家已封存，請先恢復玩家');
 requireThat(s.currentStreamer?.active!==false,'主播頁暫未開放，仍可取消自己的點歌');
 const song=s.songs.find(row=>row.songId===p.songId);requireThat(song&&!song.hidden&&!song.deleted&&!song.disabled&&song.active!==false&&song.available!==false,'歌曲目前未開放');
 const pair=p.pairSongId?s.songs.find(row=>row.songId===p.pairSongId):null;
 requireThat(!p.pairSongId||pair&&!pair.hidden&&!pair.deleted&&!pair.disabled&&pair.active!==false&&pair.available!==false,'搭配歌曲目前未開放');
 const crown=crownFor(s,song.songId,t);requireThat(!crown||crown.playerId===actor.playerId||q.kind==='live','這首是冠歌，請依卡別現點 👑');
 const quote=quoteSong(s,song.songId,p,actor.playerId,t);
 if(q.kind==='saved'){
  requireThat(venuePolicyAvailableCredits(s,actor.playerId,venuePolicyConsumedPool(q),{excludeQueueId:q.id})>=quote.creditCost,'存歌不足，請先核對玩家餘額');
  if(quote.creditCost>queueCost(q))requireThat(canRequestSaved({...s,queue:s.queue.filter(row=>row.id!==q.id)},quotaTime(q)||t,quote.creditCost,actor.playerId),'原小時剩餘提歌額度不足，請選首數相同的歌曲');
 }
 if(allocated(q)&&quote.creditCost>queueCost(q))requireThat(venuePolicyAvailableCredits(s,actor.playerId,allocationPool(q))>=quote.creditCost-queueCost(q),'可用存歌不足，無法增加分配首數');
 return {...quote,...requestFees(s,crown,actor.playerId,quote.creditCost),songId:song.songId,title:song.title,artist:song.artist,kind:q.kind};
}
// 12.26-GOLD.1 金牌綁學歌：綁定只有這一個入口，歌本、待練區、許願池三邊一次改好。
function releaseGold(s,l,link,t){
 const rest=(l.learn||[]).filter(x=>x.id!==link.id);if(rest.length)l.learn=rest;else delete l.learn;
 const w=link.wishId&&(s.wishes||[]).find(x=>x.id===link.wishId);if(w?.gold?.ledgerId===l.id){w.events=[...(w.events||[]),{at:t,gold:'removed'}].slice(-20);delete w.gold;}
}
// 這筆有幾面金牌：沒寫、或寫的跟 10 首一面算出來的一樣，就不另外存（以後改首數會自己跟著變）。
function goldCountInput(payload,old,amount){
 const value=Object.hasOwn(payload,'goldCount')?payload.goldCount:old?.goldCount;if(value===undefined||value===null||value==='')return undefined;
 const n=Number(value);requireThat(Number.isInteger(n)&&n>=1&&n<=99,'金牌請填 1 到 99 面');return n===autoGoldCount(amount)?undefined:n;
}
const dropGold=(s,l,t)=>{for(const link of goldLinks(s,l))releaseGold(s,l,link,t);};
const goldDay=v=>{const n=timeValue(v);return Number.isFinite(n)?new Date(n+8*3600000).toISOString().slice(5,10).replace('-','/').replace(/^0/,'').replace('/0','/'):'';};
// p：ledgerId 哪一筆金牌；wishId（許願池）、practiceId（待練區）、songId（歌本）三選一，或直接給 title、artist 新增到待練區。
// linkId＝換掉原本綁的那首；remove＝只解除；practice:false＝只標記，不放進待練區、不改許願狀態。
function bindGold(s,p,t){
 const l=s.ledger.find(x=>x.id===p.ledgerId);requireThat(l&&!l.voided_at,'找不到這面金牌，請重新整理再試');
 requireThat(l.gold===true,'這筆存歌沒有標成金牌；請先在存歌紀錄勾「🥇 這筆是金牌」');
 if(p.linkId){const old=goldLinks(s,l).find(x=>x.id===p.linkId);requireThat(old,'這面金牌剛剛改過了，請重新整理再試');releaseGold(s,l,old,t);}
 if(p.remove===true){requireThat(p.linkId,'請選要解除哪一首');return;}
 const find=(rows,key,id,message)=>{const row=id?rows.find(x=>x[key]===id):null;requireThat(!id||row,message);return row||null;};
 let wish=find(s.wishes||[],'id',p.wishId,'找不到這個許願，請重新整理再試');const picked=find(s.songs,'songId',p.songId,'歌本裡找不到這首歌，請重新整理再試');
 let item=find(s.settings.practiceZone||[],'id',p.practiceId,'待練區找不到這首歌，請重新整理再試');
 requireThat(!wish||wish.playerId===l.playerId,'這個許願不是這位玩家的');
 const from=picked||item||wish||p,title=String(from.title||'').trim().slice(0,80),artist=String(from.artist||'').trim().slice(0,60);requireThat(title&&artist,'請填歌名與歌手');
 // 原本要學、後來從待練區拿掉或改成暫不學的，這面就算空出來了，先放開。
 for(const x of goldView(s).slots(l))if(x.state==='gone')releaseGold(s,l,x.link,t);
 const view=goldView(s),name={title,artist},kept=view.slots(l);
 requireThat(kept.length<goldCount(l),'這面金牌已經配給《'+(kept[0]?.link.title||'別的歌')+'》了，一面金牌只能學一首');
 item||=(s.settings.practiceZone||[]).find(x=>wish&&x.id===('w'+wish.id).slice(0,40)||p.variantId&&x.variantId===p.variantId)||view.item(name);
 const taken=view.owner({practiceId:item?.id||'',wishId:wish?.id||'',songId:picked?.songId||'',...name});
 requireThat(!taken,taken?'《'+title+'》已經綁了'+(s.players.find(x=>x.playerId===taken.l.playerId)?.name||'別人')+' '+goldDay(taken.l.at)+' 的金牌':'');
 // 沒從許願池選，但這位玩家許過同一首：一起連起來。
 wish||=(s.wishes||[]).find(w=>w.playerId===l.playerId&&!w.gold&&w.status!=='暫不學'&&sameSong(w,name))||null;
 const known=picked||(item?null:view.song(name)),learned=!!known||!!item?.learnedAt||wish?.status==='已學會';
 if(!item&&!learned&&p.practice!==false){
  const zone=s.settings.practiceZone||[],wanted=wish?('w'+wish.id).slice(0,40):'',who=wish&&s.players.find(x=>x.playerId===wish.playerId)?.name;
  item={id:wanted&&!zone.some(x=>x.id===wanted)?wanted:'g'+uid(),source:p.variantId?'catalog':'manual',addedAt:t,title,artist,lang:String(p.lang||'華語'),stage:'want',tags:[],due:'',lyrics:'',note:who?'許願：'+who:'',...(p.variantId?{variantId:p.variantId}:{})};
  s.settings.practiceZone=cleanPractice([item,...zone]);
 }
 if(wish){
  wish.gold={ledgerId:l.id,at:t,receivedAt:l.at,amount:Number(l.amount)};wish.events=[...(wish.events||[]),{at:t,gold:'linked'}].slice(-20);
  if(p.practice!==false&&!learned&&['收到','考慮中','暫不學'].includes(wish.status)){wish.events=[...wish.events,{at:t,from:wish.status,to:'學習中'}].slice(-20);wish.status='學習中';}
 }
 l.learn=[...kept.map(x=>x.link).filter(x=>!String(x.id).startsWith('w:')),{id:uid(),title,artist,at:t,...(item?{practiceId:item.id}:{}),...(wish?{wishId:wish.id}:{}),...(known?{songId:known.songId}:{})}];
}
// 1.3-BDAY 生日：主播、總裁也能幫玩家填。玩家還沒自己填過就留 birthdayAsk，他第一次進來照樣要自己填一次（雙重確認）；
// 玩家自己填過的直接換掉，不再問。誰改的由操作紀錄記。
function validBirthday(value){const m=/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(String(value));requireThat(m,'生日格式不正確');requireThat(+m[2]<=[31,29,31,30,31,30,31,31,30,31,30,31][+m[1]-1],'這個日期不存在');return m[0];}
function setBirthdayFor(p,value){
 if(value===''){requireThat(!p.birthday||p.birthdayAsk,'玩家自己填過的生日不能清空，請改成對的日期');delete p.birthday;delete p.birthdayAsk;return;}
 const next=validBirthday(value);if(next===p.birthday)return;if(!p.birthday||p.birthdayAsk)p.birthdayAsk=true;p.birthday=next;
}
function mutateRoom(source,action,actor,t=stamp()){
 const s=structuredClone(source),a=action,payload=a.data||{};const admin=actor?.role==='admin';
 if(!['request','wish','self','cancelOwn','replaceOwn'].includes(a.type))requireThat(admin,'請先登入管理');
 if(['request','wish','self','cancelOwn','replaceOwn'].includes(a.type))requirePlayer(s,actor?.playerId);
 switch(a.type){
 case 'cancelOwn':{const q=s.queue.find(x=>x.id===payload.id);requireThat(q&&q.playerId===actor.playerId,'只能取消自己的點歌');cancelQueue(s,q,t,actor.playerId,'own');break;}
 case 'replaceOwn':{
  const quote=ownQueueReplacementQuote(s,payload,actor,t),q=s.queue.find(row=>row.id===payload.id);
  const performances=row=>JSON.stringify((row.items||[{songId:row.songId,performances:1}]).map(item=>[item.songId,item.performances||1]));
  const changed=quote.songId!==q.songId||performances(quote)!==performances(q);
  requireThat(changed,'請選擇不同歌曲或演唱方式');
  requireThat(q.kind!=='live'||payload.giftConfirmed===true,'請確認換歌後的現點禮物價格');
  const feesChanged=q.kind==='live'&&(quote.price!==q.price||quote.double!==q.double||quote.creditCost!==queueCost(q));
  editQueue(s,q,{id:q.id,operation:'edit',songId:payload.songId,pairSongId:payload.pairSongId||''},t,t);
  if(feesChanged)q.status='pending';q.awaitingAcknowledgment=true;q.awaitingPreparation=true;
  q.preparationMinutes=null;q.preparationStartedAt=null;q.preparationEndsAt=null;q.readyAt=null;q.stage='⏳ 等待中';
  q.replacedAt=t;q.replaced_by=actor.playerId;break;
 }
 case 'streamerDraw':{const item=s.songs.find(x=>x.songId===payload.songId);requireThat(item&&!item.hidden&&!item.deleted&&item.active!==false&&!item.disabled&&item.available!==false,'找不到可用歌曲');s.queue.push({id:uid(),songId:item.songId,title:item.title,artist:item.artist,playerId:null,venue:venuePolicyRequestVenue(s),kind:'self',source:'streamer_draw',selfProvided:true,creditCost:0,status:'waiting',at:t,acceptedAt:t,stage:'⏳ 等待中',items:[{songId:item.songId,title:item.title,artist:item.artist,performances:1}]});break;}
 case 'onBehalf':{const proxy={role:'admin',playerId:payload.playerId,loginId:''};const at=validTime(payload.effective_at||payload.at||t,t);let next=mutateRoom(s,{type:'request',data:payload},proxy,at);const q=next.queue.at(-1);q.recordedAt=payload.at?at:null;q.createdAt=t;q.created_at=t;q.effective_at=at;q.note=String(payload.note||'').trim().slice(0,1000);if(payload.completed){q.awaitingAcknowledgment=false;setPreparation(q,0,at);if(q.kind==='live')next=mutateRoom(next,{type:'queue',data:{id:q.id,operation:'approve',preparationMinutes:0}},actor,at);next=mutateRoom(next,{type:'queue',data:{id:q.id,operation:'complete'}},actor,at);}return next;}
 // 12.25-ADD.1 一次加好幾首待播：整批一起成功或一起不成立，每一首都走原本的代播規則。
 case 'onBehalfBatch':{const rows=payload.rows;requireThat(Array.isArray(rows)&&rows.length>0&&rows.length<=20,'一次請加 1 到 20 首');let next=s;rows.forEach((row,index)=>{try{next=mutateRoom(next,{type:'onBehalf',data:row},actor,t);}catch(error){const item=s.songs.find(x=>x.songId===row?.songId);throw Object.assign(new Error('第 '+(index+1)+' 首'+(item?'《'+item.title+'》':'')+'：'+error.message),{batchRow:index});}});next.revision=(source.revision||0)+1;return next;}
 case 'request':{const p=requirePlayer(s,actor.playerId),song=s.songs.find(x=>x.songId===payload.songId);requireThat(!p.archived,'玩家已封存，請先恢復玩家再新增點歌');requireThat(song&&(admin||!song.hidden)&&!song.deleted&&!song.disabled&&song.active!==false&&song.available!==false,'找不到歌曲');if(!admin&&payload.pairSongId){const pair=s.songs.find(x=>x.songId===payload.pairSongId);requireThat(pair&&!pair.hidden&&!pair.deleted&&!pair.disabled&&pair.active!==false&&pair.available!==false,'搭配歌曲目前未開放');}requireThat(admin||s.settings.status!=='暫停點歌',(s.currentStreamer?.display_name||'主播')+'休息一下，等等再來 ♡');requireThat(['saved','live'].includes(payload.kind),'請選提歌或現點');const requestNote=payload.requestNote===undefined?'':requestNoteText(payload.requestNote);const c=crownFor(s,song.songId,t),other=c&&c.playerId!==p.playerId;requireThat(!other||payload.kind==='live','這首是冠歌，請依卡別現點 👑');const quote=quoteSong(s,song.songId,payload,p.playerId,t),venueOptions={venue:payload.venue,allowOverride:admin};let venueSnapshot={venue:venuePolicyRequestVenue(s,venueOptions)};if(payload.kind==='saved'){requireThat(admin||canRequestSaved(s,t,quote.creditCost,p.playerId),'本小時剩餘提歌額度不足，請改用現點或下個小時再提歌。');requireThat(admin||canRequestBesideCarry(s,t,quote.creditCost,p.playerId),CARRY_PENDING_MESSAGE);try{venueSnapshot=venuePolicySavedSnapshot(s,p.playerId,quote.creditCost,venueOptions);}catch(error){if(error.message==='可用存歌不足，請先核對玩家餘額')throw Error('存歌袋空空，風吹進去都有回音。');throw error;}}else requireThat(payload.giftConfirmed===true,'請先確認現點禮物價格');const q={...quote,...venueSnapshot,...(requestNote?{requestNote}:{}),id:uid(),songId:song.songId,playerId:p.playerId,loginId:actor.loginId||'',title:song.title,artist:song.artist,kind:payload.kind,...requestSource(payload,{playerSide:!admin}),status:payload.kind==='saved'?'waiting':'pending',awaitingAcknowledgment:true,awaitingPreparation:true,at:t,acceptedAt:payload.kind==='saved'?t:null,stage:'⏳ 等待中',test:!!p.test,...requestFees(s,c,p.playerId,quote.creditCost),crownId:other?c.id:null};s.queue.push(q);break;}
 case 'queue':{const q=s.queue.find(q=>q.id===payload.id);requireThat(q,'找不到紀錄');const pending=q.status==='pending',waiting=q.status==='waiting';switch(payload.operation){case 'correctDuplicate':{const canonical=s.queue.find(row=>row.id===payload.canonicalQueueId);requireThat(q.status==='completed'&&canonical?.status==='completed'&&canonical.id!==q.id&&canonical.playerId===q.playerId&&canonical.songId===q.songId&&!canonical.performance_duplicate_of&&!s.queue.some(row=>row.performance_duplicate_of===q.id),'請核對同一次演唱的主紀錄');requireThat(!q.performance_duplicate_of||q.performance_duplicate_of===canonical.id,'已有更正關聯');q.performance_duplicate_of=canonical.id;q.performance_corrected_at??=t;q.performance_correction_reason='同一次演唱重登';break;}case 'acknowledge':case 'approve':{requireThat(pending||waiting&&q.awaitingAcknowledgment,'這筆已確認或已結束');q.status='waiting';if(pending)q.acceptedAt=validTime(payload.effective_at||t,t);q.awaitingAcknowledgment=false;q.acknowledgedAt=t;if(payload.preparationMinutes===undefined){q.awaitingPreparation=true;}else setPreparation(q,payload.preparationMinutes,t);break;}case 'complete':{const completed=validTime(payload.effective_at||q.recordedAt||t,t);requireThat(waiting,'先確認禮物，再完成演唱');requireThat(queuePrepared(q),'請先確認收到並設定準備時間');if(payload.carryOver!==undefined)carryQueueQuota(q,completed,payload.carryOver,t);if(q.kind==='saved'||reservationAllocation(q)){const storage_pool=reservationAllocation(q)?allocationPool(q):venuePolicyConsumedPool(q);requireThat(venuePolicyAvailableCredits(s,q.playerId,storage_pool,{excludeQueueId:q.id})>=queueCost(q),'存歌不足，請先核對玩家餘額');log(s,q.playerId,-queueCost(q),'完成演唱：'+q.title,completed,{queueId:q.id,performance_id:q.id,source_transaction_id:q.source_transaction_id||null,allocation_id:q.allocation_id||null,allocationSettlement:reservationAllocation(q)?'consume':undefined,accounting_kind:'consumption',test:q.test,storage_pool,venue:venuePolicyHistoryVenue(q)});const debit=s.ledger.at(-1);debit.settlement_id=debit.id;q.performance_id=q.id;q.settlement_id=debit.id;}q.status='completed';q.completedAt=completed;q.completion_created_at=t;q.effective_at=completed;break;}case 'cancel':cancelQueue(s,q,validTime(payload.effective_at||t,t),undefined,'cancel');break;case 'archive':archiveQueue(s,q,t);break;case 'void':voidQueue(s,q,t,payload.reason);break;case 'changeKind':changeQueueKind(s,q,payload.kind,t);break;case 'link':{const receipt=s.ledger.find(l=>l.id===payload.receiptId);requireThat(receipt,'找不到存歌紀錄');linkRowsToReceipt(s,receipt,list(payload.ids||[q.id]),t,t);break;}case 'call':{requireThat(waiting&&q.playerId&&!q.awaitingAcknowledgment&&!q.awaitingPreparation,'這首還不能呼叫玩家');const last=Date.parse(q.calledAt||'');requireThat(!Number.isFinite(last)||Date.parse(t)-last>=30000,'剛剛呼叫過囉，等 30 秒再呼叫一次');q.calledAt=t;q.callCount=Number(q.callCount||0)+1;break;}case 'edit':editQueue(s,q,payload,t);break;case 'store':requireThat(waiting&&q.kind==='live','僅已確認、未演唱現點可轉存');requireThat(queueConfirmed(q),'請先確認禮物');q.status='stored';q.storedAt=validTime(payload.effective_at||t,t);if(allocated(q))returnAllocation(s,q,q.storedAt);else log(s,q.playerId,q.creditCost||1,'現點未唱轉存歌：'+q.title,q.storedAt,{queueId:q.id,test:q.test,conversion:true,storage_pool:venuePolicyHistoryVenue(q)??'shengma'});break;case 'delete':deleteQueue(s,q,t);break;case 'stage':requireThat(queueConfirmed(q),'請先確認收到');setPreparation(q,payload.preparationMinutes,t);break;case 'move':{const indexes=s.queue.map((q,i)=>q.status==='waiting'?i:-1).filter(i=>i>=0),i=indexes.indexOf(s.queue.indexOf(q)),j=indexes[i+(payload.direction<0?-1:1)];if(i>=0&&j!==undefined)[s.queue[indexes[i]],s.queue[j]]=[s.queue[j],s.queue[indexes[i]]];break;}default:throw new Error('未知操作');}break;}
 case 'queueBulkDelete':{const ids=list(payload.ids);requireThat(ids.length&&ids.every(id=>s.queue.some(q=>q.id===id)),'所選紀錄已異動');for(const id of ids)deleteQueue(s,s.queue.find(q=>q.id===id),t,'bulk');break;}
 case 'queueBulkArchive':{const ids=list(payload.ids);requireThat(ids.length&&ids.every(id=>s.queue.some(q=>q.id===id)),'所選紀錄已異動');const rows=ids.map(id=>s.queue.find(q=>q.id===id));requireThat(rows.every(q=>['completed','cancelled','stored'].includes(q.status)),'尚未演唱的歌曲請使用「取消歌曲」');for(const q of rows)archiveQueue(s,q,t);break;}
 case 'player':{const old=s.players.find(x=>x.playerId===payload.playerId),ids=list(payload.ids).filter(x=>x!=='未知');requireThat(String(payload.name||'').trim(),'請填玩家名稱');requireThat(!s.players.some(p=>p!==old&&p.ids.some(id=>ids.includes(id))),'這個平台 ID 已綁定其他玩家');const p={...old,playerId:old?.playerId||uid(),...(!old?{createdAt:t}:{}),name:String(payload.name).trim(),ids,names:list([...(old?.names||[]),old?.name,...list(payload.names),payload.name].filter(Boolean)),note:String(payload.note||''),password:String(payload.password??old?.password??''),certification:String(payload.certification||''),test:!!payload.test};if(old)Object.assign(old,p);else{s.players.push(p);const amount=creditNumber(payload.balance||0,true);if(amount)log(s,p.playerId,amount,'初始存歌',t,{test:p.test,openingBalance:true});}if(payload.birthday!==undefined)setBirthdayFor(old||p,payload.birthday);break;}
 case 'self':{const p=requirePlayer(s,actor.playerId);if(payload.name?.trim()){p.names=list([...p.names,p.name,payload.name.trim()]);p.name=payload.name.trim();}if(payload.password!==undefined){requireThat(!p.password||payload.currentPassword===p.password,'目前密碼不正確');requireThat(!payload.password||payload.password.length>=4,'密碼至少 4 個字');p.password=payload.password;}if(payload.birthday!==undefined){p.birthday=validBirthday(payload.birthday);delete p.birthdayAsk;}if(payload.welcomeDone===true)p.welcomeAt=t;if(payload.pushIssue!==undefined)p.pushIssue=payload.pushIssue?{at:t,reason:String(payload.pushIssue).slice(0,80)}:null;break;}
 case 'ledger':{
 requirePlayer(s,payload.playerId);requireThat(payload.accounting_adjustment===undefined||typeof payload.accounting_adjustment==='boolean','請選擇正確的帳務用途');const old=s.ledger.find(x=>x.id===payload.id);
 if(old){
  requireThat(old.playerId===payload.playerId,'玩家不符');
  requireThat(!protectedSettlement(s,old),'系統保留結算，不可獨立修改或刪除');
  requireThat(!old.voided_at,'紀錄已撤銷');
  requireThat(payload.storage_pool===undefined||payload.storage_pool===venuePolicyLedgerPool(old),'既有存歌紀錄不能移到另一個存歌池');
  const amount=payload.remove?0:creditNumber(payload.amount,true,true);
  const links=goldView(s).slots(old).filter(x=>x.state!=='gone'),stays=!payload.remove&&(typeof payload.gold==='boolean'?payload.gold:old.gold===true)&&amount>0;
  const medals=stays?goldCountInput(payload,old,amount):undefined;
  if(!stays)dropGold(s,old,t);
  else requireThat(goldCount({gold:true,amount,goldCount:medals})>=links.length,'這筆已經綁了 '+links.length+' 首歌，金牌不能少於 '+links.length+' 面；請先到「🥇 金牌」解除一首');
  if(payload.remove&&(old.allocation_id||s.queue.some(q=>q.source_transaction_id===old.id))){voidReceiptAllocation(s,old,t);break;}
  if(payload.remove||amount!==old.amount){
   // 只擋「這筆本身已被點歌用掉、又要改少」；舊資料沒對上來源的點歌不再鎖住玩家所有紀錄，加首數一律可改。
   requireThat(!(amount<old.amount&&(old.allocation_id||s.queue.some(q=>q.source_transaction_id===old.id))),'這筆存歌已被點歌使用，不能改少；要調整請另外新增一筆補正');
   requireThat(venuePolicyAvailableCredits(s,old.playerId,venuePolicyLedgerPool(old))+amount-old.amount>=0,'可用存歌不足，不能撤銷已使用額度');
   log(s,old.playerId,-old.amount,'撤銷：'+old.note,t,{reversal_of:old.id,accounting_kind:'reversal',conversion:true,excludeStats:true,test:old.test,storage_pool:venuePolicyLedgerPool(old)});
   old.voided_at=t;old.reversal_id=s.ledger.at(-1).id;
   if(!payload.remove)log(s,old.playerId,amount,String(payload.note||old.note),payload.at?validTime(payload.at,t):old.at,{correction_of:old.id,accounting_kind:amount>0&&!((payload.accounting_adjustment??old.accounting_adjustment)===true)?'receipt':'adjustment',receipt_quantity:amount>0?amount:undefined,accounting_adjustment:amount<0||((payload.accounting_adjustment??old.accounting_adjustment)===true),test:old.test,openingBalance:payload.openingBalance??old.openingBalance,storage_pool:venuePolicyLedgerPool(old),...(typeof (payload.gold??old.gold)==='boolean'?{gold:(payload.gold??old.gold)===true&&amount>0}:{}),...(medals?{goldCount:medals}:{})});
   if(!payload.remove){const next=s.ledger.at(-1);if(old.learn){next.learn=old.learn;delete old.learn;}for(const w of s.wishes||[])if(w.gold?.ledgerId===old.id)w.gold={...w.gold,ledgerId:next.id,amount};}
  }else {const adjustment=payload.accounting_adjustment??old.accounting_adjustment,opening=payload.openingBalance??old.openingBalance;requireThat((!!adjustment===!!old.accounting_adjustment&&!!opening===!!old.openingBalance)||!old.allocation_id&&!s.queue.some(q=>q.source_transaction_id===old.id),'已有分配，不可改變原收歌用途');old.note=String(payload.note||'');old.at=validTime(payload.at,t);if(payload.openingBalance!==undefined)old.openingBalance=!!opening;if(payload.accounting_adjustment!==undefined)old.accounting_adjustment=!!adjustment;if(typeof payload.gold==='boolean')old.gold=payload.gold&&Number(old.amount)>0;if(medals)old.goldCount=medals;else delete old.goldCount;}
 }else{
  requireThat(!payload.remove,'紀錄已異動');const amount=creditNumber(payload.amount,true,true),pool=venuePolicyRequestVenue(s,{venue:payload.storage_pool,allowOverride:admin});
  requireThat(amount>=0||venuePolicyAvailableCredits(s,payload.playerId,pool)>=-amount,'可用存歌不足，不能扣除已保留額度');
  log(s,payload.playerId,amount,String(payload.note||'手動存歌'),payload.at?validTime(payload.at,t):t,{accounting_kind:amount>0&&!payload.accounting_adjustment?'receipt':'adjustment',receipt_quantity:amount>0?amount:undefined,accounting_adjustment:amount<0||payload.accounting_adjustment===true,test:!!requirePlayer(s,payload.playerId).test,openingBalance:!!payload.openingBalance,storage_pool:pool,...(typeof payload.gold==='boolean'?{gold:payload.gold&&amount>0}:{}),...(payload.gold===true&&amount>0&&goldCountInput(payload,null,amount)?{goldCount:goldCountInput(payload,null,amount)}:{})});
 }break;}

 case 'song':{const old=s.songs.find(x=>x.songId===payload.songId);if(payload.remove){requireThat(old,'歌曲不存在');requireThat(!s.crowns.some(c=>c.songId===old.songId&&isActive(c,t)),'請先處理這首的有效冠歌');s.songs=s.songs.filter(x=>x!==old);break;}requireThat(payload.title?.trim(),'請填歌名');const title=payload.title.trim(),artist=String(payload.artist||'未分類').trim();const ver=norm(String(payload.version!==undefined?payload.version:old?.version||''));requireThat(old&&norm(old.title)===norm(title)&&norm(old.artist)===norm(artist)&&norm(old.version||'')===ver||!s.songs.some(x=>x!==old&&norm(x.title)===norm(title)&&norm(x.artist)===norm(artist)&&norm(x.version||'')===ver),'同名同歌手同版本已在曲庫');requireThat(payload.new===undefined||typeof payload.new==='boolean','新練設定不正確');const tags=payload.tags===undefined?old?.tags||[]:list(payload.tags),enabled=payload.new??(payload.tags===undefined?isNewPracticeSong(old):tags.includes(NEW_PRACTICE_TAG));const song={...setNewPracticeSong(old||{},enabled,t,tags),songId:old?.songId||uid(),...(!old?{createdAt:t}:{}),title,artist,hidden:payload.hidden===undefined?!!old?.hidden:!!payload.hidden,cat:payload.cat==='國語'?'華語':payload.cat||'華語',artistType:payload.artistType||'其他',...(payload.version!==undefined||old?.version!==undefined?{version:String(payload.version??old?.version??'').slice(0,120)}:{}),...(payload.catalogCandidateFamily&&/^[a-f0-9-]{36}$/.test(payload.catalogCandidateFamily)?{catalogCandidateFamily:payload.catalogCandidateFamily}:{}),murmur:String(payload.murmur||'').slice(0,40),hostNote:String(payload.hostNote??old?.hostNote??'').trim().slice(0,60),lyrics:String(payload.lyrics??old?.lyrics??''),playAdjustment:old?.playAdjustment||0,creditCost:creditNumber(payload.creditCost??old?.creditCost??1),shortMode:payload.shortMode??old?.shortMode??'repeat',pairSongIds:list(payload.pairSongIds??old?.pairSongIds??[])};requireThat(['repeat','pair','both'].includes(song.shortMode),'半首方式不正確');requireThat(song.pairSongIds.every(id=>id!==song.songId&&s.songs.some(x=>x.songId===id&&Number(x.creditCost)===0.5)),'搭配歌曲必須是本主播的其他半首歌');if(payload.plays!==undefined)song.playAdjustment=integer(payload.plays,'次數',0)-(songPlays(s,song.songId)-(old?.playAdjustment||0));if(old)Object.assign(old,song);else s.songs.push(song);s.settings.tags=list([...s.settings.tags,...song.tags]);break;}
 case 'songsBulk':{
  const ids=[...new Set(payload.songIds||[])],rows=ids.map(id=>s.songs.find(x=>x.songId===id)),mode=payload.tagMode||'keep',tags=list(payload.tags||[]);
  requireThat(ids.length&&rows.every(Boolean),'所選歌曲有異動，請重新選取');
  if(payload.remove===true){
   requireThat(ids.length<=2000,'一次最多刪除 2000 首');
   const chosen=new Set(ids);
   requireThat(!s.crowns.some(c=>chosen.has(c.songId)&&isActive(c,t)),'所選歌曲有有效冠歌，請先處理冠歌');
   requireThat(!s.queue.some(q=>['pending','waiting'].includes(q.status)&&(chosen.has(q.songId)||chosen.has(q.pairSongId)||(q.items||[]).some(x=>chosen.has(x.songId)))),'所選歌曲仍在待播，請先完成或取消');
   requireThat(!s.songs.some(x=>!chosen.has(x.songId)&&(x.pairSongIds||[]).some(id=>chosen.has(id))),'請先解除其他半首歌曲的搭配');
   s.songs=s.songs.filter(x=>!chosen.has(x.songId));break;
  }
  requireThat(['keep','add','remove','replace','clear'].includes(mode),'標籤處理方式不正確');
  requireThat(!['add','remove','replace'].includes(mode)||tags.length,'請勾選或填寫標籤；要全部移除請選清空');
  requireThat(payload.cat===undefined||['華語','韓語','台語','其他'].includes(payload.cat),'語言不正確');
  requireThat(payload.artistType===undefined||['女歌手','男歌手','團體','合唱','其他'].includes(payload.artistType),'歌手分類不正確');
  requireThat(payload.new===undefined||typeof payload.new==='boolean','新練設定不正確');
  requireThat(payload.murmur===undefined||typeof payload.murmur==='string'&&payload.murmur.length<=40,'碎碎念最多 40 字');
  requireThat(mode!=='keep'||['cat','artistType','new','murmur','creditCost'].some(k=>payload[k]!==undefined),'請先指定要修改的欄位');
  if(payload.creditCost!==undefined)payload.creditCost=creditNumber(payload.creditCost);for(const row of rows){let nextTags=list(row.tags||[]);if(mode==='add')nextTags=list([...nextTags,...tags]);if(mode==='remove')nextTags=nextTags.filter(tag=>!tags.includes(tag));if(mode==='replace')nextTags=tags.slice();if(mode==='clear')nextTags=[];const enabled=payload.new??(mode==='replace'||mode==='clear'?nextTags.includes(NEW_PRACTICE_TAG):mode==='add'&&tags.includes(NEW_PRACTICE_TAG)?true:mode==='remove'&&tags.includes(NEW_PRACTICE_TAG)?false:isNewPracticeSong(row));Object.assign(row,setNewPracticeSong(row,enabled,t,nextTags));for(const k of ['cat','artistType','murmur','creditCost'])if(payload[k]!==undefined)row[k]=payload[k];}
  s.settings.tags=list([...s.settings.tags,...rows.flatMap(r=>r.tags||[])]);break;
 }
 case 'restoreSongEdits':{
  const before=payload.before,after=payload.after,keys=['cat','artistType','tags','new','murmur','creditCost'];
  requireThat(Array.isArray(before)&&before.length&&Array.isArray(after)&&before.length===after.length,'找不到可復原的修改');
  requireThat(new Set(before.map(x=>x.songId)).size===before.length,'復原歌曲重複');
  const value=(row,key)=>JSON.stringify(row[key]??(key==='tags'?[]:key==='new'?false:''));
  for(const previous of before){const current=s.songs.find(x=>x.songId===previous.songId),expected=after.find(x=>x.songId===previous.songId);requireThat(current&&expected&&keys.every(k=>value(current,k)===value(expected,k))&&(!Object.hasOwn(expected,'newPracticeAt')||newPracticeDate(current)===newPracticeDate(expected)),'歌曲已有其他修改，無法覆蓋復原');}
  for(const previous of before){const current=s.songs.find(x=>x.songId===previous.songId),wasNew=isNewPracticeSong(current),enabled=isNewPracticeSong(previous);Object.assign(current,setNewPracticeSong(current,enabled,t,previous.tags));for(const k of keys.filter(key=>!['tags','new'].includes(key)))current[k]=structuredClone(previous[k]);if(enabled&&Object.hasOwn(previous,'newPracticeAt'))current.newPracticeAt=newPracticeDate(previous);else if(enabled&&!wasNew)delete current.newPracticeAt;}
  s.settings.tags=list([...s.settings.tags,...before.flatMap(r=>r.tags||[])]);break;
 }
 case 'tag':{const tag=String(payload.tag).trim();requireThat(tag!==NEW_PRACTICE_TAG||!payload.remove,'新練是保留標籤，請從新練歌單移除歌曲');if(payload.remove){s.settings.tags=s.settings.tags.filter(x=>x!==tag);s.songs.forEach(x=>x.tags=(x.tags||[]).filter(y=>y!==tag));}else if(tag)s.settings.tags=list([...s.settings.tags,tag]);break;}
 case 'crown':{const old=s.crowns.find(x=>x.id===payload.id);if(payload.remove){s.crowns=s.crowns.filter(x=>x.id!==payload.id);break;}requirePlayer(s,payload.playerId);requireThat(s.songs.some(x=>x.songId===payload.songId),'請選歌曲');const tier=roomPricing(s).tiers.find(x=>x.name===payload.tier);requireThat(tier,'請選卡別');const c={...old,id:old?.id||uid(),playerId:payload.playerId,songId:payload.songId,tier:tier.name,fee:integer(payload.fee??tier.fee,'辦卡費',0),price:integer(payload.price??tier.price,'現點價',0),double:integer(payload.double??(tier.host||tier.hall),'雙費',0),months:integer(payload.months??tier.months,'月數',0),note:String(payload.note||'')};if(payload.activate){requireThat(payload.singerPaid&&payload.bandPaid&&payload.hostPaid,'辦卡費與雙費都確認後才生效');requireThat(!old?.activatedAt,'已生效冠歌不能重新開始計時');c.activatedAt=t;c.expiresAt=c.months?addMonths(t,c.months):null;}if(c.activatedAt)requireThat(!s.crowns.some(x=>x.id!==c.id&&x.songId===c.songId&&isActive(x,t)),'這首已有有效冠歌');if(old)Object.assign(old,c);else s.crowns.push(c);break;}
 case 'card':{const old=s.cards.find(x=>x.id===payload.id);if(payload.operation==='move'){requireThat(old&&[-1,1].includes(payload.direction),'卡片排序不正確');const rows=orderedCards(s.cards),i=rows.indexOf(old),j=i+payload.direction;if(j>=0&&j<rows.length){const other=rows[j],a=Number.isFinite(old.sort_order)?old.sort_order:s.cards.indexOf(old),b=Number.isFinite(other.sort_order)?other.sort_order:s.cards.indexOf(other);old.sort_order=b;other.sort_order=a;}break;}if(payload.remove){s.cards=s.cards.filter(x=>x.id!==payload.id);break;}if(payload.playerId)requirePlayer(s,payload.playerId);requireThat(/^https:\/\//.test(payload.url||''),'請先上傳圖片');requireThat(Number.isFinite(timeValue(payload.startsAt)),'請填開始時間');requireThat(!payload.expiresAt||timeValue(payload.expiresAt)>timeValue(payload.startsAt),'到期時間要晚於開始');const c={...cardMediaInput(payload,old),id:old?.id||uid(),url:payload.url,thumbnail:payload.thumbnail||payload.url,playerId:payload.playerId||null,description:String(payload.description||''),startsAt:stamp(timeValue(payload.startsAt)),expiresAt:payload.expiresAt?stamp(timeValue(payload.expiresAt)):null};if(old)Object.assign(old,c);else s.cards.push(c);break;}
 case 'wish':requireThat(payload.title?.trim()&&payload.artist?.trim(),'請填歌名與歌手');requireThat(!payload.url||/^https?:\/\//.test(payload.url),'歌曲連結請用 http 或 https');s.wishes.push({id:uid(),playerId:actor.playerId,title:payload.title.trim(),artist:payload.artist.trim(),note:String(payload.note||''),url:payload.url||'',at:t,status:'收到'});break;
 case 'wishAdmin':{const w=s.wishes.find(x=>x.id===payload.id);requireThat(w,'找不到許願');if(payload.remove){s.wishes=s.wishes.filter(x=>x!==w);break;}requireThat(['收到','考慮中','學習中','已學會','暫不學'].includes(payload.status),'許願狀態不正確');if(w.status!==payload.status)w.events=[...(w.events||[]),{at:t,from:w.status,to:payload.status}].slice(-20);w.status=payload.status;if(Object.hasOwn(payload,'reply')){const reply=String(payload.reply??'').trim();requireThat([...reply].length<=200,'回覆最多 200 字');w.reply=reply;w.replyAt=reply?t:'';}if(Object.hasOwn(payload,'gold')){const free=()=>{const l=s.ledger.find(x=>x.id===w.gold?.ledgerId),link=l&&goldLinks(s,l).find(x=>x.wishId===w.id);if(link)releaseGold(s,l,link,t);else if(w.gold){w.events=[...(w.events||[]),{at:t,gold:'removed'}].slice(-20);delete w.gold;}};if(payload.gold==null||payload.gold==='')free();else if(w.gold?.ledgerId!==payload.gold){const l=s.ledger.find(x=>x.id===payload.gold);requireThat(l&&l.playerId===w.playerId&&!l.voided_at,'找不到這位玩家的這筆存歌');free();bindGold(s,{ledgerId:l.id,wishId:w.id,practice:false},t);}}if(payload.addSong){requireThat(w.status==='已學會','學會後再加入曲庫');let song=s.songs.find(x=>norm(x.title)===norm(w.title)&&norm(x.artist)===norm(w.artist));if(!song){song=setNewPracticeSong({songId:uid(),title:w.title,artist:w.artist,cat:'華語',artistType:'其他',tags:[],murmur:'',playAdjustment:0},true,t);s.songs.push(song);}else Object.assign(song,setNewPracticeSong(song,true,t));s.settings.tags=list([...s.settings.tags,...song.tags]);w.songId=song.songId;}break;}
 case 'goldSong':requireThat(admin,'請先登入管理');bindGold(s,payload,t);break;
 case 'settings':{const {quotaHold:reservedHold,...input}=payload,next={...s.settings,...input};if(Object.hasOwn(payload,'home'))next.home=validateHome(payload.home);if(Object.hasOwn(payload,'practiceZone'))next.practiceZone=cleanPractice(payload.practiceZone);for(const key of ['theme','themeDraft'])if(Object.hasOwn(payload,key)){next[key]=themeValidate(payload[key],{owner:s.currentStreamer?.id??null});if(next[key]===null)delete next[key];}next.hourlyLimit=integer(next.hourlyLimit,'每小時上限',0);for(const k of ['livePrice','liveDouble','audition','crownDouble'])next[k]=integer(next[k],k,0);requireThat(['空閒中','忙碌中','準備中','暫停點歌'].includes(next.status),'狀態不正確');requireThat(Array.isArray(next.tiers)&&next.tiers.length<=10,'冠歌卡別格式不正確');for(const x of next.tiers)for(const k of ['fee','price','months'])x[k]=integer(x[k],k,0);for(const x of next.plans)for(const k of ['amount','fee','double'])x[k]=integer(x[k],k,k==='amount'?1:0);Object.assign(next,venuePolicySettings(next));s.settings=next;break;}
 case 'cleanup':throw new Error('全域資料清除已停用，請在各項紀錄內編輯');
 default:throw new Error('未知操作');
 }
 s.revision=(source.revision||0)+1;return s;
}

// Legacy balances are preserved by an explicit reconciliation entry, never silently recalculated.
export function migrateLegacy(old,catalog=[]){if(old?.schemaVersion>=2)return structuredClone(old);const s=empty(),issues=[];const raw=old||{};s.settings={...s.settings,status:raw.status?.status||'空閒中',hourlyLimit:raw.status?.hourlyLimit??2,tags:list(raw.settings?.songTags??s.settings.tags)};
 s.songs=(raw.songs||catalog).map(x=>({...x,songId:'S'+x.id,artist:x.artist||list(x.artists).join('／'),tags:list(x.tags),murmur:x.murmur||'',playAdjustment:0}));
 const assigned=new Set();for(const u of raw.users||[]){const playerId='P'+u.id,ids=list(u.ids).filter(x=>x!=='未知');for(const id of ids){if(assigned.has(id))issues.push(`重複平台 ID：${id}，請核對玩家`);assigned.add(id);}const p={playerId,name:u.name,ids,names:list([u.name,...list(u.names)]),note:u.note||'',password:u.playerPassword||'',certification:u.certification||'',test:!!u.testAccount};s.players.push(p);for(const [i,l] of (u.logs||[]).entries()){const at=timeValue(l.time);s.ledger.push({id:playerId+'-L'+i,playerId,amount:Number(l.amount)||0,note:l.note||l.type||'',at:Number.isFinite(at)?stamp(at):null,legacyTime:l.time,test:p.test,excludeStats:!Number.isFinite(at)});}const difference=(Number(u.credits)||0)-balance(s,playerId);if(difference){s.ledger.push({id:playerId+'-opening',playerId,amount:difference,note:'V1 餘額核對差額（保留原餘額，請管理員核對）',at:null,excludeStats:true,test:p.test});issues.push(`${p.name}：原餘額與歷史差 ${difference} 首，已保留並列核對紀錄`);}}
 const resolve=(id,name)=>{const exact=s.players.filter(p=>p.ids.includes(String(id)));if(exact.length===1)return exact[0].playerId;const matches=s.players.filter(p=>p.name===name||p.names.includes(name));if(matches.length===1)return matches[0].playerId;return null;};
 s.queue=(raw.queue||[]).map(q=>{const at=timeValue(q.time),playerId=resolve(q.userId,q.name);if(!playerId)issues.push(`待播 ${q.id} 無法唯一對應玩家`);const status=({'完成':'completed','取消':'cancelled','已轉存歌':'stored','待主播確認':'pending'})[q.status]||'waiting',kind=q.saved?'saved':'live';return {id:'Q'+q.id,playerId,songId:q.songId?'S'+q.songId:null,title:q.crownTitle||s.songs.find(x=>x.songId==='S'+q.songId)?.title||'舊歌曲',artist:'',kind,status,at:Number.isFinite(at)?stamp(at):null,acceptedAt:null,completedAt:null,legacyTime:q.time,stage:'⏳ 等待中',selfProvided:!!(q.selfProvided||q.selfProvidedAccount),test:!!(q.test||q.testAccount)||!!s.players.find(p=>p.playerId===playerId)?.test};});
 // Old timestamps do not identify gift confirmation/completion time; do not fabricate per-show stats.
 for(const song of s.songs){const completed=s.queue.filter(q=>q.songId===song.songId&&q.status==='completed'&&!q.voided_at&&!q.test&&!q.selfProvided).length;song.playAdjustment=0;if(song.plays&&song.plays!==completed)issues.push(`${song.title}：舊點歌數 ${song.plays} 與完成 ${completed} 不同，新熱門按完成計算`);}
 s.crowns=(raw.crowns||[]).map(c=>{const song=s.songs.find(x=>x.songId==='S'+c.songId)||s.songs.find(x=>x.title===c.title&&x.artist===c.artist),playerId=resolve(c.crownedBy,c.crownedBy),tier=TIERS.find(x=>String(c.type).includes(x.name.replace('卡','')))||TIERS[4];issues.push(`冠歌 ${c.title}：需核對主人、款項與生效時間`);return {id:'C'+c.id,songId:song?.songId||null,playerId,title:c.title||song?.title||'',artist:c.artist||song?.artist||'',ownerName:c.crownedBy||'',legacyDisplay:true,tier:tier.name,fee:tier.fee,price:Number(c.price)||tier.price,double:18188,months:tier.months,activatedAt:null,expiresAt:null,note:'V1 待核對：'+[c.crownedBy,c.crownedAt,c.expires].join(' / ')};});
 s.migrationIssues=issues;return s;
}

export function previewImport(s,kind,text){const rows=text.trim().split(/\r?\n/).filter(Boolean).map(line=>line.split(/[｜|\t]/).map(x=>x.trim()));if(['主要名稱','歌名','歌曲'].includes(rows[0]?.[0]))rows.shift();return rows.map((cells,index)=>{let data={},matches=[],error='';if(kind==='players'){const [name,id,other,names,amount,password,note,certification]=cells;data={name,ids:list([id,...list(other)].filter(Boolean)),names:list(names),balance:amount||0,password,note,certification};matches=s.players.filter(p=>p.ids.some(x=>data.ids.includes(x))||norm(p.name)===norm(name));if(!name)error='缺玩家名稱';}else if(kind==='songs'){const [title,artist,cat,artistType,tags,isNew,murmur,version]=cells;data={title,artist,cat,artistType,tags:list(tags),new:isNew?['是','1','true','新練'].includes(isNew):undefined,murmur,...(version?{version}:{})};matches=s.songs.filter(x=>norm(x.title)===norm(title)&&norm(x.artist)===norm(artist)&&norm(x.version||'')===norm(version||''));if(!title||!artist)error='缺歌名或歌手';}else{const [title,artist,owner,tier,activation,note]=cells,ps=s.players.filter(p=>[p.name,p.playerId,...p.ids,...p.names].includes(owner)),songs=s.songs.filter(x=>norm(x.title)===norm(title)&&norm(x.artist)===norm(artist));data={songId:songs[0]?.songId,playerId:ps[0]?.playerId,tier:s.settings.tiers.find(t=>t.name===tier||t.name.replace('卡','')===tier)?.name,note:[note,activation&&'匯入指定時間（待核對）：'+activation].filter(Boolean).join(' / ')};matches=s.crowns.filter(x=>x.songId===data.songId);if(ps.length!==1||songs.length!==1||!data.tier)error='請先唯一對應玩家、歌曲與卡別';}if(matches.length>1)error='多筆疑似重複，請先手動核對';return {line:index+1,data,match:matches[0],error};});}
export function applyImport(s,kind,rows,choices,actor,t=stamp(),streamer='papa'){let next=structuredClone(s);for(const [i,r] of rows.entries()){if(choices[i]==='skip')continue;requireThat(!r.error,`第 ${r.line} 行：${r.error}`);const scoped=scopeState(next,streamer),refreshed=kind==='players'?scoped.players.filter(p=>p.ids.some(id=>r.data.ids.includes(id))||norm(p.name)===norm(r.data.name)):kind==='songs'?scoped.songs.filter(x=>norm(x.title)===norm(r.data.title)&&norm(x.artist)===norm(r.data.artist)&&norm(x.version||'')===norm(r.data.version||'')):scoped.crowns.filter(x=>x.songId===r.data.songId);requireThat(refreshed.length<=1,'匯入資料有多筆衝突');const match=refreshed[0];requireThat(!match||choices[i]==='update',`第 ${r.line} 行重複，請選更新或跳過`);next=mutate(next,{streamer,type:({players:'player',songs:'song',crowns:'crown'})[kind],data:{...match,...r.data,...(match?kind==='players'?{playerId:match.playerId}:kind==='songs'?{songId:match.songId}:{id:match.id}:{})}},actor,t);}return next;}

// Unpublished theme drafts stay with managers; players only receive the published theme.
function cleanPractice(v){requireThat(Array.isArray(v)&&v.length<=500,'待練區（含已學會）最多 500 首');const stages=['want','listen','sing','ready'],seen=new Set();return v.map(x=>{requireThat(x&&typeof x==='object','待練資料不正確');const id=String(x.id||'').slice(0,40);requireThat(id&&!seen.has(id),'待練資料重複');seen.add(id);const title=String(x.title||'').trim().slice(0,80),artist=String(x.artist||'').trim().slice(0,60);requireThat(title&&artist,'請填歌名與歌手');return {id,title,artist,lang:String(x.lang||'華語').slice(0,20),stage:stages.includes(x.stage)?x.stage:'want',tags:list(x.tags).slice(0,20).map(t=>String(t).slice(0,50)),source:x.source==='catalog'?'catalog':'manual',...(/^[a-f0-9-]{36}$/.test(String(x.variantId||''))?{variantId:x.variantId}:{}),due:/^\d{4}-\d{2}-\d{2}$/.test(String(x.due||''))?x.due:'',lyrics:String(x.lyrics||'').slice(0,8000),note:String(x.note||'').slice(0,1000),...(isoAt(x.addedAt)?{addedAt:x.addedAt}:{}),...(isoAt(x.learnedAt)?{learnedAt:x.learnedAt}:{}),...(x.published===true?{published:true}:{})};});}
const isoAt=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v)&&Number.isFinite(Date.parse(v))?v:'';
function playerSettings(settings){if(!settings||!['themeDraft','practiceZone','quotaHold'].some(key=>Object.hasOwn(settings,key)))return settings;const {themeDraft,practiceZone,quotaHold,...rest}=settings;return rest;}
// Views only: voided performances disappear, and history shows the songbook's
// current title/artist (a corrected 共同主資料 flows back). Stored rows keep
// their original snapshot; an unknown or removed song keeps that snapshot.
function queueViewRows(s,rows){
 const songs=new Map(s.songs.map(x=>[x.songId,x])),fix=(row,id)=>{const song=songs.get(id);return song&&(song.title!==row.title||song.artist!==row.artist)?{...row,title:song.title,artist:song.artist}:row;};
 return rows.filter(q=>!q.voided_at).map(q=>{
  const items=Array.isArray(q.items)?q.items.map(i=>fix(i,i.songId)):q.items,changed=items!==q.items&&items.some((i,n)=>i!==q.items[n]);
  const head=q.items?.length>1?q:fix(q,q.songId);
  return changed||head!==q?{...head,...(changed?{items}:{})}:q;
 });
}
function publicViewRoom(s,actor,t=stamp()){if(actor?.role==='admin'){const all=structuredClone(s);all.queue=queueViewRows(all,all.queue);return all;}const id=actor?.playerId,practiceRanks=newPracticeRanks(s.songs);const view={schemaVersion:2,revision:s.revision,settings:playerSettings(s.settings),songs:s.songs.filter(x=>!x.hidden).map(x=>({...publicSongFields(x),...(practiceRanks.has(x.songId)?{sort_order:practiceRanks.get(x.songId)}:{}),plays:songPlays(s,x.songId)})),crowns:s.crowns.filter(c=>c.activatedAt||c.legacyDisplay).map(c=>({...c,ownerName:s.players.find(p=>p.playerId===c.playerId)?.name||c.ownerName||'玩家'})),cards:s.cards.map(c=>({...c,playerName:s.players.find(p=>p.playerId===c.playerId)?.name||''})),players:[],ledger:[],queue:[],wishes:[],nowPlaying:(()=>{const q=s.queue.find(queuePrepared);return q?{title:q.title||s.songs.find(song=>song.songId===q.songId)?.title||'歌曲',stage:queuePreparation(q,t),preparationMinutes:q.preparationEndsAt?Math.max(0,Math.ceil((timeValue(q.preparationEndsAt)-timeValue(t))/60000)):0}:null;})(),summary:stats(s,t),waitingCount:s.queue.filter(q=>q.status==='waiting').length,hourlyUsed:usedHour(s,t),hourBucket:hourKey(t),rank:s.players.filter(p=>!p.test).map(p=>({id:p.playerId,amount:balance(s,p.playerId)})).sort((a,b)=>b.amount-a.amount).map((p,i)=>({rank:i+1,amount:p.amount,mine:p.id===id})).filter((p,i)=>i<5||p.mine)};if(id){const p=s.players.find(p=>p.playerId===id);if(p)view.players=[{playerId:p.playerId,name:p.name,ids:p.ids,names:p.names,certification:p.certification,test:p.test,archived:!!p.archived,hasPassword:!!p.password,birthday:p.birthday||'',...(p.birthdayAsk?{birthdayAsk:true}:{}),welcomeAt:p.welcomeAt||'',quotaRights:extraQuotaRights(s,p.playerId)}];view.ledger=s.ledger.filter(x=>x.playerId===id).map(x=>{if(!x.learn)return x;const {learn,...row}=x;return row;});view.queue=queueViewRows(s,s.queue.filter(x=>x.playerId===id));view.wishes=s.wishes.filter(x=>x.playerId===id);view.badges=achievements(s,id,t);view.crowns=s.crowns.filter(c=>c.playerId===id||c.activatedAt||c.legacyDisplay).map(c=>({...c,ownerName:s.players.find(p=>p.playerId===c.playerId)?.name||c.ownerName||'玩家'}));}return view;}

// Public song responses use an allowlist so new private fields cannot leak.
export function publicSongFields(song){const fields=Object.fromEntries(['id','songId','streamer_id','title','artist','cat','artistType','tags','new','murmur','creditCost','shortMode','pairSongIds','hidden','sort_order','_order'].filter(key=>Object.hasOwn(song,key)).map(key=>[key,structuredClone(song[key])]));return {...fields,...(isNewPracticeSong(song)?{new:true,tags:newPracticeSongTags(song)}:{}),...(Object.hasOwn(song,'newPracticeAt')?{newPracticeAt:newPracticeDate(song)}:{})};}
export function matchesSong(song,query='',tags=[]){const songTags=newPracticeSongTags(song),words=norm(query).replaceAll('國語','華語').split(/\s+/).filter(Boolean),text=norm([song.title,song.artist,song.cat==='國語'?'華語':song.cat,song.artistType,song.lyrics,song.murmur,...songTags].join(' '));return words.every(w=>text.includes(w))&&tags.every(t=>songTags.includes(t));}

export function creditNumber(value,zero=false,negative=false){const n=Number(value);requireThat(Number.isFinite(n)&&Number.isSafeInteger(n*2)&&n<1000000&&(negative||n>=(zero?0:0.5)),'首數請用 0.5 的倍數');return n;}
// Charge hourly capacity from each request's saved quote, not today's song price or row count.
export const quotaTime=q=>q.quota_effective_at||q.at;
// 12.25-HOLD.1 「提1／提滿」：口頭提走、還沒補輸入的首數。先占住這個整點小時的共用額度，
// 主播之後補登的提歌（按下之後才登記的代播）自動抵掉；過了這個小時就失效，不會帶到下一小時。
export function quotaHoldLeft(s,t){
 const hold=s.settings?.quotaHold,units=Number(hold?.units);if(!(units>0)||!Number.isFinite(timeValue(hold.at))||hourKey(hold.at)!==hourKey(t))return {units:0,at:null,mode:null,pressed:0};
 const roomId=s.currentStreamer?.id||'papa',since=timeValue(hold.at);
 const filled=s.queue.reduce((n,q)=>q.created_at&&Object.hasOwn(q,'recordedAt')&&timeValue(q.created_at)>=since&&queueUsesQuota(q)&&['completed','pending','waiting'].includes(q.status)&&hourKey(quotaTime(q))===hourKey(t)&&(!q.streamer_id||q.streamer_id===roomId)?n+Number(q.creditCost??1):n,0);
 return {units:Math.max(0,units-filled),at:hold.at,mode:hold.mode==='full'?'full':'one',pressed:units};
}
export function savedQuota(s,t,playerId=null,capture=null){
 const roomId=s.currentStreamer?.id||'papa',caps=new Map((s.extraQuotas||[]).filter(x=>x.streamer_id===roomId&&x.enabled&&Number.isSafeInteger(x.extra_quota)&&x.extra_quota>0).map(x=>[x.player_id,x.extra_quota]));
 const usage=new Map();let used=0,reserved=0;
 const hold=quotaHoldLeft(s,t);
 const rows=[...s.queue.filter(q=>queueUsesQuota(q)&&['completed','pending','waiting'].includes(q.status)&&quotaTime(q)&&hourKey(quotaTime(q))===hourKey(t)&&(!q.streamer_id||q.streamer_id===roomId)),...(hold.units?[{id:null,playerId:null,status:'waiting',creditCost:hold.units,at:hold.at}]:[])]
  .sort((a,b)=>timeValue(quotaTime(a))-timeValue(quotaTime(b)));
 for(const q of rows){const old=usage.get(q.playerId)||{used:0,reserved:0},spent=old.used+old.reserved,cost=Number(q.creditCost??1);
  const common=Math.min(cost,Math.max(0,Number(s.settings.hourlyLimit)-used-reserved)),personal=Math.min(cost-common,Math.max(0,(caps.get(q.playerId)||0)-spent));
  if(q.status==='completed'){used+=cost-personal;old.used+=personal;}else {reserved+=cost-personal;old.reserved+=personal;}usage.set(q.playerId,old);if(q.id!==null)capture?.set(q.id,{common:cost-personal,personal});
 }
 const mine=usage.get(playerId)||{used:0,reserved:0},extraQuota=caps.get(playerId)||0,personalUsed=Math.min(extraQuota,mine.used+mine.reserved),extraRemaining=Math.max(0,extraQuota-personalUsed),commonRemaining=Math.max(0,Number(s.settings.hourlyLimit)-used-reserved);
 return {used,reserved,commonRemaining,extraQuota,personalUsed,extraRemaining,totalRemaining:commonRemaining+extraRemaining};
}
export const usedHour=(s,t)=>savedQuota(s,t).used;
export const reservedHour=(s,t)=>savedQuota(s,t).reserved;
export const canRequestSaved=(s,t,cost,playerId=null)=>creditNumber(cost)<=savedQuota(s,t,playerId).totalRemaining;
// 過檔待定: an unsung row from an earlier hour whose 過檔 has not been decided yet may
// still land in this hour when the streamer completes it. Until the streamer decides,
// new 提歌 must leave room for it, so the hour can never be overfilled.
export const queueCarryPending=(q,t)=>!q.voided_at&&q.quota_decided_at==null&&(q.kind==='saved'&&['pending','waiting'].includes(q.status)||q.kind==='live'&&q.status==='waiting')&&queueCrossedHour(q,t)&&(!q.quota_effective_at||hourKey(q.quota_effective_at)<hourKey(t));
export function carryPendingQuota(s,t,playerId=null){
 const pending=s.queue.filter(q=>queueCarryPending(q,t)&&(!q.streamer_id||q.streamer_id===(s.currentStreamer?.id||'papa')));
 if(!pending.length)return {count:0,cost:0,quota:null};
 const ids=new Set(pending.map(q=>q.id)),view={...s,queue:s.queue.map(q=>ids.has(q.id)?{...q,kind:'saved',quota_effective_at:t}:q)};
 return {count:pending.length,cost:pending.reduce((n,q)=>n+Number(q.creditCost??1),0),quota:savedQuota(view,t,playerId)};
}
export const canRequestBesideCarry=(s,t,cost,playerId=null)=>{const c=carryPendingQuota(s,t,playerId);return !c.quota||creditNumber(cost)<=c.quota.totalRemaining;};
export const CARRY_PENDING_MESSAGE='目前仍有過檔歌曲進行中，請與主播確認後再提歌 🙏';
export function extraQuotaRights(s,playerId){
 const rights=s.extraQuotaRights?.[playerId];
 if(Array.isArray(rights))return rights.filter(x=>x.extra_quota>0);
 return (s.extraQuotas||[]).filter(x=>x.player_id===playerId&&x.enabled&&x.extra_quota>0).flatMap(x=>{const room=s.streamers?.find(r=>r.id===x.streamer_id&&r.active);return room?[{streamer_id:room.id,streamer_name:room.display_name,extra_quota:x.extra_quota}]:[];});
}
export const reservedCredits=(s,id,pool=venuePolicySettings(s.settings).current_space)=>venuePolicyReservedCredits(s,id,pool);
export const songSelection=song=>{const value={title:song?.title,artist:song?.artist||''};requireThat(validSongSelection(value),'歌曲資料已更新，請重新選擇');return value;};
export const validSongSelection=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(key=>['title','artist'].includes(key))&&typeof value.title==='string'&&value.title.length>0&&value.title.length<=1000&&typeof value.artist==='string'&&value.artist.length<=1000;
function assertSongSelection(song,expected){if(expected!==undefined)requireThat(validSongSelection(expected)&&song?.title===expected.title&&(song.artist||'')===expected.artist,'歌曲資料已更新，請重新選擇');}
export function quoteSong(s,id,payload={},playerId,t=stamp()){
 const song=s.songs.find(x=>x.songId===id);requireThat(song,'找不到歌曲');assertSongSelection(song,payload.expectedSong);if(payload.expectedPair!==undefined)requireThat(!!payload.pairSongId&&validSongSelection(payload.expectedPair),'歌曲資料已更新，請重新選擇');const cost=creditNumber(song.creditCost??1),item=x=>({songId:x.songId,title:x.title,artist:x.artist,creditCost:Number(x.creditCost??1),performances:1});
 if(cost!==0.5)return {creditCost:cost,items:[item(song)]};
 const mode=song.shortMode||'repeat';if(payload.pairSongId===id){requireThat(mode!=='pair','此歌僅可搭配指定半首');assertSongSelection(song,payload.expectedPair);return {creditCost:1,items:[{...item(song),performances:2}]};}if(payload.pairSongId){requireThat(mode==='pair'||mode==='both','這首半首歌設定為唱兩次');const pair=s.songs.find(x=>x.songId===payload.pairSongId);requireThat(pair&&pair.songId!==id&&Number(pair.creditCost)===0.5&&(song.pairSongIds||[]).includes(pair.songId),'請選擇管理員指定的搭配半首歌曲');assertSongSelection(pair,payload.expectedPair);const crown=crownFor(s,pair.songId,t);requireThat(!crown||crown.playerId===playerId,'搭配歌曲有其他玩家的有效冠歌，請另選');return {creditCost:1,items:[item(song),item(pair)]};}
 // A half song never goes to the queue on its own (spec 6): sing it twice or
 // pair it with an allowed half song so the request is one whole slot.
 throw Error('半首歌不能單獨點，請選「本首唱兩次」或搭配一首半首歌');
}
const ROOM_TABLES=TABLES.filter(k=>k!=='players');
export function upgradePlatform(source){const s=structuredClone(source||empty());if(s.schemaVersion>=3)return s;
 s.streamers=[{id:'papa',slug:'papa',display_name:'怕怕',home_title:'怕怕 PARTY',active:true,created_at:stamp(),updated_at:stamp()}];s.streamerSettings={papa:structuredClone(s.settings)};
 for(const k of ROOM_TABLES)for(const row of s[k])row.streamer_id=row.streamer_id||'papa';
 // Convert existing V2 prepaid waiting requests into reservations, retaining an audit trail.
 for(const q of s.queue.filter(q=>q.kind==='saved'&&['pending','waiting'].includes(q.status))){const paid=-s.ledger.filter(l=>l.queueId===q.id&&l.amount<0).reduce((n,l)=>n+l.amount,0);if(paid)s.ledger.push({id:'completion-migration-'+q.id,streamer_id:q.streamer_id,playerId:q.playerId,amount:paid,note:'改為完成演唱才扣：歸還原預扣額',at:stamp(),excludeStats:true,test:q.test,queueId:q.id});q.creditCost=q.creditCost||paid||1;}
 if(s.streamerSettings.papa.manual===DEFAULTS.manual)s.streamerSettings.papa.manual=s.streamerSettings.papa.manual.replace('提歌扣存歌','完成演唱才扣存歌');s.schemaVersion=3;return s;
}
export function scopeState(source,streamer='papa'){const s=upgradePlatform(source),room=s.streamers.find(x=>x.id===streamer||x.slug===streamer);requireThat(room,'找不到主播');return {...s,currentStreamer:room,settings:structuredClone(s.streamerSettings[room.id]||DEFAULTS),...Object.fromEntries(ROOM_TABLES.map(k=>[k,s[k].filter(x=>x.streamer_id===room.id)]))};}
function mutateBase(source,action,actor,t=stamp()){
 const full=upgradePlatform(source),room=scopeState(full,action.streamer||source.currentStreamer?.id||'papa');
 if(action.type==='streamer'){requireThat(actor?.role==='admin','請先登入管理');const p=action.data||{},old=full.streamers.find(x=>x.id===p.id),slug=String(p.slug||old?.slug||'').trim();requireThat(/^[a-z0-9][a-z0-9-]{0,39}$/.test(slug),'網址名稱請使用小寫英文、數字或減號');requireThat(!full.streamers.some(x=>x!==old&&x.slug===slug),'主播網址已使用');requireThat(p.display_name?.trim(),'請填主播名稱');const r={...old,id:old?.id||uid(),slug,display_name:p.display_name.trim(),home_title:String(p.home_title||p.display_name),subtitle:String(p.subtitle||''),description:String(p.description||''),avatar_url:String(p.avatar_url||''),banner_url:String(p.banner_url||''),active:p.active!==false,created_at:old?.created_at||t,updated_at:t};if(old)Object.assign(old,r);else{full.streamers.push(r);full.streamerSettings[r.id]={...structuredClone(DEFAULTS),tags:[]};}full.revision++;return full;}
 // Reject cross-room identifiers instead of accidentally creating replacement rows.
 const target={song:['songs','songId'],ledger:['ledger','id'],crown:['crowns','id'],card:['cards','id']}[action.type];if(target&&action.data?.[target[1]])requireThat(room[target[0]].some(x=>x[target[1]]===action.data[target[1]]),'紀錄不屬於目前主播或已刪除');
 requireThat(room.currentStreamer.active||actor?.role==='admin','主播頁暫未開放');const next=mutateRoom(room,action,actor,t);full.players=next.players;for(const k of ROOM_TABLES)full[k]=[...full[k].filter(x=>x.streamer_id!==room.currentStreamer.id),...next[k].map(x=>({...x,streamer_id:room.currentStreamer.id}))];full.streamerSettings[room.currentStreamer.id]=next.settings;full.settings=full.streamerSettings.papa;full.revision=next.revision;return full;
}
export function publicView(source,actor,t=stamp(),streamer='papa'){const room=scopeState(source,streamer),view=publicViewRoom(room,actor,t);requireThat(room.currentStreamer.active||actor?.role==='admin','主播頁暫未開放');if(actor?.role==='admin'){delete view.streamerSettings;view.players=view.players.map(p=>({...p,quotaRights:extraQuotaRights(room,p.playerId)}));}return {...view,hallPricing:room.hallPricing??null,currentStreamer:room.currentStreamer,streamers:room.streamers.filter(x=>actor?.role==='admin'||x.active),schemaVersion:3,hourlyUsed:usedHour(room,t),hourlyReserved:reservedHour(room,t),hourlyPersonal:savedQuota(room,t,actor?.playerId),hourlyCarry:(c=>c.count?{count:c.count,cost:c.cost,totalRemaining:c.quota.totalRemaining}:null)(carryPendingQuota(room,t,actor?.playerId)),hourBucket:hourKey(t)};}
export function searchAcrossStreamers(source,query){const s=upgradePlatform(source);return s.songs.filter(song=>!song.hidden&&matchesSong(song,query)).flatMap(song=>{const r=s.streamers.find(r=>r.id===song.streamer_id&&r.active);return r?[{songId:song.songId,title:song.title,artist:song.artist,streamer:r.display_name,slug:r.slug}]:[];});}

// Release A: business time is editable; registration time is immutable.
function validTime(value,now){const n=timeValue(value);requireThat(Number.isFinite(n)&&n<=timeValue(now)+60000,'實際時間請選當下或過去');return stamp(n);}
function recordId(k,r){return k==='players'?r.playerId:k==='songs'?r.songId:r.id;}
export function mutate(source,action,actor,t=stamp()){
 const before=upgradePlatform(source),room=scopeState(before,action.streamer||source.currentStreamer?.id||'papa'),p=action.data||{};
 let next;
 if(action.type==='newPracticeOrder'){
  requireThat(actor?.role==='admin','請先登入管理');const ordered=newPracticeReorder(room.songs,p),changed=new Map(ordered.changes.map(change=>[change.songId,change.sort_order]));
  next=structuredClone(before);for(const row of next.songs)if(row.streamer_id===room.currentStreamer.id&&changed.has(row.songId))row.sort_order=changed.get(row.songId);next.revision=before.revision+1;
 }else if(action.type==='newPracticeSet'){
  requireThat(actor?.role==='admin','請先登入管理');
  requireThat(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===2&&Object.keys(p).every(key=>['songIds','enabled'].includes(key))&&typeof p.enabled==='boolean'&&Array.isArray(p.songIds)&&p.songIds.length>0&&p.songIds.length<=100,'一次最多設定 100 首新練歌曲');
  requireThat(Array.from(p.songIds).every(id=>typeof id==='string'&&id.length>0&&id.length<=128&&id.trim()===id)&&new Set(p.songIds).size===p.songIds.length,'新練歌曲編號不正確或重複');
  const ids=new Set(p.songIds);requireThat(p.songIds.every(id=>room.songs.some(song=>song.songId===id)),'新練歌曲不屬於目前主播或已刪除');
  next=structuredClone(before);for(const song of next.songs)if(song.streamer_id===room.currentStreamer.id&&ids.has(song.songId))Object.assign(song,setNewPracticeSong(song,p.enabled,t));
  next.streamerSettings[room.currentStreamer.id]={...room.settings,tags:list([...(room.settings.tags||[]),...(p.enabled?[NEW_PRACTICE_TAG]:[])])};
  if(room.currentStreamer.id==='papa')next.settings=next.streamerSettings.papa;next.revision=before.revision+1;
 }else if(action.type==='extraQuota'){
  requireThat(actor?.role==='admin','請先登入管理');requirePlayer(room,p.player_id);
  requireThat(Object.keys(p).every(key=>['player_id','extra_quota','enabled'].includes(key))&&typeof p.enabled==='boolean','專屬額度資料不正確');
  const extra=integer(p.extra_quota,'專屬提歌額度',0);requireThat(extra<=100000,'專屬提歌額度過大');
  const grant={streamer_id:room.currentStreamer.id,player_id:p.player_id,extra_quota:extra,enabled:p.enabled&&extra>0};
  next=structuredClone(before);next.extraQuotas=(next.extraQuotas||[]).filter(x=>x.streamer_id!==grant.streamer_id||x.player_id!==grant.player_id);next.extraQuotas.push(grant);
  if(next.extraQuotaRights){const rights=(next.extraQuotaRights[p.player_id]||[]).filter(x=>x.streamer_id!==grant.streamer_id);if(grant.enabled)rights.push({streamer_id:grant.streamer_id,streamer_name:room.currentStreamer.display_name,extra_quota:extra});next.extraQuotaRights[p.player_id]=rights;}
  next.revision=before.revision+1;
 }else if(action.type==='quotaHold'){
  requireThat(actor?.role==='admin','請先登入管理');
  requireThat(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===1&&['one','full','off'].includes(p.mode),'提歌占位資料不正確');
  const {quotaHold,...settings}=room.settings,free=savedQuota({...room,settings},t).commonRemaining;
  if(p.mode!=='off')requireThat(free>0,'這小時已經提滿了');
  next=structuredClone(before);next.streamerSettings[room.currentStreamer.id]=p.mode==='off'?settings:{...settings,quotaHold:{at:t,units:p.mode==='one'?Math.min(1,free):free,mode:p.mode}};
  if(room.currentStreamer.id==='papa')next.settings=next.streamerSettings.papa;next.revision=before.revision+1;
 }else if(['recordTime','allocate'].includes(action.type)){
  requireThat(actor?.role==='admin','請先登入管理');
  if(action.type==='allocate'){
   const total=creditNumber(p.total),stored=creditNumber(p.stored||0,true),rows=Array.isArray(p.items)?p.items:[];
   requireThat(rows.length<=50,'一次最多分配 50 首');const player=requirePlayer(room,p.playerId);requireThat(!rows.length||!player.archived,'玩家已封存，請先恢復玩家再新增點歌');
   const at=validTime(p.effective_at||t,t),venue=venuePolicyRequestVenue(room,{venue:p.venue,allowOverride:true}),original=p.ledgerId?room.ledger.find(l=>l.id===p.ledgerId):null,storage_pool=original?venuePolicyLedgerPool(original):venue;requireThat(venue==='radio'||storage_pool==='shengma','聲瑪不能分配電台存歌'); if(p.ledgerId){requireThat(original&&original.playerId===p.playerId&&original.amount===total&&!original.queueId&&!original.conversion&&!original.accounting_adjustment,'請選此玩家可分配的存歌紀錄');requireThat(venuePolicyAvailableCredits(room,p.playerId,storage_pool)>=total-stored,'存歌已有使用或保留，無法重新分配');}const quotes=rows.map(x=>quoteSong(room,x.songId,x,p.playerId,at));
   const linkIds=[...new Set(Array.isArray(p.existingQueueIds)?p.existingQueueIds:[])];requireThat(linkIds.length<=50,'一次最多掛上 50 首');
   const linkRows=linkIds.map(id=>room.queue.find(q=>q.id===id));requireThat(linkRows.every(q=>q&&q.playerId===p.playerId&&q.kind==='live'&&['pending','waiting','completed'].includes(q.status)&&!q.allocation_id&&!q.source_transaction_id&&!q.linked_receipt_id&&!q.voided_at),'所選歌曲已異動或不符，不能連動');
   const linkCost=linkRows.reduce((n,q)=>n+queueCost(q),0);
   requireThat(stored+linkCost+quotes.reduce((n,q)=>n+q.creditCost,0)===total,'現點首數加存歌首數必須等於收到總首數');
   requireThat(!original?.voided_at&&!original?.allocation_id,'舊分配來源請先核對，不能重複分配');
   const cost=linkCost+quotes.reduce((n,q)=>n+q.creditCost,0),used=original?room.queue.filter(q=>q.source_transaction_id===original.id&&['pending','waiting','completed'].includes(q.status)).reduce((n,q)=>n+queueCost(q),0):0;
   requireThat(used+cost<=total,'此收歌交易可分配額度不足');
   requireThat(!original||venuePolicyAvailableCredits(room,p.playerId,storage_pool)>=cost,'可用存歌不足');
   next=structuredClone(before);const group=uid();
   if(!original)next=mutateBase(next,{streamer:room.currentStreamer.id,type:'ledger',data:{playerId:p.playerId,amount:total,at,note:p.note||'收到歌單',openingBalance:!!p.openingBalance,storage_pool}},actor,t);
   const receipt=original?next.ledger.find(l=>l.id===original.id):next.ledger.at(-1);
   receipt.accounting_kind='receipt';receipt.receipt_quantity??=receipt.amount;
   for(const x of rows){
    next=mutateBase(next,{streamer:room.currentStreamer.id,type:'onBehalf',data:{...x,venue,playerId:p.playerId,kind:'live',giftConfirmed:true,at,note:p.note||'',completed:false}},actor,t);
    const q=next.queue.at(-1);q.status='waiting';q.acceptedAt=at;q.awaitingAcknowledgment=false;q.awaitingPreparation=true;
    q.allocation_id=group;q.allocation_model='reservation-v1';q.source_transaction_id=receipt.id;q.allocation_storage_pool=storage_pool;q.receivedCreditCost=queueCost(q);q.openingBalance=!!receipt.openingBalance;
    if(x.completed){q.awaitingPreparation=false;next=mutateBase(next,{streamer:room.currentStreamer.id,type:'queue',data:{id:q.id,operation:'complete',effective_at:at}},actor,t);}
   }
   if(linkIds.length){
    const doneIds=linkIds.filter(id=>next.queue.find(q=>q.id===id)?.status==='completed'),openIds=linkIds.filter(id=>!doneIds.includes(id));
    // 已完成的歌要補扣存歌，帳要記在這位主播名下，所以走一般的 queue 連動。
    if(doneIds.length)next=mutateBase(next,{streamer:room.currentStreamer.id,type:'queue',data:{id:doneIds[0],operation:'link',receiptId:receipt.id,ids:doneIds}},actor,t);
    if(openIds.length)linkRowsToReceipt(next,next.ledger.find(l=>l.id===receipt.id),openIds,t,at,group);
   }

  }else{
   requireThat(['queue','ledger','crowns','cards','wishes'].includes(p.table),'不支援此紀錄');
   const current=room[p.table].find(x=>x.id===p.id);requireThat(current,'紀錄不屬於目前主播或已刪除');if(p.table==='ledger')requireThat(!protectedSettlement(room,current),'分配退回與調整紀錄由系統保留，不能直接修改或刪除');
   next=structuredClone(before);const row=next[p.table].find(x=>x.id===p.id&&x.streamer_id===room.currentStreamer.id);
   const fields={queue:['at','acceptedAt','completedAt','cancelledAt','storedAt','effective_at'],ledger:['at'],crowns:['activatedAt','expiresAt'],cards:['startsAt','expiresAt'],wishes:['at']}[p.table];
   requireThat(p.times&&Object.keys(p.times).length,'請填實際時間');
   const originalTimes=Object.fromEntries(fields.filter(key=>row[key]).map(key=>[key,row[key]]));
   if(p.table==='queue'&&['pending','waiting'].includes(row.status)&&(Object.hasOwn(p.times,'at')||Object.hasOwn(p.times,'effective_at')))row.quota_original_at??=row.at;
   for(const [key,value] of Object.entries(p.times)){requireThat(fields.includes(key),'不能修改登記時間');requireThat(row[key]||key==='at'||key==='startsAt'||p.table==='queue'&&key==='effective_at','請先完成對應操作');requireThat(value,'實際時間不可留空');row[key]=['expiresAt','startsAt'].includes(key)?stamp(timeValue(value)):validTime(value,t);}
   if(p.note!==undefined)row.note=String(p.note).slice(0,1000);
   if(p.table==='queue'){
    if(Object.hasOwn(p.times,'effective_at')){const statusField={completed:'completedAt',cancelled:'cancelledAt',stored:'storedAt'}[row.status]||'at';row[statusField]=row.effective_at;}
    const corrected=p.times.effective_at||p.times.completedAt||p.times.at;
    if(!['pending','waiting'].includes(row.status)&&corrected)row.history_effective_at=validTime(corrected,t);
    if(row.kind==='saved'&&corrected)row.quota_effective_at=validTime(corrected,t);if(row.status==='completed'&&['saved','live'].includes(row.kind)&&corrected)carryQueueQuota(row,validTime(corrected,t),queueCrossedHour(row,corrected),t,true);
    row.original_times??=originalTimes;row.time_corrected_at=t;
    row.time_corrected_by={role:actor.role,account_id:actor.accountId||null,streamer_id:actor.streamer_id||room.currentStreamer.id,player_id:actor.playerId||null};
    row.recordedAt=row.status==='completed'?row.completedAt:row.at;
    for(const l of next.ledger.filter(l=>l.queueId===row.id&&l.streamer_id===row.streamer_id&&(!protectedSettlement(room,l)||l.amount<0&&!l.allocationSettlement||l.accounting_kind==='consumption'))){if(l.amount<0&&row.completedAt)l.at=row.completedAt;else if(l.conversion&&row.storedAt)l.at=row.storedAt;}
   }
   if(p.table==='ledger'&&row.queueId&&row.amount<0&&Object.hasOwn(p.times,'at')){const linked=next.queue.find(q=>q.id===row.queueId&&q.streamer_id===row.streamer_id&&q.status==='completed');if(linked)linked.completedAt=row.at;}
   next.revision=before.revision+1;
  }
 }else next=mutateBase(before,action,actor,t);
 for(const k of TABLES){const old=new Map(before[k].map(r=>[recordId(k,r),r]));for(const r of next[k]){const o=old.get(recordId(k,r));if(o&&JSON.stringify(o)===JSON.stringify(r))continue;if(k==='queue'&&o?.status==='completed'&&r.status==='completed'&&r.completedAt!==o.completedAt){r.original_times??=Object.fromEntries(['at','acceptedAt','completedAt','effective_at'].filter(key=>o[key]).map(key=>[key,o[key]]));r.history_effective_at=r.completedAt;if(['saved','live'].includes(r.kind))carryQueueQuota(r,r.completedAt,queueCrossedHour(r,r.completedAt),t,true);r.time_corrected_at=t;r.time_corrected_by={role:actor.role,account_id:actor.accountId||null,streamer_id:actor.streamer_id||room.currentStreamer.id,player_id:actor.playerId||null};}r.created_at=o?(o.created_at||o.createdAt||null):t;r.updated_at=t;r.effective_at=(k==='queue'?(r.history_effective_at||(r.status==='completed'?r.completedAt:r.at)):k==='crowns'?r.activatedAt:k==='cards'?r.startsAt:r.at)||o?.effective_at||null;}}
 // Record only known genre facts at a new live request or real completion.
 // Stored credits have no song/genre identity. Existing history is not backfilled.
 const previousQueues=new Map(before.queue.map(q=>[q.id,q]));
 for(const q of next.queue){const old=previousQueues.get(q.id);
  const songSelectionChanged=old&&['pending','waiting'].includes(q.status)&&JSON.stringify([old.songId,old.items])!==JSON.stringify([q.songId,q.items]);
  if(songSelectionChanged||!q.achievement_tags&&(!old&&q.kind==='live'||q.status==='completed'&&old?.status!=='completed')){
   const ids=new Set(q.items?.map(i=>i.songId)||[q.songId]);
   q.achievement_tags=list(next.songs.filter(song=>song.streamer_id===q.streamer_id&&ids.has(song.songId)).flatMap(song=>song.tags||[])).filter(tag=>tag!==NEW_PRACTICE_TAG);
   if(q.items)q.items=q.items.map(item=>{
    const song=next.songs.find(song=>song.streamer_id===q.streamer_id&&song.songId===item.songId);
    return song?{...item,achievement_tags:list(song.tags||[]).filter(tag=>tag!==NEW_PRACTICE_TAG),
     achievement_performers:String(item.artist??song.artist??'').split(/[+＋&＆]/).map(value=>value.trim()).filter(Boolean)}:item;
   });
  }
 }
 return next;
}
