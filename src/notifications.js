import {createNoticeDelta} from './notification-delta.js?v=1.3-ONCE.1';
import {createNoticeLight} from './notice-light.js?v=1.3-ONCE.1';
import {createNotificationDevicePreferences} from './notification-device-preferences.js?v=10.25-NOTICE.1';
import {messageCenterHtml,messageCenterSettingsHtml} from './message-center-view.js?v=1.01-EASY.1';
import {createMessageCenter,MESSAGE_CATEGORIES} from './message-center.js?v=1.01-EASY.1';
import {canReplaceSound,isSuper} from './access-policy.js?v=12.26-GOLD.1';
import {showMedalCelebration} from './medal-celebrate.js?v=11.30-UI.1';
import {communicationIdentity} from './communication-context.js?v=10.19-WEB.1';
import {NOTICE_TYPES,cleanNoticePrefs,noticeChannels,deriveNotices,messageSender} from './notification-rules.js?v=12.06-NOTIFY.1';
import {createWebNotificationHealth} from './web-notification-health.js?v=10.19-WEB.1';
import {claimRing} from './host-alerts.js?v=1.1-PRE.10';
export function createNotifications({api,context,toast,onUpdate,onNavigate,onOpenCategory,apiUrl,apiKey,messageCenterV2=false,companion=()=>null,companionApi=null}){
 let deviceStorage;try{deviceStorage=globalThis.localStorage;}catch{}
 const devicePrefs=createNotificationDevicePreferences(deviceStorage);
 const delta=createNoticeDelta(),noticeLight=createNoticeLight();let deltaBacklog=false;
 let automaticActivationKey='',pushSettingDirty=false,companionBound='',companionBinding='';let bindingFailures=0,bindingRetryAt=0;
 const bindingFailed=()=>{bindingFailures++;bindingRetryAt=Date.now()+Math.min(300000,5000*2**Math.min(bindingFailures-1,6));};
 const bindingRecovered=()=>{bindingFailures=0;bindingRetryAt=0;};
 const permission=()=>globalThis.Notification?.permission||'unsupported';
 const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let preferenceWriteRevision=0;
 let key='',contextKey='',rows=[],prefs=cleanNoticePrefs(),rawPushChoice,counts={},page=0,more=false,topic='',socket,heartbeat,reconnect,lastRealtimeAt=0,loading=false,refreshPending=false,view='',generation=0,dialogRevision=0,seen=new Set(),primed=false,mutedAudio,playerSoundVersion='',boundDevice='',bindingDevice='',pushActivation=null,pushDeactivation=null,pushPermissionPending=null,pushActionRevision=0,pushWriteTail=Promise.resolve();
 {const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./notify-settings.css?v=12.06-NOTIFY.1',import.meta.url).href;document.head?.append(css);}const dialog=document.createElement('dialog');dialog.id='notification-dialog';dialog.className='notice-dialog';document.body.append(dialog);
 const health=createWebNotificationHealth({registrationUrl:new URL('../',import.meta.url),onChange:renderHealth});
 // 1.2-SND.1 音效檔：換檔案時把 SOUND_V 加一，大家的裝置才會馬上拿新的；沒換就用裝置裡存的。
 //   notification.m4a＝PA Party 原本的音效（女生人聲：點歌、呼叫、勳章…）；notice-dm.m4a＝私訊專用的人聲（怕怕要比較小聲，約小 4 dB）。主持的音效在 host-alerts.js，不在這裡。
 const SOUND_V='1.2-SND.1',soundFile=name=>new URL('../assets/'+name+'?v='+SOUND_V,import.meta.url).href,NOTICE_SOUND=soundFile('notification.m4a');
 const sound=new Audio(NOTICE_SOUND);sound.preload='none';const dmSound=new Audio(soundFile('notice-dm.m4a'));dmSound.preload='none';let unlocked=false;
 // 哪幾種通知響私訊的人聲（含群發私訊）。要多加別種，例如留言 'comment'、主播呼叫 'call'，寫進這裡就好。主持和主播互傳（host:、pre:）不是私訊。
 const DM_VOICE=new Set(['message']),isDm=n=>DM_VOICE.has(n?.type)&&!/^(host|pre):/.test(String(n.entity_id||''));
 const storageKey=k=>'pa-notice-'+key+'-'+k;
 const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(storageKey(k)))??fallback;}catch{return fallback;}};
 const write=(k,v)=>{try{localStorage.setItem(storageKey(k),JSON.stringify(v));}catch{throw Error('裝置儲存空間不足，請使用較小音效');}};
 const pushDisableKey=c=>'push-disabled:'+String(c.deviceSessionId||'legacy');
 const pushDisabled=c=>read(pushDisableKey(c),false)===true;
 function setPushDisabled(c,disabled){try{localStorage.setItem(storageKey(pushDisableKey(c)),JSON.stringify(disabled));}catch{throw Error('無法保存這台裝置的推播選擇，請確認瀏覽器儲存空間後重試');}}
 function stop(){clearInterval(heartbeat);clearTimeout(reconnect);if(socket){socket.onclose=null;socket.close();socket=null;}topic='';lastRealtimeAt=0;}
 const contextStamp=c=>JSON.stringify([c.spaceId||'space-001',c.streamer||'',c.recipient||'',c.role||'',c.deviceSessionId||'',Boolean(c.demo),...(messageCenterV2?[c.accountId,c.selectedStreamer,c.streamerId]:[])]);
 const centerEnabled=()=>messageCenterV2&&!context().demo;
 const centerContext=()=>({...context(),streamer:context().selectedStreamer||context().streamer,streamerName:context().selectedStreamerName||context().streamerName});
 // Players see every streamer's notices in one list (each row names its streamer) and
 // can narrow it to the streamer whose page they are on. Managers keep their default.
 const centerSpace=c=>isSuper(c)||c?.role==='player';
 const center=createMessageCenter({api,context:centerContext,canUseSpace:centerSpace,defaultScope:c=>c?.role==='player'?'space':'room',identity:()=>{const c=centerContext();return JSON.stringify([c.accountId||c.deviceSessionId,c.role,c.recipient,c.spaceId||'space-001',c.streamer,c.streamerId,c.demo]);},onChange:()=>{updateButton();if(view==='inbox'&&dialog.open&&centerEnabled())renderCenterInbox();for(const fn of hubListeners)try{fn();}catch{}}});
 function identity(){const c=context(),next=c.recipient?communicationIdentity(c,`${c.demo?'demo:':''}${c.streamer}:${c.recipient}`):'',stamp=contextStamp(c);if(key===next&&contextKey===stamp)return c;key=next;contextKey=stamp;generation++;automaticActivationKey='';boundDevice='';bindingDevice='';bindingRecovered();pushSettingDirty=false;delta.reset();deltaBacklog=false;dialogRevision++;stop();rows=[];counts={};page=0;seen=new Set();primed=false;view='';dialog.close();prefs=cleanNoticePrefs();health.reset();sound.pause();dmSound.pause();playerSoundVersion='';sound.src=(key&&canReplaceSound(c)?read('sound',null):null)||NOTICE_SOUND;return c;}
 function operationSnapshot(settings=false){const c=identity(),g=generation,stamp=contextStamp(c),revision=dialogRevision;const valid=()=>g===generation&&contextStamp(context())===stamp&&(!settings||(view==='settings'&&dialog.open&&dialogRevision===revision));return {c,g,valid,assert(){if(!valid())throw Object.assign(Error('登入或主播已變更，請重新操作'),{staleNotice:true});}};}
 function pushOperation(settings){const base=operationSnapshot(settings),revision=++pushActionRevision,valid=()=>base.valid()&&revision===pushActionRevision;return {...base,valid,assert(){if(!valid())throw Object.assign(Error('裝置推播操作已變更，請重新操作'),{staleNotice:true});}};}
 function writePush(body,valid){
  // Serialize route writes on this page: an older account's in-flight bind
  // must finish before a later disable/replacement-account bind takes effect.
  const run=pushWriteTail.catch(()=>{}).then(()=>{if(!valid())throw Object.assign(Error('裝置推播操作已變更'),{staleNotice:true});return api(body);});pushWriteTail=run;return run;
 }
 function pushPermission(){
  if(Notification.permission==='granted')return Promise.resolve('granted');
  if(pushPermissionPending)return pushPermissionPending;
  // The first request remains synchronous inside an explicit click. A newly
  // opened form may reuse the same origin permission prompt, not its old bind.
  const requested=Notification.requestPermission(),result=Promise.resolve(requested).finally(()=>{if(pushPermissionPending===result)pushPermissionPending=null;});pushPermissionPending=result;return result;
 }
 // 開頁時第一次計數常在主播資料載入前送出，範圍檢查不符而被丟棄；之後要等推播才會再算，鈴鐺與泡泡就一直空白。
 // 計數尚未就緒時，在鈴鐺重繪時補算一次（最多每 5 秒一次、就緒後不再送），不是常態輪詢。
 let countsRetryAt=0;function ensureCounts(){if(!centerEnabled()||!key)return;if(center.snapshot().countsReady)return;const now=Date.now();if(now<countsRetryAt)return;countsRetryAt=now+5000;Promise.resolve().then(()=>center.refreshCounts()).catch(()=>{});}
 function button(compact=false){identity();ensureCounts();const setup=devicePrefs.needsSetup(permission())?'<span class="notice-first-setup" role="status"><button type="button" data-notice="initialSetup">開啟音效與通知</button><button type="button" data-notice="skipSetup">稍後</button></span>':'';const legacyTotal=Object.entries(counts).reduce((n,[t,c])=>n+(noticeChannels(prefs,t).badge?c:0),0);const total=centerEnabled()?(center.snapshot().countsReady?Object.values(center.snapshot().badges).reduce((n,v)=>n+v,0):0):legacyTotal;return (key?`<button type="button" data-notice="open"${compact?` class="notice-bell" aria-label="訊息中心${total?'，'+total+' 則未讀':''}" title="訊息中心"`:''}>${compact?'<span aria-hidden="true">🔔</span>':'🔔 '+(centerEnabled()?'訊息中心':'訊息')}${total?` <span class="notice-count">${total>99?'99+':total}</span>`:''}</button>`: '')+setup;}
 function systemUnread(){identity();return centerEnabled()?(center.snapshot().countsReady?Object.entries(center.snapshot().badges).reduce((n,[k,x])=>n+(['message','board'].includes(k)?0:Number(x)||0),0):0):Object.entries(counts).reduce((n,[type,count])=>n+(!['message','comment','announcement'].includes(type)&&noticeChannels(prefs,type).badge?count:0),0);}
 function audioButton(){return '';}
 function updateButton(){for(const el of document.querySelectorAll('header [data-notice="open"]')){const wrapper=document.createElement('div');wrapper.innerHTML=button(el.classList?.contains('notice-bell')===true);el.replaceWith(wrapper.firstElementChild);}if(unlocked)document.querySelectorAll('header [data-notice=enableAudio]').forEach(el=>el.remove());}
 function connect(ch){if(ch===topic&&socket)return;stop();topic=ch;const myGeneration=generation;const start=()=>{if(myGeneration!==generation)return;socket=new WebSocket(apiUrl.replace(/^https:/,'wss:').replace(/\/functions\/v1\/.*$/,'/realtime/v1/websocket')+'?apikey='+encodeURIComponent(apiKey)+'&vsn=1.0.0');let ref=1;const send=(event,payload,channel='realtime:papa-notice:'+ch)=>socket?.readyState===1&&socket.send(JSON.stringify({topic:channel,event,payload,ref:String(ref++),join_ref:'1'}));socket.onopen=()=>{lastRealtimeAt=Date.now();send('phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},private:false}});heartbeat=setInterval(()=>send('heartbeat',{},'phoenix'),25000);refresh();globalThis.__papaPre?.();};socket.onmessage=e=>{lastRealtimeAt=Date.now();try{const m=JSON.parse(e.data);if(m.event==='broadcast'){if(m.payload?.event==='pre')globalThis.__papaPre?.();else refresh();}/* 1.1-PRE 主持先記有變：只重看先記的，不重抓通知 */}catch{}};socket.onclose=()=>{lastRealtimeAt=0;clearInterval(heartbeat);reconnect=setTimeout(start,10000);};};start();}
 async function play(force=false,dm=false){if(!unlocked&&!force||!devicePrefs.soundEnabled())return false;if(dm){try{dmSound.currentTime=0;await dmSound.play();return true;}catch(e){if(e?.name==='AbortError')return false;/* 人聲放不出來（檔案沒抓到）：改響原本的，不會沒聲音 */}}try{sound.currentTime=0;await sound.play();return true;}catch{unlocked=false;return false;}}
 // iPhone 每個音效都要在手指點的那一下各自先開過，所以兩個一起開。
 async function unlock(){if(!devicePrefs.soundEnabled())return;const warm=async a=>{try{a.muted=true;await a.play();a.pause();a.currentTime=0;return true;}catch{return false;}finally{a.muted=false;}};const main=warm(sound),dm=warm(dmSound);if(await main)unlocked=true;await dm;}
 const restoreAudio=()=>{if(!unlocked&&devicePrefs.soundEnabled())void unlock();};
 document.addEventListener('pointerdown',restoreAudio,{passive:true});
 document.addEventListener('keydown',e=>{if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)restoreAudio();},{passive:true});
 const medalTrace=[];let medalSent=false;function medalLog(x){if(medalTrace.length<12)medalTrace.push(x+'@'+Math.round(performance.now()/100)/10);}
 medalLog('init'+(/entityType=achievement/.test(globalThis.location?.search||'')?'A':'')+(document.hidden?'H':''));
 function medalSend(){if(medalSent||!medalTrace.some(x=>/initA|hit|show/.test(x)))return;medalSent=true;api({op:'pushDiagnostic',diagnostic:{error:medalTrace.join(' ').slice(0,80),app:'MEDAL-ACH10'}}).catch(()=>{});}setTimeout(medalSend,5000);document.addEventListener('visibilitychange',()=>{if(document.hidden)medalSend();});
 async function pendingMedal(){try{if(!globalThis.caches)return;const c=await caches.open('pa-medal'),r=await c.match('/__pending-medal');medalLog(r?'hit':'miss');if(!r)return;const d=await r.json();setTimeout(()=>c.delete('/__pending-medal').catch(()=>{}),2000);if(d&&Date.now()-d.at<180000&&d.body)celebrateMedals([{id:d.id,body:d.body,entity_id:d.entity_id,created_at:new Date(d.at).toISOString()}]);}catch{}}
 pendingMedal();document.addEventListener('visibilitychange',()=>{if(!document.hidden)pendingMedal();});window.addEventListener('focus',()=>pendingMedal());
 let medalList=[],medalPopupOn=false;function celebrateNow(){if(typeof document==='undefined'||document.hidden||!medalPopupOn)return;const fresh=medalList.filter(n=>Date.now()-Date.parse(n.created_at)<864e5);if(fresh.length)celebrateMedals(fresh);}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)celebrateNow();});window.addEventListener('focus',celebrateNow);window.addEventListener('pageshow',celebrateNow);
 const medalShown=new Set();function celebrateMedals(list){list=list.filter(n=>n?.id&&!medalShown.has(n.id));list.forEach(n=>medalShown.add(n.id));let ids=[];const key='pa-medal-celebrated';try{ids=JSON.parse(localStorage.getItem(key)||'[]');}catch{}let changed=false;const todo=[];for(const n of list){if(!n?.id||ids.includes(n.id))continue;ids.push(n.id);changed=true;todo.push(n);}todo.sort((x,y)=>Date.parse(x.created_at)-Date.parse(y.created_at));if(todo.length)medalLog('show');for(const n of todo.slice(-3))showMedalCelebration(n);if(changed)setTimeout(()=>{try{let saved=[];try{saved=JSON.parse(localStorage.getItem(key)||'[]');}catch{}for(const n of todo)if(!saved.includes(n.id))saved.push(n.id);localStorage.setItem(key,JSON.stringify(saved.slice(-60)));}catch{}},2000);}
 try{const q=new URLSearchParams(location.search),mb=q.get('medalBody'),nid=q.get('notificationId');if(mb&&nid&&q.get('entityType')==='achievement'){celebrateMedals([{id:nid,body:mb,entity_id:q.get('entityId')||'',created_at:new Date().toISOString()}]);q.delete('medalBody');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);}}catch{}
 // 12.28-SNOW.9 雪人被砸掉的通知：這台收得到推播，就由推播出聲，畫面只跳字；同一件事只響一次。
 const snowByPush=n=>String(n.entity_id||'').startsWith('snow:')&&!!boundDevice&&nsPushOn();
 async function refresh(){const c=identity();if(!key)return;if(loading){refreshPending=true;return;}const g=generation,readRevision=preferenceWriteRevision;loading=true;try{const data=c.demo?read('data',{rows:[],preferences:{},unread:{}}):await noticeLight.inbox(api,key,{op:'notifications',page,soundVersion:playerSoundVersion});if(g!==generation||contextStamp(c)!==contextStamp(context())){identity();return;}const latestPage=page>0&&!c.demo?await noticeLight.inbox(api,key,{op:'notifications',page:0,soundVersion:data.playerSoundVersion??playerSoundVersion}):data;if(g!==generation||contextStamp(c)!==contextStamp(context())){identity();return;}const previous=primed;let recovered=[];if(!c.demo&&latestPage.deltaSupported&&previous&&(deltaBacklog||(latestPage.rows||[]).some(n=>!seen.has(n.id)))){const near=delta.take(latestPage.rows||[]),catchup=near?{rows:near,more:false}:await delta.read(api,()=>g===generation&&contextStamp(c)===contextStamp(context()));if(g!==generation||contextStamp(c)!==contextStamp(context())){identity();return;}recovered=catchup.rows;deltaBacklog=catchup.more;if(deltaBacklog)refreshPending=true;}if(!previous)delta.seed(latestPage.rows||[]);let fresh=[];const latest=c.demo?(data.rows||[]).slice(page*50,page*50+51):(data.rows||[]);if(readRevision===preferenceWriteRevision){prefs=cleanNoticePrefs(latestPage.preferences);rawPushChoice=latestPage.preferences?.pushEnabled;}const activationKey=key+':'+c.deviceSessionId;if(!c.demo&&!pushDisabled(c)&&readRevision===preferenceWriteRevision&&devicePrefs.canAutoEnable(permission(),latestPage.preferences)&&automaticActivationKey!==activationKey&&Date.now()>=bindingRetryAt){automaticActivationKey=activationKey;void pushOn(false).catch(()=>{if(g===generation){automaticActivationKey='';bindingFailed();}});}if(!canReplaceSound(c)){
  // The server may omit unchanged base64 audio. Keep the loaded sound until
  // its version changes; the old unversioned API still works during rollout.
  if(Object.hasOwn(latestPage,'playerSoundVersion')){
   const nextVersion=latestPage.playerSoundVersion||'';
   if(nextVersion!==playerSoundVersion){const samePageVersion=nextVersion===data.playerSoundVersion,source=(samePageVersion?(latestPage.playerSound??data.playerSound):latestPage.playerSound)||NOTICE_SOUND;sound.src=source;playerSoundVersion=nextVersion;}
  }else{const source=latestPage.playerSound||NOTICE_SOUND;if(sound.src!==source)sound.src=source;}
 }counts=latestPage.unread||{};more=latest.length>50;rows=latest.slice(0,50);{const arrivals=[...new Map([...recovered,...(latestPage.rows||[]).slice(0,50)].map(n=>[n.id,n])).values()];fresh=arrivals.filter(n=>!seen.has(n.id)&&!n.read_at);for(const n of arrivals)seen.add(n.id);if(previous){const active=fresh.filter(n=>Date.now()-Date.parse(n.created_at)<120000);const who={recipient:c.recipient||''},calm=n=>n.type==='message'&&prefs.dmCalm&&rows.some(x=>x.id!==n.id&&x.type==='message'&&messageSender(x)===messageSender(n)&&Date.parse(x.created_at)<Date.parse(n.created_at)&&Date.parse(n.created_at)-Date.parse(x.created_at)<300000);const pop=active.find(n=>noticeChannels(prefs,n.type,who).popup);if(!document.hidden){/* 12.31-HUB.1 一顆阿碧：原本跳的提示改由阿碧探頭講；阿碧不在才照舊跳 */if(pop&&pop.type!=='achievement'&&!(typeof window.__abiSay==='function'&&window.__abiSay(pop)))toast(pop.body);}const audible=active.find(n=>n.entity_id!=='catalog-review'&&noticeChannels(prefs,n.type,who).sound&&!calm(n)&&!snowByPush(n));/* 12.28 怕怕：PA Party 原本的音效照舊，主持的另外響主持音效。HOST.21 只響一次：「主持」類通知改響主持音效（整台同一件事只響一次），不再響 PA Party 的 */const talk=audible&&/^(pre|host):say:/.test(String(audible.entity_id||''));/* 1.1-PRE.10 主持和主播互傳：放在後面、這台又沒有推播，也要自己響 */if(audible&&(!document.hidden||talk&&!(boundDevice&&nsPushOn()))){const ring=async()=>{if(read('lastSound',null)===audible.id)return;if(String(audible.entity_id||'').startsWith('pre:say:')){/* 每一句響一次：這台的推播響過了就不響；還沒點過畫面也先試著響 */const mine=active.filter(n=>String(n.entity_id||'').startsWith('pre:say:')).map(n=>n.entity_id);if(!(await claimRing(audible.entity_id,'say',true)))return;if(await play(true)){write('lastSound',audible.id);for(const id of new Set(mine))await claimRing(id,'say');}return;}if((audible.type==='host'||String(audible.entity_id||'').startsWith('host:'))&&typeof window.__papaHostRing==='function'){write('lastSound',audible.id);await window.__papaHostRing(audible);return;}if(await play(false,isDm(audible)))write('lastSound',audible.id);};if(navigator.locks)await navigator.locks.request(storageKey('audio-lock'),ring);else await ring();}}primed=true;}if(!c.demo){medalList=[...(latestPage.rows||[]).slice(0,50),...(latestPage.crossAchievements||[])].filter(n=>n.type==='achievement'&&!n.read_at);medalPopupOn=noticeChannels(prefs,'achievement').popup;medalLog('ref'+medalList.length+(medalPopupOn?'':'off'));celebrateNow();[1500,4000].forEach(ms=>setTimeout(celebrateNow,ms));}if(!c.demo&&data.topic)connect(data.topic);bindRememberedPush(c,g).catch(()=>{}).finally(()=>{const t=setTimeout(()=>void reportPushState(c,g),8000);t?.unref?.();const p=setTimeout(()=>pushPrompt(c,g),3000);p?.unref?.();});bindCompanionPush().catch(()=>{});if(centerEnabled())await center.refreshCounts();if(g!==generation||contextStamp(c)!==contextStamp(context()))return;updateButton();renderHealth();if(view==='inbox')showInbox(false);if(previous&&fresh.length)onUpdate?.(fresh);}finally{loading=false;if(refreshPending){refreshPending=false;queueMicrotask(()=>refresh().catch(()=>{}));}}}
 function shell(title,html){dialogRevision++;dialog.innerHTML=`<div class="dialog-head"><h2>${escape(title)}</h2><button type="button" data-notice="close" aria-label="關閉通知">✕</button></div><div class="dialog-body${view==='settings'||view==='centerSettings'?' notice-settings-body':centerEnabled()&&view==='inbox'?' notice-center-body':''}">${html}${view==='settings'||view==='centerSettings'||centerEnabled()&&view==='inbox'?'':'<p class="error" id="notice-error" role="status"></p>'}</div>`;if(!dialog.open)dialog.showModal();}
 function devicePushStatus(){const h=health.snapshot();if(pushDisabled(context())||devicePrefs.read().pushAllowed===false)return '使用者已在這台裝置停用';if(permission()!=='granted')return '尚未取得瀏覽器授權';if(!prefs.pushEnabled)return '帳號未允許推播（保留既有設定）';if(h.binding.inFlight||pushActivation)return '正在自動修復';if(h.error||h.binding.error)return '綁定失敗，將自動重試';if(boundDevice===key+':'+context().deviceSessionId&&h.worker==='ready'&&h.subscription==='present')return '已啟用並綁定成功';return '正在檢查／等待自動修復';}
 function healthHtml(){const h=health.snapshot(),labels={unknown:'尚未檢查',unsupported:'不支援',ready:'已找到',missing:'尚未建立',present:'已建立',error:'無法讀取'},permission={default:'尚未允許',granted:'已允許',denied:'已拒絕',unsupported:'不支援'},time=value=>value===null?'尚無紀錄':new Date(value).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'});return `<dl class="notice-health-summary"><div><dt>瀏覽器</dt><dd>${h.secure?'安全連線':'需要 HTTPS'} · ${h.notificationSupported&&h.pushSupported?'支援推播':'未提供推播功能'}</dd></div><div><dt>通知權限</dt><dd>${permission[h.permission]||'尚未檢查'}</dd></div><div><dt>此主播裝置推播</dt><dd>${escape(devicePushStatus())}</dd></div><div><dt>服務／訂閱</dt><dd>${labels[h.worker]}／${labels[h.subscription]}</dd></div><div><dt>最近綁定嘗試</dt><dd>${escape(time(h.binding.attemptAt))}${h.binding.inFlight?' · 處理中':''}</dd></div><div><dt>最近綁定成功</dt><dd>${escape(time(h.binding.successAt))}</dd></div></dl>${h.error||h.binding.error?`<p class="error">${escape(h.error||h.binding.error)}</p>`:''}<p class="subtle">${h.checking?'正在檢查本機狀態。':'僅顯示這次登入於本機觀察的結果；通知是否送達需另外測試。'}${h.permission==='denied'?' 權限已拒絕，請到瀏覽器設定允許通知後再啟用。':''}</p>`;}
 function renderHealth(){if(contextKey!==contextStamp(context())){identity();return;}if(view!=='settings')return;{const st=dialog.querySelector?.('[data-notice-status]');if(st)st.innerHTML=nsStatusHtml();const sw=dialog.querySelector?.('[data-ns-push]');if(sw){const on=nsPushOn();sw.classList.toggle('on',on);sw.setAttribute('aria-checked',String(on));}}const input=dialog.querySelector?.('[name="pushEnabled"]');if(input&&!pushSettingDirty)input.checked=prefs.pushEnabled;const target=dialog.querySelector?.('[data-notice-health]');if(target)target.innerHTML=healthHtml();const button=dialog.querySelector?.('[data-notice="health"]');if(button)button.disabled=health.snapshot().checking;}
 // 全部 first, then one button per streamer of this Space; each notice row names its streamer.
 function playerStreamerFilters(){const current=center.snapshot().filter?.slug||'',rooms=(context().spaceStreamers||[]).filter(r=>r&&r.slug&&r.id);return [{slug:'',label:'全部',active:!current},...rooms.map(r=>({slug:r.slug,label:r.name||'主播',active:current===r.slug}))];}
 function centerScopeLabel(){const c=centerContext(),snap=center.snapshot(),space=snap.scopeMode==='space';if(c.role==='player')return snap.filter?'只看 '+(snap.filter.name||'這位主播')+' 的通知':'全部主播的通知';return space?'目前空間 · 全部主播':'此主播 · '+(c.streamerName||'目前主播');}
 function renderCenterInbox(){view='inbox';shell('🔔 訊息中心',messageCenterHtml(center.snapshot(),{scopeLabel:centerScopeLabel(),canUseSpace:centerSpace(context()),streamerFilters:context().role==='player'?playerStreamerFilters():null,canNavigate:!!onNavigate,canOpenCategory:!!onOpenCategory}));}
 async function showCenterSettings(){
  center.cancelPending();view='centerSettings';shell('訊息顯示設定','<p role="status">讀取顯示設定中…</p><p class="error" id="notice-error"></p>');const attempt=operationSnapshot(),revision=dialogRevision;
  const active=()=>attempt.valid()&&view==='centerSettings'&&dialog.open&&dialogRevision===revision;try{const settings=await center.preferences();if(!active())return;shell('訊息顯示設定',messageCenterSettingsHtml(settings,NOTICE_TYPES,centerScopeLabel()));}catch(error){if(active())throw error;}
 }
 function showInbox(open=true){view='inbox';if(centerEnabled()){renderCenterInbox();return;}const visible=rows.filter(n=>noticeChannels(prefs,n.type).center);shell('🔔 系統通知',`<div class="actions"><button data-notice="settings">⚙️ 通知設定</button><button data-notice="mute">${prefs.muteAll?'🔔 恢復通知':'🔕 暫停通知'}</button><button data-notice="readPage">本頁全部已讀</button></div><p class="subtle">${escape(context().streamerName||'目前主播')} · 最新在上${prefs.muteAll?' · 已靜音，紀錄仍保留':''}</p>${visible.map(n=>`<article class="notice-item ${n.read_at?'':'unread'}"><small>${n.level===2?'🔴 即時重要':'🟠 一般異動'} · ${escape(n.streamer_name)} · ${escape(new Date(n.created_at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}))}</small><p>${escape(n.body)}</p><div class="actions">${onNavigate&&(n.entity_id||Object.hasOwn(NOTICE_TYPES,n.type))?`<button type="button" data-notice="view" data-notice-id="${escape(n.id)}">查看</button>`:''}${n.read_at?'<small>已讀</small>':`<button type="button" data-notice="read" data-notice-id="${escape(n.id)}">標為已讀</button>`}</div></article>`).join('')||'<div class="empty">目前沒有通知 ♡</div>'}<div class="pagination"><button data-notice="prev" ${page?'':'disabled'}>上一頁</button><span>第 ${page+1} 頁</span><label class="page-jump">頁碼<input type="number" min="1" max="201" value="${page+1}" data-unknown-pages="true" data-notice-page aria-label="通知頁碼"></label><button data-notice="jump">跳頁</button><button data-notice="next" ${more?'':'disabled'}>下一頁</button></div>`);}
 // 12.06-NOTIFY.1 通知設定：一個手機推播總開關、按類別展開細項（推播／音效）、私訊連發不響、自選勿擾時段；改了就自動存。
 const NS_PLAYER=[['🎤','點歌進度',[['ready','快輪到我（準備好了）'],['call','主播呼叫我'],['cancel','主播取消或退回我的點歌'],['status','點歌狀態被修改'],['credit','存歌數量異動']]],['💌','私訊',[['message','主播傳訊息給我']],'dm'],['💬','留言',[['comment','有人回覆我的留言']]],['📢','公告',[['announcement','主播發公告']]],['🏅','勳章',[['achievement','拿到新勳章']]],['🌠','許願',[['wish','許願已收到／有處理結果']]]];
 const NS_MANAGER=[['🎶','點歌與提歌',[['live','玩家現點'],['saved','玩家提歌'],['cancel','玩家取消／退回'],['credit','存歌異動'],['failed','提歌額度已滿（顯示誰、哪首）']]],['💌','私訊',[['message','玩家傳訊息給我']],'dm'],['💬','留言',[['comment','新留言、回覆']]],['🌠','許願',[['wish','玩家新許願']]],['🛠️','PAPARTY 消息',[['feature','新功能'],['announcement','平台公告'],['system','系統異常'],['delivery','推播傳送失敗']]]];
 let nsOpen=new Set(),nsTimer=0,nsDraft=null;
 const nsManager=()=>{const r=context().recipient||'';return r.startsWith('__');};
 function nsPushOn(){const c=context();return permission()==='granted'&&!!prefs.pushEnabled&&!pushDisabled(c)&&devicePrefs.read().pushAllowed!==false;}
 function nsStatusHtml(){if(permission()==='unsupported')return '<div class="ns-warn">⚠️ 這個瀏覽器收不到推播，請用 Chrome 或 Safari（iPhone 要先加入主畫面）</div>';if(permission()!=='granted')return '<div class="ns-warn"><span>⚠️ 這台手機還沒允許通知</span><button type="button" data-notice="enablePush">一鍵開啟</button></div>';if(!nsPushOn())return '<div class="ns-ok ns-off"><span>手機推播已關閉，通知只會留在通知中心</span></div>';const st=devicePushStatus();if(st==='已啟用並綁定成功')return '<div class="ns-ok"><span>✅ 這台手機收得到推播</span><button type="button" data-notice="testPush">傳一則測試 ›</button></div>';return '<div class="ns-ok ns-wait"><span>⏳ '+escape(st)+'</span><button type="button" data-notice="enablePush">重新連線</button></div>';}
 function nsSw(attrs,on,label){return `<button type="button" class="ns-sw${on?' on':''}" role="switch" aria-checked="${on}" aria-label="${escape(label)}" ${attrs}></button>`;}
 function nsSummary(p,items){const t=items.map(([type])=>p.types[type]);const push=t.filter(x=>x.push).length,sound=t.filter(x=>x.sound).length;if(!push&&!sound)return '已關閉（只留在通知中心）';const n=items.length>1?items.length+' 項・':'';return n+(push===t.length&&sound===t.length?'推播與音效全開':sound?'推播、部分音效':push===t.length?'只推播':'部分推播');}
 function nsHtml(){const p=nsDraft||prefs,groups=nsManager()?NS_MANAGER:NS_PLAYER,q=p.quiet||cleanNoticePrefs().quiet;
  const rowsHtml=groups.map(([icon,title,items,extra],i)=>{const open=nsOpen.has(i),on=items.some(([type])=>p.types[type].push||p.types[type].sound);
   const subs=open?'<div class="ns-subs">'+items.map(([type,label])=>`<div class="ns-si"><span>${escape(label)}</span><button type="button" class="ns-chip${p.types[type].push?' on':''}" data-ns-chip="${type}.push" aria-pressed="${p.types[type].push}">推播</button>${type==='cancel'?'<span class="ns-chip" title="取消通知固定不響">音效</span>':`<button type="button" class="ns-chip${p.types[type].sound?' on':''}" data-ns-chip="${type}.sound" aria-pressed="${p.types[type].sound}">音效</button>`}</div>`).join('')+(extra==='dm'?`<div class="ns-opt"><span>5 分鐘內同一人連續傳訊，第 2 則起不響（推播照跳）</span>${nsSw('data-ns-dm',p.dmCalm!==false,'私訊連發不響')}</div>`:'')+'</div>':'';
   return `<div class="ns-grp${open?' open':''}"><div class="ns-row"><button type="button" class="ns-head" data-ns-toggle="${i}" aria-expanded="${open}"><span class="ns-ic">${icon}</span><span class="ns-t"><b>${escape(title)}</b><small>${escape(nsSummary(p,items))}</small></span><span class="ns-cv">${open?'︿':'﹀'}</span></button>${nsSw('data-ns-group="'+i+'"',on,title)}</div>${subs}</div>`;}).join('');
  const days=['日','一','二','三','四','五','六'],order=[1,2,3,4,5,6,0];
  return `<div class="ns" id="notice-settings"><div class="ns-hero"><b>手機推播</b>${nsSw('data-ns-push',nsPushOn(),'手機推播')}</div><div data-notice-status>${nsStatusHtml()}</div><p class="ns-sec">要通知我的事・點一下展開細項</p><div class="ns-card">${rowsHtml}</div><p class="ns-sec">自選時間勿擾</p><div class="ns-card ns-quiet"><div class="ns-row"><span class="ns-t"><b>勿擾時段</b><small>時段內不響也不跳推播，通知照樣收在通知中心</small></span>${nsSw('data-ns-quiet',q.on,'勿擾時段')}</div><div class="ns-tp"><label><small>開始</small><input type="time" data-ns-time="start" value="${q.start}"></label><i>→</i><label><small>結束</small><input type="time" data-ns-time="end" value="${q.end}"></label></div><div class="ns-days">${order.map(d=>`<button type="button" class="ns-day${q.days.includes(d)?' on':''}" data-ns-day="${d}" aria-pressed="${q.days.includes(d)}">${days[d]}</button>`).join('')}</div></div><p class="ns-note" data-ns-note>改了就自動儲存</p><p class="error" id="notice-error" role="status"></p></div>`;}
 function showSettings(){view='settings';pushSettingDirty=false;nsDraft=null;shell('🔔 通知設定',nsHtml());health.check().then(()=>renderHealth()).catch(()=>{});}
 function nsRender(){if(view!=='settings'||!dialog.open)return;const body=dialog.querySelector('.dialog-body');const keep=body?.scrollTop||0;const holder=dialog.querySelector('#notice-settings');if(holder)holder.outerHTML=nsHtml();if(body)body.scrollTop=keep;}
 function nsChange(mutate){const p=cleanNoticePrefs(nsDraft||prefs);mutate(p);nsDraft=p;nsRender();const note=dialog.querySelector('[data-ns-note]');if(note)note.textContent='儲存中…';clearTimeout(nsTimer);nsTimer=setTimeout(async()=>{const draft=nsDraft;try{await save(draft);if(nsDraft===draft)nsDraft=null;devicePrefs.save({setupDone:true});const n=dialog.querySelector('[data-ns-note]');if(n)n.textContent='已自動儲存 ✓';}catch(err){if(err.staleNotice)return;const t=dialog.querySelector('#notice-error');if(t)t.textContent=err.message||'儲存失敗，請再試一次';}},500);}
 dialog.addEventListener('click',e=>{if(view!=='settings')return;const el=e.target.closest('[data-ns-toggle],[data-ns-group],[data-ns-chip],[data-ns-dm],[data-ns-quiet],[data-ns-day],[data-ns-push]');if(!el)return;e.preventDefault();const groups=nsManager()?NS_MANAGER:NS_PLAYER;
  if(el.dataset.nsToggle!=null){const i=Number(el.dataset.nsToggle);nsOpen.has(i)?nsOpen.delete(i):nsOpen.add(i);nsRender();return;}
  if(el.dataset.nsPush!=null){const run=nsPushOn()?pushOff():pushOn(true);Promise.resolve(run).then(()=>nsRender(),err=>{toast(err.message||'推播設定失敗');nsRender();});return;}
  if(el.dataset.nsGroup!=null){const items=groups[Number(el.dataset.nsGroup)][2],on=items.some(([type])=>(nsDraft||prefs).types[type].push||(nsDraft||prefs).types[type].sound),base=cleanNoticePrefs({});nsChange(p=>{for(const [type] of items){if(on){p.types[type].push=false;p.types[type].sound=false;p.types[type].popup=false;}else{p.types[type].push=true;p.types[type].sound=base.types[type].sound;p.types[type].popup=base.types[type].popup;}}});return;}
  if(el.dataset.nsChip){const [type,k]=el.dataset.nsChip.split('.');nsChange(p=>{p.types[type][k]=!p.types[type][k];if(k==='sound')p.types[type].popup=p.types[type].sound||p.types[type].popup;});return;}
  if(el.dataset.nsDm!=null){nsChange(p=>{p.dmCalm=!(p.dmCalm!==false);});return;}
  if(el.dataset.nsQuiet!=null){nsChange(p=>{p.quiet.on=!p.quiet.on;});return;}
  if(el.dataset.nsDay!=null){const d=Number(el.dataset.nsDay);nsChange(p=>{p.quiet.days=p.quiet.days.includes(d)?p.quiet.days.filter(x=>x!==d):[...p.quiet.days,d].sort();});}
 });
 dialog.addEventListener('change',e=>{if(view!=='settings')return;const el=e.target.closest?.('[data-ns-time]');if(!el||!/^\d\d:\d\d$/.test(el.value))return;nsChange(p=>{p.quiet[el.dataset.nsTime]=el.value;});});
 async function save(p,attempt=operationSnapshot()){attempt.assert();if(attempt.c.demo){const d=read('data',{rows:[],unread:{}});d.preferences=cleanNoticePrefs(p);write('data',d);}else await api({op:'noticePreferences',preferences:p});attempt.assert();preferenceWriteRevision++;prefs=cleanNoticePrefs(p);rawPushChoice=p.pushEnabled;await refresh();attempt.assert();}
 async function mark(ids){if(context().demo){const d=read('data',{rows:[],preferences:{}});for(const n of d.rows)if(ids.includes(n.id))n.read_at=new Date().toISOString();d.unread=countUnread(d.rows);write('data',d);}else await api({op:'noticeRead',ids});await refresh();}
 const countUnread=items=>items.filter(n=>!n.read_at).reduce((a,n)=>(a[n.type]=(a[n.type]||0)+1,a),{});
 async function registration(){if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))throw Error('此瀏覽器尚不支援推播，通知中心仍可使用');return navigator.serviceWorker.register(new URL('../sw.js',import.meta.url));}
 async function bindRememberedPush(c,g){
  const device=c.deviceSessionId,identityKey=key,bindingKey=identityKey+':'+device,stamp=contextStamp(c);if(c.demo||permission()!=='granted'||devicePrefs.read().pushAllowed===false||!c.recipient||pushDisabled(c)||!prefs.pushEnabled||boundDevice===bindingKey||bindingDevice===bindingKey||!navigator.serviceWorker||Date.now()<bindingRetryAt)return;
  const currentBinding=()=>{const current=context();return g===generation&&key===identityKey&&contextStamp(current)===stamp&&!current.demo&&current.deviceSessionId===device&&current.recipient&&communicationIdentity(current,`${current.streamer}:${current.recipient}`)===identityKey&&!pushDisabled(current);};
  bindingDevice=bindingKey;try{
   // Reuse a permission/subscription the player already granted. Never prompt,
   // create a second subscription, or rebind on each short access rotation.
   const reg=await navigator.serviceWorker.getRegistration(new URL('../',import.meta.url)),sub=await reg?.pushManager.getSubscription();
   if(!currentBinding())return;
   if(!sub){boundDevice='';if(typeof navigator.serviceWorker.register==='function'&&automaticActivationKey!==bindingKey){automaticActivationKey=bindingKey;void pushOn(false).catch(()=>{if(currentBinding()){automaticActivationKey='';bindingFailed();}});}return;}
   health.recordBinding('attempt');await writePush({op:'pushSubscribe',subscription:sub.toJSON(),...(device?{expectedDeviceSessionId:device}:{})},currentBinding);
   // A missing registration/subscription or failed upsert must remain retryable
   // on the next lifecycle refresh. Only this successfully bound identity is done.
   if(currentBinding()){boundDevice=bindingKey,rememberBound(boundDevice);bindingRecovered();health.recordBinding('success');await health.check();}
  }catch(error){if(currentBinding()){bindingFailed();health.recordBinding('error',error);}throw error;}finally{if(bindingDevice===bindingKey)bindingDevice='';}
 }
 // A second signed-in identity on this browser (e.g. a player who is also
 // logged in as president). The message centre follows one identity, but the
 // other must still receive Web Push on the same, already-granted browser
 // subscription. Never prompts, never creates a subscription, never overrides
 // an explicit off. Since 10.31-PUSH.2 a (room, endpoint) can hold one row per
 // recipient, so a streamer and a player of the same room share one phone.
 async function bindCompanionPush(){
  const c=companion?.();
  if(!c||!companionApi||c.demo||!c.recipient||permission()!=='granted'||devicePrefs.read().pushAllowed===false||!navigator.serviceWorker?.getRegistration)return;
  const main=context();if(main.recipient&&main.recipient===c.recipient)return;
  const k=communicationIdentity(c,`${c.streamer}:${c.recipient}`),bindingKey=k+':'+c.deviceSessionId;
  let disabled=false;try{disabled=JSON.parse(localStorage.getItem('pa-notice-'+k+'-'+pushDisableKey(c)))===true;}catch{}
  if(disabled||companionBound===bindingKey||companionBinding===bindingKey)return;
  const still=()=>{const now=companion?.();return !!now&&now.recipient===c.recipient&&now.streamer===c.streamer&&now.deviceSessionId===c.deviceSessionId;};
  let outcome='skipped';companionBinding=bindingKey;try{
   const reg=await navigator.serviceWorker.getRegistration(new URL('../',import.meta.url)),sub=await reg?.pushManager.getSubscription();
   if(!sub){outcome='no-subscription';return;}if(!still())return;
   const inbox=await companionApi({op:'notifications',page:0});if(!still())return;
   const raw=inbox?.preferences||{};if(raw.pushEnabled===false){outcome='push-off';companionBound=bindingKey;return;}
   await companionApi({op:'pushSubscribe',subscription:sub.toJSON(),...(c.deviceSessionId?{expectedDeviceSessionId:c.deviceSessionId}:{})});
   if(raw.pushEnabled!==true&&still())await companionApi({op:'noticePreferences',preferences:{...cleanNoticePrefs(raw),pushEnabled:true}});
   if(still()){companionBound=bindingKey;outcome='bound';}
  }catch(error){outcome='error:'+String(error?.message||error).slice(0,60);throw error;}finally{if(companionBinding===bindingKey)companionBinding='';reportCompanionState(c,k,outcome);}
 }
 // The companion identity reports its own outcome (bound, no subscription, push off,
 // error) once per 6 hours, so a phone signed in twice is visible in Edge logs too.
 function reportCompanionState(c,k,outcome){try{const mark='pa-push-diag:companion:'+k+':'+(c.deviceSessionId||'legacy');let last=0;try{last=Number(localStorage.getItem(mark))||0;}catch{}if(outcome==='bound'&&Date.now()-last<21600000)return;void companionApi({op:'pushDiagnostic',diagnostic:{permission:permission(),subscription:outcome==='no-subscription'?'none':'present',bound:outcome==='bound',pushEnabled:outcome!=='push-off',error:outcome==='bound'?null:'companion:'+outcome,app:'10.31-PUSH.2'}}).then(()=>{try{localStorage.setItem(mark,String(Date.now()));}catch{}}).catch(()=>{});}catch{}}
 // One small, privacy-safe status line per identity/device every 6 hours so a
 // device that never binds (no permission, LINE in-app, iPhone not on Home
 // Screen) is visible in Edge logs. No table, no polling, no endpoint secrets.
 async function reportPushState(c,g){
  try{
   if(c.demo||!c.recipient||g!==generation)return;
   const mark='pa-push-diag:'+key+':'+(c.deviceSessionId||'legacy');let last=0;try{last=Number(localStorage.getItem(mark))||0;}catch{}
   if(Date.now()-last<21600000)return;
   const ua=String(navigator.userAgent||''),supported='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
   let subscription='none',endpointHost=null,worker='none';
   try{const reg=await navigator.serviceWorker?.getRegistration(new URL('../',import.meta.url));worker=reg?.active?'active':reg?'installing':'none';const sub=await reg?.pushManager?.getSubscription();if(sub){subscription='present';try{endpointHost=new URL(sub.endpoint||sub.toJSON?.().endpoint).host;}catch{}}}catch{subscription='error';}
   if(g!==generation)return;
   const diagnostic={permission:permission(),supported,standalone:!!(globalThis.matchMedia?.('(display-mode: standalone)')?.matches||navigator.standalone),ios:/iPhone|iPad|iPod/.test(ua),inApp:/\bLine\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua)?'yes':'no',subscription,endpointHost,bound:boundDevice===key+':'+c.deviceSessionId,pushEnabled:!!prefs.pushEnabled,worker,error:(()=>{const h=health.snapshot();return String(h.binding?.error||h.error||'').slice(0,80)||null;})(),app:'10.31-PUSH.1'};
   await api({op:'pushDiagnostic',diagnostic});try{localStorage.setItem(mark,String(Date.now()));}catch{}
  }catch{}
 }
 // Player-only, local check (no request). Shown only when this device cannot
 // receive pushes yet; nothing for managers, bound devices or an explicit off.
 function pushHint(){
  const c=context();if(c.demo||c.role!=='player'||!c.recipient)return '';
  if(pushDisabled(c)||devicePrefs.read().pushAllowed===false)return '';
  const ua=String(navigator.userAgent||''),ios=/iPhone|iPad|iPod/.test(ua),standalone=!!(globalThis.matchMedia?.('(display-mode: standalone)')?.matches||navigator.standalone);
  const supported='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
  const line=(text,button='')=>`<p class="notice push-hint" role="status">🔔 ${text}${button}</p>`;
  if(/\bLine\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua))return line('LINE 等 App 內建瀏覽器收不到私訊通知，請點右上角「⋯」改用 Chrome／Safari 開啟');
  if(ios&&!standalone)return line('iPhone 要先按分享鍵「加入主畫面」，從主畫面開啟才收得到私訊通知');
  if(!supported)return line('這個瀏覽器不支援通知，請改用 Chrome 或 Safari');
  if(permission()==='denied')return line('通知已被封鎖，請到瀏覽器的網站設定把通知改成「允許」');
  if(permission()==='granted'&&prefs.pushEnabled&&boundDevice===key+':'+c.deviceSessionId)return '';
  if(permission()==='granted'&&!prefs.pushEnabled)return '';
  return line('這台裝置還沒開啟私訊通知',' <button type="button" data-notice="enablePushHint">開啟通知</button>');
 }
 // Player whose phone cannot receive push yet: one popup per visit with a single
 // 開啟通知 tap (or the one step this phone needs). Local check only, no request.
 // Not shown for managers, a bound phone, or a player who explicitly turned push off.
 let promptDialog=null;
 function pushPrompt(c,g){
  try{
   if(globalThis.__paWelcomeOpen)return;
   if(g!==generation||c.demo||c.role!=='player'||!c.recipient||document.hidden)return;
   if(pushDisabled(c)||devicePrefs.read().pushAllowed===false||rawPushChoice===false)return;
   if(boundDevice===key+':'+c.deviceSessionId||pushActivation?.attempt?.valid?.())return;
   const shownKey='pa-push-prompt:'+key;try{if(sessionStorage.getItem(shownKey))return;sessionStorage.setItem(shownKey,'1');}catch{}
   const ua=String(navigator.userAgent||''),ios=/iPhone|iPad|iPod/.test(ua),standalone=!!(globalThis.matchMedia?.('(display-mode: standalone)')?.matches||navigator.standalone);
   const supported='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
   let text='開啟後，主播呼叫、歌準備好了、私訊都會直接跳通知給你。',action=true,blocked=false;
   if(/\bLine\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua)){text='你現在是在 LINE 等 App 裡面開網站，收不到通知。請點右上角「⋯」，選「用瀏覽器開啟」（Chrome 或 Safari）。';action=false;}
   else if(ios&&!standalone){text='iPhone 要先點下方的分享鍵，選「加入主畫面」，再從主畫面打開 PA Party，才收得到通知。';action=false;}
   else if(!supported){text='這個瀏覽器不支援通知，請改用 Chrome 或 Safari 開啟。';action=false;}
   else if(permission()==='denied'){blocked=true;action=false;text='通知被瀏覽器封鎖了，網頁沒辦法替你打開，請照下面步驟改成「允許」，改好按「我改好了」。'+(ios?'<br>iPhone：設定 → 通知 → PA Party → 允許通知。':/Android/i.test(ua)?'<br>Android：點網址列左邊的鎖頭（或設定圖示）→ 權限 → 通知 → 允許。':'<br>電腦：點網址列左邊的鎖頭 → 通知 → 允許。');}
   promptDialog?.remove();promptDialog=document.createElement('dialog');promptDialog.className='push-prompt-dialog';
   promptDialog.innerHTML=`<div class="dialog-head"><h2>🔔 開啟通知，才不會錯過</h2><button type="button" data-push-prompt="close" aria-label="稍後">✕</button></div><div class="dialog-body"><p>${text}</p><div class="dialog-actions">${action?'<button type="button" class="primary" data-push-prompt="on">開啟通知</button>':''}${blocked?'<button type="button" class="primary" data-push-prompt="recheck">我改好了</button>':''}<button type="button" data-push-prompt="close">${action?'稍後':'知道了'}</button></div></div>`;
   promptDialog.addEventListener('click',e=>{const b=e.target.closest('[data-push-prompt]');if(!b)return;if(b.dataset.pushPrompt==='recheck'){if(permission()==='granted'){const d=promptDialog;d?.close();d?.remove();if(promptDialog===d)promptDialog=null;devicePrefs.save({setupDone:true,pushAllowed:true});pushOn(false).catch(error=>toast(error.message||'通知開啟失敗'));}else toast('還是封鎖中，請照步驟改完再按一次');return;}const d=promptDialog;d?.close();d?.remove();if(promptDialog===d)promptDialog=null;
    if(b.dataset.pushPrompt==='on'){devicePrefs.save({setupDone:true,pushAllowed:true});document.querySelectorAll('.notice-first-setup').forEach(el=>el.remove());pushOn(false).catch(error=>toast(error.message||'通知開啟失敗'));}});
   document.body.append(promptDialog);promptDialog.showModal();
  }catch{}
 }
 function pushOn(settings=true){
  if(pushActivation?.attempt.valid())return pushActivation.promise;
  const attempt=pushOperation(settings),c=attempt.c;attempt.assert();
  if(c.demo)throw Error('預覽模式不訂閱正式推播');
  if(globalThis.isSecureContext===false)throw Error('請使用 HTTPS 安全連線啟用推播');
  if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))throw Error('此瀏覽器尚不支援推播，通知中心仍可使用');
  if(Notification.permission==='denied')throw Error('通知權限已拒絕，請在瀏覽器設定允許後再啟用');
  // Request synchronously inside this explicit click. Granted permission is
  // reused; denied permission is never prompted repeatedly.
  const permissionRequest=pushPermission();
  if(Notification.permission!=='granted')toast('請在瀏覽器的通知權限提示中選擇允許');
  const run=(async()=>{let bindingAttempted=false,bindingSucceeded=false;
   try{
    const permission=await permissionRequest;attempt.assert();
    if(permission!=='granted')throw Error('通知未獲允許，請在瀏覽器設定開啟');
    const registered=await registration();attempt.assert();
    const reg=registered?.active?registered:await navigator.serviceWorker.ready;attempt.assert();
    const {publicKey}=await api({op:'pushKey'});attempt.assert();
    const decoded=atob(publicKey.replace(/-/g,'+').replace(/_/g,'/'));
    let sub=await reg.pushManager.getSubscription();attempt.assert();
    if(!sub){sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(decoded,c=>c.charCodeAt(0))});attempt.assert();}
    health.recordBinding('attempt');bindingAttempted=true;await writePush({op:'pushSubscribe',subscription:sub.toJSON(),...(c.deviceSessionId?{expectedDeviceSessionId:c.deviceSessionId}:{})},attempt.valid);attempt.assert();
    health.recordBinding('success');bindingSucceeded=true;boundDevice=key+':'+c.deviceSessionId,rememberBound(boundDevice);
    await save({...prefs,pushEnabled:true},attempt);attempt.assert();setPushDisabled(c,false);devicePrefs.save({setupDone:true,pushAllowed:true});bindingRecovered();await health.check();attempt.assert();renderHealth();if(settings)showSettings();toast('此裝置推播已啟用；可另行發送測試通知確認');
   }catch(error){if(bindingAttempted&&!bindingSucceeded&&attempt.valid()&&!error.staleNotice)health.recordBinding('error',error);throw error;}
  })();
  const result=run.finally(()=>{if(pushActivation?.promise===result)pushActivation=null;renderHealth();});pushActivation={promise:result,attempt};return result;
 }
 function pushOff(){
  if(pushDeactivation?.attempt.valid())return pushDeactivation.promise;
  const attempt=pushOperation(false),c=attempt.c;attempt.assert();if(c.demo)throw Error('預覽模式不修改正式推播');
  // This origin-local choice is scoped by Space/room/recipient and device. It
  // survives reload without disabling another room, device, or global prefs.
  setPushDisabled(c,true);boundDevice='';health.recordBinding('idle');renderHealth();
  const run=(async()=>{
   if('serviceWorker'in navigator){
    const reg=await navigator.serviceWorker.getRegistration(new URL('../',import.meta.url));attempt.assert();
    const sub=await reg?.pushManager.getSubscription();attempt.assert();
    forgetBound();if(sub)await writePush({op:'pushUnsubscribe',endpoint:sub.endpoint},attempt.valid);attempt.assert();
   }
   renderHealth();toast('已停用此主播在本裝置的推播');
  })();
  const result=run.finally(()=>{if(pushDeactivation?.promise===result)pushDeactivation=null;});pushDeactivation={promise:result,attempt};return result;
 }
 document.addEventListener('click',async e=>{const b=e.target.closest('[data-notice]');if(!b)return;e.preventDefault();const click=operationSnapshot();try{switch(b.dataset.notice){case'skipSetup':devicePrefs.save({setupDone:true});document.querySelectorAll('.notice-first-setup').forEach(el=>el.remove());break;case'initialSetup':{devicePrefs.save({setupDone:true,soundEnabled:true,pushAllowed:true});document.querySelectorAll('.notice-first-setup').forEach(el=>el.remove());void unlock();if(permission()==='denied'){toast('通知權限已拒絕，請至瀏覽器設定手動開啟');break;}if(permission()==='unsupported'){toast('此瀏覽器不支援系統通知，音效仍可使用');break;}if(key&&!context().demo)await pushOn(false);else await pushPermission();break;}case'open':if(centerEnabled()&&hubOpener&&b.closest('header')){hubOpener();break;}if(centerEnabled()){view='inbox';renderCenterInbox();await center.open();click.assert();}else{page=0;await refresh();click.assert();showInbox();}break;case'close':center.cancelPending();view='';dialog.close();break;case'settings':center.cancelPending();showSettings();break;case'centerCategory':await center.setCategory(b.dataset.category);break;case'centerScope':await center.setScope(b.dataset.scope);break;case'centerStreamer':{const room=(context().spaceStreamers||[]).find(r=>r.slug===b.dataset.streamer);await center.setFilter(room||null);break;}case'centerRefresh':await center.open();break;case'centerSettings':await showCenterSettings();break;case'centerReadAll':await center.mark(null,true);break;case'centerConversation':{const category=center.snapshot().category;center.cancelPending();view='';dialog.close();await onOpenCategory?.(category);break;}case'health':await health.check();break;case'view':{const notice=(centerEnabled()?center.snapshot().rows:rows).find(n=>n.id===b.dataset.noticeId);if(!notice||!onNavigate||!(notice.entity_id||Object.hasOwn(NOTICE_TYPES,notice.type)))break;click.assert();view='';dialog.close();await onNavigate({...notice});break;}case'mute':await save({...prefs,muteAll:!prefs.muteAll});break;case'read':if(centerEnabled())await center.mark([b.dataset.noticeId]);else await mark([b.dataset.noticeId]);break;case'readPage':if(centerEnabled())await center.mark(center.snapshot().rows.filter(n=>!n.read_at).map(n=>n.id));else await mark(rows.map(n=>n.id));break;case'jump':{if(centerEnabled()){const v=center.snapshot(),chosen=Number(dialog.querySelector('[data-notice-page]').value),max=Math.max(1,Math.ceil(v.total/50));if(!Number.isSafeInteger(chosen)||chosen<1||chosen>max)throw Error('請輸入 1 到 '+max+' 的頁碼');await center.loadPage(chosen-1);break;}const chosen=Number(dialog.querySelector('[data-notice-page]').value);if(!Number.isSafeInteger(chosen)||chosen<1||chosen>201)throw Error('請輸入 1 到 201 的頁碼');page=chosen-1;await refresh();break;}case'prev':if(centerEnabled())await center.loadPage(Math.max(0,center.snapshot().page-1));else{page=Math.max(0,page-1);await refresh();}break;case'next':if(centerEnabled())await center.loadPage(Math.min(center.snapshot().page+1,Math.max(0,Math.ceil(center.snapshot().total/50)-1)));else{page++;await refresh();}break;case'enablePushHint':if(!('Notification'in window))throw Error('此瀏覽器不支援推播');await pushOn(false);document.querySelectorAll('.push-hint').forEach(el=>el.remove());break;case'enablePush':if(!('Notification'in window))throw Error('此瀏覽器不支援推播');await pushOn();break;case'disablePush':await pushOff();break;case'testPush':if(context().demo)throw Error('請在正式登入後測試推播');await api({op:'noticeTest'});await refresh();toast('測試通知已送出');break;case'enableAudio':case'sound':devicePrefs.save({soundEnabled:true});unlocked=true;if(!await play())throw Error('音效無法播放，請再按一次試聽');updateButton();break;case'resetPlayerSound':if(!isSuper(context()))throw Error('僅限PA Party總裁');await api({op:'noticeSound',data:null});toast('已恢復全站玩家預設音效');break;case'resetSound':if(!canReplaceSound(context()))throw Error('玩家音效由PA Party總裁設定');write('sound',null);sound.src=NOTICE_SOUND;toast('已恢復你提供的預設音效');break;}}catch(err){if(err.staleNotice||!click.valid())return;const target=dialog.open?dialog.querySelector('#notice-error'):null;if(target)target.textContent=err.message;else toast(err.message);}});
 // The streamer dropdown beside 全部 narrows the player's list; empty choice = 全部.
 // The streamer dropdown (searchable like every select) narrows the list; the empty choice = 全部.
 document.addEventListener('change',e=>{const select=e.target.closest?.('select[data-notice-streamer]');if(!select)return;const room=(context().spaceStreamers||[]).find(r=>r.slug===select.value);center.setFilter(room||null).catch(error=>toast(error.message));});
 dialog.addEventListener('close',()=>{if(dialog.open)return;center.cancelPending();view='';dialogRevision++;});
 dialog.addEventListener('submit',async e=>{
  if(e.target.id!=='notice-center-settings')return;e.preventDefault();const attempt=operationSnapshot(),form=e.target,revision=dialogRevision,submit=form.querySelector('[type=submit]'),active=()=>attempt.valid()&&dialog.open&&view==='centerSettings'&&dialogRevision===revision&&dialog.querySelector('#notice-center-settings')===form;
  if(submit.disabled||!active())return;submit.disabled=true;const f=new FormData(form),settings={types:Object.fromEntries(Object.keys(NOTICE_TYPES).map(type=>[type,{center:f.has(type+'.center'),badge:f.has(type+'.badge')}]))};
  try{await center.preferences(settings);if(!active())return;toast('顯示設定已儲存');view='inbox';renderCenterInbox();await center.open();}catch(error){if(active())dialog.querySelector('#notice-error').textContent=error.message;}finally{if(active())submit.disabled=false;}
 });
 dialog.addEventListener('submit',async e=>{if(e.target.id!=='notice-settings')return;e.preventDefault();const attempt=operationSnapshot(true),form=e.target,submit=form.querySelector('[type=submit]');if(submit?.disabled)return;if(submit)submit.disabled=true;const f=new FormData(form),p=cleanNoticePrefs();for(const k of ['muteAll','muteSound'])p[k]=f.has(k);p.pushEnabled=pushSettingDirty?f.has('pushEnabled'):prefs.pushEnabled;for(const type of Object.keys(NOTICE_TYPES))for(const k of Object.keys(p.types[type]))p.types[type][k]=f.has(type+'.'+k);try{await save(p,attempt);attempt.assert();devicePrefs.save({soundEnabled:!p.muteSound,setupDone:true,...(pushSettingDirty?{pushAllowed:p.pushEnabled}:{})});toast('通知設定已儲存');showInbox();}catch(err){if(!attempt.valid()||err.staleNotice)return;const target=dialog.querySelector('#notice-error');if(target)target.textContent=err.message;}finally{if(submit)submit.disabled=false;}});
 dialog.addEventListener('change',async e=>{if(e.target.name==='pushEnabled'){pushSettingDirty=true;pushActionRevision++;return;}if(!['notice-sound-file','notice-player-sound'].includes(e.target.id))return;if(!canReplaceSound(context()))return;const globalSound=e.target.id==='notice-player-sound';if(globalSound&&!isSuper(context()))return;const file=e.target.files[0];if(!file)return;try{if(!file.type.startsWith('audio/')||file.size>262144)throw Error('請選擇 256 KB 以下的音效檔');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});const probe=new Audio(data);await new Promise((resolve,reject)=>{probe.onloadedmetadata=resolve;probe.onerror=()=>reject(Error('此瀏覽器無法播放這個音效格式'));});if(globalSound){if(context().demo)throw Error('請在正式PA Party總裁設定');await api({op:'noticeSound',data});toast('全站玩家音效已更新');}else{write('sound',data);sound.src=data;toast('本裝置管理音效已替換');}}catch(err){dialog.querySelector('#notice-error').textContent=err.message;}});
 // Realtime already refreshes on each change. Poll only as a bounded
 // fallback while its socket is disconnected, never both transports at once.
 setInterval(()=>{if(document.hidden)return;if(socket?.readyState===1&&Date.now()-lastRealtimeAt<60000)return;
  if(socket?.readyState===1)socket.close();refresh().catch(()=>{});},30000);
 async function resumePush(){const c=identity(),g=generation;if(boundDevice&&!pushDisabled(c)&&permission()==='granted'){const h=await health.check();if(g!==generation)return;if(h.worker==='missing'||h.subscription==='missing'){boundDevice='';automaticActivationKey='';}}await refresh();}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumePush().catch(()=>{});});
 window.addEventListener('online',()=>resumePush().catch(()=>{}));
 window.addEventListener('hashchange',()=>{identity();refresh().catch(()=>{});});
 document.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.matches('[data-notice-page]')){e.preventDefault();e.target.closest('.pagination').querySelector('[data-notice=jump]').click();}});
 // 歡迎彈窗用：本機判斷（不發請求）。required＝已安裝的 App 或電腦版，必須開推播。
 // 重整後 boundDevice 要等背景綁定完成才有值；歡迎彈窗會先問一次。綁定成功時在本機記住，權限仍為允許就視為已開啟。
 function rememberBound(k){try{if(k)localStorage.setItem('pa-push-bound:'+k,'1');}catch{}}
 function forgetBound(){try{const c=context();localStorage.removeItem('pa-push-bound:'+key+':'+c.deviceSessionId);}catch{}}
 function rememberedBound(c){try{return localStorage.getItem('pa-push-bound:'+key+':'+c.deviceSessionId)==='1';}catch{return false;}}
 function pushStatus(){
  const c=context();if(c.demo||c.role!=='player'||!c.recipient)return null;
  const ua=String(navigator.userAgent||''),ios=/iPhone|iPad|iPod/.test(ua),standalone=!!(globalThis.matchMedia?.('(display-mode: standalone)')?.matches||navigator.standalone),mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const supported='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
  const bound=permission()==='granted'&&(!!prefs.pushEnabled&&boundDevice===key+':'+c.deviceSessionId||rememberedBound(c));
  let env='ok';
  if(/\bLine\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua))env='inapp';else if(ios&&!standalone)env='ios-install';else if(!supported)env='unsupported';else if(permission()==='denied')env='denied';
  const canEver=!['inapp','ios-install','unsupported'].includes(env);
  return {bound,env,standalone,mobile,ios,required:canEver&&(standalone||!mobile)};
 }
 // 鈴鐺與泡泡共用同一份未讀：訊息中心啟用時以伺服器分類紅點（messageCenterCounts）為唯一來源。
 function badges(){identity();if(centerEnabled()){const v=center.snapshot();if(!v.countsReady)return {ready:false,system:0,message:0,board:0,total:0};const total=Object.values(v.badges).reduce((n,x)=>n+(Number(x)||0),0),message=Number(v.badges.message||0),board=Number(v.badges.board||0);return {ready:true,system:total-message-board,message,board,total,byCategory:{...v.badges}};}const by=t=>noticeChannels(prefs,t).badge?Number(counts?.[t]||0):0,message=by('message'),board=by('comment')+by('announcement'),system=Object.keys(counts).filter(t=>!['message','comment','announcement'].includes(t)).reduce((n,t)=>n+by(t),0);return {ready:true,system,message,board,total:system+message+board};}
 const hubListeners=new Set();let hubOpener=null;
 const hub={enabled:()=>centerEnabled(),state:()=>center.snapshot(),subscribe(fn){hubListeners.add(fn);return ()=>hubListeners.delete(fn);},
  async show(category){identity();if(center.snapshot().category!==category)await center.setCategory(category);else await center.loadPage(0,true);center.refreshCounts().catch(()=>{});},
  page:n=>center.loadPage(n),mark:ids=>center.mark(ids),readAll:()=>center.mark(null,true),readRest:()=>center.markRest(),
  async view(id){const notice=center.snapshot().rows.find(n=>n.id===id);if(!notice||!onNavigate||!(notice.entity_id||Object.hasOwn(NOTICE_TYPES,notice.type)))return false;await onNavigate({...notice});return true;},
  canView:n=>!!onNavigate&&!!(n?.entity_id||Object.hasOwn(NOTICE_TYPES,n?.type)),
  openSettings(){center.cancelPending();showSettings();},cancel:()=>center.cancelPending(),setOpener(fn){hubOpener=fn;}};
 async function openCenter(category){if(!centerEnabled()){showInbox();return;}view='inbox';renderCenterInbox();if(category)await center.setCategory(category);await center.open();}
 return {badges,hub,openCenter,pushStatus,enablePush:()=>pushOn(false),unreadOf:types=>types.reduce((n,t)=>n+(Number(counts?.[t])||0),0),currentPrefs:()=>cleanNoticePrefs(prefs),savePrefs:p=>save(p),button,audioButton,systemUnread,refresh,pushHint,realtimeAvailable:()=>socket?.readyState===1&&Date.now()-lastRealtimeAt<60000,
  localChange(before,after,action,actor){identity();const c=context(),slug=action.streamer||c.streamer;const all=deriveNotices(before,after,{streamer_id:after.streamers.find(x=>x.slug===slug)?.id||slug,role:actor?.role},new Date().toISOString());all.push(...all.filter(n=>n.recipient==='__admin__').map(n=>({...n,id:n.id+':super',recipient:'__super__'})));for(const recipient of new Set(all.map(n=>n.recipient))){const k=`pa-notice-demo:${recipient==='__super__'?'__global__':slug}:${recipient}-data`;let d;try{d=JSON.parse(localStorage.getItem(k));}catch{}d||={rows:[],preferences:{}};d.rows.unshift(...all.filter(n=>n.recipient===recipient));d.unread=countUnread(d.rows);localStorage.setItem(k,JSON.stringify(d));}refresh().catch(()=>{});}};
}

