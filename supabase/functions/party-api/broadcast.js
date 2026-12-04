// 12.04-CAST.1 群發私訊。Plain JS (spliced into the release bundle). Uses
// index.ts's api, scopeState, isSuper, requireRoom, loadCommunicationState.
const CAST_OPS=['visitPing','catFound','dmRooms','bcThread','bcManage','bcCreate','bcCancel','bcPending','bcDecide'];
const CAST_FIELDS='id,streamer_id,streamer_name,audience,recipients,body,link,status,send_at,created_at,sent_at,decided_note,show_tag';
const castEnc=v=>encodeURIComponent(v);
const castPlayerId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const castDayStart=()=>new Date(Date.parse(new Date(Date.now()+8*3600e3).toISOString().slice(0,10)+'T00:00:00+08:00')).toISOString();
function castUuid(v){if(typeof v!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v))throw Error('找不到群發');return v;}
function castLink(v){if(v==null||v==='')return '';const t=String(v).trim();let u;try{u=new URL(t);}catch{throw Error('連結格式不正確');}if(u.protocol!=='https:'||t.length>300)throw Error('連結請用 https:// 開頭，300 字以內');return u.href;}
async function castGet(id){const [r]=await api('/rest/v1/papa_broadcasts?id=eq.'+castUuid(id)+'&select='+CAST_FIELDS);if(!r)throw Error('找不到群發');return r;}
async function castNotify(rows){if(rows.length)await api('/rest/v1/papa_notifications',rows);}
async function broadcastOperation(b,who,s){
 const room=scopeState(s,b.streamer||'papa').currentStreamer;
 if(who?.spaceId&&who.spaceId!==(room.spaceId||'space-001'))throw Error('找不到群發');
 const player=who?.role==='player'&&who.playerId?who.playerId:null;
 const superUser=isSuper(who);
 const manager=!player&&(superUser||who?.role==='streamer_admin');
 if(manager&&!superUser)requireRoom(who,room.id);
 if(!player&&!manager)throw Error('請先登入');
 if(!room.active&&!superUser)throw Error('此主播暫未開放');
 // 12.05-STREAK.1 連續來聽天數、小貓隱藏勳章：只給登入玩家，用登入身分，不收前端傳來的玩家 ID。
 if(b.op==='visitPing'||b.op==='catFound'){
  if(!player)return {skipped:true};
  return await api('/rest/v1/rpc/'+(b.op==='visitPing'?'papa_visit_touch':'papa_cat_found'),{p_space:who.spaceId||room.spaceId||'space-001',p_player:player});
 }
 // 12.04-DM.1 玩家的跨主播私訊列表（唯讀，不動已讀）
 if(b.op==='dmRooms'){
  if(!player)throw Error('請先登入玩家');
  const rooms=(await loadCommunicationState(who.spaceId||'space-001')).streamers.filter(r=>r.active);
  const rows=rooms.length?await api('/rest/v1/rpc/papa_chat_player_rooms',{p_player:player,p_rooms:rooms.map(r=>r.id)}):[];
  const byId=new Map(rooms.map(r=>[r.id,r]));
  return {rows:rows.filter(r=>byId.has(r.streamer_id)).map(r=>({id:r.streamer_id,slug:byId.get(r.streamer_id).slug,name:byId.get(r.streamer_id).display_name,body:r.last_body,side:r.last_side,at:r.last_at,unread:Number(r.unread)||0})).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))};
 }
 if(b.op==='bcThread'){
  const pid=player||b.playerId;if(!castPlayerId(pid))throw Error('找不到玩家');
  const rows=await api('/rest/v1/papa_broadcasts?streamer_id=eq.'+castEnc(room.id)+'&status=eq.sent&recipients=cs.'+castEnc('{'+pid+'}')+'&order=sent_at.desc&limit=10&select=id,body,link,sent_at,show_tag');
  return {rows};
 }
 if(!manager)throw Error('只有主播可以群發');
 if(b.op==='bcManage'){
  const rows=await api('/rest/v1/papa_broadcasts?streamer_id=eq.'+castEnc(room.id)+'&order=created_at.desc&limit=20&select='+CAST_FIELDS);
  const start=Date.parse(castDayStart());
  const today=rows.filter(r=>Date.parse(r.created_at)>=start&&!['rejected','cancelled'].includes(r.status)).length;
  const subs=await api('/rest/v1/papa_push_subscriptions?streamer_id=eq.'+castEnc(room.id)+'&select=recipient');
  return {rows:rows.map(r=>({...r,count:r.recipients.length,recipients:undefined})),today,dailyLimit:2,push:[...new Set(subs.map(x=>x.recipient).filter(x=>typeof x==='string'&&!x.startsWith('__')))],super:superUser};
 }
 if(b.op==='bcCreate'){
  const body=typeof b.body==='string'?b.body.trim():'';if(!body||[...body].length>300)throw Error('內容請填 1～300 字');
  const link=castLink(b.link);
  const audience=['requested','custom','all'].includes(b.audience)?b.audience:'custom';
  if(!Array.isArray(b.recipients)||!b.recipients.length)throw Error('請至少選 1 位玩家');
  const recipients=[...new Set(b.recipients)];if(recipients.length>1000||recipients.some(x=>!castPlayerId(x)))throw Error('收件名單不正確');
  let sendAt=Date.now();
  if(b.sendAt){const t=Date.parse(b.sendAt);if(!Number.isFinite(t)||t<Date.now()-60e3||t>Date.now()+30*86400e3)throw Error('定時請選 30 天內的未來時間');sendAt=Math.max(t,Date.now());}
  const done=await api('/rest/v1/papa_broadcasts?streamer_id=eq.'+castEnc(room.id)+'&status=not.in.(rejected,cancelled)&created_at=gte.'+castEnc(castDayStart())+'&select=id');
  if(done.length>=2)throw Error('今天的群發已達 2 次上限，明天再發吧');
  const review=audience==='all'&&!superUser;
  let row=await api('/rest/v1/rpc/papa_broadcast_create',{p_streamer:room.id,p_space:room.spaceId||'space-001',p_name:room.display_name,p_author:superUser?'super':'streamer:'+room.id,p_audience:audience,p_recipients:recipients,p_body:body,p_link:link,p_status:review?'review':'scheduled',p_send_at:new Date(sendAt).toISOString()});
  if(Array.isArray(row))row=row[0];
  if(b.showTag===false)await api('/rest/v1/papa_broadcasts?id=eq.'+row.id,{show_tag:false},'PATCH');
  if(review)await castNotify([{streamer_id:room.id,streamer_name:room.display_name,recipient:'__super__',type:'system',level:2,entity_id:'bc:'+row.id,body:'📢 '+room.display_name+'申請群發給全體玩家（'+recipients.length+' 位），請到訊息泡泡審核'}]);
  else if(sendAt<=Date.now()+5e3)await api('/rest/v1/rpc/papa_broadcast_release',{});
  return {id:row.id,status:review?'review':sendAt<=Date.now()+5e3?'sent':'scheduled'};
 }
 if(b.op==='bcPending'){
  if(!superUser)throw Error('只有 PA Party總裁可以審核');
  const rows=await api('/rest/v1/papa_broadcasts?status=eq.review&order=created_at.asc&limit=20&select='+CAST_FIELDS);
  return {rows:rows.map(r=>({...r,count:r.recipients.length,recipients:undefined}))};
 }
 const r=await castGet(b.id);
 if(b.op==='bcCancel'){
  if(r.streamer_id!==room.id&&!superUser)throw Error('找不到群發');
  if(!['review','scheduled'].includes(r.status))throw Error('已送出的群發不能取消');
  await api('/rest/v1/papa_broadcasts?id=eq.'+r.id+'&status=in.(review,scheduled)',{status:'cancelled',decided_at:new Date().toISOString()},'PATCH');
  return {ok:true};
 }
 if(b.op==='bcDecide'){
  if(!superUser)throw Error('只有 PA Party總裁可以審核');
  if(r.status!=='review')throw Error('這則群發已經處理過了');
  const approve=b.approve===true,note=typeof b.note==='string'?b.note.trim().slice(0,200):'';
  await api('/rest/v1/papa_broadcasts?id=eq.'+r.id+'&status=eq.review',{status:approve?'scheduled':'rejected',decided_at:new Date().toISOString(),decided_note:note||null},'PATCH');
  await castNotify([{streamer_id:r.streamer_id,streamer_name:r.streamer_name,recipient:'__admin__',type:'system',level:2,entity_id:'bc:'+r.id,body:approve?'📢 你的群發已通過審核，'+(Date.parse(r.send_at)<=Date.now()?'已送出':'會準時送出'):'📢 你的群發被退回'+(note?'：'+note:'')}]);
  if(approve&&Date.parse(r.send_at)<=Date.now())await api('/rest/v1/rpc/papa_broadcast_release',{});
  return {ok:true};
 }
 throw Error('未知群發操作');
}
