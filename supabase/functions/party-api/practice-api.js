// 練歌筆記：只給主播後台（自己的房間）與總裁使用。
// 私人筆記只回給本人；別的主播只看得到對方勾選「分享」的筆記與標記。
const STATUS=['','new','practicing','learned','signature','paused'];
const MARK_KEYS=new Set(['t','a','b','x','c','k','s']);
const ID=/^[a-z0-9_-]{1,24}$/i,COLOR=/^#[0-9a-f]{3,8}$/i;
const str=(v,max)=>typeof v==='string'&&v.length<=max;
const int=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
export const PRACTICE_MESSAGES={PRACTICE_INPUT_INVALID:'練歌筆記資料不正確',PRACTICE_SONG_MISSING:'找不到這首歌，請重新整理',PRACTICE_MARKS_INVALID:'標記資料不正確或太多',PRACTICE_NOTE_INVALID:'筆記內容不正確或太長（最多 5000 字）',PRACTICE_NOTE_LIMIT:'這首歌的筆記已達 50 則上限',PRACTICE_NOTE_MISSING:'找不到這則筆記，請重新整理',PRACTICE_PROFILE_INVALID:'自訂標記最多 12 個',PRACTICE_LYRIC_MISSING:'這首歌還沒有自己的歌詞'};
export function validMarks(marks){
 if(!Array.isArray(marks)||marks.length>3000)return false;
 for(const m of marks){
  if(!m||typeof m!=='object'||Array.isArray(m))return false;
  for(const k of Object.keys(m))if(!MARK_KEYS.has(k))return false;
  if(!str(m.t,24)||!m.t||!int(m.a,200000)||m.b!==undefined&&!int(m.b,200000)||m.x!==undefined&&!str(m.x,200)||m.c!==undefined&&!str(m.c,40)||m.k!==undefined&&!str(m.k,24)||m.s!==undefined&&!str(m.s,40))return false;
 }
 return JSON.stringify(marks).length<=300000;
}
export function validProfile(list){
 if(!Array.isArray(list)||list.length>12)return false;
 const seen=new Set();
 for(const m of list){
  if(!m||typeof m!=='object'||!ID.test(m.id||'')||seen.has(m.id)||!str(m.label,8)||!m.label.trim()||!str(m.icon||'',8)||!COLOR.test(m.color||'')||!['above','below','inline'].includes(m.place||'above'))return false;
  seen.add(m.id);
 }
 return true;
}
export function practicePatch(p){
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('練歌筆記資料不正確');
 const out={};
 if(p.stars!==undefined){if(!int(p.stars,5))throw Error('熟練度只能 0～5 顆星');out.stars=p.stars;}
 if(p.status!==undefined){if(!STATUS.includes(p.status))throw Error('練唱狀態不正確');out.status=p.status;}
 if(p.practiced!==undefined){if(p.practiced!==true)throw Error('練唱紀錄不正確');out.practiced=true;}
 if(p.marks!==undefined){if(!validMarks(p.marks))throw Error('標記資料不正確或太多');out.marks=p.marks;}
 if(p.lyricHash!==undefined){if(!str(p.lyricHash,64))throw Error('歌詞版本不正確');out.lyricHash=p.lyricHash;}
 if(p.marksShared!==undefined){if(typeof p.marksShared!=='boolean')throw Error('分享設定不正確');out.marksShared=p.marksShared;}
 if(!Object.keys(out).length)throw Error('沒有要儲存的內容');
 return out;
}
export function practiceNote(n){
 if(!n||typeof n!=='object'||!['text','section'].includes(n.kind)||n.id!==undefined&&n.id!==''&&!/^[0-9a-f-]{36}$/i.test(n.id)||!str(n.body??'',5000)||!str(n.title??'',100)||!str(n.section??'',40)||n.shared!==undefined&&typeof n.shared!=='boolean'||n.sort!==undefined&&!int(n.sort,10000))throw Error('筆記內容不正確或太長（最多 5000 字）');
 if(!String(n.body||'').trim()&&!String(n.title||'').trim())throw Error('筆記還是空的');
 return {id:n.id||'',kind:n.kind,title:n.title||'',section:n.section||'',body:n.body||'',shared:n.shared===true,sort:n.sort||0};
}
export const PRACTICE_OPS=new Set(['practiceGet','practiceSave','practiceNoteSave','practiceNoteDelete','practiceProfileSave','practiceLyricShare']);
export function createPracticeApi({api,isManager,catalogRoom,directory}){
 async function own(who,b){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(b.songId!==undefined&&(typeof b.songId!=='string'||!b.songId||b.songId.length>200))throw Error('歌曲不正確');
  return room;
 }
 async function handle(who,b){
  const room=await own(who,b),rpc=(f,x)=>api('/rest/v1/rpc/'+f,x);
  if(b.op==='practiceGet'){
   const space=room.spaceId||'space-001',peers=(await directory()).filter(r=>r.active&&(r.spaceId||'space-001')===space&&r.id!==room.id).map(r=>r.id).slice(0,500);
   const names=new Map((await directory()).map(r=>[r.id,r.display_name||r.name||'主播']));
   const data=await rpc('papa_practice_get',{room_id:room.id,p_song:b.songId,peer_rooms:peers});
   return {...data,peers:(data.peers||[]).map(p=>({...p,name:names.get(p.streamerId)||'主播'}))};
  }
  if(b.op==='practiceSave')return await rpc('papa_practice_save',{room_id:room.id,p_song:b.songId,patch:practicePatch(b.patch)});
  if(b.op==='practiceNoteSave')return await rpc('papa_practice_note_save',{room_id:room.id,p_song:b.songId,note:practiceNote(b.note)});
  if(b.op==='practiceNoteDelete'){if(typeof b.noteId!=='string'||!/^[0-9a-f-]{36}$/i.test(b.noteId))throw Error('筆記不正確');return {ok:await rpc('papa_practice_note_delete',{room_id:room.id,note_id:b.noteId})};}
  if(b.op==='practiceProfileSave'){if(!validProfile(b.marks))throw Error('自訂標記最多 12 個，名稱最多 8 字');return {marks:await rpc('papa_practice_profile_save',{room_id:room.id,marks:b.marks.map(m=>({id:m.id,label:m.label.trim(),icon:m.icon||'',color:m.color,place:m.place||'above'}))})};}
  if(b.op==='practiceLyricShare'){if(typeof b.share!=='boolean')throw Error('分享設定不正確');return {share:await rpc('papa_catalog_lyric_share',{room_id:room.id,p_song:b.songId,share:b.share})};}
  throw Error('未知操作');
 }
 return {handle};
}
