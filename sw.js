// Push only: no cached API responses, login tokens, or offline business mutations.
// This classic worker cannot import ESM. Keep its transport validation in parity
// with notification-target.js; tests exercise both with the same target vectors.
// 12.28-HOST.25 主持通知（type=host）以前被這裡當成不認得的類型丟掉，推播從來沒跳過；加進認得的類型
const noticeTargetTypes=new Set(['live','saved','cancel','ready','call','accepted','completed','credit','status','failed','message','comment','announcement','achievement','wish','system','delivery','feature','host']);
const noticeSecretFields=new Set(['token','access_token','refresh_token','password','apikey','api_key','authorization','auth','sessiontoken','credential']);
const noticeInvalidCharacters=/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;
function noticeTargetString(value,max,nullable=false){if(value==null)return nullable?null:undefined;return typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!noticeInvalidCharacters.test(value)?value:undefined;}
function noticeTarget(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1)return null;
 const target={version:1,spaceId:noticeTargetString(value.spaceId,128,true),streamerId:noticeTargetString(value.streamerId,128),streamerSlug:noticeTargetString(value.streamerSlug,128),section:value.section,entityType:noticeTargetString(value.entityType,32),entityId:noticeTargetString(value.entityId,256,true),notificationId:noticeTargetString(value.notificationId,128,true)};
 return Object.values(target).includes(undefined)||!['admin','center'].includes(target.section)||!noticeTargetTypes.has(target.entityType)?null:target;
}
function noticeTargetPath(target){
 const pairs=[['streamer',target.streamerSlug],['streamerId',target.streamerId],['spaceId',target.spaceId],['entityType',target.entityType],['entityId',target.entityId],['notificationId',target.notificationId]];
 return './?'+pairs.filter(([,value])=>value!==null).map(([key,value])=>key+'='+encodeURIComponent(value)).join('&')+'#'+target.section;
}
function boundedNoticeUrl(input){
 try{
  if(typeof input!=='string'||input.length>4096||noticeInvalidCharacters.test(input)||input.includes('\\'))return null;
  const base=new URL(self.registration.scope),url=new URL(input,base),directory=base.pathname.endsWith('/')?base.pathname:base.pathname+'/';
  if(!['https:','http:'].includes(base.protocol)||url.origin!==base.origin||url.username||url.password||!url.pathname.startsWith(directory)||/%(?:2f|5c)/i.test(url.pathname))return null;
  if([...url.searchParams.keys()].some(key=>noticeSecretFields.has(key.toLowerCase())))return null;
  if(url.hash&&!['#admin','#center','#home'].includes(url.hash))return null;
  return url.href;
 }catch{return null;}
}
// 12.28-HOST.21 只響一次：「主持」類通知（勾了主持才有；🎙️ 有人點歌／取消、⏰⏳🕐 系統提醒）可能跟主持看板的推播同時到。
// 跟 /sm/host/sw.js 共用「這件事響過了沒」和通知標籤，並先問開著的畫面誰已經響了。PA Party 其他通知完全不變。
const HOST_TTL={song:45e3,other:45e3,popup:150e3,say:600e3};
const HOST_IOS=/iphone|ipad|ipod|macintosh/i.test(self.navigator?.userAgent||'')&&/safari/i.test(self.navigator?.userAgent||'')&&!/chrome|crios|edg|firefox/i.test(self.navigator?.userAgent||'');
function hostNotice(data,entity){
 const say=/^host:say:(.{1,40})$/.exec(entity||'');if(say)return{kind:'say',name:say[1],key:'say:'+say[1]};/* 1.1-PRE.10 歌手傳話給主持：每一句自己算一件事 */
 const b=String(data.body||'').replace(/^趴趴踢｜/,'').replace(/^【[^】]*】\s*/,'');if(!/^(🎙️|🎙|⏰|⏳|🕐)/.test(b))return null;
 const kind=/^(⏰|⏳|🕐)/.test(b)?'popup':/取消|跨檔/.test(b)?'other':'song',name=String(data.title||'').replace(/^PA • PARTY · /,'').trim().slice(0,40);
 return{kind,name,key:kind==='popup'?'popup':kind+':'+name};
}
async function hostClaim(key,kind){const run=async()=>{try{const c=await caches.open('papa-host-ring'),u='/__papa-host-ring/'+encodeURIComponent(key),r=await c.match(u);if(r&&Date.now()-Number(await r.text())<(HOST_TTL[kind]||45e3))return false;await c.put(u,new Response(String(Date.now())));return true;}catch{return true;}};try{if(self.navigator?.locks)return await self.navigator.locks.request('papa-host-ring',run);}catch{}return run();}
async function hostAt(key){try{const r=await(await caches.open('papa-host-ring')).match('/__papa-host-ring/'+encodeURIComponent(key));return Number(await r.text())||Date.now();}catch{return Date.now();}}
const hostAsk=(c,msg)=>new Promise(res=>{try{const ch=new MessageChannel(),t=setTimeout(()=>res(null),1500);ch.port1.onmessage=e=>{clearTimeout(t);res(e.data||null);};c.postMessage(msg,[ch.port2]);}catch{res(null);}});
async function hostPush(data,url,hn){
 const list=await self.clients.matchAll({type:'window',includeUncontrolled:true}),msg={type:'papa-host-push',kind:hn.kind,key:hn.key,name:hn.name,id:data.id,title:String(data.title||''),body:String(data.body||'')};
 const isEmbed=c=>/[?&]embed=1/.test(c.url);for(const c of list)if(isEmbed(c)){try{c.postMessage(msg);}catch{}}
 const pages=list.filter(c=>!isEmbed(c)),acks=await Promise.all(pages.map(c=>hostAsk(c,msg))),played=acks.some(a=>a&&a.played);
 // 12.28-HOST.28 一定跳系統推播：電腦上最後點過的視窗一直算「看得到」，以前因此整則被吃掉。畫面響過了就改成靜音的推播（只響一次）
 const first=await hostClaim(hn.key,hn.kind),base='papa-host:'+hn.key,tag=base+'#'+await hostAt(hn.key);/* 標籤後面是「這件事第一次響的時間」，跟看板的推播一樣，兩份都到這台也只留一則 */
 // 12.28-HOST.29 同一個標籤的舊通知還留在通知中心時，新的會「悄悄換掉」不跳出來（以前同一位主播第二次點歌就看不到）。
 //   另一邊（看板推播）剛跳過這件事 → 不再跳；舊的（超過這件事的時間）先關掉，新的才會真的跳出來
 // 1.1-HOST.33 Mac：關掉舊的馬上用「同一個標籤」跳新的，關掉的動作會慢一步把新的也關掉（Mac 上整則不見）。
 //   改成每一則用新的標籤（後面加時間），舊的照樣關；只有 45 秒內同一件事才沿用舊標籤、靜音換內容（不關就不會撞）
 const old=(await self.registration.getNotifications().catch(()=>[])).filter(n=>n.tag===base||String(n.tag||'').startsWith(base+'#'));
 // 12.28-HOST.30 45 秒內同一位主播又有一則（或另一邊剛跳過同一件事）：不再跳第二次，但把內容換成最新的（靜音）
 const fresh=old.some(n=>n.tag===tag);
 if(!fresh)for(const n of old)n.close();
 const quiet=fresh||data.silent===true||!HOST_IOS&&(played||!first);
 await self.registration.showNotification(typeof data.title==='string'?data.title.slice(0,160):'PA Party',{body:data.body,tag,data:{url,medalBody:''},icon:'./assets/app-icon-192.png',badge:'./assets/app-icon-192.png',...(quiet?{silent:true}:{})});
}
self.addEventListener('install',()=>self.skipWaiting());
// 12.28-UPD.2 怕怕：更新要強制換新版。新的推播程式裝好時，放在背景的 PA Party 畫面直接換成新版（開在畫面上的由畫面自己等沒在打字時換）
self.addEventListener('activate',event=>event.waitUntil((async()=>{await self.clients.claim();try{for(const c of await self.clients.matchAll({type:'window'}))if(c.visibilityState==='hidden'&&!/[?&]embed=1/.test(c.url)&&c.url.startsWith(self.registration.scope)&&!c.url.includes('/sm/host'))c.navigate(c.url).catch(()=>{});}catch{}})()));
self.addEventListener('push',event=>{event.waitUntil((async()=>{
 let data;try{data=event.data?.json();}catch{return;}
 if(typeof data?.id!=='string'||!data.id||data.id.length>128||typeof data.body!=='string'||!data.body||data.body.length>4096)return;
 if(data.expiresAt!=null&&(!Number.isFinite(data.expiresAt)||Date.now()>=data.expiresAt))return;
 // Existing Edge payloads already send a canonical link. Prefer it so old
 // abbreviated Web URLs gain entity identity without a backend deployment.
 const target=data.link==null?null:noticeTarget(data.link);if(data.link!=null&&!target)return;
 const url=boundedNoticeUrl(target?noticeTargetPath(target):data.url||'./');if(!url)return;
 const existing=await self.registration.getNotifications({tag:data.id});if(existing.length)return;
 const entity=String(target?.entityId||''),hn=/[?&]openAnn=/.test(url)?null:hostNotice(data,entity);/* 公告就算用 ⏰ 開頭也不是主持提醒 */if(hn){await hostPush(data,url,hn);return;}
 // 1.1-PRE.10 主持傳話給歌手：PA Party 開在畫面上就由它響（等它一下），它響過了推播就不出聲；同一句只留一則
 if(/^pre:say:/.test(entity)){const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});if(list.some(c=>c.visibilityState==='visible'&&!/\/host\//i.test(c.url)))await new Promise(r=>setTimeout(r,1500));
  const first=await hostClaim(entity,'say');await self.registration.showNotification(typeof data.title==='string'?data.title.slice(0,160):'PA Party',{body:data.body,tag:'papa-say:'+entity,data:{url,medalBody:''},icon:'./assets/app-icon-192.png',badge:'./assets/app-icon-192.png',...((data.silent===true||!first&&!HOST_IOS)?{silent:true}:{})});return;}
 const cancelled=target?.entityType==='cancel'||new URL(url).searchParams.get('entityType')==='cancel';
 await self.registration.showNotification(typeof data.title==='string'?data.title.slice(0,160):'PA Party',{body:data.body,tag:data.id,data:{url,medalBody:target?.entityType==='achievement'||new URL(url).searchParams.get('entityType')==='achievement'?data.body.slice(0,200):''},icon:'./assets/app-icon-192.png',badge:'./assets/app-icon-192.png',...(cancelled||data.silent===true?{silent:true}:{})});
})());});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{
 const url=boundedNoticeUrl(event.notification.data?.url||'./');if(!url)return;const mb=event.notification.data?.medalBody;let openUrl=url;if(mb){const u=new URL(url);u.searchParams.set('medalBody',mb);openUrl=u.href;}if(mb){try{const q=new URL(url).searchParams,c=await caches.open('pa-medal');await c.put('/__pending-medal',new Response(JSON.stringify({id:q.get('notificationId')||String(Date.now()),body:mb,entity_id:q.get('entityId')||'',at:Date.now()})));}catch{}}
 const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true}),tab=clients.find(client=>client.url===url);
 if(tab){await tab.focus();return;}await self.clients.openWindow(openUrl);
})());});
