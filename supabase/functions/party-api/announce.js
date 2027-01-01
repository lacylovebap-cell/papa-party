// 12.04-ANN.1 公告（主播→自己玩家、總裁→所有主播）。Plain JS so it can be
// spliced into a release bundle as is; it uses index.ts's api, scopeState,
// isSuper, requireRoom, schedulePush and loadCommunicationState.
const ANN_OPS=['annFeed','annRead','annManage','annCreate','annRemove','annReaders','annRemind'];
const ANN_FIELDS='id,scope,streamer_id,author_name,title,body,audience,targets,pinned,require_ack,push,created_at,expires_at,removed_at,reach,people,keep,go,url,status,sent_at';
const annEnc=v=>encodeURIComponent(v);
const annNowIso=()=>new Date().toISOString();
const annTaipeiDayStart=()=>new Date(Date.parse(new Date(Date.now()+8*3600e3).toISOString().slice(0,10)+'T00:00:00+08:00')).toISOString();
const annActive=r=>!r.removed_at&&(r.status||'sent')==='sent'&&(!r.expires_at||Date.parse(r.expires_at)>Date.now());
const annUuid=v=>{if(typeof v!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v))throw Error('找不到公告');return v;};
function annText(v,max,label){const t=typeof v==='string'?v.trim():'';if(!t||[...t].length>max)throw Error(label+'請填 1～'+max+' 字');return t;}
function annActor(who,room){
 if(who?.role==='player'&&who.playerId)return {kind:'player',key:'player:'+who.playerId,id:who.playerId,super:false};
 if(who?.role==='streamer_admin'&&who.streamer_id){requireRoom(who,room.id);return {kind:'manager',key:'streamer:'+room.id,id:room.id,super:false};}
 if(isSuper(who))return {kind:'manager',key:'super',id:room.id,super:true};
 throw Error('請先登入');
}
// 誰看得到這一則：主播自己的公告＝在他主播頁的玩家；平台公告＝照當初選的對象（不分在哪個主播頁），總裁自己發的都看得到。
// reach／people 是「發通知」記的對象；舊的公告沒有就照原本的 audience／targets。
function annReaches(a,r,roomId){
 if(!annActive(r))return false;
 const key=(a.kind==='player'?'player:':'streamer:')+a.id,reach=r.reach||(r.audience==='targets'?'pick':r.scope==='platform'?'streamer':'mine');
 const named=(r.people||[]).includes(key)||!(r.people||[]).length&&(r.targets||[]).includes(a.id);
 if(r.scope==='room')return a.kind==='player'&&r.streamer_id===roomId&&(reach==='mine'||named);
 if(a.super)return true;
 return reach==='all'||reach===(a.kind==='player'?'player':'streamer')||named;
}
// 「不留」的只跳一次，不放進公告；點那則推播進來時還是打得開。
const annVisibleTo=(a,r,roomId)=>r.keep!==false&&annReaches(a,r,roomId);
const annRow=(r,read,noticed)=>({id:r.id,scope:r.scope,author:r.author_name,title:r.title,body:r.body,pinned:r.pinned,requireAck:r.require_ack,created_at:r.sent_at||r.created_at,expires_at:r.expires_at,go:r.go||'ann',url:r.url||'',keep:r.keep!==false,read_at:read?.read_at||null,acked_at:read?.acked_at||null,noticed:!!noticed});
const annInbox=(a,room)=>'space_id=eq.'+annEnc(room.spaceId||'space-001')+'&recipient=eq.'+annEnc(a.super?'__super__':a.kind==='manager'?'__admin__':a.id)+(a.kind==='manager'&&!a.super?'&streamer_id=eq.'+annEnc(room.id):'');
async function annGet(id){const [r]=await api('/rest/v1/papa_announcements?id=eq.'+annUuid(id)+'&select='+ANN_FIELDS);if(!r)throw Error('找不到公告');return r;}
// Managers may manage their own room's announcements; only the president
// manages platform ones.
function annCanManage(a,r,roomId){return a.kind==='manager'&&(r.scope==='platform'?a.super:r.streamer_id===roomId);}
async function annPushRecipients(roomId){
 const rows=await api('/rest/v1/papa_push_subscriptions?streamer_id=eq.'+annEnc(roomId)+'&select=recipient');
 return [...new Set(rows.map(r=>r.recipient).filter(x=>typeof x==='string'&&!x.startsWith('__')))];
}
async function annAdminPushRooms(){
 const rows=await api('/rest/v1/papa_push_subscriptions?recipient=eq.__admin__&select=streamer_id');
 return [...new Set(rows.map(r=>r.streamer_id))];
}
async function annNotify(rows){
 if(!rows.length)return 0;
 for(let i=0;i<rows.length;i+=200)await api('/rest/v1/papa_notifications',rows.slice(i,i+200));
 const byRoom=new Map();for(const r of rows){if(!byRoom.has(r.streamer_id))byRoom.set(r.streamer_id,[]);byRoom.get(r.streamer_id).push(r.recipient);}
 for(const [room,recipients] of byRoom)schedulePush(room,recipients);
 return rows.length;
}
async function announceOperation(b,who,s){
 const room=scopeState(s,b.streamer||'papa').currentStreamer;
 if(who?.spaceId&&who.spaceId!==(room.spaceId||'space-001'))throw Error('找不到公告');
 const a=annActor(who,room);
 // 還沒開通的主播只能看總裁發的公告，自己不能發。
 const reading=room.active===false&&room.trial===true&&a.kind==='manager'&&['annFeed','annRead'].includes(b.op);
 if(!room.active&&!a.super&&!reading)throw Error('此主播暫未開放');
 const platform=b.platform===true;
 if(platform&&!a.super)throw Error('只有 PA Party總裁可以發平台公告');
 if(b.op==='annFeed'){
  const target=a.super?'scope=eq.platform':a.kind==='player'?'or=(scope.eq.platform,streamer_id.eq.'+annEnc(room.id)+')':'scope=eq.platform';
  const list=(await api('/rest/v1/papa_announcements?'+target+'&status=eq.sent&keep=is.true&removed_at=is.null&order=sent_at.desc&limit=60&select='+ANN_FIELDS)).filter(r=>annVisibleTo(a,r,room.id)).slice(0,20);
  // 點推播進來指定看某一則：不留的、比較舊的也打得開（只要是發給他的）。
  let one=null;if(b.id&&!list.some(r=>r.id===b.id)){const [r]=await api('/rest/v1/papa_announcements?id=eq.'+annUuid(b.id)+'&select='+ANN_FIELDS);if(r&&annReaches(a,r,room.id))one=r;}
  const all=one?[...list,one]:list,ids=all.map(r=>r.id);
  const reads=ids.length?await api('/rest/v1/papa_announcement_reads?reader=eq.'+annEnc(a.key)+'&announcement_id=in.('+ids.join(',')+')&select=announcement_id,read_at,acked_at'):[];
  const byId=new Map(reads.map(r=>[r.announcement_id,r])),fresh=ids.filter(id=>!byId.has(id));
  // 已經在通知裡算過紅點的，畫面不再多算一次。
  const noticed=new Set(fresh.length?(await api('/rest/v1/papa_notifications?'+annInbox(a,room)+'&read_at=is.null&entity_id=in.('+fresh.map(id=>annEnc('ann:'+id)).join(',')+')&select=entity_id')).map(n=>String(n.entity_id).slice(4)):[]);
  return {rows:list.map(r=>annRow(r,byId.get(r.id),noticed.has(r.id))),one:one?annRow(one,byId.get(one.id),noticed.has(one.id)):null};
 }
 if(b.op==='annRead'){
  const r=await annGet(b.id);if(!annReaches(a,r,room.id))throw Error('找不到公告');
  const done=await api('/rest/v1/rpc/papa_announcement_mark',{ann:r.id,who:a.key,ack:b.ack===true&&r.require_ack});
  // 看過公告，通知裡同一則也算看過，紅點不會留著。
  await api('/rest/v1/papa_notifications?'+annInbox(a,room)+'&entity_id=eq.'+annEnc('ann:'+r.id)+'&read_at=is.null',{read_at:annNowIso()},'PATCH').catch(()=>{});
  return done;
 }
 if(a.kind!=='manager')throw Error('只有主播可以管理公告');
 if(b.op==='annManage'){
  const where=platform?'streamer_id=eq.__global__':'streamer_id=eq.'+annEnc(room.id);
  const list=await api('/rest/v1/papa_announcements?'+where+'&status=eq.sent&keep=is.true&order=created_at.desc&limit=30&select='+ANN_FIELDS);
  const reads=list.length?await api('/rest/v1/papa_announcement_reads?announcement_id=in.('+list.map(r=>r.id).join(',')+')&select=announcement_id,acked_at'):[];
  const count=new Map();for(const r of reads){const c=count.get(r.announcement_id)||{read:0,acked:0};c.read++;if(r.acked_at)c.acked++;count.set(r.announcement_id,c);}
  const dayStart=Date.parse(annTaipeiDayStart());
  const today=platform?0:list.filter(r=>Date.parse(r.created_at)>=dayStart).length;
  let pushCount=0,streamers=[];
  if(platform){const all=(await loadCommunicationState(null)).streamers.filter(r=>r.active);streamers=all.map(r=>({id:r.id,name:r.display_name}));const rooms=new Set(await annAdminPushRooms());pushCount=streamers.filter(r=>rooms.has(r.id)).length;}
  else pushCount=(await annPushRecipients(room.id)).length;
  return {rows:list.map(r=>({id:r.id,scope:r.scope,title:r.title,body:r.body,audience:r.audience,targets:r.targets,pinned:r.pinned,requireAck:r.require_ack,push:r.push,created_at:r.created_at,expires_at:r.expires_at,removed:!!r.removed_at,active:annActive(r),read:count.get(r.id)?.read||0,acked:count.get(r.id)?.acked||0})),today,dailyLimit:platform?null:2,pushCount,streamers};
 }
 if(b.op==='annCreate'){
  const title=annText(b.title,40,'標題'),body=annText(b.body,500,'內容');
  const audience=b.audience==='targets'?'targets':'all';
  let targets=[],streamers=[];
  if(platform)streamers=(await loadCommunicationState(null)).streamers.filter(r=>r.active);
  if(audience==='targets'){
   if(!Array.isArray(b.targets)||!b.targets.length||b.targets.length>300)throw Error('請選擇 1～300 位對象');
   targets=[...new Set(b.targets)];
   if(targets.some(t=>typeof t!=='string'||!(platform?streamers.some(r=>r.id===t):/^[A-Za-z0-9_-]{1,100}$/.test(t))))throw Error('對象資料不正確');
  }
  const days=Number(b.days||0);if(!Number.isInteger(days)||days<0||days>30)throw Error('下架天數請選 0～30 天');
  const expires=days?new Date(Date.now()+days*86400e3).toISOString():null;
  if(!platform){
   const done=await api('/rest/v1/papa_announcements?scope=eq.room&streamer_id=eq.'+annEnc(room.id)+'&created_at=gte.'+annEnc(annTaipeiDayStart())+'&select=id');
   if(done.length>=2)throw Error('今天的公告已達 2 則上限，明天再發吧');
  }
  let row=await api('/rest/v1/rpc/papa_announcement_create',{p_scope:platform?'platform':'room',p_streamer:platform?'__global__':room.id,p_space:platform?'__global__':(room.spaceId||'space-001'),p_author_key:platform?'super':'streamer:'+room.id,p_author_name:platform?'PA Party 總裁':room.display_name,p_title:title,p_body:body,p_audience:audience,p_targets:targets,p_pinned:b.pinned===true,p_ack:b.requireAck===true,p_push:b.push===true,p_expires:expires});
  if(Array.isArray(row))row=row[0];
  let pushed=0;
  if(b.push===true){
   if(platform){
    const rooms=new Set(await annAdminPushRooms());
    const chosen=streamers.filter(r=>rooms.has(r.id)&&(audience==='all'||targets.includes(r.id)));
    pushed=await annNotify(chosen.map(r=>({streamer_id:r.id,streamer_name:r.display_name,recipient:'__admin__',type:'announcement',level:1,entity_id:'ann:'+row.id,body:'📌 平台公告：'+title})));
   }else{
    const players=(await annPushRecipients(room.id)).filter(p=>audience==='all'||targets.includes(p));
    pushed=await annNotify(players.map(p=>({streamer_id:room.id,streamer_name:room.display_name,recipient:p,type:'announcement',level:1,entity_id:'ann:'+row.id,body:'📌 '+room.display_name+'的公告：'+title})));
   }
  }
  return {id:row.id,pushed};
 }
 const r=await annGet(b.id);
 if(!annCanManage(a,r,room.id))throw Error('找不到公告');
 if(b.op==='annRemove'){await api('/rest/v1/papa_announcements?id=eq.'+r.id,{removed_at:annNowIso()},'PATCH');return {ok:true};}
 if(b.op==='annReaders'){
  // 「發通知」的「誰看過」：名單、有沒有開手機通知、幾點看的，都由後台算好。
  if(b.people===true)return {scope:r.scope,title:r.title,requireAck:r.require_ack,active:annActive(r)&&r.keep!==false,people:await api('/rest/v1/rpc/papa_notice_readers',{p_id:r.id})};
  const reads=await api('/rest/v1/papa_announcement_reads?announcement_id=eq.'+r.id+'&select=reader,read_at,acked_at&order=read_at.asc');
  if(r.scope==='platform'){
   const all=(await loadCommunicationState(null)).streamers.filter(x=>x.active&&(r.audience==='all'||r.targets.includes(x.id)));
   const rooms=new Set(await annAdminPushRooms());
   return {scope:'platform',reads,audience:all.map(x=>({key:'streamer:'+x.id,name:x.display_name,push:rooms.has(x.id)}))};
  }
  return {scope:'room',reads,audience:r.audience==='targets'?r.targets.map(id=>'player:'+id):null,push:(await annPushRecipients(room.id)).map(id=>'player:'+id)};
 }
 if(b.op==='annRemind'){
  if(r.scope!=='platform')throw Error('玩家請用私訊提醒');
  if(!annActive(r))throw Error('公告已下架');
  if(typeof b.target!=='string'||!/^(streamer|player|host):.{1,120}$/.test(b.target))throw Error('找不到這位');
  if(!Number(await api('/rest/v1/rpc/papa_notice_deliver',{p_id:r.id,p_only:b.target,p_say:'再提醒一次：'})))throw Error('找不到這位');
  schedulePush();
  return {ok:true};
 }
 throw Error('未知公告操作');
}
