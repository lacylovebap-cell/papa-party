// 12.29-JOIN.1 登入畫面「找不到我，通知總裁」。
// 沒登入也能送（joinCreate）、用自己那筆的編號看結果（joinStatus）；看名單和審核（joinPending、joinDecide）只有總裁。
// 玩家：審核通過就建檔，玩家編號直接用申請編號，所以連按兩次、或做到一半斷線再按，都不會建出兩份。
// 主播：只通知，總裁自己到平台開。
// 忘記密碼（kind=password）：只通知是哪一位主播，總裁自己換；這裡不看、不存、不回任何密碼。
import {toSimple} from '../../../src/han-simple.js';
import {roomLevel} from './streamer-level.js';
export const JOIN_OPS=new Set(['joinCreate','joinStatus','joinPending','joinDecide']);
export const JOIN_MESSAGES={JOIN_TOO_MANY:'剛剛已經送過好幾次了，請晚一點再送',JOIN_BUSY:'現在送申請的人比較多，請晚一點再送',JOIN_INVALID:'申請資料不正確，請重新整理再試一次'};
const HOME='space-001',DAYS=[31,29,31,30,31,30,31,31,30,31,30,31];
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
// 看不見的字（控制字、換向字、零寬字）拿掉，連續空白變一個。
const clean=value=>typeof value==='string'?value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g,' ').replace(/\s+/g,' ').trim():'';
const size=value=>[...value].length;

