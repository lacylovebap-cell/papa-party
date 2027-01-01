// 發通知：公告、群發私訊、推播同一個入口（畫面在 src/notice-send.js）。
// 身分只看登入，不看畫面傳來的：發給全部、玩家、主播、主持、「不留」只有總裁；主播只能發給自己的玩家，每天各 2 則。
// 真的寫資料、挑人、同一次只收一次都在資料庫 papa_notice_send 裡一次做完。
export const NOTICE_SEND_OPS=new Set(['ntOpen','ntCount','ntTwin','ntSend','ntList','ntResult','ntCancel','ntRemove']);
export const NOTICE_SEND_MESSAGES={NOTICE_SEND_INVALID:'資料不完整，請關掉重開再試一次',NOTICE_SEND_FORBIDDEN:'只有總裁可以發給這些人',NOTICE_NOBODY:'這裡面沒有人收得到',NOTICE_PICK_INVALID:'挑的人有變動，請重新挑一次',NOTICE_DM_PLAYER_ONLY:'私訊只能給玩家',ANNOUNCE_DAILY_LIMIT:'今天的公告已經發 2 則了，明天再發',BROADCAST_DAILY_LIMIT:'今天的私訊已經發 2 則了，明天再發'};
const BOSS=[['all','全部'],['player','玩家'],['streamer','主播'],['host','主持'],['pick','自己挑']];
const HOST=[['mine','我的玩家'],['asked','點過歌的'],['pick','自己挑']];
const LABEL={all:'全部',player:'玩家',streamer:'主播',host:'主持',mine:'我的玩家',asked:'點過歌的',requested:'點過歌的'};
const GO=['ann','home','songs','game','snow','zodiac','url'];
const DAYS=[0,1,3,7,14,30];
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const enc=encodeURIComponent;
const dayStart=(now=Date.now())=>new Date(Date.parse(new Date(now+8*3600e3).toISOString().slice(0,10)+'T00:00:00+08:00')).toISOString();
const uuid=v=>{if(typeof v!=='string'||!UUID.test(v))throw Error('找不到這則通知');return v;};
const len=s=>[...s].length;

