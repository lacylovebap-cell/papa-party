// 12.28-SNOW.1 玩雪（12.28-SNOW.2：一個雪人最多 300 塊）：看主頁的雪人、看全部、排行榜、誰砸的、存檔、按讚、砸雪球、拿掉。
// 規則和記帳都在資料庫函式裡；這裡只檢查輸入、用伺服器驗過的身分呼叫。沒登入也能看，動作要登入。
export const SNOW_OPS=new Set(['snowHome','snowAll','snowRank','snowHitters','snowSave','snowLike','snowHit','snowTakeDown']);
export const SNOW_MESSAGES={SNOW_ACTOR_INVALID:'這個帳號還不能玩雪，先用玩家或主播帳號登入',SNOW_INPUT_INVALID:'玩雪的資料不正確，重新整理再試一次',SNOW_PERSON_MISSING:'這個雪人已經不在了',SNOW_OWN:'自己的不能按讚，也不能砸',SNOW_FORBIDDEN:'只有總裁帳號可以拿掉作品'};
const SPACE='space-001',bad=()=>Error(SNOW_MESSAGES.SNOW_INPUT_INVALID);
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
const whole=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;

export function createSnowApi({api}){
 // 身分只取伺服器驗證過的 who，請求內容裡的帳號、玩家編號一律不看。沒登入或別的空間的帳號＝只能看。
 function actor(who){
  if(!who?.accountId||who.spaceId&&who.spaceId!==SPACE)return null;
  if(who.role==='player')return who.playerId?{role:'player',account_id:who.accountId,player_id:who.playerId}:null;
  if(who.role==='streamer_admin')return who.streamer_id?{role:'streamer_admin',account_id:who.accountId,streamer_id:who.streamer_id}:null;
  if(who.role==='super_admin')return {role:'super_admin',account_id:who.accountId,streamer_id:'papa'};
  return null;
 }
 const call=(name,body)=>api('/rest/v1/rpc/papa_snow_'+name,{requested_space:SPACE,...body});
 async function handle(who,b){
  const me=actor(who),page=b.page??1;
  if(b.op==='snowHome'){const room=b.room??'';if(typeof room!=='string'||room.length>80)throw bad();return call('home',{actor:me,requested_streamer:room});}
  if(!whole(page,1,100000))throw bad();
  if(b.op==='snowAll'){if(b.focus!=null&&!whole(b.focus,1,Number.MAX_SAFE_INTEGER))throw bad();return call('all',{actor:me,requested_page:page,focus:b.focus??null});}
  if(b.op==='snowRank'){if(!['made','likes'].includes(b.board))throw bad();return call('rank',{actor:me,board:b.board,requested_page:page});}
  if(b.op==='snowHitters'){if(!whole(b.id,1,Number.MAX_SAFE_INTEGER))throw bad();return call('hitters',{actor:me,target:b.id,requested_page:page});}
  if(!me)throw Error('先登入，才會記下來');
  if(b.op==='snowSave'){
   const w=b.work,words=b.words??'';
   if(!uuid(b.saveId)||w?.v!==3||!Array.isArray(w.p)||w.h!==undefined&&w.h!==1||!w.p.length||w.p.length>300||JSON.stringify(w).length>38000||typeof words!=='string'||[...words.trim()].length>10||!whole(b.made,0,12)||!whole(b.kg,0,60000))throw bad();
   return call('save',{actor:me,save_id:b.saveId,new_work:{v:3,p:w.p,...(w.h===1?{h:1}:{})},new_words:words.replace(/\s+/g,' ').trim(),add_made:b.made,add_kg:b.kg});
  }
  if(!whole(b.id,1,Number.MAX_SAFE_INTEGER))throw bad();
  if(b.op==='snowLike'){if(typeof b.want!=='boolean')throw bad();return call('like',{actor:me,target:b.id,want:b.want});}
  if(b.op==='snowHit'){if(!whole(b.times,1,60))throw bad();return call('hit',{actor:me,target:b.id,times:b.times});}
  if(b.op==='snowTakeDown'){if(me.role!=='super_admin')throw Error(SNOW_MESSAGES.SNOW_FORBIDDEN);return call('take_down',{actor:me,target:b.id});}
  throw bad();
 }
 return {handle};
}