export function createJoinApi({api,hash,isSuper,createPlayer,push=()=>{}}){
 // 比對用的寫法：全形半形、大小寫、繁簡、表情符號、空白都不算差別。整個名字都是符號就照原樣比。
 const key=value=>{const text=toSimple(clean(value).normalize('NFKC').toLowerCase());return text.replace(/[^\p{L}\p{N}]/gu,'')||text;};
 const idKey=value=>clean(String(value??'')).normalize('NFKC').toLowerCase();
 function birthdayOf(value){const m=/^(\d{2})-(\d{2})$/.exec(String(value??''));if(!m||+m[1]<1||+m[1]>12||+m[2]<1||+m[2]>DAYS[+m[1]-1])throw Error('請選擇生日的月和日');return m[0];}
 const players=()=>api('/rest/v1/rpc/papa_join_player_names',{});
 const rooms=()=>api('/rest/v1/rpc/papa_streamer_directory',{});
 /** 同一個探探 ID 一定是同一個人；名字一樣或包含在裡面，只是「很像」，要本人或總裁自己看。 */
 function likely(rows,{name,platformId}){
  const want=key(name),id=platformId?idKey(platformId):'',found=[];
  for(const p of Array.isArray(rows)?rows:[]){
   const ids=(Array.isArray(p.ids)?p.ids:[]).map(String),names=[p.name,...(Array.isArray(p.names)?p.names:[])].map(key).filter(Boolean);
   const sameId=!!id&&ids.some(x=>idKey(x)===id),same=names.includes(want);
   const near=!same&&size(want)>1&&names.some(x=>size(x)>1&&(x.includes(want)||want.includes(x)));
   if(sameId||same||near)found.push({playerId:p.playerId,name:String(p.name||''),ids:ids.slice(0,3),sameId,same,archived:p.archived===true});
  }
  return found.sort((a,b)=>Number(b.sameId)-Number(a.sameId)||Number(b.same)-Number(a.same)).slice(0,5);
 }
 async function notify(id,body){
  await api('/rest/v1/papa_notifications',{streamer_id:'papa',streamer_name:'登入申請',recipient:'__super__',type:'system',level:2,entity_id:'join:'+id,body});
  push();
 }
 /** 主播忘記密碼。名單裡沒有這位也回一樣的話，不讓人用這裡試出誰有帳號。 */
 async function forgot(b,sender){
  const slug=typeof b.target==='string'?b.target.slice(0,200):'';if(!slug)throw Error('請選你的名字');
  const room=((await rooms())||[]).find(r=>r.slug===slug||r.id===slug);
  if(!room)return {id:crypto.randomUUID(),status:'pending'};
  const name=[...clean(room.display_name)].slice(0,30).join('')||'主播';
  const added=await api('/rest/v1/rpc/papa_join_request_add',{p_kind:'password',p_name:name,p_name_key:String(room.id).slice(0,60),p_birthday:null,p_platform_id:null,p_space:room.spaceId||HOME,p_room_name:String(room.display_name||'').slice(0,80),p_sender:sender?await hash('join:'+sender):null,p_room_id:String(room.id)});
  if(added?.created)await notify(added.id,'🔑 主播「'+name+'」忘記密碼，等妳幫忙換一組');
  return {id:added.id,status:'pending'};
 }
 async function create(b,sender){
  if(b.kind==='password')return forgot(b,sender);
  const kind=b.kind;if(!['player','streamer'].includes(kind))throw Error(JOIN_MESSAGES.JOIN_INVALID);
  const name=clean(b.name);if(!name)throw Error('請填名字');if(size(name)>20)throw Error('名字最多 20 個字');
  const directory=(await rooms().catch(()=>[]))||[],room=typeof b.streamer==='string'&&b.streamer?directory.find(r=>r.slug===b.streamer||r.id===b.streamer):null;
  const space=room?.spaceId||HOME;let birthday=null,platformId=null,similar=[];
  if(kind==='player'){
   birthday=birthdayOf(b.birthday);platformId=clean(b.platformId)||null;
   if(platformId&&(size(platformId)>40||/[,，、；;]/.test(platformId)))throw Error('探探 ID 只填一個就好');
   if(space===HOME)similar=likely(await players(),{name,platformId});
   const owner=similar.find(p=>p.sameId);
   if(owner)return {similar:[{playerId:owner.playerId,name:owner.name,ids:owner.ids}],sameId:true};
  // 還沒開通的主播也選得到自己（只有停用的不在登入名單上）。
  }else similar=directory.filter(r=>roomLevel(r)!=='closed'&&key(r.display_name)===key(name)).map(r=>({name:r.display_name,slug:r.slug,same:true})).slice(0,3);
  if(similar.length&&b.confirm!==true)return {similar:similar.map(({name,playerId,ids,slug})=>({name,playerId,ids,slug}))};
  const added=await api('/rest/v1/rpc/papa_join_request_add',{p_kind:kind,p_name:name,p_name_key:key(name).slice(0,60),p_birthday:birthday,p_platform_id:platformId,p_space:space,p_room_name:String(room?.display_name||'').slice(0,80),p_sender:sender?await hash('join:'+sender):null});
  if(added?.created)await notify(added.id,kind==='player'?'🙋 玩家「'+name+'」找不到自己的名字，等妳審核建檔':'🙋 主播「'+name+'」找不到自己的名字，請到平台幫他開');
  return {id:added.id,status:'pending'};
 }
 async function status(b){
  if(!uuid(b.id))throw Error(JOIN_MESSAGES.JOIN_INVALID);
  const [row]=await api('/rest/v1/papa_join_requests?id=eq.'+b.id+'&select=kind,name,status,note,player_id&limit=1');
  return row?{kind:row.kind,name:row.name,status:row.status,note:row.note||'',playerId:row.status==='approved'?row.player_id:null}:{status:'missing'};
 }
 async function pending(){
  const rows=await api('/rest/v1/papa_join_requests?status=eq.pending&order=created_at.asc&limit=50&select=id,kind,name,birthday,platform_id,space_id,room_name,room_id,created_at');
  const directory=rows.some(r=>r.kind!=='streamer')?(await rooms())||[]:[];
  const names=rows.some(r=>r.kind==='player'&&r.space_id===HOME)?await players():[];
  return {rows:rows.map(r=>({id:r.id,kind:r.kind,name:r.name,birthday:r.birthday,platformId:r.platform_id,roomName:r.room_name,at:r.created_at,...(r.kind==='password'?{room:{id:r.room_id,name:r.room_name||r.name,slug:directory.find(x=>x.id===r.room_id)?.slug||'',spaceId:r.space_id}}:{}),canCreate:r.kind==='player'&&r.space_id===HOME,
   // 主播用玩家的「找不到我」送出來，建了檔就會變成兩個人，先跟總裁說一聲。
   sameStreamer:r.kind==='player'?directory.find(x=>roomLevel(x)!=='closed'&&(x.spaceId||HOME)===r.space_id&&key(x.display_name)===key(r.name))?.display_name||'':'',
   similar:r.kind==='player'&&r.space_id===HOME?likely(names,{name:r.name,platformId:r.platform_id}):[]}))};
 }
 async function decide(b,who){
  if(!uuid(b.id)||!['approve','reject','done'].includes(b.action))throw Error(JOIN_MESSAGES.JOIN_INVALID);
  const [row]=await api('/rest/v1/papa_join_requests?id=eq.'+b.id+'&select=id,kind,name,birthday,platform_id,space_id,status&limit=1');
  if(!row)throw Error('找不到這筆申請');
  if(row.status!=='pending'){if(b.action==='approve'&&row.status==='approved')return {ok:true,status:'approved'};throw Error('這筆申請已經處理過了');}
  const note=clean(b.note);if(size(note)>100)throw Error('原因最多 100 個字');
  let playerId=null;
  if(b.action==='approve'){
   if(row.kind!=='player'||row.space_id!==HOME)throw Error(row.kind==='password'?'密碼要自己換，換好就會自動變成處理好了':'這筆要到平台自己開，開好再按「處理好了」');
   if(row.platform_id){const owner=likely(await players(),{name:row.name,platformId:row.platform_id}).find(p=>p.sameId&&p.playerId!==row.id);
    if(owner)throw Error('這個探探 ID 已經是「'+owner.name+'」的檔案，不能再建一份');}
   playerId=await createPlayer({id:row.id,name:row.name,ids:row.platform_id?[row.platform_id]:[],birthday:row.birthday},who);
  }else if(b.action==='done'&&row.kind==='player'&&row.space_id===HOME)throw Error('玩家的申請請按通過或不通過');
  const status={approve:'approved',reject:'rejected',done:'done'}[b.action];
  const result=await api('/rest/v1/rpc/papa_join_request_decide',{p_id:row.id,p_status:status,p_note:note,p_player:playerId});
  if(!result?.changed&&b.action!=='approve')throw Error('這筆申請已經處理過了');
  return {ok:true,status};
 }
 async function handle(who,b,sender=''){
  if(b.op==='joinCreate')return create(b,sender);
  if(b.op==='joinStatus')return status(b);
  if(!isSuper(who)||!who.accountId)throw Error('只有 PA Party總裁可以審核');
  return b.op==='joinPending'?pending():decide(b,who);
 }
 /** 總裁換好密碼以後叫：這裡出錯也不能讓「密碼已經換好」變成失敗。 */
 const passwordChanged=async room=>{try{await api('/rest/v1/rpc/papa_join_password_done',{p_room:String(room)});}catch{}};
 return {handle,passwordChanged};
}