export function createNoticeSendApi({api,isSuper,requireRoom,room:findRoom,push=async()=>{},wait=8000}){
 const text=(v,max,label,empty=false)=>{const t=typeof v==='string'?v.trim():'';if(!t&&!empty||len(t)>max)throw Error(label+(t?'最多 '+max+' 個字':'還沒打'));return t;};
 function url(v){let u;try{u=new URL(String(v||'').trim());}catch{throw Error('網址要用 https:// 開頭');}if(u.protocol!=='https:'||u.username||u.password||u.href.length>300)throw Error('網址要用 https:// 開頭，300 字以內');return u.href;}
 function audience(b,boss){
  const id=b.audience,list=boss?BOSS:HOST;if(!list.some(x=>x[0]===id))throw Error('只有總裁可以發給這些人');
  let picks=[];
  if(id==='pick'){
   if(!Array.isArray(b.picks)||b.picks.length>1000||b.picks.some(x=>typeof x!=='string'||!/^(player|streamer|host):[^\u0000-\u001f]{1,120}$/.test(x)))throw Error('挑的人有變動，請重新挑一次');
   picks=[...new Set(b.picks)];
   if(!boss&&picks.some(x=>!x.startsWith('player:')))throw Error('只有總裁可以發給這些人');
  }
  return {id,picks};
 }
 const keepOf=(b,boss)=>{const k=b.keep;if(!['ann','dm','none'].includes(k)||k==='none'&&!boss)throw Error('只有總裁可以只跳一次不留');return k;};
 async function used(room){
  const since=enc(dayStart());
  const [ann,dm]=await Promise.all([api('/rest/v1/papa_announcements?scope=eq.room&streamer_id=eq.'+enc(room.id)+'&status=neq.cancelled&created_at=gte.'+since+'&select=id'),api('/rest/v1/papa_broadcasts?streamer_id=eq.'+enc(room.id)+'&status=not.in.(rejected,cancelled)&created_at=gte.'+since+'&select=id')]);
  return {ann:ann.length,dm:dm.length};
 }
 // 這則是不是他發的：總裁看平台的和現在這位主播的；主播只看自己的。
 const owns=(r,room,boss)=>!!r&&(r.scope==='platform'?boss:r.room===room.id);
 async function result(id,room,boss){const r=await api('/rest/v1/rpc/papa_notice_result',{p_id:uuid(id)});if(!owns(r,room,boss))throw Error('找不到這則通知');const {scope,room:_,...rest}=r;return rest;}
 async function handle(who,b){
  if(!who)throw Error('請先登入');
  if(!isSuper(who)&&who?.role!=='streamer_admin')throw Error('只有主播可以發通知');
  const boss=isSuper(who),room=await findRoom(who,b.streamer||'papa');
  if(!boss)requireRoom(who,room.id);
  if((room.spaceId||'space-001')!=='space-001')throw Error('這個空間還沒開放發通知');
  if(!room.active&&!boss)throw Error('此主播暫未開放');
  const scope=boss?null:room.id;
  if(b.op==='ntOpen'){
   const [r,n]=await Promise.all([api('/rest/v1/rpc/papa_notice_open',{p_room:scope}),used(room)]);
   return {audiences:(boss?BOSS:HOST).map(([id,label])=>({id,label,...(id==='pick'?{}:{people:Number(r.count?.[id])||0})})),people:r.people||[],limits:boss?{dm:[n.dm,2]}:{ann:[n.ann,2],dm:[n.dm,2]},review:boss?[]:['mine:dm']};
  }
  if(b.op==='ntCount'){const a=audience(b,boss),keep=keepOf(b,boss);return await api('/rest/v1/rpc/papa_notice_count',{p_room:scope,p_reach:a.id,p_people:a.picks,p_keep:keep!=='none'});}
  if(b.op==='ntTwin'){
   const t=typeof b.text==='string'?b.text.trim():'';if(!t||len(t)>60)return {};
   const since=enc(new Date(Date.now()-600e3).toISOString());
   const [ann,dm]=await Promise.all([api('/rest/v1/papa_announcements?'+(boss?'scope=eq.platform':'scope=eq.room&streamer_id=eq.'+enc(room.id))+'&status=eq.sent&sent_at=gte.'+since+'&select=title,sent_at&order=sent_at.desc&limit=20'),
    api('/rest/v1/papa_broadcasts?streamer_id=eq.'+enc(room.id)+'&status=eq.sent&sent_at=gte.'+since+'&select=body,sent_at&order=sent_at.desc&limit=20')]);
   const hit=[...ann.filter(x=>x.title===t),...dm.filter(x=>String(x.body).split('\n')[0]===t)].sort((x,y)=>Date.parse(y.sent_at)-Date.parse(x.sent_at))[0];
   return hit?{twin:{at:hit.sent_at}}:{};
  }
  if(b.op==='ntSend'){
   const said=text(String(b.text??'').replace(/\s*\n+\s*/g,' '),60,'要說的那一句'),a=audience(b,boss),keep=keepOf(b,boss),wantPush=b.push===true;
   if(!wantPush&&keep==='none')throw Error('「手機跳推播」和「留在哪」至少要選一個');
   if(a.id==='pick'&&!a.picks.length)throw Error('還沒挑人');
   const detail=text(b.detail,500,'更多內容',true),go=GO.includes(b.go)?b.go:keep==='ann'?'ann':'home',link=go==='url'?url(b.url):'';
   const days=Number(b.days||0);if(!DAYS.includes(days))throw Error('下架天數不正確');
   let at=null;if(b.sendAt!=null){const t=Date.parse(b.sendAt);if(!Number.isFinite(t)||t<Date.now()-60e3||t>Date.now()+30*86400e3)throw Error('定時要選 30 天內、現在之後的時間');at=new Date(Math.max(t,Date.now())).toISOString();}
   if(typeof b.clientId!=='string'||!UUID.test(b.clientId))throw Error('資料不完整，請關掉重開再試一次');
   const sent=await api('/rest/v1/rpc/papa_notice_send',{p:{super:boss,room:room.id,name:room.display_name,text:said,detail,reach:a.id,picks:a.picks,push:wantPush,keep,go,url:link||null,sendAt:at,ack:keep==='ann'&&b.ack===true,days:keep==='ann'?days:0,tag:b.tag!==false,clientId:b.clientId}});
   if(sent?.status!=='sent'){if(sent?.status==='review')await push();const {scope:s,room:r,...rest}=sent;return rest;}
   // 等一下推播送完，發完那一頁就看得到真的跳了幾台；太久就先回，紀錄裡會補上。
   await Promise.race([Promise.resolve(push()).catch(()=>{}),new Promise(done=>setTimeout(done,wait))]);
   return await result(sent.id,room,boss);
  }
  if(b.op==='ntList'){
   const [ann,dm]=await Promise.all([api('/rest/v1/papa_announcements?'+(boss?'or=(scope.eq.platform,streamer_id.eq.'+enc(room.id)+')':'scope=eq.room&streamer_id=eq.'+enc(room.id))+'&order=created_at.desc&limit=40&select=id,scope,author_name,title,reach,people,keep,status,send_at,sent_at,created_at,removed_at,expires_at'),
    api('/rest/v1/papa_broadcasts?streamer_id=eq.'+enc(room.id)+'&order=created_at.desc&limit=40&select=id,body,audience,recipients,status,send_at,sent_at,created_at,decided_note')]);
   const rows=[...ann.map(r=>({made:r.created_at,id:r.id,at:r.sent_at||r.send_at,text:r.title,to:LABEL[r.reach]||'挑的 '+(r.people||[]).length+' 人',keep:r.keep?'ann':'none',status:r.removed_at||r.status==='sent'&&r.expires_at&&Date.parse(r.expires_at)<=Date.now()?'removed':r.status,...(boss&&r.scope==='room'?{by:r.author_name}:{})})),
    ...dm.map(r=>({made:r.created_at,id:r.id,at:r.sent_at||r.send_at,text:String(r.body).split('\n')[0],to:r.audience==='all'?(boss?'玩家':'我的玩家'):LABEL[r.audience]||'挑的 '+r.recipients.length+' 人',keep:'dm',status:r.status==='scheduled'?'later':r.status==='rejected'?'back':r.status,...(r.decided_note?{note:r.decided_note}:{})}))];
   // 還沒發出去的（定時、等總裁看）放最上面，其他照發的先後，剛發的在前。
   const wait=r=>Number(['later','review'].includes(r.status));
   return {rows:rows.sort((x,y)=>wait(y)-wait(x)||Date.parse(y.made)-Date.parse(x.made)).slice(0,40).map(({made,...r})=>r)};
  }
  const r=await result(b.id,room,boss);
  if(b.op==='ntResult')return r;
  const table=r.keep==='dm'?'papa_broadcasts':'papa_announcements';
  if(b.op==='ntCancel'){
   if(!['later','review'].includes(r.status))throw Error('已經發出去了，不能取消');
   await api('/rest/v1/'+table+'?id=eq.'+r.id+'&status=in.('+(r.keep==='dm'?'review,scheduled':'later')+')',{status:'cancelled',...(r.keep==='dm'?{decided_at:new Date().toISOString()}:{})},'PATCH');
   // 剛好同一刻發出去的話，再看一次才說取消了。
   if((await result(r.id,room,boss)).status!=='cancelled')throw Error('已經發出去了，不能取消');
   return {ok:true};
  }
  if(b.op==='ntRemove'){if(r.keep!=='ann'||r.status!=='sent')throw Error('這則不能下架');await api('/rest/v1/papa_announcements?id=eq.'+r.id+'&removed_at=is.null',{removed_at:new Date().toISOString()},'PATCH');return {ok:true};}
  throw Error('未知操作');
 }
 return {handle};
}
