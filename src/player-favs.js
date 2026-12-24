// 12.25-FAV.1 主播幫玩家記的「最愛歌曲」：每位主播各記各的、只有主播看得到。
// 記的是歌本裡真正的歌（songId），加待播時選到這位玩家就能一鍵帶入。
export const PLAYER_FAV_MAX=20;
export const validFavIds=ids=>Array.isArray(ids)&&ids.length<=PLAYER_FAV_MAX&&ids.every(id=>typeof id==='string'&&id&&id.length<=128)&&new Set(ids).size===ids.length;
// 換登入身分、換主播就清掉；同一位玩家 5 分鐘內不重複讀。
export function createPlayerFavs({api,identity,local=()=>false,onChange=()=>{},now=()=>Date.now(),ttl=300000}){
 let key=null,cache=new Map(),pending=new Map();
 const ensure=()=>{const next=identity();if(next!==key){key=next;cache=new Map();pending=new Map();}return key;};
 const remember=(playerId,ids)=>{cache.set(playerId,{ids:[...ids],at:now()});if(cache.size>60)cache.delete(cache.keys().next().value);onChange(playerId);};
 const get=playerId=>{ensure();const hit=cache.get(playerId);return hit?[...hit.ids]:null;};
 const has=(playerId,songId)=>!!get(playerId)?.includes(songId);
 async function load(playerId,force=false){
  const scope=ensure();if(!playerId)return [];
  const hit=cache.get(playerId);if(!force&&hit&&(local()||now()-hit.at<ttl))return [...hit.ids];
  if(local()){remember(playerId,hit?.ids||[]);return get(playerId);}
  if(pending.has(playerId))return pending.get(playerId);
  const job=api({op:'playerFavs',playerId,management:true}).then(result=>{
   if(!validFavIds(result?.songIds))throw Error('最愛歌曲資料不正確');
   if(scope===identity())remember(playerId,result.songIds);return [...result.songIds];
  }).finally(()=>pending.delete(playerId));
  pending.set(playerId,job);return job;
 }
 // 畫面先變，伺服器沒存到就還原。
 async function set(playerId,songId,on){
  const scope=ensure();if(!playerId||!songId)throw Error('請先選玩家和歌曲');
  const before=await load(playerId);if(before.includes(songId)===on)return before;
  if(on&&before.length>=PLAYER_FAV_MAX)throw Error('每位玩家最多記 '+PLAYER_FAV_MAX+' 首最愛');
  const next=on?[...before,songId]:before.filter(id=>id!==songId);remember(playerId,next);
  if(local())return next;
  try{const result=await api({op:'playerFavSet',playerId,songId,on,management:true});
   if(!validFavIds(result?.songIds))throw Error('最愛歌曲資料不正確');
   if(scope===identity())remember(playerId,result.songIds);return [...result.songIds];
  }catch(error){if(scope===identity())remember(playerId,before);throw error;}
 }
 return {get,has,load,set};
}
