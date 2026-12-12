// 練歌筆記：只給主播後台（自己的房間）與總裁使用。
// 私人筆記只回給本人；別的主播只看得到對方勾選「分享」的筆記與標記。
const STATUS=['','new','practicing','learned','signature','paused'];
const MARK_KEYS=new Set(['t','a','b','x','c','k','s']);
const ID=/^[a-z0-9_-]{1,24}$/i,COLOR=/^#[0-9a-f]{3,8}$/i;
const str=(v,max)=>typeof v==='string'&&v.length<=max;
const int=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
export const PRACTICE_MESSAGES={PRACTICE_INPUT_INVALID:'練歌筆記資料不正確',PRACTICE_SONG_MISSING:'找不到這首歌，請重新整理',PRACTICE_MARKS_INVALID:'標記資料不正確或太多',PRACTICE_NOTE_INVALID:'筆記內容不正確或太長（最多 5000 字）',PRACTICE_NOTE_LIMIT:'這首歌的筆記已達 50 則上限',PRACTICE_NOTE_MISSING:'找不到這則筆記，請重新整理',PRACTICE_PROFILE_INVALID:'自訂標記最多 12 個',PRACTICE_LYRIC_MISSING:'這首歌還沒有自己的歌詞',PRACTICE_PHOTO_INVALID:'照片資料不正確',PRACTICE_PHOTO_QUOTA:'照片空間已滿（每位主播 50 MB），請先刪掉一些舊照片或版本',PRACTICE_PHOTO_SITE_FULL:'全站照片空間暫時滿了，請通知怕怕',PRACTICE_PHOTO_LIMIT:'這首歌的照片已達 20 張上限',PRACTICE_PHOTO_VERSIONS:'這張照片已有 5 個版本，請先刪掉一個舊版本',PRACTICE_PHOTO_MISSING:'找不到這張照片，請重新整理',PRACTICE_PHOTO_ORIGINAL:'原圖不能單獨刪除；要整張刪除請按「刪除照片」'};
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
export const PRACTICE_OPS=new Set(['practiceGet','practiceSave','practiceNoteSave','practiceNoteDelete','practiceProfileSave','practiceLyricShare',
 'practicePhotos','practicePhotoUrl','practicePhotoUpload','practicePhotoSet','practicePhotoDropVersion','practicePhotoDelete','practiceMove']);
