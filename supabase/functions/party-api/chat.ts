import {chatAccess,cleanChatMessage,chatCursor} from '../../../src/chat-policy.js';
// Bundled with index.ts; uses its authenticated actor, api, scopeState and push worker.
// Only the requested player (or the visible inbox page) is needed here. In
// particular, a four-second chat refresh must never load every song/lyric via
// papa_v2_snapshot merely to resolve player names.
async function chatPlayers(ids:string[],space='space-001'){
 const unique=[...new Set(ids.filter(id=>typeof id==='string'&&(space==='space-001'?/^[A-Za-z0-9_-]{1,100}$/.test(id):[...id].length>=1&&[...id].length<=200)))];
 if(!unique.length)return new Map();
 const rows=space==='space-001'?await api('/rest/v1/papa_v2_entities?kind=eq.players&id=in.('+unique.join(',')+')&select=id,name:data->>name'):
  (await api('/rest/v1/rpc/papa_communication_player_names',{chosen_space:space,chosen_players:unique})).map((row:any)=>({id:row.player_id,name:row.player_name}));
 return new Map(rows.map((row:any)=>[row.id,{name:row.name}]));
}
// 12.05-MEDIA.1 私訊圖片／影片附件：Cloudinary 私密（authenticated）檔案。
// 檔案由手機直接上傳到 Cloudinary（這裡只簽名），不經過 Supabase；觀看網址也是 Cloudinary 簽名網址。
// 金鑰只在 Edge；每個上傳代號綁定「這個主播房間＋這位玩家」，別的對話無法拿來用。附件保留 60 天。
const cldEnv=(k:string)=>typeof Deno==='undefined'?'':(Deno.env.get(k)||'').trim();
const CLD={cloud:cldEnv('CLOUDINARY_CLOUD_NAME'),key:cldEnv('CLOUDINARY_API_KEY'),secret:cldEnv('CLOUDINARY_API_SECRET')};
const MEDIA_DAYS=60,MEDIA_LIMITS={image:10*1024*1024,video:100*1024*1024};
async function cldSha1(s:string){return new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(s)));}
const cldHex=(b:Uint8Array)=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
const cldB64u=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function cldSignParams(p:Record<string,string>){return cldHex(await cldSha1(Object.keys(p).sort().map(k=>k+'='+p[k]).join('&')+CLD.secret));}
async function cldScopeTag(room:string,player:string,nonce:string){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(CLD.secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return cldHex(new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode('chat|'+room+'|'+player+'|'+nonce)))).slice(0,24);}
async function cldUrl(rt:string,tr:string,src:string){const sig='s--'+cldB64u(await cldSha1(tr+'/'+src+CLD.secret)).slice(0,8)+'--';return 'https://res.cloudinary.com/'+encodeURIComponent(CLD.cloud)+'/'+rt+'/authenticated/'+sig+'/'+tr+'/'+src;}
async function chatMediaView(a:any,createdAt:string){
 if(!a||typeof a.public_id!=='string')return null;
 const base={type:a.resource_type==='video'?'video':'image',w:Number(a.width)||null,h:Number(a.height)||null,duration:Number(a.duration)||null};
 if(!CLD.secret||Date.parse(createdAt)<Date.now()-MEDIA_DAYS*864e5)return {...base,expired:true};
 if(base.type==='video')return {...base,url:await cldUrl('video','c_limit,w_720,h_720,q_auto',a.public_id+'.mp4'),poster:await cldUrl('video','so_0,c_limit,w_480,h_480,q_auto',a.public_id+'.jpg')};
 return {...base,url:await cldUrl('image','c_limit,w_640,h_640,f_auto,q_auto',a.public_id+'.'+a.format),full:await cldUrl('image','c_limit,w_1600,h_1600,f_auto,q_auto',a.public_id+'.'+a.format)};
}
async function chatDecorate(rows:any[]){return await Promise.all(rows.map(async(r:any)=>{const {attachments,reply_to,...rest}=r;const out:any={...rest};
 if(Array.isArray(attachments)&&attachments.length)out.media=(await Promise.all(attachments.map((x:any)=>chatMediaView(x,r.created_at)))).filter(Boolean);
 if(reply_to&&typeof reply_to==='object')out.reply={seq:Number(reply_to.seq)||null,side:reply_to.side,preview:String(reply_to.preview||'')};
 return out;}));}
async function cldAdmin(path:string,method='GET'){return await fetch('https://api.cloudinary.com/v1_1/'+encodeURIComponent(CLD.cloud)+path,{method,headers:{Authorization:'Basic '+btoa(CLD.key+':'+CLD.secret)},signal:AbortSignal.timeout(10000)});}
// 額度：每 10 分鐘最多問一次 Cloudinary 官方用量；95% 以上暫停新上傳（既有附件照常顯示）。
// 到期清理：每小時最多一次，刪掉超過 60 天的附件（每次最多 100 個）。
async function chatMediaHousekeeping(){
 const [st]=await api('/rest/v1/papa_media_state?id=eq.1&select=used_percent,checked_at,swept_at');const now=Date.now();let used=st?.used_percent==null?null:Number(st.used_percent);
 if(!st?.checked_at||now-Date.parse(st.checked_at)>600000){try{const r=await cldAdmin('/usage');if(r.ok){const u=await r.json();used=Number(u?.credits?.used_percent)||0;await api('/rest/v1/papa_media_state?id=eq.1',{used_percent:used,checked_at:new Date().toISOString()},'PATCH');}}catch{}}
 if(!st?.swept_at||now-Date.parse(st.swept_at)>3600000){
  try{await api('/rest/v1/papa_media_state?id=eq.1',{swept_at:new Date().toISOString()},'PATCH');
   const due=await api('/rest/v1/papa_media?select=id,public_id,resource_type&deleted_at=is.null&expires_at=lt.'+encodeURIComponent(new Date().toISOString())+'&limit=100');
   for(const rt of ['image','video']){const ids=due.filter((m:any)=>m.resource_type===rt);if(!ids.length)continue;
    const r=await cldAdmin('/resources/'+rt+'/authenticated?'+ids.map((m:any)=>'public_ids[]='+encodeURIComponent(m.public_id)).join('&'),'DELETE');
    if(r.ok)await api('/rest/v1/papa_media?id=in.('+ids.map((m:any)=>m.id).join(',')+')',{deleted_at:new Date().toISOString()},'PATCH');}
  }catch{}}
 return used;
}
async function chatMediaCheck(list:any,room:string,player:string){
 if(list==null)return null;
 if(!Array.isArray(list)||list.length<1||list.length>4)throw Error('一次最多 4 張圖片，或 1 支影片');
 const out=[];
 for(const m of list){
  const pid=String(m?.public_id||''),ver=String(m?.version||''),rt=m?.resource_type,fmt=String(m?.format||'').toLowerCase();
  const hit=/^papa\/chat\/([a-f0-9]{16})-([a-f0-9]{24})$/.exec(pid);
  if(!hit||!/^\d{1,15}$/.test(ver)||!['image','video'].includes(rt)||!/^[a-z0-9]{2,5}$/.test(fmt))throw Error('附件格式不正確，請重新選擇');
  if(hit[2]!==await cldScopeTag(room,player,hit[1]))throw Error('附件不屬於這個對話');
  if(m.signature!==cldHex(await cldSha1('public_id='+pid+'&version='+ver+CLD.secret)))throw Error('附件上傳未完成，請重新選擇');
  const num=(v:any,max:number)=>{const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=max?n:null;};
  out.push({public_id:pid,version:ver,resource_type:rt,format:fmt,bytes:num(m.bytes,MEDIA_LIMITS.video),width:num(m.width,20000),height:num(m.height,20000),duration:num(m.duration,3600)});
 }
 return out;
}
async function chatOperation(b:any,who:any,s:any){
 const room=scopeState(s,b.streamer||'papa').currentStreamer,space=room.spaceId||who?.spaceId||'space-001';
 if(who?.spaceId&&who.spaceId!==space)throw Error('無法查看此私訊');
 // Native profile IDs are exact RPC parameters, never query fragments. The
 // established policy still supplies room/role rules and manager identities.
 const native=space!=='space-001',a=chatAccess(native&&who?.role==='player'?{...who,playerId:'__native__'}:who,room,native?undefined:b.playerId);
 if(native){
  const player=a.manager?b.playerId:who.playerId;
  if(!a.manager&&b.playerId!=null&&b.playerId!==who.playerId)throw Error('無法查看此私訊');
  if(player!=null&&(typeof player!=='string'||[...player].length<1||[...player].length>200))throw Error('玩家格式不正確');
  a.player=player||null;if(!a.manager)a.sender=who.playerId;
 }
 const actorContext={role:who?.role,account_id:who?.accountId||null,space_id:space,
  player_id:who?.playerId||null,actor_streamer_id:who?.streamer_id||null,streamer_id:room.id};
 if(b.op==='chatInbox'){
  const owner_player=a.manager?null:a.player;
  // 12.24-DM.3 同時查總共幾位玩家，畫面才能跳頁、限制頁碼（查不到就照舊只有上一頁／下一頁）。
  const [rows,count]=await Promise.all([api('/rest/v1/rpc/papa_chat_inbox',{room:room.id,owner_player,reader_key:a.reader,page_number:Math.max(0,Math.min(100000,Math.floor(Number(b.page)||0)))}),api('/rest/v1/rpc/papa_chat_inbox_total',{room:room.id,owner_player}).catch(()=>null)]);
  const visible=rows.slice(0,50),players=await chatPlayers([...visible.map((r:any)=>r.player_id),...(a.player?[a.player]:[])],space);
  if(a.player&&!players.has(a.player))throw Error('找不到玩家');
  const total=Number.isSafeInteger(Number(count))&&Number(count)>=0?Number(count):null;
  return {rows:visible.map((r:any)=>({...r,player_name:players.get(r.player_id)?.name||'玩家'})),hasMore:rows.length>50,...(total===null?{}:{total,pages:Math.max(1,Math.ceil(total/50))})};
 }
 const player=a.player?(await chatPlayers([a.player],space)).get(a.player):null;
 if(a.player&&!player)throw Error('找不到玩家');
 if(!player)throw Error('請選擇玩家');
 const filter='streamer_id=eq.'+encodeURIComponent(room.id)+'&player_id=eq.'+encodeURIComponent(a.player);
 if(b.op==='chatMessages'){
  const before=chatCursor(b.before),after=b.after===0?0:chatCursor(b.after);
  if(before!==null&&after!==null)throw Error('請選擇單一訊息讀取方向');
  const blockInfo=before===null&&after===null?(await api('/rest/v1/rpc/papa_chat_block_get',{room:room.id,player:a.player,my_side:a.side}))?.mode??null:undefined;
  if(native){
   const page=await api('/rest/v1/rpc/papa_chat_page_in_space',{room:room.id,player:a.player,before_seq:before,after_seq:after,allowed_space:space,actor_context:actorContext});
   const recipientRead=Math.max(0,...page.receipts.filter((r:any)=>a.manager?r.reader==='player':r.reader!=='player').map((r:any)=>Number(r.last_seq)));
   const visible=page.rows.slice(0,50);
   const pins=b.withPins?await api('/rest/v1/rpc/papa_chat_pins_get',{room:room.id,player:a.player}):undefined;
   return {rows:await chatDecorate(after!==null?visible:visible.reverse()),hasMore:page.rows.length>50,recipientRead,playerName:player.name,streamerName:room.display_name,blockMode:blockInfo,pins};
  }
  const incremental=after!==null,rows=await api('/rest/v1/papa_chat_messages?'+filter+(incremental?'&seq=gt.'+after:before?'&seq=lt.'+before:'')+'&select=id,seq,sender_side,body,created_at,attachments,reply_to&order=seq.'+(incremental?'asc':'desc')+'&limit=51');
  const receipts=await api('/rest/v1/papa_chat_reads?'+filter+'&select=reader,last_seq');
  const recipientRead=Math.max(0,...receipts.filter((r:any)=>a.manager?r.reader==='player':r.reader!=='player').map((r:any)=>Number(r.last_seq)));
  const visible=rows.slice(0,50);
  const pins=b.withPins?await api('/rest/v1/rpc/papa_chat_pins_get',{room:room.id,player:a.player}):undefined;
  return {rows:await chatDecorate(incremental?visible:visible.reverse()),hasMore:rows.length>50,recipientRead,playerName:player.name,streamerName:room.display_name,blockMode:blockInfo,pins};
 }
 if(b.op==='chatBlockGet')return await api('/rest/v1/rpc/papa_chat_block_get',{room:room.id,player:a.player,my_side:a.side});
 if(b.op==='chatBlockSet'){if(!['none','mute','block'].includes(b.mode))throw Error('設定不正確');return await api('/rest/v1/rpc/papa_chat_block_set',{room:room.id,player:a.player,blocker_side:a.side,new_mode:b.mode});}
 if(b.op==='chatRead'){await api('/rest/v1/rpc/papa_chat_read_in_space',{room:room.id,player:a.player,reader_key:a.reader,through_seq:chatCursor(b.through),allowed_space:space,actor_context:actorContext});return {ok:true};}
 if(b.op==='chatSend'){
  const m=cleanChatMessage(b.body,b.clientId);
  const media=await chatMediaCheck(b.attachments,room.id,a.player);
  const replySeq=b.replySeq==null?null:chatCursor(b.replySeq);
  const base={room:room.id,player:a.player,side:a.side,sender:a.sender,content:m.body,request_id:m.clientId,room_name:room.display_name,player_name:player.name,allowed_space:space,actor_context:actorContext};
  const row=media||replySeq?await api('/rest/v1/rpc/papa_chat_send_rich_in_space',{...base,p_attachments:media,p_reply_seq:replySeq}):await api('/rest/v1/rpc/papa_chat_send_in_space',base);
  schedulePush(room.id,[a.manager?a.player:'__admin__']);return {id:row.id,seq:row.seq};
 }
 if(b.op==='chatPin'){
  return {pins:await api('/rest/v1/rpc/papa_chat_pin_set',{room:room.id,player:a.player,target_seq:chatCursor(b.seq),by_side:a.side,pinned:b.pinned===true})};
 }
 if(b.op==='chatMediaSign'){
  if(!CLD.cloud||!CLD.key||!CLD.secret)throw Error('附件功能尚未開通');
  if(!['image','video'].includes(b.kind))throw Error('只能傳圖片或影片');
  const blocked=(await api('/rest/v1/rpc/papa_chat_block_get',{room:room.id,player:a.player,my_side:a.side}));
  if(blocked?.mode==='block')throw Error('此對話已封鎖，無法傳送');
  const used=await chatMediaHousekeeping();
  if(used!=null&&used>=95)throw Error('本月附件額度快用完了，暫時無法傳圖片或影片（文字與貼圖照常可用）');
  const count=Math.max(1,Math.min(4,Math.floor(Number(b.count)||1)));if(b.kind==='video'&&count!==1)throw Error('一次只能傳 1 支影片');
  const timestamp=String(Math.floor(Date.now()/1000)),items=[];
  for(let i=0;i<count;i++){
   const nonce=cldHex(crypto.getRandomValues(new Uint8Array(8))),public_id='papa/chat/'+nonce+'-'+await cldScopeTag(room.id,a.player,nonce);
   const params:Record<string,string>=b.kind==='image'?{allowed_formats:'jpg,jpeg,png,webp,gif,heic,heif',public_id,timestamp,transformation:'c_limit,w_2048,h_2048',type:'authenticated'}:{allowed_formats:'mp4,mov,webm,m4v,3gp',public_id,timestamp,type:'authenticated'};
   items.push({fields:{...params,api_key:CLD.key,signature:await cldSignParams(params)}});
  }
  return {uploadUrl:'https://api.cloudinary.com/v1_1/'+encodeURIComponent(CLD.cloud)+'/'+b.kind+'/upload',maxBytes:MEDIA_LIMITS[b.kind as 'image'|'video'],maxSeconds:60,items};
 }
 throw Error('未知私訊操作');
}