const BUCKET='practice-photos',UUID=/^[0-9a-f-]{36}$/i,IMG_MAX=1000000,THUMB_MAX=80000;
export function webpBytes(b64,max){
 if(typeof b64!=='string'||!b64||b64.length>Math.ceil(max*4/3)+8||!/^[A-Za-z0-9+/]+=*$/.test(b64))throw Error('照片太大或格式不正確，請重新選擇');
 const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 const tag=s=>String.fromCharCode(...bytes.slice(s,s+4));
 if(bytes.length<16||bytes.length>max||tag(0)!=='RIFF'||tag(8)!=='WEBP')throw Error('照片需先在手機上壓縮成 WebP，請重新選擇');
 return bytes;
}
const photoPath=(owner,id,v,thumb)=>owner+'/'+id+'/'+v+(thumb?'-t':'')+'.webp';
export function createPracticeApi({api,isManager,catalogRoom,directory,storage,storageBase=''}){
 async function own(who,b){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(b.songId!==undefined&&(typeof b.songId!=='string'||!b.songId||b.songId.length>200))throw Error('歌曲不正確');
  return room;
 }
 async function handle(who,b){
  const room=await own(who,b),rpc=(f,x)=>api('/rest/v1/rpc/'+f,x);
  const peerInfo=async()=>{const dir=await directory(),space=room.spaceId||'space-001';return {ids:dir.filter(r=>r.active&&(r.spaceId||'space-001')===space&&r.id!==room.id).map(r=>r.id).slice(0,500),names:new Map(dir.map(r=>[r.id,r.display_name||r.name||'主播']))};};
  const photoId=v=>{if(typeof v!=='string'||!UUID.test(v))throw Error('照片不正確');return v;};
  const sign=async paths=>{
   if(!paths.length)return {};
   const r=await storage('/storage/v1/object/sign/'+BUCKET,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expiresIn:600,paths})});
   if(!r.ok)throw Error('照片暫時打不開，請稍後再試');
   const out={};for(const x of await r.json())if(x?.signedURL&&!x.error)out[x.path]=storageBase+'/storage/v1'+x.signedURL;return out;
  };
  const removeFiles=async paths=>{if(paths.length)await storage('/storage/v1/object/'+BUCKET,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths})}).catch(()=>null);};
  const filesOf=(owner,id,versions)=>(versions||[]).flatMap(x=>[photoPath(owner,id,x.v),photoPath(owner,id,x.v,true)]);
  if(b.op==='practicePhotos'){
   const {ids,names}=await peerInfo(),data=await rpc('papa_practice_photos_get',{room_id:room.id,p_song:b.songId,peer_rooms:ids});
   const mine=data.mine||[],peers=data.peers||[],paths=[...mine.map(p=>photoPath(room.id,p.id,p.shown,true)),...peers.map(p=>photoPath(p.streamerId,p.id,p.shown,true))],urls=await sign(paths);
   return {usage:data.usage,mine:mine.map(p=>({...p,thumb:urls[photoPath(room.id,p.id,p.shown,true)]||''})),peers:peers.map(p=>({...p,name:names.get(p.streamerId)||'主播',thumb:urls[photoPath(p.streamerId,p.id,p.shown,true)]||''}))};
  }
  if(b.op==='practicePhotoUrl'){
   const {ids}=await peerInfo(),acc=await rpc('papa_practice_photo_access',{room_id:room.id,p_photo:photoId(b.photoId),peer_rooms:ids});
   if(!acc)throw Error('找不到這張照片，請重新整理');
   const versions=acc.owner===room.id?acc.versions:(acc.versions||[]).filter(x=>x.v===acc.shown),v=Number.isInteger(b.v)&&versions.some(x=>x.v===b.v)?b.v:acc.shown;
   const urls=await sign([photoPath(acc.owner,b.photoId,v),...versions.map(x=>photoPath(acc.owner,b.photoId,x.v,true))]);
   return {v,url:urls[photoPath(acc.owner,b.photoId,v)]||'',thumbs:Object.fromEntries(versions.map(x=>[x.v,urls[photoPath(acc.owner,b.photoId,x.v,true)]||''])),mine:acc.owner===room.id};
  }
  if(b.op==='practicePhotoUpload'){
   const image=webpBytes(b.image,IMG_MAX),thumb=webpBytes(b.thumb,THUMB_MAX);
   if(b.photoId!==undefined&&b.photoId!==null&&b.photoId!=='')photoId(b.photoId);
   const meta={title:String(b.title||'').slice(0,60),caption:String(b.caption||'').slice(0,300),shared:b.shared===true,label:String(b.label||'').slice(0,30)};
   const r=await rpc('papa_practice_photo_add',{room_id:room.id,p_song:b.songId,p_photo:b.photoId||null,meta,add_bytes:image.length+thumb.length});
   const put=(path,bytes)=>storage('/storage/v1/object/'+BUCKET+'/'+path,{method:'POST',headers:{'Content-Type':'image/webp','x-upsert':'true','cache-control':'max-age=31536000'},body:bytes});
   try{
    const [a,t]=await Promise.all([put(photoPath(room.id,r.id,r.v),image),put(photoPath(room.id,r.id,r.v,true),thumb)]);
    if(!a.ok||!t.ok)throw Error('upload');
   }catch{
    await rpc('papa_practice_photo_drop',{room_id:room.id,p_photo:r.id,p_v:r.v,p_force:true}).catch(()=>null);
    await removeFiles([photoPath(room.id,r.id,r.v),photoPath(room.id,r.id,r.v,true)]);
    throw Error('照片上傳失敗，請確認網路後再試一次');
   }
   return r;
  }
  if(b.op==='practicePhotoSet'){
   const p=b.patch||{},patch={};
   if(p.title!==undefined){if(typeof p.title!=='string'||p.title.length>60)throw Error('標題最多 60 字');patch.title=p.title;}
   if(p.caption!==undefined){if(typeof p.caption!=='string'||p.caption.length>300)throw Error('說明最多 300 字');patch.caption=p.caption;}
   if(p.shared!==undefined){if(typeof p.shared!=='boolean')throw Error('分享設定不正確');patch.shared=p.shared;}
   if(p.shown!==undefined){if(!Number.isInteger(p.shown)||p.shown<1)throw Error('版本不正確');patch.shown=p.shown;}
   if(!Object.keys(patch).length)throw Error('沒有要儲存的內容');
   return await rpc('papa_practice_photo_set',{room_id:room.id,p_photo:photoId(b.photoId),patch});
  }
  if(b.op==='practicePhotoDropVersion'){
   if(!Number.isInteger(b.v)||b.v<2)throw Error('原圖不能單獨刪除；要整張刪除請按「刪除照片」');
   const r=await rpc('papa_practice_photo_drop',{room_id:room.id,p_photo:photoId(b.photoId),p_v:b.v,p_force:false});
   await removeFiles(filesOf(room.id,b.photoId,r.versions));return {ok:true};
  }
  if(b.op==='practicePhotoDelete'){
   const versions=await rpc('papa_practice_photo_remove',{room_id:room.id,p_photo:photoId(b.photoId)});
   await removeFiles(filesOf(room.id,b.photoId,versions));return {ok:true};
  }
  if(b.op==='practiceMove'){
   if(typeof b.from!=='string'||!/^pz:[A-Za-z0-9_-]{1,80}$/.test(b.from)||typeof b.to!=='string'||!b.to||b.to.length>200||b.to.startsWith('pz:'))throw Error('搬移資料不正確');
   return await rpc('papa_practice_move',{room_id:room.id,p_from:b.from,p_to:b.to});
  }
  if(b.op==='practiceGet'){
   const {ids:peers,names}=await peerInfo();
   const data=await rpc('papa_practice_get',{room_id:room.id,p_song:b.songId,peer_rooms:peers});
   const zone=b.songId.startsWith('pz:')?await rpc('papa_practice_zone_info',{room_id:room.id,p_key:b.songId}):null;
   return {...data,...(zone?{zone}:{}),peers:(data.peers||[]).map(p=>({...p,name:names.get(p.streamerId)||'主播'}))};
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
