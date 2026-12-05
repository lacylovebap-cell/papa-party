const {createSpacePricing}=(()=>{// Hall pricing: one record per 廳／獨立主播 Space (papa_space_policies 'pricing').
// Streamers inherit it; the server prices every request from it. Only the
// platform president edits it for now (hall admins and the approval centre come
// in a later batch). The subject is always the Edge-verified Account.

const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const spaceId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$/.test(value);

function createSpacePricing({api,log=()=>{}}){
 const requirePresident=who=>{if(who?.role!=='super_admin'||!UUID.test(who?.accountId||''))throw Error('僅限平台總裁');return who.accountId;};
 return {
  // The effective hall pricing for request pricing and displays, or null when
  // the Space has none yet (the streamer's legacy price fields then apply).
  async forSpace(space){
   if(!spaceId(space))return null;
   const rows=await api('/rest/v1/papa_space_policies?space_id=eq.'+encodeURIComponent(space)+'&policy_key=eq.pricing&select=value,revision&limit=1');
   const row=Array.isArray(rows)?rows[0]:null;
   if(!row?.value||typeof row.value!=='object'||!Object.keys(row.value).length)return null;
   // Saves are validated; a record that no longer validates is never half-used.
   try{return hallPricingInput(row.value);}
   catch(error){log('hall pricing ignored for '+space+': '+error.message);return null;}
  },
  async read(b,who){
   const subject=requirePresident(who);
   if(!spaceId(b.spaceId))throw Error('管理查詢格式不正確');
   const result=await api('/rest/v1/rpc/papa_management_space_pricing',{subject,requested_space:b.spaceId});
   if(!result||result.spaceId!==b.spaceId||!Number.isSafeInteger(result.revision)||!Number.isInteger(result.rolloverHour))throw Error('價目設定尚未確認');
   if(result.pricing)return {...result,pricing:hallPricingInput(result.pricing),stored:true};
   // No record yet: 聲瑪 starts from what its streamers use today, any other
   // Space from a blank form (nothing is copied from 聲瑪).
   let suggestion=blankHallPricing();
   if(b.spaceId==='space-001'){
    const rows=await api('/rest/v1/papa_v2_entities?kind=eq.meta&id=eq.1&select='+encodeURIComponent('s:data->streamerSettings->papa')+'&limit=1');
    if(rows?.[0]?.s)suggestion=legacyHallPricing(rows[0].s,{shengma:true});
   }
   return {...result,pricing:suggestion,stored:false};
  },
  async save(b,who){
   const subject=requirePresident(who);
   if(typeof b.operationId!=='string'||!UUID.test(b.operationId))throw Error('管理操作格式不正確');
   if(!spaceId(b.spaceId)||!Number.isSafeInteger(b.expectedRevision)||b.expectedRevision<0)throw Error('管理操作格式不正確');
   if(!Number.isInteger(b.rolloverHour)||b.rolloverHour<0||b.rolloverHour>23)throw Error('每日換場時間請選 0～23 點');
   const pricing=hallPricingInput(b.pricing);
   return api('/rest/v1/rpc/papa_management_space_pricing_save',{subject,operation:b.operationId,
    payload:{spaceId:b.spaceId,expectedRevision:b.expectedRevision,rolloverHour:b.rolloverHour,pricing}});
  },
 };
}
;return {createSpacePricing};})();
const {createManagementProvision,MANAGEMENT_PROVISION_MESSAGES}=(()=>{// President-only platform provisioning, account directory, readiness and safe
// deletion. The subject is always the Edge-verified Account; request bodies never
// choose an actor. Passwords go only to the SQL credential function: they are
// never logged, echoed, stored in Audit or returned.
const MANAGEMENT_PROVISION_MESSAGES={
 STREAMER_REGISTRY_DUPLICATE:'登入代碼已被其他主播使用，請換一個',
 STREAMER_REGISTRY_METADATA_INVALID:'主播資料尚未確認，請重新整理後再試',
 STREAMER_REGISTRY_SETTINGS_INVALID:'主播設定格式錯誤',
 INDEPENDENT_SINGLE_STREAMER:'獨立主播空間只能有一位主播',
 STREAMER_LOGIN_WEAK_PASSWORD:'密碼需為 4～72 個字元',
 STREAMER_LOGIN_SAME_AS_PRESIDENT:'主播密碼不能與總裁密碼相同',
 STREAMER_LOGIN_PASSWORD_REQUIRED:'第一次建立登入帳號需要設定密碼',
 STREAMER_LOGIN_FAILED:'登入設定失敗，請稍後再試',
 STREAMER_SCOPE_INVALID:'找不到此主播，或主播不屬於此空間',
 STREAMER_DELETED:'此主播已刪除',
 SPACE_DELETED:'此空間已刪除',
 SPACE_NOT_FOUND:'找不到此空間，可能已刪除',
 DELETE_PREVIEW_STALE:'資料剛有變動，請重新檢查後再刪除',
 DELETE_NAME_MISMATCH:'輸入的名稱與要刪除的對象不符',
 DELETE_DEPENDENCIES_PRESENT:'仍有重要資料，不能永久刪除',
 OPERATION_CONFLICT:'這筆操作內容已變更，請關閉視窗後重新操作',
 MANAGEMENT_PAYLOAD_INVALID:'管理資料格式不正確',
 MANAGEMENT_QUERY_INVALID:'管理查詢格式不正確',
 SPACE_PROVISIONING_REQUIRED:'請先建立主播與可登入的帳號，才能開放營運',
 SPACE_PLAYER_CODE_TAKEN:'這個玩家登入代碼已有人使用，請換一個',
 SPACE_PLAYER_CODE_INVALID:'玩家登入代碼請用 2～40 個小寫英文、數字、- 或 _',
 SPACE_PLAYER_PASSWORD_INVALID:'密碼需為 4～72 個字元',
 SPACE_PLAYER_ACTOR_INVALID:'只有獨立主播或總裁可以管理此空間的玩家',
 SPACE_PLAYER_SCOPE_INVALID:'此空間尚未開放營運',
 SPACE_PLAYER_TARGET_INVALID:'找不到此玩家',
 PLAYER_ARCHIVE_PENDING_QUEUE:'這位玩家還有待播歌曲，請先處理再刪除',
};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const SLUG=/^[a-z0-9][a-z0-9-]{0,39}$/;
const id=value=>typeof value==='string'&&value.length>0&&value.length<=200&&value.trim()===value&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value);
const name=(value,max=100)=>typeof value==='string'&&value.trim().length>0&&value.length<=max&&!/[\u0000-\u001f\u007f-\u009f]/u.test(value);
const optionalText=(value,max)=>value===undefined||value===null||typeof value==='string'&&value.length<=max&&!/[\u0000-\u0008\u000b-\u001f\u007f]/u.test(value);
const page=value=>Number.isSafeInteger(value)&&value>=1&&value<=100000;
const query=value=>typeof value==='string'&&value.length<=100;
// A new (non-聲瑪) Space starts blank (user decision 2026-10-28, pricing spec 2.2):
// no live price, save-song plans, crown cards or request limit copied from 聲瑪.
// 聲瑪's own new streamers keep the current 聲瑪 defaults.
function blankRoomSettings(){
 return {status:'空閒中',hourlyLimit:0,opening:'',audition:0,livePrice:0,liveDouble:0,crownDouble:0,tiers:[],plans:[],tags:[],manual:''};
}
function validPassword(value){
 if(value===undefined||value===null||value==='')return null;
 if(typeof value!=='string'||value.length<4||new TextEncoder().encode(value).length>72||/[\u0000-\u001f\u007f]/u.test(value))throw Error('密碼需為 4～72 個字元，且不可包含控制字元');
 return value;
}
function createManagementProvision({api,defaults,adminUser=null,uuid=()=>crypto.randomUUID(),now=()=>new Date().toISOString()}){
 const requirePresident=who=>{if(who?.role!=='super_admin'||!UUID.test(who?.accountId||''))throw Error('僅限平台總裁');return who.accountId;};
 const operation=b=>{if(typeof b.operationId!=='string'||!UUID.test(b.operationId))throw Error('管理操作格式不正確');return b.operationId;};
 const rpc=(fn,args)=>api('/rest/v1/rpc/'+fn,args);
 function descriptor(input,existing){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('主播資料格式錯誤');
  const allowed=['id','display_name','slug','home_title','subtitle','active'];
  if(Object.keys(input).some(key=>!allowed.includes(key)))throw Error('主播資料格式錯誤');
  if(!name(input.display_name))throw Error('請填主播名稱（最多 100 字）');
  const slug=typeof input.slug==='string'?input.slug.trim():'';
  if(!SLUG.test(slug))throw Error('登入代碼請使用小寫英文、數字或減號，最多 40 字，開頭需為英數');
  if(!optionalText(input.home_title,100)||!optionalText(input.subtitle,200)||input.active!==undefined&&typeof input.active!=='boolean')throw Error('主播資料格式錯誤');
  const display=input.display_name.trim(),t=now();
  if(existing){
   if(!id(input.id))throw Error('主播資料格式錯誤');
   return {id:input.id,slug,display_name:display,home_title:String(input.home_title||display),subtitle:String(input.subtitle||''),...(input.active===undefined?{}:{active:input.active})};
  }
  if(input.id!==undefined)throw Error('主播資料格式錯誤');
  return {id:uuid(),slug,display_name:display,home_title:String(input.home_title||display),subtitle:String(input.subtitle||''),description:'',avatar_url:'',banner_url:'',active:input.active!==false,created_at:t,updated_at:t};
 }
 return {
  async accounts(b,who){
   const subject=requirePresident(who);
   if(!query(b.q)||!page(b.page))throw Error('管理查詢格式不正確');
   return rpc('papa_management_account_list',{subject,search_text:b.q,requested_page:b.page});
  },
  async provision(b,who){
   const subject=requirePresident(who),op=operation(b),pw=validPassword(b.password);
   if(!['independent','streamer'].includes(b.mode)||b.loginEnabled!==undefined&&typeof b.loginEnabled!=='boolean')throw Error('管理操作格式不正確');
   if(pw&&b.loginEnabled===undefined)throw Error('請選擇是否允許此主播登入');
   const editing=b.mode==='streamer'&&b.descriptor?.id!==undefined;
   const room=descriptor(b.descriptor,editing);
   const payload={mode:b.mode,room,...(b.loginEnabled===undefined?{}:{loginEnabled:b.loginEnabled})};
   if(b.mode==='independent'){
    if(!name(b.spaceName))throw Error('請填獨立主播空間名稱（最多 100 字）');
    if(b.spaceId!==undefined)throw Error('獨立主播不需要選擇所屬廳');
    payload.spaceName=b.spaceName.trim();payload.settings=blankRoomSettings();
   }else{
    if(!id(b.spaceId))throw Error('請先選擇空間');
    payload.spaceId=b.spaceId;
    if(!editing)payload.settings=b.spaceId==='space-001'?{...structuredClone(defaults),tags:[]}:blankRoomSettings();
    if(b.expectedRevision!==undefined){if(!Number.isSafeInteger(b.expectedRevision)||b.expectedRevision<0)throw Error('管理操作格式不正確');payload.expectedRevision=b.expectedRevision;}
   }
   return rpc('papa_management_provision_streamer',{subject,operation:op,payload,password:pw,auth_user:adminUser||null});
  },
  async login(b,who){
   const subject=requirePresident(who),op=operation(b),pw=validPassword(b.password);
   if(!id(b.spaceId)||!id(b.streamerId)||typeof b.enabled!=='boolean')throw Error('主播資料格式錯誤');
   return rpc('papa_management_streamer_login',{subject,operation:op,payload:{spaceId:b.spaceId,streamerId:b.streamerId,enabled:b.enabled},password:pw,auth_user:adminUser||null});
  },
  async loginStatus(b,who){
   const subject=requirePresident(who);
   if(!id(b.spaceId)||!id(b.streamerId))throw Error('主播資料格式錯誤');
   const result=await rpc('papa_management_streamer_login_status',{subject,requested_space:b.spaceId,requested_streamer:b.streamerId});
   if(typeof result?.exists!=='boolean'||typeof result?.enabled!=='boolean')throw Error('主播登入狀態尚未確認');
   return result;
  },
  async readiness(b,who){
   const subject=requirePresident(who);
   if(!id(b.spaceId))throw Error('管理查詢格式不正確');
   return rpc('papa_management_space_readiness',{subject,requested_space:b.spaceId});
  },
  async deleteReview(b,who){
   const subject=requirePresident(who);
   if(!id(b.spaceId)||b.streamerId!=null&&!id(b.streamerId))throw Error('管理查詢格式不正確');
   return rpc('papa_management_delete_review',{subject,requested_space:b.spaceId,requested_streamer:b.streamerId||null});
  },
  async remove(b,who){
   const subject=requirePresident(who),op=operation(b);
   if(!id(b.spaceId)||b.streamerId!=null&&!id(b.streamerId)||typeof b.confirmationToken!=='string'||!/^[a-f0-9]{32}$/.test(b.confirmationToken)
    ||typeof b.confirmedName!=='string'||b.confirmedName.length>100)throw Error('刪除確認資料不正確');
   return rpc('papa_management_delete',{subject,operation:op,payload:{spaceId:b.spaceId,...(b.streamerId?{streamerId:b.streamerId}:{}),
    confirmationToken:b.confirmationToken,confirmedName:b.confirmedName}});
  },
 };
}
;return {createManagementProvision,MANAGEMENT_PROVISION_MESSAGES};})();
const {createThemeApi}=(()=>{// Theme operations for streamer and hall homepages.
// Writes happen only on an explicit save/publish/upload; previews never call here.

const themeSpaceId=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/i.test(value);
const themeRoomId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(value);
// Upload ceilings sit above the compression targets so a detailed picture is
// never forced into visible blur, while still rejecting raw photos.
const themeUploadLimit={background:900*1024,banner:800*1024,card:600*1024,decor:500*1024};
const themeHex=bytes=>[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
const themeIsWebp=bytes=>bytes.length>12&&String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WEBP';

function createThemeApi({api,storage,publicBase,isSuper,isManager,managerRoom,now=()=>Date.now()}){
 // Theme files must be this project's own Storage objects, never another host.
 const assetPrefix=publicBase+'/storage/v1/object/public/papa-photos/themes/';
 const ownAssets=theme=>{if(themeImageUrls(theme).some(u=>!u.startsWith(assetPrefix)))throw Error('圖片尚未上傳完成，請重新選擇圖片');};
 async function streamerFeatures(roomId){
  const rows=await api('/rest/v1/papa_streamer_plans?streamer_id=eq.'+encodeURIComponent(roomId)+'&select=plan,status,valid_until,features&limit=1');
  return {plan:rows?.[0]||null,features:themePlanFeatures(rows?.[0],now())};
 }
 async function hallFeatures(spaceId){
  const rows=await api('/rest/v1/papa_space_entitlements?space_id=eq.'+encodeURIComponent(spaceId)+'&feature_key=in.('+THEME_HALL_FEATURES.join(',')+')&enabled=eq.true&select=feature_key');
  return (Array.isArray(rows)?rows:[]).map(r=>r.feature_key).filter(f=>THEME_HALL_FEATURES.includes(f));
 }
 async function canEditHall(who,spaceId){
  if(!themeSpaceId(spaceId))throw Error('廳的範圍不正確');
  if(isSuper(who))return true;
  if(!who?.accountId)return false;
  // Hall identity is checked separately from any streamer plan.
  const rows=await api('/rest/v1/papa_space_memberships?account_id=eq.'+encodeURIComponent(who.accountId)+'&space_id=eq.'+encodeURIComponent(spaceId)+'&role=eq.space_admin&status=eq.active&select=id&limit=1');
  return Array.isArray(rows)&&rows.length===1;
 }
 const deny=missing=>{if(missing.length)throw Error(THEME_LOCKED_MESSAGE);};
 async function hallPolicies(spaceId){
  const rows=await api('/rest/v1/papa_space_policies?space_id=eq.'+encodeURIComponent(spaceId)+'&policy_key=in.(hall_theme,hall_theme_draft)&select=policy_key,value,revision');
  const pick=key=>{const row=(rows||[]).find(r=>r.policy_key===key);return row&&row.value&&Object.keys(row.value).length?{theme:themeNormalize(row.value,{hall:true}),revision:Number(row.revision)}:{theme:null,revision:row?Number(row.revision):0};};
  return {published:pick('hall_theme'),draft:pick('hall_theme_draft')};
 }
  // Published + draft for one streamer, read as a tiny JSON projection rather
 // than the whole room snapshot.
 async function streamerThemes(roomId){
  const key=JSON.stringify(String(roomId));
  const rows=await api('/rest/v1/papa_v2_entities?kind=eq.meta&id=eq.1&select='+encodeURIComponent('t:data->streamerSettings->'+key+'->theme,d:data->streamerSettings->'+key+'->themeDraft')+'&limit=1');
  return {published:rows?.[0]?.t||null,draft:rows?.[0]?.d||null};
 }
 return {
  // Called by the generic settings mutation before the commit. `before` is the
  // stored room settings; `payload` the requested settings change.
  async authorizeStreamerSettings(who,room,before,payload){
   if(!payload||typeof payload!=='object')return;
   const keys=['theme','themeDraft'].filter(k=>Object.hasOwn(payload,k));
   if(!keys.length)return;
   const previous=new Set([...themeImageUrls(before?.theme),...themeImageUrls(before?.themeDraft)]);
   let theme=false,images=false;
   for(const key of keys){
    if(themeSame(before?.[key]??null,payload[key]??null))continue;
    theme=true;
    if(themeImageUrls(payload[key]).some(u=>!previous.has(u)))images=true;
    ownAssets(themeValidate(payload[key],{owner:room.id}));
   }
   if(!theme||isSuper(who))return;
   deny(themeSaveRequirements({theme,images},(await streamerFeatures(room.id)).features));
  },
  async access(who,b){
   const room=await managerRoom(who,b.streamer||'papa'),space=room.spaceId||'space-001',streamer=await streamerFeatures(room.id);
   const hall=await canEditHall(who,space);
   return {streamerId:room.id,spaceId:space,president:isSuper(who),
    streamer:{features:isSuper(who)?[...THEME_STREAMER_FEATURES]:streamer.features,granted:streamer.features},
    hall:{editable:hall,features:hall?(isSuper(who)?[...THEME_HALL_FEATURES]:await hallFeatures(space)):[]}};
  },
  async upload(who,b){
   const role=b.role,target=b.target==='hall'?'hall':'streamer';
   if(!Object.hasOwn(THEME_IMAGE_ROLES,role))throw Error('圖片用途不正確');
   let owner;
   if(target==='hall'){
    if(!await canEditHall(who,b.spaceId))throw Error('只有平台總裁或該廳管理員可以修改廳首頁');
    if(!isSuper(who))deny((await hallFeatures(b.spaceId)).includes('theme_hall_images')?[]:['theme_hall_images']);
    owner=b.spaceId;
   }else{
    if(!isManager(who))throw Error('請先登入管理');
    const room=await managerRoom(who,b.streamer||'papa');owner=room.id;
    if(!isSuper(who))deny((await streamerFeatures(room.id)).features.includes('theme_streamer_images')?[]:['theme_streamer_images']);
   }
   if(b.mime!=='image/webp'||typeof b.image!=='string'||b.image.length>Math.ceil(themeUploadLimit[role]*4/3)+8)throw Error('圖片過大，請重新選擇或降低尺寸');
   const bytes=Uint8Array.from(atob(b.image),c=>c.charCodeAt(0));
   if(!themeIsWebp(bytes)||bytes.length>themeUploadLimit[role])throw Error('請使用壓縮後的圖片');
   // Content-addressed path: the same picture is stored once per owner and is
   // immutable, so browsers and the CDN can cache it for a year.
   const hash=themeHex(await crypto.subtle.digest('SHA-256',bytes)),path='themes/'+(target==='hall'?'h':'s')+'/'+owner+'/'+hash+'.webp';
   const r=await storage('/storage/v1/object/papa-photos/'+path,{method:'POST',headers:{'Content-Type':'image/webp','cache-control':'max-age=31536000','x-upsert':'false'},body:bytes});
   let reused=false;
   if(!r.ok){const text=await r.text().catch(()=>'');if(r.status===409||/Duplicate|already exists/i.test(text))reused=true;else throw Error('圖片上傳失敗，請稍後再試');}
   return {url:publicBase+'/storage/v1/object/public/papa-photos/'+path,bytes:bytes.length,reused};
  },
  // Deletes only files no published theme or draft of this owner refers to.
  async cleanup(who,b){
   const target=b.target==='hall'?'hall':'streamer';let owner,referenced;
   if(target==='hall'){if(!await canEditHall(who,b.spaceId))throw Error('只有平台總裁或該廳管理員可以修改廳首頁');owner=b.spaceId;const p=await hallPolicies(owner);referenced=[...themeImageUrls(p.published.theme),...themeImageUrls(p.draft.theme)];}
   else{const room=await managerRoom(who,b.streamer||'papa');owner=room.id;const t=await streamerThemes(owner);referenced=[...themeImageUrls(t.published),...themeImageUrls(t.draft)];}
   const keep=new Set(referenced.map(u=>themeAsset(u)?.hash).filter(Boolean)),prefix='themes/'+(target==='hall'?'h':'s')+'/'+owner+'/';
   const r=await storage('/storage/v1/object/list/papa-photos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefix,limit:1000,offset:0})});
   if(!r.ok)throw Error('暫時無法讀取圖片清單');
   const files=(await r.json()).filter(f=>/^[a-f0-9]{64}\.webp$/.test(f?.name||''));
   // A freshly uploaded image may belong to a save still in flight.
   let stale=files.filter(f=>!keep.has(f.name.slice(0,64))&&!(Date.parse(f.created_at)>now()-86400000));
   // Second, site-wide check: a copied streamer or any hall may still use it.
   if(stale.length){const used=new Set(await api('/rest/v1/rpc/papa_theme_assets_in_use',{asset_hashes:stale.map(f=>f.name.slice(0,64))})||[]);stale=stale.filter(f=>!used.has(f.name.slice(0,64)));}
   if(b.dryRun!==false)return {total:files.length,referenced:files.length-stale.length,removable:stale.length,bytes:stale.reduce((n,f)=>n+(Number(f.metadata?.size)||0),0)};
   if(stale.length){const d=await storage('/storage/v1/object/papa-photos',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:stale.map(f=>prefix+f.name)})});if(!d.ok)throw Error('清理失敗，圖片均未變更');}
   return {total:files.length,removed:stale.length};
  },
  async hallPublic(b){
   if(!themeSpaceId(b.spaceId))throw Error('廳的範圍不正確');
   const rows=await api('/rest/v1/papa_space_policies?space_id=eq.'+encodeURIComponent(b.spaceId)+'&policy_key=eq.hall_theme&select=value,revision&limit=1');
   const row=rows?.[0];return {theme:row?.value&&Object.keys(row.value).length?themeNormalize(row.value,{hall:true}):null,revision:row?Number(row.revision):0};
  },
  async hallEdit(who,b){
   if(!await canEditHall(who,b.spaceId))throw Error('只有平台總裁或該廳管理員可以修改廳首頁');
   const policies=await hallPolicies(b.spaceId);
   return {...policies,features:isSuper(who)?[...THEME_HALL_FEATURES]:await hallFeatures(b.spaceId)};
  },
  async hallSave(who,b){
   if(!await canEditHall(who,b.spaceId))throw Error('只有平台總裁或該廳管理員可以修改廳首頁');
   if(!['draft','publish'].includes(b.mode))throw Error('儲存方式不正確');
   const next=themeValidate(b.theme??null,{hall:true,owner:b.spaceId}),current=await hallPolicies(b.spaceId);ownAssets(next);
   const before=b.mode==='publish'?current.published.theme:current.draft.theme;
   if(themeSame(before,next)&&b.mode==='draft')return {saved:false,...current};
   if(!isSuper(who)){
    const previous=new Set([...themeImageUrls(current.published.theme),...themeImageUrls(current.draft.theme)]);
    deny(themeSaveRequirements({theme:true,images:themeImageUrls(next).some(u=>!previous.has(u))},await hallFeatures(b.spaceId),{hall:true}));
   }
   // One RPC: publishing writes the live theme and clears the draft atomically.
   await api('/rest/v1/rpc/papa_theme_hall_save',{requested_space:b.spaceId,save_mode:b.mode,theme_value:next||{},actor_account:who?.accountId||null});
   return {saved:true,...await hallPolicies(b.spaceId)};
  },
  async plans(who,b){
   if(!isSuper(who)||!who.accountId)throw Error('僅限 PA Party總裁');
   const room=await managerRoom(who,b.streamer||'papa'),space=room.spaceId||'space-001';
   if(b.save){
    const plan=themePlanInput(b.plan),hall=Array.isArray(b.hallFeatures)?[...new Set(b.hallFeatures)]:null;
    if(hall&&hall.some(f=>!THEME_HALL_FEATURES.includes(f)))throw Error('廳主題功能代碼不正確');
    await api('/rest/v1/rpc/papa_theme_plan_save',{requested_room:room.id,requested_plan:plan.plan,requested_status:plan.status,requested_valid_until:plan.valid_until,requested_features:plan.features,
     actor_account:who.accountId,hall_space:hall?space:null,hall_features:hall||[]});
   }
   const streamer=await streamerFeatures(room.id);
   return {streamerId:room.id,spaceId:space,plan:streamer.plan,effective:streamer.features,hallFeatures:await hallFeatures(space)};
  }
 };
}
;return {createThemeApi};})();
const {createZodiacApi}=(()=>{// 12.06-ZODIAC.2 每日星座運勢 × 音樂指南：純函式（前端與 Edge Function 共用，方便測試）。
// 運勢僅供娛樂；音樂指南只輸出「既有歌曲標籤」，不新增標籤系統。
const SIGNS=[
 {key:'aries',name:'牡羊座',symbol:'♈',from:'03-21',to:'04-19'},
 {key:'taurus',name:'金牛座',symbol:'♉',from:'04-20',to:'05-20'},
 {key:'gemini',name:'雙子座',symbol:'♊',from:'05-21',to:'06-20'},
 {key:'cancer',name:'巨蟹座',symbol:'♋',from:'06-21',to:'07-22'},
 {key:'leo',name:'獅子座',symbol:'♌',from:'07-23',to:'08-22'},
 {key:'virgo',name:'處女座',symbol:'♍',from:'08-23',to:'09-22'},
 {key:'libra',name:'天秤座',symbol:'♎',from:'09-23',to:'10-22'},
 {key:'scorpio',name:'天蠍座',symbol:'♏',from:'10-23',to:'11-21'},
 {key:'sagittarius',name:'射手座',symbol:'♐',from:'11-22',to:'12-21'},
 {key:'capricorn',name:'摩羯座',symbol:'♑',from:'12-22',to:'01-19'},
 {key:'aquarius',name:'水瓶座',symbol:'♒',from:'01-20',to:'02-18'},
 {key:'pisces',name:'雙魚座',symbol:'♓',from:'02-19',to:'03-20'}
];
const SIGN_NAMES=SIGNS.map(s=>s.name);
const signByName=name=>SIGNS.find(s=>s.name===name)||null;

// 玩家生日只存 MM-DD（welcome.js 的 birthdayValue）。換算不到就回 null，絕不猜測。
function signFromBirthday(md){
 const m=/^(\d\d)-(\d\d)$/.exec(String(md||''));if(!m)return null;
 const mo=+m[1],da=+m[2],dim=[31,29,31,30,31,30,31,31,30,31,30,31];
 if(mo<1||mo>12||da<1||da>dim[mo-1])return null;
 const key=md;
 for(const s of SIGNS){
  if(s.from<=s.to){if(key>=s.from&&key<=s.to)return s;}
  else if(key>=s.from||key<=s.to)return s;
 }
 return null;
}

// 日期一律以台灣時區為準（UTC+8，無日光節約）。
const taipeiDay=(t=Date.now())=>new Date(t+8*36e5).toISOString().slice(0,10);

const clip=(v,max)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const stars=v=>{const n=Math.round(Number(v));return Number.isFinite(n)&&n>=1&&n<=5?n:null;};
const FACETS=[['overall','今日整體運勢'],['love','愛情運勢'],['work','工作／學業運勢'],['money','財運'],['social','人際關係']];
const FACET_LABELS=Object.fromEntries(FACETS);

function buildPrompt(day,signName,vocabulary=[]){
 const sign=signByName(signName);if(!sign)throw Error('未知的星座');
 const tags=vocabulary.slice(0,80).join('、');
 return `你是華語直播間「PA Party」的每日星座運勢編輯，使用台灣繁體中文，語氣溫柔、有趣、不浮誇。
今天是 ${day}（台灣時間）。請只替「${sign.name}」產生今天的運勢，以及適合今天聽的音樂方向。

運勢規則：
- 內容要依「${sign.name}」的特質與今天的日期量身撰寫，有具體分析，不要使用固定罐頭句。
- 每個面向（整體、愛情、工作／學業、財運、人際）都要有 stars（1 到 5 的整數）與 30～90 字的具體文字分析。
- mood 是「今日情緒與心理狀態的娛樂性解讀」，不是心理診斷，不要宣稱知道對方真實心理。
- caution（今日注意事項）、advice（今日建議）各 20～70 字。headline 是 8～20 字的一句話總評。
- luckyColor 是顏色名稱，luckyNumber 是 1～99 的整數。
- 一切僅供娛樂，不要描述成科學預測或保證會發生的事，不要提到投資建議、醫療建議。

音樂指南規則（music）：
- 根據今天的運勢推導適合的音樂：mood（情緒，2～8 字）、atmosphere（氛圍，4～20 字）、genres（曲風 1～4 個）、tempo（節奏，例如「慢板」「中速」「輕快」「強節奏」）。
- prefer 是「優先匹配的歌曲標籤」，exclude 是「不優先或排除的標籤」。兩者都只能從下面的現有標籤清單中挑選，不可自創；prefer 挑 2～5 個，依重要度排序；exclude 挑 0～3 個。
- 現有標籤清單：${tags||'（目前沒有標籤，prefer 與 exclude 請回傳空陣列）'}
- why 用 30～80 字說明為什麼今天適合這些音樂。

只輸出 JSON，不要任何說明文字。格式：
{"sign":"${sign.name}","headline":"","overall":{"stars":3,"text":""},"love":{"stars":3,"text":""},"work":{"stars":3,"text":""},"money":{"stars":3,"text":""},"social":{"stars":3,"text":""},"mood":"","caution":"","advice":"","luckyColor":"","luckyNumber":7,"music":{"mood":"","atmosphere":"","genres":[""],"tempo":"","prefer":[""],"exclude":[""],"why":""}}`;
}

// 驗證並整理 AI 回傳的單一星座；不合格就拒絕（不快取壞資料）。
function normalizeSign(raw,signName,vocabulary=[]){
 let item=raw;if(typeof raw==='string'){try{item=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g,''));}catch{throw Error('AI 回傳格式不正確');}}
 const sign=signByName(signName);if(!sign)throw Error('未知的星座');
 if(!item||typeof item!=='object'||clip(item.sign,10)!==sign.name)throw Error('AI 回傳的星座不符');
 const vocab=new Set(vocabulary);
 const out={headline:clip(item.headline,40),mood:clip(item.mood,200),caution:clip(item.caution,200),advice:clip(item.advice,200),luckyColor:clip(item.luckyColor,20),luckyNumber:Math.round(Number(item.luckyNumber))};
 for(const [key] of FACETS){const f=item[key],s=stars(f?.stars),text=clip(f?.text,220);if(s===null||text.length<12)throw Error('「'+FACET_LABELS[key]+'」內容不完整');out[key]={stars:s,text};}
 if(out.headline.length<4||out.mood.length<12||out.caution.length<8||out.advice.length<8||!out.luckyColor||!(out.luckyNumber>=1&&out.luckyNumber<=99))throw Error('運勢欄位不完整');
 const m=item.music||{},list=(v,max,n)=>(Array.isArray(v)?v:[]).map(x=>clip(x,max)).filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).slice(0,n);
 const prefer=list(m.prefer,50,8).filter(t=>vocab.has(t)).slice(0,5),exclude=list(m.exclude,50,8).filter(t=>vocab.has(t)&&!prefer.includes(t)).slice(0,3);
 const music={mood:clip(m.mood,20),atmosphere:clip(m.atmosphere,40),genres:list(m.genres,20,4),tempo:clip(m.tempo,20),prefer,exclude,why:clip(m.why,200)};
 if(!music.mood||!music.atmosphere||!music.tempo||music.why.length<12||!music.genres.length)throw Error('音樂指南不完整');
 if(vocab.size&&!prefer.length)throw Error('音樂指南沒有可用的標籤');
 return {sign:sign.name,symbol:sign.symbol,...out,music};
}

// 只把「情緒／曲風」類的現有標籤交給 AI：去掉表情符號、主播自用管理標籤與不適合當今日運勢方向的標籤。
const NOT_MUSIC_MOOD=new Set(['新練','不熟','終極系列','怕怕原創曲','性感','宗教','求財','驚悚','詭譎','AI','生死','選秀','節慶','家鄉']);
const usableTags=list=>(Array.isArray(list)?list:[]).map(t=>String(t??'').trim()).filter((t,i,a)=>t&&a.indexOf(t)===i&&/^[\u4e00-\u9fffA-Za-z0-9&+ ]{1,20}$/.test(t)&&![...NOT_MUSIC_MOOD].some(x=>t.includes(x)));

// 標籤放寬：先要求前兩個都符合，再逐一單獨放寬；不會回傳「沒有任何標籤」的條件。
function relaxedTagSets(prefer,max=6){
 const p=[...new Set((prefer||[]).filter(Boolean))],sets=[];
 if(p.length>=2)sets.push([p[0],p[1]]);
 for(const t of p)sets.push([t]);
 return sets.slice(0,max);
}

// 點歌／提歌可用狀態（前端第一層；真正送出時伺服器會再驗證）。
// 本系統的「在線」＝主播狀態不是「暫停點歌」；存歌＝該玩家在該主播的存歌餘額。
function requestAbility({status,storedCredits,creditCost=1}){
 if(status==='paused')return {live:false,saved:false,reason:'主播暫停點歌中'};
 const cost=Number.isFinite(Number(creditCost))&&Number(creditCost)>0?Number(creditCost):1;
 const saved=Number(storedCredits)>=cost;
 return {live:true,saved,reason:saved?'':'沒有足夠的存歌可提'};
}

function recommendReason(music,matched){
 const m=matched?.length?'符合「'+matched.join('、')+'」':'';
 return [music?.mood?'今天偏向「'+music.mood+'」':'',m,music?.tempo?'節奏'+music.tempo:''].filter(Boolean).join('，')+'。';
}

// 12.05-ZODIAC.1 每日星座運勢（Edge Function 端）。
// 只有「有人點開」才生成：玩家只算自己的星座，主播點哪個才算哪個；算過的當天直接讀快取。
// Gemini 金鑰只放在後端 Secrets（GEMINI_API_KEY）；只送「日期＋星座名＋現有標籤名稱」，不送任何玩家資料。

const enc=encodeURIComponent;
const MODEL_OK=/^[a-z0-9][a-z0-9.\-]{0,60}$/i;

function createZodiacApi({api,env=()=>undefined,fetchImpl=globalThis.fetch,now=()=>Date.now()}){
 async function playerSign(who){
  const rows=await api('/rest/v1/papa_v2_entities?kind=eq.players&space_id=eq.'+enc(who.spaceId||'space-001')+'&data-%3E%3EplayerId=eq.'+enc(who.playerId)+'&select=birthday:data-%3E%3Ebirthday&limit=1');
  return signFromBirthday(Array.isArray(rows)?rows[0]?.birthday:null);
 }
 // 型號會隨 Google 汰換：依序嘗試，只有「找不到型號」（404）才換下一個；429 額度用完或其他錯誤就停止。
 const MODELS=['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-2.5-flash'];
 let workingModel='';
 async function callGemini(day,sign,vocabulary){
  const key=env('GEMINI_API_KEY'),custom=env('GEMINI_MODEL')||'';
  if(env('ZODIAC_AI_DISABLED')==='true'||!key)throw Error('AI_UNAVAILABLE');
  const list=[...new Set([workingModel,custom,...MODELS].filter(m=>m&&MODEL_OK.test(m)))];
  for(const model of list){
   const generationConfig={responseMimeType:'application/json',temperature:1,maxOutputTokens:8192};
   if(/^gemini-2\.5-flash/.test(model))generationConfig.thinkingConfig={thinkingBudget:0};
   const response=await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{role:'user',parts:[{text:buildPrompt(day,sign,vocabulary)}]}],generationConfig})});
   if(response.status===404){if(workingModel===model)workingModel='';continue;}
   if(!response.ok)throw Error('AI_HTTP_'+response.status);
   workingModel=model;
   const body=await response.json(),text=body?.candidates?.[0]?.content?.parts?.filter(p=>!p?.thought).map(p=>p?.text||'').join('')||'';
   if(!text)throw Error('AI_EMPTY');
   return text;
  }
  throw Error('AI_NO_MODEL');
 }
 async function ensure(day,sign){
  const claim=await api('/rest/v1/rpc/papa_zodiac_claim',{p_day:day,p_sign:sign});
  if(claim?.action==='ready')return {status:'ready',day,sign,fortune:claim.fortune};
  if(claim?.action==='wait')return {status:'generating',day,sign};
  if(claim?.action!=='generate')return {status:'unavailable',day,sign};
  try{
   const vocabulary=usableTags(await api('/rest/v1/rpc/papa_zodiac_tag_vocabulary',{p_limit:80}));
   const fortune=normalizeSign(await callGemini(day,sign,vocabulary),sign,vocabulary);
   await api('/rest/v1/rpc/papa_zodiac_finish',{p_day:day,p_sign:sign,p_fortune:fortune});
   return {status:'ready',day,sign,fortune};
  }catch(error){
   try{await api('/rest/v1/rpc/papa_zodiac_fail',{p_day:day,p_sign:sign});}catch{}
   console.warn('zodiac generation failed',sign,String(error?.message||error).slice(0,80));
   return {status:'unavailable',day,sign};
  }
 }
 // 玩家：一律以登入者自己的生日換算星座，忽略前端傳來的任何星座。
 // 主播／總裁：可指定任一星座；沒指定就只回「哪些星座今天已有結果」（不叫 AI）。
 async function get(who,b){
  if(!who)throw Error('請先登入');
  const day=taipeiDay(now());
  if(who.role==='player'){
   if(!who.playerId)throw Error('請先登入玩家');
   const sign=await playerSign(who);
   if(!sign)return {status:'needBirthday',day};
   return ensure(day,sign.name);
  }
  if(who.role!=='streamer_admin'&&who.role!=='super_admin')throw Error('沒有查看星座運勢的權限');
  if(b?.sign===undefined||b?.sign===null){
   const ready=await api('/rest/v1/rpc/papa_zodiac_ready_signs',{p_day:day});
   return {status:'overview',day,ready:Array.isArray(ready)?ready.filter(n=>SIGN_NAMES.includes(n)):[]};
  }
  if(typeof b.sign!=='string'||!signByName(b.sign))throw Error('星座不正確');
  return ensure(day,b.sign);
 }
 return {get};
}
;return {createZodiacApi};})();
const {managementRpcRequest}=(()=>{// This runs only inside the service adapter, after the Edge built RPC arguments
// from its verified actor. Caller request bodies never enter this function raw.
const guarded=new Set(['papa_catalog_import_link_batch','papa_catalog_link_room_song','papa_catalog_report_issue','papa_catalog_language_filter_save','papa_catalog_lyric_choice','papa_catalog_batch_add','papa_achievement_visibility_set','papa_achievement_manual_grant','papa_achievement_manual_grant_batch','papa_achievement_revoke','papa_manage_player_extra_quota','papa_public_route_save']);
function managementRpcRequest(path,body,verifiedContext){
 const name=/^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(path)?.[1];
 if(!guarded.has(name))return {path,body};
 let context=verifiedContext||body?.actor_context;
 if(!context&&typeof body?.actor_id==='string'&&body.actor_id.startsWith('verified:')){
  try{context=JSON.parse(body.actor_id.slice(9));}catch{throw Error('管理登入身分尚未確認');}
 }
 if(context?.role!=='streamer_admin')return {path,body};
 if(!context.account_id||!context.actor_streamer_id||!context.space_id)throw Error('管理登入身分尚未確認');
 return {path:'/rest/v1/rpc/papa_management_guarded_rpc',body:{rpc_name:name,arguments:body,actor_context:context}};
}
;return {managementRpcRequest};})();
const {readManagementSession}=(()=>{// Management capability is separate from the authenticated business role.
// Only the Edge-verified Account is used; no caller-selected actor is accepted.
async function readManagementSession(api,who){
 if(!who||typeof who.accountId!=='string'||!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(who.accountId))throw Error('請先登入');
 if(who.role!=='super_admin')return {version:1,allowed:false,president:false,permissions:{streamers:false,administrators:false,reports:false},sections:[]};
 const result=await api('/rest/v1/rpc/papa_management_session',{subject:who.accountId});
 const value=validateManagementSession(result);if(!value.president)return {version:1,allowed:false,president:false,permissions:{streamers:false,administrators:false,reports:false},sections:[]};return value;
}
function validateManagementSession(result){
 const permitted=['overview','halls','streamers','accounts','cleanup'],permissions=result?.permissions;
 if(!result||result.version!==1||typeof result.allowed!=='boolean'||typeof result.president!=='boolean'
  ||!permissions||['streamers','administrators','reports'].some(key=>typeof permissions[key]!=='boolean')
  ||!Array.isArray(result.sections)||result.sections.length>5||new Set(result.sections).size!==result.sections.length
  ||result.sections.some(section=>!permitted.includes(section)))throw Error('管理權限尚未確認');
 const expected=[];
 if(permissions.streamers||permissions.administrators||permissions.reports)expected.push('overview');
 if(permissions.streamers||permissions.administrators)expected.push('halls');
 if(permissions.streamers)expected.push('streamers');
 if(permissions.administrators)expected.push('accounts');
 if(permissions.streamers)expected.push('cleanup');
 if(result.allowed!==(expected.length>0)||JSON.stringify(result.sections)!==JSON.stringify(expected)
  ||result.president&&(!permissions.streamers||!permissions.administrators||!permissions.reports))throw Error('管理權限尚未確認');
 // Project known fields: unexpected backend data never becomes a second auth
 // identity or exposes account/session/credential fields to the client.
 return {version:1,allowed:result.allowed,president:result.president,
  permissions:{streamers:permissions.streamers,administrators:permissions.administrators,reports:permissions.reports},sections:[...result.sections]};
}
;return {readManagementSession};})();
const {managerPermissionRequirement}=(()=>{// Granular permissions are checked in addition to the established actor/room ACL.
// Unknown manager operations require the full permission set, so a new endpoint
// cannot accidentally become available to a narrowly delegated account.
const songs=new Set(['songSearch','catalogTemplates','catalogConfirmed','catalogCandidates','catalogCandidate','catalogReview','catalogAction','catalogLink','catalogUnlink','catalogReport','catalogLyrics','lyrics','songLyrics','newPracticePage','favoriteAudience']);
const reports=new Set(['events','activityPage','listeningHistoryPage']);
const accountOnly=new Set(['deviceRegister','deviceRefresh','deviceLogout','deviceSwitchSpace','deviceSpacePreferences','nativePushRegister','nativePushDisable','changeManagerPassword','platformManagementSession','platformManagementDetail','platformManageSpace','platformManagementDirectory','platformManagementDependencies','platformStreamerSave','platformDirectory','spaces','spaceResolve','spaceEntry','publicHallTheme','hallThemeEdit','hallThemeSave']);
const songActions=new Set(['song','songsBulk','restoreSongEdits','lyrics','newPracticeSet','newPracticeOrder','songOrder','wishAdmin']);
const queueActions=new Set(['queue','onBehalf','streamerDraw','queueOrder']);
const playerActions=new Set(['player','ledger','allocate','extraQuota','crown','card']);
function managerPermissionRequirement(body){
 const op=body?.op;
 if(accountOnly.has(op)||typeof op==='string'&&/^(chat|board|notice|notification)/i.test(op))return null;
 if(op==='publicRouteSettings'||op==='publicRouteCheck'||op==='publicRouteSave')return 'all';
 if(songs.has(op)||typeof op==='string'&&op.startsWith('catalog'))return 'songs';
 if(reports.has(op))return 'reports';
 if(op==='achievementCollection')return null;
 if(typeof op==='string'&&/^(achievement|medal)/.test(op))return 'players';
 if(op==='playerManagementPage'||op==='playerProvision'||op==='playersArchive'||op==='playerArchive')return 'players';
 if(op==='mutate'){
  const type=body.action?.type;
  if(songActions.has(type))return 'songs';
  if(queueActions.has(type))return 'queue';
  if(playerActions.has(type))return 'players';
  if(type==='settings')return 'all';
  if(type==='streamer')return 'streamers';
 }
 return 'all';
}
;return {managerPermissionRequirement};})();
const badgeCatalogModule=(()=>{// Approved workbook SHA256 327f75180472cb3a2f6355d593b22fcca7da9f03baa231d06dcb9b63ec915710; latest confirmed dialogue overrides raw cells.
const BADGE_CATALOG=Object.freeze([
  {
    "id": "P01",
    "code": "first_live",
    "name": "今日第一點",
    "emoji": "🔥",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "當日第一位有效現點者，保留名額，完成該次演唱後授予。",
    "sourceRow": 6
  },
  {
    "id": "P02",
    "code": "night",
    "name": "夜貓點歌台",
    "emoji": "🌙",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "23:00–隔日05:00現點5首且完成演唱。",
    "sourceRow": 7
  },
  {
    "id": "P03",
    "code": "no_sleep",
    "name": "今晚不睡",
    "emoji": "🍻",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "01:00–05:00現點累積5首；直接新增存歌、未唱及轉存也算，同筆不重複計。",
    "sourceRow": 8
  },
  {
    "id": "P04",
    "code": "big_requester",
    "name": "點歌大戶",
    "emoji": "🚩",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "3日內現點累積100首；直接新增存歌、未唱及轉存也算，按首數計，達標永久保留。",
    "sourceRow": 9
  },
  {
    "id": "P05",
    "code": "house",
    "name": "把這當自己家",
    "emoji": "🏠",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "rolling30",
    "visibility": "public",
    "condition": "近30個日曆日內15個不同日期現點現唱；按點歌日認列，少於15天撤下。",
    "sourceRow": 10
  },
  {
    "id": "P06",
    "code": "triple",
    "name": "三連發",
    "emoji": "⚡",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "本人順序連續3首現點在30分鐘內，之後全部唱完可取得；本人未唱或轉存中斷，其他玩家不影響。",
    "sourceRow": 11
  },
  {
    "id": "P07",
    "code": "categories",
    "name": "什麼都聽",
    "emoji": "💯",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "本人現點或提歌且唱完，累積至少10個不同歌曲標籤；同歌多標籤全部計入。",
    "sourceRow": 12
  },
  {
    "id": "P08",
    "code": "sad3",
    "name": "今晚有故事",
    "emoji": "💔",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "同場本人順序連續現點5首並唱完，5首共有至少一個標籤；本人未唱或轉存中斷。",
    "sourceRow": 13
  },
  {
    "id": "P09",
    "code": "sweet3",
    "name": "甜度超標",
    "emoji": null,
    "category": "點歌",
    "scope": "streamer",
    "retired": true,
    "lifetime": "show",
    "visibility": "public",
    "condition": "同晚連續現場點3首甜歌／戀愛歌",
    "sourceRow": 14
  },
  {
    "id": "P10",
    "code": "ancient3",
    "name": "穿越人士",
    "emoji": null,
    "category": "點歌",
    "scope": "streamer",
    "retired": true,
    "lifetime": "show",
    "visibility": "public",
    "condition": "同晚現場點3首古風歌",
    "sourceRow": 15
  },
  {
    "id": "P11",
    "code": "cold30",
    "name": "冷門守護者",
    "emoji": "🧊",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "同主播所有玩家中，距同名歌上一次完成演唱超過30天；本次唱完時達標即可，從未唱完者排除。",
    "sourceRow": 16
  },
  {
    "id": "P12",
    "code": "popular_show",
    "name": "大家都在點",
    "emoji": "🔥",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "show",
    "visibility": "public",
    "condition": "每19:00結算前場最多不同玩家點的同名歌，至少2位；並列歌曲各取最後一位已唱完者，保留到再下一次19:00。",
    "sourceRow": 17
  },
  {
    "id": "P13",
    "code": "same_song_show",
    "name": "英雄所見略同",
    "emoji": "🤝",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "show",
    "visibility": "public",
    "condition": "同場同名歌至少2位不同玩家各自唱完後開始授予，各位及之後符合者均可取得。",
    "sourceRow": 18
  },
  {
    "id": "P14",
    "code": "dice20",
    "name": "命運選歌王",
    "emoji": "🎰",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "實際使用玩家端骰子點歌或提歌，完成演唱累積20次；主播代骰、主播自骰及自帶不算。",
    "sourceRow": 19
  },
  {
    "id": "P15",
    "code": "dice_repeat",
    "name": "又是你",
    "emoji": "🪃",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "3天內玩家端骰子點同名歌至少4次，4次也必須在這3天內全部完成演唱；主播代骰、主播自骰及自帶不算。",
    "sourceRow": 20
  },
  {
    "id": "P16",
    "code": "streak7",
    "name": "連續報到",
    "emoji": "📆",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "7d",
    "visibility": "public",
    "condition": "連續7個日曆日有本人現點或提歌且唱完；無合格紀錄日即中斷，按點歌或提歌日認列。",
    "sourceRow": 21
  },
  {
    "id": "P17",
    "code": "fan15",
    "name": "鐵粉認證",
    "emoji": "👼",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "連續15個日曆日有本人現點或提歌且唱完；無合格紀錄日即中斷。",
    "sourceRow": 22
  },
  {
    "id": "P18",
    "code": "every_hour",
    "name": "今晚住這了",
    "emoji": "🛋️",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "同場19–20、20–21、21–22、22–23、23–00、00–01六格各至少1首現點或提歌且唱完；依過檔彈窗與主播最後調整歸格，01:00後完成可認列原格。",
    "sourceRow": 23
  },
  {
    "id": "P19",
    "code": "love10",
    "name": "我就愛這首",
    "emoji": "🔁",
    "category": "點歌",
    "scope": "global",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "本人跨主播同名歌現點或提歌且唱完累積15次。",
    "sourceRow": 24
  },
  {
    "id": "P20",
    "code": "dna30",
    "name": "刻進DNA的歌",
    "emoji": "🧬",
    "category": "點歌",
    "scope": "global",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "本人跨主播同名歌現點或提歌且唱完累積30次。",
    "sourceRow": 25
  },
  {
    "id": "P21",
    "code": "explorer",
    "name": "歌單探險家",
    "emoji": "🗺️",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "本人現點或提歌且唱完累積50首不同歌名；骰子、系統自帶及手選自帶均納入。",
    "sourceRow": 26
  },
  {
    "id": "P22",
    "code": "cleaner",
    "name": "歌單清道夫",
    "emoji": "🧹",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "7d",
    "visibility": "public",
    "condition": "玩家端實際骰子點到同主播所有玩家從未點過的同名歌並唱完；曾點但未唱完仍不符合，主播代骰、主播自骰及自帶排除。",
    "sourceRow": 27
  },
  {
    "id": "P23",
    "code": "cold90",
    "name": "古墓派傳人",
    "emoji": "🪦",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "同主播所有玩家中，距同名歌上一次完成演唱超過90天；本次唱完時達標即可，從未唱完者排除。",
    "sourceRow": 28
  },
  {
    "id": "P24",
    "code": "sad5",
    "name": "失戀急診室",
    "emoji": null,
    "category": "點歌",
    "scope": "streamer",
    "retired": true,
    "lifetime": "show",
    "visibility": "public",
    "condition": "同晚現場點5首傷感歌",
    "sourceRow": 29
  },
  {
    "id": "P25",
    "code": "sweet5",
    "name": "戀愛腦發作",
    "emoji": null,
    "category": "點歌",
    "scope": "streamer",
    "retired": true,
    "lifetime": "show",
    "visibility": "public",
    "condition": "同晚現場點5首甜歌／戀愛歌",
    "sourceRow": 30
  },
  {
    "id": "P26",
    "code": "ancient5",
    "name": "今晚夢回古代",
    "emoji": null,
    "category": "點歌",
    "scope": "streamer",
    "retired": true,
    "lifetime": "show",
    "visibility": "public",
    "condition": "同晚現場點5首古風歌",
    "sourceRow": 31
  },
  {
    "id": "P27",
    "code": "moods",
    "name": "人格分裂",
    "emoji": "🎭",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "同場本人現點或提歌且唱完，累積至少4個不同標籤；同歌全部標籤可同時計入。",
    "sourceRow": 32
  },
  {
    "id": "P28",
    "code": "all_tags",
    "name": "什麼都來一點",
    "emoji": "🌈",
    "category": "點歌",
    "scope": "global",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "本人跨主播現點或提歌且唱完，累積至少20個不同標籤keyword；相同keyword只計1個，單曲可累計多標籤，達標永久保留。",
    "sourceRow": 33
  },
  {
    "id": "P29",
    "code": "comeback",
    "name": "突然殺出來",
    "emoji": "🧨",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "前14個日曆日無現點、直接新增存歌或提歌，回歸第一場現點5首且同場唱完。",
    "sourceRow": 34
  },
  {
    "id": "P30",
    "code": "attendance30",
    "name": "全勤寶寶",
    "emoji": "📅",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "30個日曆日內30個不同日期有現點；直接新增存歌也算，未唱也算，提歌不算。",
    "sourceRow": 35
  },
  {
    "id": "P31",
    "code": "regular",
    "name": "釘子戶",
    "emoji": "🧱",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "holding",
    "visibility": "public",
    "condition": "最近30個日曆日至少15天有本人現點或提歌且唱完；按點歌或提歌日認列，動態撤下。",
    "sourceRow": 36
  },
  {
    "id": "P32",
    "code": "popular_history",
    "name": "跟風成功",
    "emoji": "🧲",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "本次點歌前，同主播全部歷史已唱完次數並列第一的同名歌，現點或提歌並唱完。",
    "sourceRow": 37
  },
  {
    "id": "P33",
    "code": "same_artist_show",
    "name": "大家點我也點",
    "emoji": "🐑",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "show",
    "visibility": "public",
    "condition": "同場連續歌曲整段共有至少一位歌手，累計至少3位不同玩家且前三位都唱完後，第三位及之後取得；前兩位可用門檻成立後的新點歌取得。",
    "sourceRow": 38
  },
  {
    "id": "P34",
    "code": "five_players",
    "name": "今晚指定曲",
    "emoji": "🧯",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "show",
    "visibility": "public",
    "condition": "同場同名歌至少5位不同玩家各自完成演唱，五位及之後符合者均可取得。",
    "sourceRow": 39
  },
  {
    "id": "P35",
    "code": "eighth",
    "name": "第3才會爽",
    "emoji": "🥉",
    "category": "點歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "本場第3位不同現點玩家，重複點歌不佔新名次；需同場完成演唱。",
    "sourceRow": 40
  },
  {
    "id": "S01",
    "code": "stock50",
    "name": "囤歌症候群",
    "emoji": "💾",
    "category": "存歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "holding",
    "visibility": "public",
    "condition": "目前未唱掉的存歌達50首",
    "sourceRow": 41
  },
  {
    "id": "S02",
    "code": "stock100",
    "name": "百曲藏家",
    "emoji": "🗃️",
    "category": "存歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "holding",
    "visibility": "public",
    "condition": "目前未唱掉的存歌達100首",
    "sourceRow": 42
  },
  {
    "id": "S03",
    "code": "stock500",
    "name": "曲庫霸主",
    "emoji": "🛎",
    "category": "存歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "holding",
    "visibility": "public",
    "condition": "目前未唱掉的存歌達500首",
    "sourceRow": 43
  },
  {
    "id": "S04",
    "code": "stock1000",
    "name": "千曲帝國",
    "emoji": "🏛️",
    "category": "存歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "holding",
    "visibility": "public",
    "condition": "目前未唱掉的存歌達1,000首",
    "sourceRow": 44
  },
  {
    "id": "R01",
    "code": "saved50",
    "name": "提歌達人",
    "emoji": "📤",
    "category": "提歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "累積成功提歌並完成演唱50首",
    "sourceRow": 45
  },
  {
    "id": "R02",
    "code": "saved100",
    "name": "提歌大戶",
    "emoji": "🚅",
    "category": "提歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "累積成功提歌並完成演唱100首",
    "sourceRow": 46
  },
  {
    "id": "R03",
    "code": "saved500",
    "name": "清庫高手",
    "emoji": "🚚",
    "category": "提歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "累積成功提歌並完成演唱500首",
    "sourceRow": 47
  },
  {
    "id": "R04",
    "code": "saved10",
    "name": "今天很會提",
    "emoji": "⚓",
    "category": "提歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "day",
    "visibility": "public",
    "condition": "本場本人成功提歌且同場唱完10首；當日00:00到期。",
    "sourceRow": 48
  },
  {
    "id": "R05",
    "code": "failure1",
    "name": "差一個名額",
    "emoji": "😭",
    "category": "提歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "首次有效提歌失敗：有可用存歌，該小時已滿且系統阻擋；每人同小時最多1次。",
    "sourceRow": 49
  },
  {
    "id": "R06",
    "code": "failure10",
    "name": "又沒擠進去",
    "emoji": "🚪",
    "category": "提歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "累積10個小時有效提歌失敗；沒存歌、一般錯誤、取消不計。",
    "sourceRow": 50
  },
  {
    "id": "R07",
    "code": "failure50",
    "name": "到底輪到我沒",
    "emoji": "🫠",
    "category": "提歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "累積50個小時有效提歌失敗；沒存歌、一般錯誤、取消不計。",
    "sourceRow": 51
  },
  {
    "id": "R08",
    "code": "after_failure",
    "name": "這次有我",
    "emoji": "🥰",
    "category": "提歌",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "有效提歌失敗後下一個日曆日，成功提同名歌且必須當天唱完。",
    "sourceRow": 52
  },
  {
    "id": "C01",
    "code": "first_mic",
    "name": "今日第一麥",
    "emoji": "🥇",
    "category": "演唱",
    "scope": "streamer",
    "retired": false,
    "lifetime": "day",
    "visibility": "public",
    "condition": "當日全場第一首實際完成演唱歌曲所屬玩家。",
    "sourceRow": 53
  },
  {
    "id": "C02",
    "code": "sung100",
    "name": "百歌斬",
    "emoji": "🌟",
    "category": "演唱",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "本人在同主播累積完成演唱100首；現點或提歌，每次實際完成各計1次。",
    "sourceRow": 54
  },
  {
    "id": "C03",
    "code": "sung500",
    "name": "聽歌成癮症",
    "emoji": "🤯",
    "category": "演唱",
    "scope": "streamer",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "public",
    "condition": "本人在同主播累積完成演唱500首；現點或提歌，每次實際完成各計1次。",
    "sourceRow": 55
  },
  {
    "id": "C04",
    "code": "repeat_show",
    "name": "換一首啦",
    "emoji": "😖",
    "category": "演唱",
    "scope": "streamer",
    "retired": false,
    "lifetime": "show",
    "visibility": "public",
    "condition": "本人同名歌同場完成演唱第3次。",
    "sourceRow": 56
  },
  {
    "id": "C05",
    "code": "seventh",
    "name": "幸運七號",
    "emoji": "7️⃣",
    "category": "演唱",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "本人的現點或提歌成為同場第7首完成演唱。",
    "sourceRow": 57
  },
  {
    "id": "H01",
    "code": "insomnia",
    "name": "陰間作息",
    "emoji": "👹",
    "category": "隱藏",
    "scope": "streamer",
    "retired": false,
    "lifetime": "30d",
    "visibility": "condition_hidden",
    "condition": "近30個日曆日內至少5天於01:00–07:00現點，未唱也算；取得保留30×24小時。",
    "sourceRow": 58
  },
  {
    "id": "H02",
    "code": "destiny",
    "name": "命中注定",
    "emoji": "🧿",
    "category": "隱藏",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "condition_hidden",
    "condition": "本次玩家端骰子選歌前，本人普通現點或提歌已唱完次數最多且至少10次的同名歌，並列第一均符合；本次玩家骰子唱完才取得，主播代骰、主播自骰及自帶不算。",
    "sourceRow": 59
  },
  {
    "id": "H03",
    "code": "coincidence",
    "name": "就是這麼巧",
    "emoji": "🎯",
    "category": "隱藏",
    "scope": "streamer",
    "retired": false,
    "lifetime": "30d",
    "visibility": "condition_hidden",
    "condition": "只看本人玩家端骰子順序，連續3次整段共有至少一位歌手且唱完；普通點歌不影響，主播代骰、主播自骰及自帶不算。",
    "sourceRow": 60
  },
  {
    "id": "H04",
    "code": "reunion",
    "name": "我們又見面了",
    "emoji": "😝",
    "category": "隱藏",
    "scope": "streamer",
    "retired": false,
    "lifetime": "30d",
    "visibility": "condition_hidden",
    "condition": "19:00結算同主播前後兩場：前場按點歌／提歌時間最後一首必須唱完，本場跳過未唱者取最早已唱完的一首；同名則只授予本場首歌玩家。",
    "sourceRow": 61
  },
  {
    "id": "H05",
    "code": "same10",
    "name": "怎麼又是這首",
    "emoji": "😮",
    "category": "隱藏",
    "scope": "global",
    "retired": false,
    "lifetime": "permanent",
    "visibility": "condition_hidden",
    "condition": "本人跨主播同名歌合格現點或提歌，恰好第50次完成演唱觸發，可依原第50次事件歷史補判。",
    "sourceRow": 62
  },
  {
    "id": "H06",
    "code": "majority",
    "name": "今晚由我包場",
    "emoji": "😎",
    "category": "隱藏",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "condition_hidden",
    "condition": "19:00結算本場至少完成3首合格歌曲，且本人現點或提歌完成首數嚴格超過全場一半。",
    "sourceRow": 63
  },
  {
    "id": "H07",
    "code": "last_light",
    "name": "最後一盞燈",
    "emoji": "🕯️",
    "category": "隱藏",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "condition_hidden",
    "condition": "19:00結算本場最後一首完成演唱的現點或提歌所屬玩家。",
    "sourceRow": 64
  },
  {
    "id": "L01",
    "code": "lucky",
    "name": "今天運氣不錯",
    "emoji": "🍀",
    "category": "隨機",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "每個合格新現點事件獨立抽1%，同事件重送不重抽，舊歷史不補抽。",
    "sourceRow": 65
  },
  {
    "id": "L02",
    "code": "legend",
    "name": "都市傳說",
    "emoji": "🦄",
    "category": "隨機",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "每個合格新現點事件獨立抽0.1%，同事件重送不重抽，舊歷史不補抽。",
    "sourceRow": 66
  },
  {
    "id": "L03",
    "code": "chosen",
    "name": "天選之人",
    "emoji": "🎁",
    "category": "隨機",
    "scope": "streamer",
    "retired": false,
    "lifetime": "24h",
    "visibility": "public",
    "condition": "每個合格新完成演唱事件獨立抽0.5%，同事件重送不重抽，舊歷史不補抽。",
    "sourceRow": 67
  }
]);
;return {BADGE_CATALOG};})();
const badgeRulesModule=(()=>{const {BADGE_CATALOG}=badgeCatalogModule;
const HOUR=3600000,DAY=24*HOUR,TAIPEI=8*HOUR;
const badgeKey=value=>String(value??'').trim().toLowerCase();
const ms=value=>typeof value==='number'?value:Date.parse(value);
const iso=value=>new Date(value).toISOString();
const badgeDay=value=>Math.floor((ms(value)+TAIPEI)/DAY);
const badgeShow=value=>Math.floor((ms(value)+TAIPEI-19*HOUR)/DAY);
const showEnd=show=>(show+1)*DAY-TAIPEI+19*HOUR;
const dayEnd=day=>(day+1)*DAY-TAIPEI;
const hour=value=>Math.floor((ms(value)+TAIPEI)/HOUR)%24;
const ordinary=f=>f.source==='manual';
// Every dice-dependent badge requires an actual player-side draw. A manager
// selecting a player on their behalf is still a proxy draw, never player dice.
// Player dice carry selfProvided=true for billing; source + kind are authoritative.
const dice=f=>['live','saved'].includes(f.kind)&&['draw','cross_draw'].includes(f.source);
const random=dice;
const valid=f=>f.valid!==false&&!f.test&&!f.voided&&!f.duplicateOf&&f.player;
const byRequest=(a,b)=>a.requestAt-b.requestAt||String(a.eventKey).localeCompare(String(b.eventKey));
const byComplete=(a,b)=>a.completedAt-b.completedAt||byRequest(a,b);
const group=(rows,key)=>{const map=new Map();for(const row of rows){const k=key(row);if(!map.has(k))map.set(k,[]);map.get(k).push(row);}return [...map.values()];};
const unique=(rows,key)=>new Set(rows.map(key)).size;
const common=(rows,key)=>rows.length?[...new Set(rows[0][key]||[])].filter(k=>rows.every(r=>r[key]?.includes(k))):[];
const stamp=f=>f.completedAt||f.requestAt;

/**
 * Server-only deterministic replay. Inputs are verified, normalized facts, never
 * caller-supplied eligibility flags. Historical replay never creates random wins.
 * A fact represents one requested song/performance unit; eventKey is stable on
 * redelivery. credit facts carry quantity, failure facts carry a verified hour.
 * Scope is a canonical account identity; room includes space + streamer.
 */
function evaluateBadgeRules({facts,player,room,asOf,manualAwards=[],randomWins=[]}){
 const now=ms(asOf);if(!Number.isFinite(now))throw Error('BADGE_TIME_INVALID');
 const seen=new Set();
 const all=facts.filter(valid).map(f=>({...f,requestAt:ms(f.requestAt),completedAt:f.completedAt?ms(f.completedAt):null,
  title:badgeKey(f.title),keywords:[...new Set((f.keywords||[]).map(badgeKey).filter(Boolean))],
  performers:[...new Set((f.performers||[]).map(badgeKey).filter(Boolean))]}))
  .filter(f=>Number.isFinite(f.requestAt)&&f.requestAt<=now&&(!f.completedAt||Number.isFinite(f.completedAt)))
  .sort(byRequest).filter(f=>{const k=f.room+'|'+f.eventKey;if(seen.has(k))return false;seen.add(k);return true;});
 const own=all.filter(f=>f.player===player),inRoom=all.filter(f=>f.room===room),mine=own.filter(f=>f.room===room);
 const requests=inRoom.filter(f=>['live','saved','self'].includes(f.kind));
 const myRequests=mine.filter(f=>['live','saved','self'].includes(f.kind));
 const complete=rows=>rows.filter(f=>f.completedAt&&f.completedAt<=now).sort(byComplete);
 const normalDone=complete(myRequests.filter(ordinary));
 const roomDone=complete(requests.filter(ordinary));
 const sameShow=f=>badgeShow(f.requestAt)===badgeShow(f.completedAt);
 const awards=new Map();
 const award=(id,at,eventKey,context={})=>{
  const catalog=BADGE_CATALOG.find(r=>r.id===id);if(!catalog||catalog.retired||!Number.isFinite(at)||at>now)return;
  const period=context.period??(catalog.lifetime==='show'?String(badgeShow(at)):catalog.lifetime==='day'?String(badgeDay(at)):'lifetime');
  const expiresAt=catalog.lifetime==='24h'?at+DAY:catalog.lifetime==='7d'?at+7*DAY:catalog.lifetime==='30d'?at+30*DAY:
   catalog.lifetime==='show'?showEnd(Number(period)):catalog.lifetime==='day'?dayEnd(Number(period)):null;
  const key=id+'|'+period,prior=awards.get(key);
  if(!prior||at>prior.at)awards.set(key,{id,code:catalog.code,scope:catalog.scope,room:catalog.scope==='global'?null:room,
   period,at,acquiredAt:iso(at),expiresAt:expiresAt===null?null:iso(expiresAt),active:expiresAt===null||expiresAt>now,eventKey,...context});
 };
 const threshold=(id,rows,n)=>{if(rows.length>=n){const f=rows[n-1];award(id,stamp(f),f.eventKey);}};
 const recurring=(id,rows,n,options={})=>{for(let i=n-1;i<rows.length;i+=n){const set=rows.slice(i-n+1,i+1);if(!options.test||options.test(set))award(id,Math.max(...set.map(stamp)),set.at(-1).eventKey,options.context?.(set)||{});}};
 // First requester keeps the reservation even if another request completes first.
 for(const dayRows of group(inRoom.filter(f=>ordinary(f)&&['live','credit'].includes(f.kind)),f=>badgeDay(f.requestAt))){
  const f=dayRows[0];if(f.player===player&&f.completedAt&&f.completedAt<=now)award('P01',f.completedAt,f.eventKey);
 }
 for(const rows of group(complete(myRequests.filter(f=>ordinary(f)&&f.kind==='live'&&(hour(f.requestAt)>=23||hour(f.requestAt)<5)))
  .filter(f=>Math.floor((f.requestAt+TAIPEI-23*HOUR)/DAY)===Math.floor((f.completedAt+TAIPEI-23*HOUR)/DAY)&&(hour(f.completedAt)>=23||hour(f.completedAt)<5)),
  f=>Math.floor((f.requestAt+TAIPEI-23*HOUR)/DAY)))
  recurring('P02',rows,5);
 const liveCredits=mine.filter(f=>ordinary(f)&&(f.kind==='live'||f.kind==='credit'));
 for(const rows of group(liveCredits.filter(f=>hour(f.requestAt)>=1&&hour(f.requestAt)<5),f=>badgeDay(f.requestAt))){
  let n=0;for(const f of rows){const before=n;n+=f.quantity||1;if(Math.floor(n/5)>Math.floor(before/5))award('P03',f.requestAt,f.eventKey);}
 }
 let creditStart=0,creditTotal=0;
 for(let i=0;i<liveCredits.length;i++){
  creditTotal+=liveCredits[i].quantity||1;
  while(creditStart<i&&badgeDay(liveCredits[creditStart].requestAt)<badgeDay(liveCredits[i].requestAt)-2)creditTotal-=liveCredits[creditStart++].quantity||1;
  if(creditTotal>=100){award('P04',liveCredits[i].requestAt,liveCredits[i].eventKey);break;}
 }
 const daily=(rows,at)=>new Set(rows.filter(f=>badgeDay(f.requestAt)>=badgeDay(at)-29&&f.requestAt<=at).map(f=>badgeDay(f.requestAt)));
 const dynamic=(id,rows,n)=>{if(daily(rows,now).size>=n){const times=rows.map(stamp).filter(t=>t<=now).sort((a,b)=>a-b);const at=times.find(t=>daily(rows.filter(f=>stamp(f)<=t),t).size>=n);if(at!==undefined)award(id,at,'dynamic');}};
 dynamic('P05',normalDone.filter(f=>f.kind==='live'),15);
 dynamic('P31',normalDone,15);
 const ownLive=myRequests.filter(f=>ordinary(f)&&f.kind==='live');
 const liveSequence=mine.filter(f=>ordinary(f)&&['live','credit'].includes(f.kind));
 for(let i=2;i<liveSequence.length;i++){
  const set=liveSequence.slice(i-2,i+1);
  if(set[2].requestAt-set[0].requestAt<=30*60000&&set.every(f=>f.completedAt&&f.completedAt<=now))
   award('P06',Math.max(...set.map(f=>f.completedAt)),set[2].eventKey);
 }
 const tagCount=(id,rows,n,show=false)=>{
  for(const set of show?group(rows,f=>badgeShow(f.requestAt)):[rows]){
   const tags=new Set();for(const f of set){for(const tag of f.keywords)tags.add(tag);
    if(tags.size>=n){award(id,f.completedAt,f.eventKey);if(show)tags.clear();else break;}}
  }
 };
 const roomTagDone=complete([...normalDone,...mine.filter(f=>f.kind==='tag_completion'&&ordinary(f))]);
 tagCount('P07',roomTagDone,10);
 tagCount('P27',roomTagDone.filter(sameShow),4,true);
 tagCount('P28',complete(own.filter(f=>ordinary(f)&&['live','saved','tag_completion'].includes(f.kind))),20);
 for(const rows of group(liveSequence,f=>badgeShow(f.requestAt))){
  for(let i=4;i<rows.length;i++){const set=rows.slice(i-4,i+1);
   if(common(set,'keywords').length&&set.every(f=>f.completedAt&&f.completedAt<=now&&sameShow(f)))
    award('P08',Math.max(...set.map(f=>f.completedAt)),set[4].eventKey);
  }
 }
 // Cold songs use prior actual completions, including other players.
 const allRoomDone=complete(requests),completedByTitle=new Map(group(allRoomDone,f=>f.title).map(rows=>[rows[0].title,rows]));
 for(const f of normalDone.filter(f=>f.title)){
  const history=completedByTitle.get(f.title)||[];let lo=0,hi=history.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(history[mid].completedAt<f.completedAt)lo=mid+1;else hi=mid;}
  const prior=history[lo-1];
  if(prior){if(f.completedAt-prior.completedAt>30*DAY)award('P11',f.completedAt,f.eventKey);
   if(f.completedAt-prior.completedAt>90*DAY)award('P23',f.completedAt,f.eventKey);}
 }
 const normalShowRequests=requests.filter(ordinary);
 for(const showRows of group(normalShowRequests,f=>badgeShow(f.requestAt))){
  const show=badgeShow(showRows[0].requestAt),end=showEnd(show),done=complete(showRows).filter(sameShow);
  const songs=group(showRows.filter(f=>f.title),f=>f.title),most=Math.max(...songs.map(rows=>unique(rows,f=>f.player)));
  if(end<=now&&most>=2)for(const rows of songs.filter(rows=>unique(rows,f=>f.player)===most)){
   const f=rows.filter(r=>r.completedAt&&r.completedAt<end).at(-1);
   if(f?.player===player)award('P12',end,f.eventKey,{period:String(show+1)});
  }
  for(const rows of group(done.filter(f=>f.title),f=>f.title))for(const [id,n] of [['P13',2],['P34',5]]){
   const people=new Set();let start=null;
   for(const f of rows){people.add(f.player);if(people.size>=n){start=f.completedAt;break;}}
   if(start!==null)for(const f of rows.filter(f=>f.player===player))award(id,Math.max(start,f.completedAt),f.eventKey,{period:String(show)});
  }
  const distinct=[];for(const f of showRows.filter(f=>f.kind==='live'))if(!distinct.some(r=>r.player===f.player))distinct.push(f);
  const third=distinct[2];if(third?.player===player&&third.completedAt&&third.completedAt<end&&third.completedAt<=now)award('P35',third.completedAt,third.eventKey);
  const byUser=done.filter(f=>f.player===player);
  const slots=new Set();for(const f of byUser){const at=ms(f.slotAt||f.requestAt),h=hour(at);if([19,20,21,22,23,0].includes(h)&&badgeShow(at)===show){slots.add(h);if(slots.size===6){award('P18',f.completedAt,f.eventKey);slots.clear();}}}
  recurring('R04',byUser.filter(f=>f.kind==='saved'),10);
  for(const rows of group(byUser.filter(f=>f.title),f=>f.title))threshold('C04',rows,3);
  if(done[6]?.player===player)award('C05',done[6].completedAt,done[6].eventKey);
  if(end<=now){
   if(done.length>=3&&byUser.length>done.length/2)award('H06',end,'show:'+show);
   if(done.at(-1)?.player===player)award('H07',end,done.at(-1).eventKey);
   const prior=requests.filter(f=>ordinary(f)&&badgeShow(f.requestAt)===show-1).at(-1),first=showRows.find(f=>f.completedAt&&f.completedAt<end);
   if(prior?.completedAt&&badgeShow(prior.completedAt)===show-1&&first?.player===player&&first.title&&first.title===prior.title)
    award('H04',end,first.eventKey);
  }
  // A sequence has a common performer across its entire segment.
  const runs=new Map();
  for(const f of showRows){
   for(const artist of runs.keys())if(!f.performers.includes(artist))runs.delete(artist);
   for(const artist of f.performers){
    const run=runs.get(artist)||{leaders:[]};runs.set(artist,run);
    if(run.leaders.length<3&&!run.leaders.some(r=>r.player===f.player))run.leaders.push(f);
    const leaders=run.leaders;
    if(leaders.length<3||!leaders.every(r=>r.completedAt&&r.completedAt<end&&r.completedAt<=now))continue;
    const ready=Math.max(...leaders.map(r=>r.completedAt)),thirdAt=leaders[2].requestAt,r=f;
    if(r.player!==player||r.requestAt<thirdAt||!r.completedAt||r.completedAt>=end||r.completedAt>now)continue;
    // First two may qualify only through a NEW request after threshold exists.
    if(leaders.slice(0,2).some(p=>p.player===r.player)&&r.requestAt<ready)continue;
    award('P33',Math.max(ready,r.completedAt),r.eventKey,{period:String(show)});
   }
  }
 }
 threshold('P14',complete(myRequests.filter(dice)),20);
 for(const rows of group(complete(myRequests.filter(f=>dice(f)&&f.title)),f=>f.title))for(let i=3;i<rows.length;i++){
  const set=rows.slice(i-3,i+1),latest=rows[i].completedAt,firstDay=badgeDay(Math.min(...set.map(f=>f.requestAt)));
  if(badgeDay(latest)-firstDay<=2)award('P15',latest,rows[i].eventKey);
 }
 const dates=group(normalDone,f=>badgeDay(f.requestAt)).map(rows=>({day:badgeDay(rows[0].requestAt),at:Math.min(...rows.map(f=>f.completedAt)),eventKey:rows[0].eventKey})).sort((a,b)=>a.day-b.day);
 let streak=[];for(const date of dates){if(streak.length&&date.day!==streak.at(-1).day+1)streak=[];streak.push(date);
  for(const [id,n] of [['P16',7],['P17',15]])if(streak.length>=n){const set=streak.slice(-n);award(id,Math.max(...set.map(d=>d.at)),date.eventKey);}}
 const globalDone=complete(own.filter(f=>ordinary(f)&&['live','saved'].includes(f.kind)));
 for(const rows of group(globalDone.filter(f=>f.title),f=>f.title))for(const [id,n] of [['P19',15],['P20',30],['H05',50]])threshold(id,rows,n);
 const explorer=complete(myRequests.filter(f=>f.title)),known=new Set();for(const f of explorer){known.add(f.title);if(known.size>=50){award('P21',f.completedAt,f.eventKey);break;}}
 for(const f of complete(myRequests.filter(f=>dice(f)&&f.title)))if(!requests.some(r=>r.title===f.title&&byRequest(r,f)<0))award('P22',f.completedAt,f.eventKey);
 // A return show follows fourteen completely inactive calendar days.
 const activity=mine.filter(f=>ordinary(f)&&['live','saved','credit'].includes(f.kind));
 for(const rows of group(ownLive,f=>badgeShow(f.requestAt))){
  const first=activity.find(f=>badgeShow(f.requestAt)===badgeShow(rows[0].requestAt));if(!first)continue;
  const prior=activity.filter(f=>byRequest(f,first)<0).at(-1);
  if(prior&&badgeDay(first.requestAt)-badgeDay(prior.requestAt)<=14)continue;
  if(rows[0].eventKey!==first.eventKey)continue;
  threshold('P29',complete(rows).filter(sameShow),5);
 }
 for(const f of liveCredits)if(daily(liveCredits,f.requestAt).size===30){award('P30',f.requestAt,f.eventKey);break;}
 const popularCounts=new Map();let popularCursor=0,popularMax=0;
 for(const f of normalDone.filter(f=>f.title).toSorted(byRequest)){
  while(popularCursor<roomDone.length&&roomDone[popularCursor].completedAt<f.requestAt){
   const row=roomDone[popularCursor++];if(!row.title)continue;
   const n=(popularCounts.get(row.title)||0)+1;popularCounts.set(row.title,n);popularMax=Math.max(popularMax,n);
  }
  if(popularMax>0&&popularCounts.get(f.title)===popularMax)award('P32',f.completedAt,f.eventKey);
 }
 const balance=mine.filter(f=>f.kind==='balance').sort(byRequest).at(-1);
 if(balance)for(const [id,n] of [['S01',50],['S02',100],['S03',500],['S04',1000]])if(balance.quantity>=n)award(id,balance.requestAt,balance.eventKey);
 for(const [id,n] of [['R01',50],['R02',100],['R03',500]])threshold(id,normalDone.filter(f=>f.kind==='saved'),n);
 const failures=mine.filter(f=>f.kind==='failure'&&f.failureVerified===true),hours=new Set(),failed=[];
 for(const f of failures){const key=Math.floor(f.requestAt/HOUR);if(hours.has(key))continue;hours.add(key);failed.push(f);}
 for(const [id,n] of [['R05',1],['R06',10],['R07',50]])threshold(id,failed,n);
 for(const f of normalDone.filter(f=>f.kind==='saved'&&f.title))if(badgeDay(f.completedAt)===badgeDay(f.requestAt)&&failed.some(r=>r.title===f.title&&badgeDay(r.requestAt)+1===badgeDay(f.requestAt)))award('R08',f.completedAt,f.eventKey);
 for(const rows of group(roomDone,f=>badgeDay(f.completedAt))){const f=rows[0];if(f.player===player)award('C01',f.completedAt,f.eventKey);}
 threshold('C02',normalDone,100);threshold('C03',normalDone,500);
 const late=liveSequence.filter(f=>hour(f.requestAt)>=1&&hour(f.requestAt)<7);
 for(const f of group(late,r=>badgeDay(r.requestAt)).map(rows=>rows[0]))if(daily(late,f.requestAt).size>=5)award('H01',f.requestAt,f.eventKey);
 const destinyCounts=new Map();let destinyCursor=0,destinyMax=0;
 for(const f of complete(myRequests.filter(f=>random(f)&&f.title)).toSorted(byRequest)){
  while(destinyCursor<normalDone.length&&normalDone[destinyCursor].completedAt<f.requestAt){
   const row=normalDone[destinyCursor++];if(!row.title)continue;
   const n=(destinyCounts.get(row.title)||0)+1;destinyCounts.set(row.title,n);destinyMax=Math.max(destinyMax,n);
  }
  if(destinyMax>=10&&destinyCounts.get(f.title)===destinyMax)award('H02',f.completedAt,f.eventKey);
 }
 const ownRandom=myRequests.filter(random);for(let i=2;i<ownRandom.length;i++){const set=ownRandom.slice(i-2,i+1);
  if(common(set,'performers').length&&set.every(f=>f.completedAt&&f.completedAt<=now))award('H03',Math.max(...set.map(f=>f.completedAt)),set[2].eventKey);}
 for(const win of randomWins)if(win.player===player&&win.room===room&&['L01','L02','L03'].includes(win.id))award(win.id,ms(win.at),win.eventKey);
 for(const manual of manualAwards)if(manual.player===player&&(manual.scope==='global'||manual.room===room)){
  const catalog=BADGE_CATALOG.find(c=>c.id===manual.id);if(!catalog||catalog.retired)continue;
  const at=ms(manual.acquiredAt);if(!Number.isFinite(at)||at>now)continue;
  awards.set(manual.id+'|manual',{...manual,code:catalog.code,manualVerified:true,active:manual.active,at});
 }
 return [...awards.values()].map(({at,...row})=>row).sort((a,b)=>a.id.localeCompare(b.id)||a.period?.localeCompare(b.period||'')||0);
}

function songLeaderboard(facts,{room=null}={}){
 const seen=new Set(),counts=new Map();
 for(const f of facts){if(!valid(f)||!ordinary(f)||!f.completedAt||room!==null&&f.room!==room)continue;
  const event=f.room+'|'+f.eventKey;if(seen.has(event))continue;seen.add(event);
  const title=badgeKey(f.title),artist=badgeKey(f.artist);if(!title)continue;
  const key=JSON.stringify([title,artist]),row=counts.get(key)||{title,artist,total:0};row.total++;counts.set(key,row);}
 return competitionRanks([...counts.values()]);
}
function competitionRanks(rows){
 const ordered=rows.toSorted((a,b)=>b.total-a.total||JSON.stringify(a).localeCompare(JSON.stringify(b)));
 let rank=0,prior=null;return ordered.map((row,i)=>{if(row.total!==prior)rank=i+1;prior=row.total;return {...row,rank};});
}
;return {evaluateBadgeRules,badgeDay,badgeShow};})();
const {roomBadgeChanges}=(()=>{const {evaluateBadgeRules,badgeDay,badgeShow}=badgeRulesModule;
const valid=row=>!row.test&&!row.voided_at&&!row.voidedAt&&!row.performance_duplicate_of;
const splitArtists=value=>String(value||'').split(/[+＋&＆]/).map(s=>s.trim()).filter(Boolean);
/**
 * Reuses the already authorized room mutation snapshot. Does not read Audit,
 * download another room or include credentials/song notes in the badge payload.
 */
function badgeFactsFromState(state,spaceId,roomId){
 const room=spaceId+'/'+roomId,players=new Set((state.players||[]).filter(p=>!p.test).map(p=>p.playerId));
 const facts=[],balance=new Map();
 for(const q of state.queue||[]){
  if(q.streamer_id!==roomId||!players.has(q.playerId)||!valid(q)||!['live','saved','self'].includes(q.kind))continue;
  if(!q.acceptedAt||!['waiting','completed','stored'].includes(q.status))continue;
  const source=q.selfProvided&&q.source==='manual'?'self':q.source||(q.selfProvided?'self':'manual');
  const items=q.items?.length?q.items:[{title:q.title,artist:q.artist,songId:q.songId,performances:1}];
  items.forEach((item,index)=>{
   const units=/^[0-9]{1,4}$/.test(String(item.performances??1))?Math.max(1,Math.min(1000,Number(item.performances??1))):1;
   for(let unit=0;unit<units;unit++)facts.push({room,player:q.playerId,eventKey:q.id+':'+index+':'+unit,queueId:q.id,
    kind:q.kind,source,title:item.title||(items.length===1?q.title:null),artist:item.artist||(items.length===1?q.artist:null),
    performers:item.achievement_performers||splitArtists(item.artist||(items.length===1?q.artist:null)),
    keywords:item.achievement_tags||(items.length===1?q.achievement_tags:[])||[],requestAt:q.at,
    completedAt:q.status==='completed'?q.completedAt:null,slotAt:q.quota_effective_at||q.at});
  });
  if(items.length>1&&q.status==='completed'&&q.achievement_tags?.length)
   facts.push({room,player:q.playerId,eventKey:q.id+':tags',kind:'tag_completion',source,keywords:q.achievement_tags,
    requestAt:q.at,completedAt:q.completedAt});
 }
 for(const row of state.ledger||[]){
  if(row.streamer_id!==roomId||!players.has(row.playerId)||row.test)continue;
  balance.set(row.playerId,(balance.get(row.playerId)||0)+Number(row.amount||0));
  // Converted requests already have a queue fact; opening/adjustment/reversal
  // rows establish balances but do not invent a new live request.
  if(valid(row)&&row.amount>0&&row.accounting_kind==='receipt'&&!row.conversion&&!row.excludeStats&&!row.openingBalance&&!row.accounting_adjustment)
   facts.push({room,player:row.playerId,eventKey:'credit:'+row.id,kind:'credit',source:'manual',requestAt:row.at,quantity:Number(row.receipt_quantity||row.amount)});
 }
 // Stock acquisition time is derived separately from actual threshold crossings.
 return {facts,balance,players};
}

function stockBadgeCandidates(state,spaceId,roomId,asOf){
 const players=new Set((state.players||[]).filter(p=>!p.test).map(p=>p.playerId)),balances=new Map(),earned=new Map();
 const thresholds=[['S01','stock50',50],['S02','stock100',100],['S03','stock500',500],['S04','stock1000',1000]];
 const ledger=(state.ledger||[]).filter(row=>row.streamer_id===roomId&&players.has(row.playerId)&&!row.test&&Number.isFinite(Date.parse(row.at))&&Date.parse(row.at)<=Date.parse(asOf))
  .toSorted((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
 for(const row of ledger){
  const before=balances.get(row.playerId)||0,after=before+Number(row.amount||0);balances.set(row.playerId,after);
  for(const [id,code,n] of thresholds)if(before<n&&after>=n)earned.set(row.playerId+'|'+id,{id,code,playerId:row.playerId,scope:'streamer',
   period:'lifetime',acquiredAt:new Date(row.at).toISOString(),expiresAt:null,active:true,eventKey:'balance:'+row.id});
 }
 return [...earned.values()].filter(row=>(balances.get(row.playerId)||0)>=thresholds.find(t=>t[0]===row.id)[2]);
}
const latest=rows=>{
 const map=new Map();
 for(const row of rows){if(row.scope==='global'||row.id.startsWith('R')&&['R05','R06','R07','R08'].includes(row.id)||row.id.startsWith('L'))continue;
  const key=row.id+'|'+row.period,old=map.get(key);if(!old||row.acquiredAt>old.acquiredAt)map.set(key,row);}
 return map;
};
function roomBadgeChanges(before,after,{spaceId,roomId,asOf}){
 const old=badgeFactsFromState(before,spaceId,roomId),next=badgeFactsFromState(after,spaceId,roomId),room=spaceId+'/'+roomId;
 const changes=[];
 const oldFacts=new Map(old.facts.map(f=>[f.eventKey,f])),newFacts=new Map(next.facts.map(f=>[f.eventKey,f]));
 const touched=[],targets=new Set(),days=new Set(),shows=new Set();
 for(const key of new Set([...oldFacts.keys(),...newFacts.keys()]))if(JSON.stringify(oldFacts.get(key))!==JSON.stringify(newFacts.get(key))){
  for(const fact of [oldFacts.get(key),newFacts.get(key)].filter(Boolean)){touched.push(fact);targets.add(fact.player);
   days.add(badgeDay(fact.requestAt));shows.add(badgeShow(fact.requestAt));shows.add(badgeShow(fact.requestAt)+1);
   if(fact.completedAt){days.add(badgeDay(fact.completedAt));shows.add(badgeShow(fact.completedAt));}}
 }
 const backdated=touched.filter(f=>f.completedAt&&Date.parse(f.completedAt)<Date.parse(asOf)-300000).map(f=>Date.parse(f.completedAt));
 const correctionStart=backdated.length?Math.min(...backdated):Infinity;
 for(const fact of [...old.facts,...next.facts])if(days.has(badgeDay(fact.requestAt))||shows.has(badgeShow(fact.requestAt))||
  fact.completedAt&&days.has(badgeDay(fact.completedAt))||Date.parse(fact.requestAt)>=correctionStart||
  fact.completedAt&&Date.parse(fact.completedAt)>=correctionStart)targets.add(fact.player);
 for(const player of targets){
  const a=latest(evaluateBadgeRules({facts:old.facts,player,room,asOf})),b=latest(evaluateBadgeRules({facts:next.facts,player,room,asOf}));
  for(const key of new Set([...a.keys(),...b.keys()])){
   const prior=a.get(key),row=b.get(key);
   if(JSON.stringify(prior)===JSON.stringify(row))continue;
   const award=row||prior,fact=newFacts.get(award.eventKey)||oldFacts.get(award.eventKey);
   const evidence=fact?.queueId?{queueId:fact.queueId,eventKey:fact.eventKey,title:fact.title||'',artist:fact.artist||'',source:fact.source,
    kind:fact.kind,requestAt:fact.requestAt,completedAt:fact.completedAt}:null;
   changes.push({...award,playerId:player,active:row?.active===true,...(evidence?{evidence}:{})});
  }
 }
 const oldStock=new Map(stockBadgeCandidates(before,spaceId,roomId,asOf).map(row=>[row.playerId+'|'+row.id,row]));
 const nextStock=new Map(stockBadgeCandidates(after,spaceId,roomId,asOf).map(row=>[row.playerId+'|'+row.id,row]));
 for(const key of new Set([...oldStock.keys(),...nextStock.keys()]))if(JSON.stringify(oldStock.get(key))!==JSON.stringify(nextStock.get(key)))
  changes.push({...nextStock.get(key)||oldStock.get(key),active:nextStock.has(key)});
 return changes;
}
;return {roomBadgeChanges};})();
// Page-sized, read-only image projection. Never load a room snapshot or settings object.
const lobbyImageRoomId=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,199}$/.test(value);
const lobbyImageHttps=value=>{
 if(typeof value!=='string'||!value||value.length>2048||/[\u0000-\u0020\u007f]/.test(value))return '';
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&url.href.length<=2048?url.href:'';}catch{return '';}
};

function lobbyImageProjectionPath(ids){
 if(!Array.isArray(ids)||!ids.length||ids.length>20||new Set(ids).size!==ids.length||ids.some(id=>!lobbyImageRoomId(id)))throw Error('公開主播圖片範圍不正確');
 const fields=['kind'];
 // Quoted keys keep a numeric legacy ID an object key rather than an array index.
 ids.forEach((id,index)=>{
  const root='data->streamerSettings->"'+id+'"',banner=root+'->theme->images->banner->>';
  fields.push('i'+index+'_mode:'+root+'->home->>imageMode','i'+index+'_url:'+root+'->home->>imageUrl');
  // Published theme banner and its separate hall-card crop (scalars only).
  fields.push('i'+index+'_tu:'+banner+'url','i'+index+'_tx:'+banner+'hallX','i'+index+'_ty:'+banner+'hallY','i'+index+'_to:'+banner+'hallOpacity');
 });
 if(ids.includes('papa'))fields.push('legacy_mode:data->home->>imageMode','legacy_url:data->home->>imageUrl');
 return '/rest/v1/papa_v2_entities?kind=in.(meta,settings)&id=eq.1&select='+encodeURIComponent(fields.join(','))+'&limit=2';
}

function lobbyHeroImage(room,projection={}){
 const themed=lobbyImageHttps(projection.themeUrl);
 if(themed)return themed;
 if(projection.mode==='none')return '';
 if(projection.mode==='custom')return lobbyImageHttps(projection.url);
 return lobbyImageHttps(room?.banner_url)||(room?.slug==='papa'?'assets/papa-singer-hero.jpg':'');
}

const lobbyPercent=(value,fallback)=>{const n=Number(value);return value!==null&&value!==undefined&&value!==''&&Number.isFinite(n)?Math.round(Math.max(0,Math.min(100,n))):fallback;};
// Hall-card crop from the streamer's published theme; null keeps the old look.
function lobbyHeroFocus(projection={}){
 if(![projection.themeUrl,projection.hallX,projection.hallY,projection.hallOpacity].some(v=>v!==null&&v!==undefined))return null;
 return {x:lobbyPercent(projection.hallX,50),y:lobbyPercent(projection.hallY,35),opacity:lobbyPercent(projection.hallOpacity,22)};
}
function createLobbyImageReader({api,now=Date.now}){
 const cache=new Map(),pending=new Map();
 async function projection(ids){
  if(!ids.length)return new Map();
  const key=JSON.stringify(ids),hit=cache.get(key);
  if(hit&&now()-hit.at<60000)return hit.value;
  if(!pending.has(key))pending.set(key,(async()=>{
   const value=new Map();
   try{
    const rows=await api(lobbyImageProjectionPath(ids));
    if(!Array.isArray(rows)||rows.length>2||rows.some(row=>!row||!['meta','settings'].includes(row.kind))||new Set(rows.map(row=>row.kind)).size!==rows.length)throw Error('公開主播圖片尚未確認');
    const meta=rows.find(row=>row.kind==='meta'),legacy=rows.find(row=>row.kind==='settings');
    ids.forEach((id,index)=>{
     // Existing schema-3 home settings win even after reset to null/default.
     const row=meta||id==='papa'&&legacy;
     if(row)value.set(id,{mode:meta?row['i'+index+'_mode']:row.legacy_mode,url:meta?row['i'+index+'_url']:row.legacy_url,
      ...(meta?{themeUrl:row['i'+index+'_tu'],hallX:row['i'+index+'_tx'],hallY:row['i'+index+'_ty'],hallOpacity:row['i'+index+'_to']}:{})});
    });
   }catch{/* Images are optional. A temporary read failure cannot hide the public directory. */}
   cache.set(key,{at:now(),value});if(cache.size>12)cache.delete(cache.keys().next().value);
   return value;
  })().finally(()=>pending.delete(key)));
  return pending.get(key);
 }
 return async function readLobbyImages(rows){
  if(!Array.isArray(rows)||rows.length>20)throw Error('公開主播圖片範圍不正確');
  const ids=[...new Set(rows.map(row=>row.id).filter(lobbyImageRoomId))].sort(),images=await projection(ids);
  return rows.map(row=>{const p=images.get(row.id),focus=lobbyHeroFocus(p);return {id:row.id,slug:row.slug,display_name:row.display_name,heroImage:lobbyHeroImage(row,p),...(focus?{heroFocus:focus}:{})};});
 };
}

const {createPublicRoutes}=(()=>{// Service RPC adapter. All authority comes from the already verified actor;
// body.actor_context, role, Account and claimed source scope are never copied.
const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const identity=value=>typeof value==='string'&&value.length>0&&value.length<=200&&value.trim()===value&&!/[\u0000-\u0020\u007f-\u009f]/u.test(value);
const uuid=value=>typeof value==='string'&&/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(value);
const route=value=>typeof value==='string'&&value.length<=123&&/^\/[A-Za-z0-9][A-Za-z0-9.-]{0,80}(\/[A-Za-z0-9][A-Za-z0-9-]{0,39})?$/.test(value);
const kinds=new Set(['hall','streamer']),layouts=new Set(['flat','hall','independent']);

function target(body){
 if(!object(body)||!identity(body.spaceId))throw Error('專屬網址範圍不正確');
 // Existing transport may attach `streamer` as a navigation slug. It is never
 // a stable target ID and must not override an explicit hall/null target.
 const kind=body.kind??'streamer',room=body.streamerId??null;
 if(!kinds.has(kind)||(kind==='hall')!==(room===null)||room!==null&&!identity(room))throw Error('專屬網址範圍不正確');
 return {requested_space:body.spaceId,requested_room:room,requested_kind:kind};
}
function actor(who){
 if(!object(who)||!['super_admin','streamer_admin'].includes(who.role))throw Error('請先以主播或總裁身分登入');
 const account=who.accountId,space=who.spaceId??null,room=who.streamer_id??null;
 if(!uuid(account)||who.role==='streamer_admin'&&(!identity(space)||!identity(room)))throw Error('登入身分尚未確認');
 return {role:who.role,account_id:account,space_id:space,actor_streamer_id:room};
}
function change(body){
 if(typeof body.code!=='string'||body.code.length>40||body.layout!==undefined&&!layouts.has(body.layout))throw Error('請輸入正確的網址代碼');
 return {desired_code:body.code,requested_layout:body.layout??null};
}
// Whitelist responses, even if future database metadata includes private fields.
function projection(value,{nullable=false,availability=false,mutation=false,scope=null}={}){
 if(value===null&&nullable)return null;
 if(!object(value)||value.version!==1||!identity(value.spaceId)||!kinds.has(value.kind)
  ||(value.kind==='hall')!==(value.streamerId===null)||value.streamerId!==null&&!identity(value.streamerId)
  ||typeof value.configured!=='boolean'||!Number.isSafeInteger(value.revision)||value.revision<0
  ||value.layout!==null&&!layouts.has(value.layout)||value.canonicalPath!==null&&!route(value.canonicalPath)
  ||value.streamerSlug!==null&&!identity(value.streamerSlug)||value.code!==null&&(typeof value.code!=='string'||value.code.length>40)
  ||value.spaceCode!==null&&(typeof value.spaceCode!=='string'||value.spaceCode.length>40)
  ||scope&&(value.spaceId!==scope.requested_space||value.streamerId!==scope.requested_room||value.kind!==scope.requested_kind))throw Error('專屬網址資料尚未確認');
 const result={version:1,spaceId:value.spaceId,streamerId:value.streamerId,streamerSlug:value.streamerSlug,kind:value.kind,
  configured:value.configured,layout:value.layout,spaceCode:value.spaceCode,code:value.code,revision:value.revision,canonicalPath:value.canonicalPath};
 if(value.matchedPath!==undefined){if(!route(value.matchedPath)||typeof value.isAlias!=='boolean')throw Error('專屬網址資料尚未確認');result.matchedPath=value.matchedPath;result.isAlias=value.isAlias;}
 if(availability){if(typeof value.available!=='boolean'||value.reason!==null&&!['invalid_code','space_not_configured','reserved_history_or_in_use'].includes(value.reason)
   ||value.proposedPath!==undefined&&value.proposedPath!==null&&!route(value.proposedPath))throw Error('網址檢查結果尚未確認');
  result.available=value.available;result.reason=value.reason;if(value.proposedPath!==undefined)result.proposedPath=value.proposedPath;}
 if(mutation){if(typeof value.changed!=='boolean')throw Error('網址儲存結果尚未確認');result.changed=value.changed;}
 return result;
}

function createPublicRoutes({api}){
 const rpc=(name,args)=>api('/rest/v1/rpc/papa_public_route_'+name,args);
 const management=(who,body)=>({...target(body),actor_context:actor(who)});
 return {
  async resolve(path){if(!route(path))return null;return projection(await rpc('resolve',{requested_path:path}),{nullable:true});},
  async info(body){const args=target(body);return projection(await rpc('info',args),{nullable:true,scope:args});},
  async settings(who,body){const args=management(who,body);return projection(await rpc('settings',args),{scope:args});},
  async check(who,body){const args={...management(who,body),...change(body)};return projection(await rpc('check',args),{availability:true,scope:args});},
  async save(who,body){const args={...management(who,body),...change(body)};
   if(!Number.isSafeInteger(body.revision)||body.revision<0)throw Error('網址版本已變更，請重新讀取');
   return projection(await rpc('save',{...args,expected_revision:body.revision}),{mutation:true,scope:args});}
 };
}
;return {createPublicRoutes};})();
const {createPublicAppHomes}=(()=>{// Public metadata only. This adapter never loads a business snapshot, actor,
// player data or a whole streamer directory; the existing rows are filtered
// and paginated by one service-only, read-only database function.
const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const identity=value=>typeof value==='string'&&value.length>0&&value.length<=200&&value.trim()===value&&!/[\u0000-\u0020\u007f-\u009f]/u.test(value);
const label=value=>typeof value==='string'&&value.trim().length>0&&value.length<=200&&!/[\u0000-\u001f\u007f-\u009f]/u.test(value);
const slug=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
const path=value=>typeof value==='string'&&value.length<=123&&/^\/[A-Za-z0-9][A-Za-z0-9.-]{0,80}(\/[A-Za-z0-9][A-Za-z0-9-]{0,39})?$/.test(value);
const kinds=new Set(['hall','streamer']);

function sourceTarget(body){
 const source=object(body?.source)?body.source:body;
 if(!object(source)||source.v!==1||!kinds.has(source.kind)||!identity(source.spaceId)
  ||(source.kind==='hall')!==(source.streamerId===null)||source.streamerId!==null&&!identity(source.streamerId))throw Error('APP 首頁來源不正確');
 return {source_space:source.spaceId,source_room:source.streamerId,source_kind:source.kind};
}
function projection(row,source=null){
 if(!object(row)||!kinds.has(row.kind)||!identity(row.spaceId)||!label(row.name)||!label(row.spaceName)||row.active!==true
  ||(row.kind==='hall')!==(row.streamerId===null)||row.streamerId!==null&&!identity(row.streamerId)
  ||row.kind==='streamer'&&!slug(row.streamerSlug)||row.kind==='hall'&&row.streamerSlug!==null
  ||row.canonicalPath!==null&&!path(row.canonicalPath)
  ||source&&(row.kind!==source.source_kind||row.spaceId!==source.source_space||row.streamerId!==source.source_room))throw Error('APP 首頁資料尚未確認');
 const expected=row.canonicalPath??(row.kind==='hall'?'/lobby.html':'/v2.html?streamer='+encodeURIComponent(row.streamerSlug)+'#home');
 if(row.homePath!==expected)throw Error('APP 首頁網址尚未確認');
 return {kind:row.kind,spaceId:row.spaceId,streamerId:row.streamerId,name:row.name,spaceName:row.spaceName,
  streamerSlug:row.streamerSlug,canonicalPath:row.canonicalPath,homePath:row.homePath,active:true};
}
function envelope(value,page,pageSize,source=null){
 if(!object(value)||!Array.isArray(value.items)||value.items.length>pageSize||!Number.isSafeInteger(value.page)||value.page<1||value.page>page||value.pageSize!==pageSize
  ||!Number.isSafeInteger(value.total)||value.total<0||value.totalPages!==Math.max(1,Math.ceil(value.total/pageSize))
  ||value.page!==Math.min(page,value.totalPages)||value.items.length!==Math.min(pageSize,Math.max(0,value.total-(value.page-1)*pageSize)))throw Error('APP 首頁清單尚未確認');
 return {items:value.items.map(row=>projection(row,source)),page:value.page,pageSize,total:value.total,totalPages:value.totalPages};
}

function createPublicAppHomes({api}){
 const rpc=args=>api('/rest/v1/rpc/papa_public_app_homes',args);
 return {
  async list(body={}){
   const q=body.q??'',page=body.page??1,pageSize=body.pageSize??12,kind=body.kind??'all';
   if(typeof q!=='string'||q.length>100||!['all','hall','streamer'].includes(kind)||!Number.isSafeInteger(page)||page<1||page>500
    ||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>12)throw Error('APP 首頁搜尋或頁碼不正確');
   return envelope(await rpc({query_text:q.trim(),requested_kind:kind,page_limit:pageSize,page_offset:(page-1)*pageSize,
    source_space:null,source_room:null,source_kind:null}),page,pageSize);
  },
  async one(body){
   const source=sourceTarget(body);
   const result=envelope(await rpc({query_text:'',requested_kind:source.source_kind,page_limit:1,page_offset:0,...source}),1,1,source);
   if(result.total>1)throw Error('APP 首頁來源尚未確認');
   return result.items[0]??null;
  }
 };
}
;return {createPublicAppHomes};})();
const CARD_FIELDS={description:'簡述',player:'玩家名稱',time:'展示時間',id:'卡片 ID'};
const cardDisplay=c=>Object.fromEntries(Object.keys(CARD_FIELDS).map(k=>[k,typeof c.displayFields?.[k]==='boolean'?c.displayFields[k]:['description','time'].includes(k)]));
const orderedCards=rows=>rows.map((row,i)=>({row,i,rank:Number.isFinite(row.sort_order)?row.sort_order:i})).sort((a,b)=>a.rank-b.rank||a.i-b.i).map(x=>x.row);
function cardMediaInput(payload,old={}){
 const mediaType=payload.mediaType??old.mediaType??'image';if(!['image','video'].includes(mediaType))throw Error('卡片類型不正確');
 const displayFields=payload.displayFields??old.displayFields??cardDisplay(old);
 if(!displayFields||typeof displayFields!=='object'||Array.isArray(displayFields)||Object.entries(displayFields).some(([k,v])=>!Object.hasOwn(CARD_FIELDS,k)||typeof v!=='boolean'))throw Error('卡片顯示欄位不正確');
 for(const value of [payload.url,payload.thumbnail||payload.url]){let u;try{u=new URL(value);}catch{throw Error('請先上傳卡片');}if(u.protocol!=='https:'||u.username||u.password)throw Error('卡片網址不正確');}
 return {mediaType,displayFields:cardDisplay({displayFields})};
}
function validCardUpload(bytes,mime){
 if(!(bytes instanceof Uint8Array)||bytes.length===0)return false;
 if(mime==='video/mp4')return bytes.length>=12&&String.fromCharCode(...bytes.subarray(4,8))==='ftyp'&&bytes.length<=20*1024*1024;
 if(mime==='video/webm')return bytes.length>=4&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3&&bytes.length<=20*1024*1024;
 return false;
}

// Shared server/domain projection over the existing ledger. Never a second book.
// Preserve the existing Taipei 19:00 show boundary (UTC 11:00).
const accountingDay=(t,rolloverHour=19)=>new Date(Date.parse(t)+(8-rolloverHour)*3600000).toISOString().slice(0,10);
const accountingRollover=s=>s.summary?.rolloverHour??s.accountingRolloverHour??(s.currentStreamer?.spaceId&&s.currentStreamer.spaceId!=='space-001'?0:19);
const cost=q=>Number(q.creditCost??1);
const reservationAllocation=q=>q.kind==='live'&&q.allocation_model==='reservation-v1';
function accountingStats(s,t){
 const rollover=accountingRollover(s),day=accountingDay(t,rollover),same=x=>x&&Number.isFinite(Date.parse(x))&&accountingDay(x,rollover)===day;
 const players=new Map((s.players||[]).map(p=>[p.playerId,p]));
 const valid=x=>!x.test&&!players.get(x.playerId)?.test;
 const deposits=(s.ledger||[]).filter(x=>valid(x)&&!x.voided_at&&!x.excludeStats&&!x.openingBalance&&x.note!=='初始存歌'&&!x.conversion&&!x.accounting_adjustment&&x.amount>0&&same(x.at));
 // Old prepaid allocations remain split receipts. New reservations already
 // have a full source receipt and must never be added a second time.
 const source=q=>(s.ledger||[]).find(l=>valid(l)&&l.playerId===q.playerId&&(l.id===q.source_transaction_id||q.allocation_id&&l.allocation_id===q.allocation_id)&&!l.queueId&&!l.conversion);
 const live=(s.queue||[]).filter(q=>valid(q)&&!q.receipt_voided_at&&!q.voided_at&&q.kind==='live'&&!q.openingBalance&&!reservationAllocation(q)&&same(q.acceptedAt)&&(!q.allocation_id||!source(q)?.voided_at));
 const completed=(s.queue||[]).filter(q=>valid(q)&&!q.voided_at&&q.kind!=='self'&&q.status==='completed'&&!q.performance_duplicate_of&&same(q.completedAt));
 const voided=new Set((s.queue||[]).filter(q=>q.voided_at).map(q=>q.id));
 const ledger=(s.ledger||[]).filter(l=>valid(l)&&!voided.has(l.queueId)),queues=(s.queue||[]).filter(q=>valid(q)&&!q.voided_at);
 const saved=ledger.reduce((n,l)=>n+Number(l.amount),0);
 const reserved=queues.filter(q=>['pending','waiting'].includes(q.status)&&(q.kind==='saved'||reservationAllocation(q))).reduce((n,q)=>n+cost(q),0);
 const buckets=new Map(),key=(p,pool)=>p+'|'+(pool??'shengma'),add=(p,pool,n)=>{const k=key(p,pool);buckets.set(k,(buckets.get(k)||0)+n);};
 for(const l of deposits)add(l.playerId,l.storage_pool,Number(l.amount));
 for(const l of ledger.filter(l=>!l.voided_at&&l.conversion&&l.amount>0&&l.queueId)){
  const q=queues.find(q=>q.id===l.queueId);
  if(q&&same(q.acceptedAt)&&!q.receipt_voided_at&&(q.allocation_id?!source(q)?.voided_at:q.kind==='live'))add(l.playerId,l.storage_pool,Number(l.amount));
 }
 const receiptIds=new Set(deposits.map(l=>l.id)),start=Date.parse(day+'T00:00:00+08:00')+rollover*3600000;
 for(const q of queues){
  if(q.receipt_voided_at)continue;
  if(reservationAllocation(q)&&receiptIds.has(q.source_transaction_id)&&['pending','waiting','completed'].includes(q.status))add(q.playerId,q.allocation_storage_pool,-cost(q));
  else if(q.kind==='saved'&&['pending','waiting'].includes(q.status)&&Date.parse(q.at)>=start)add(q.playerId,q.consumed_storage_pool,-cost(q));
 }
 for(const l of ledger.filter(l=>l.amount<0&&!l.voided_at&&!l.reversal_of&&!l.conversion&&!receiptIds.has(l.source_transaction_id)&&Date.parse(l.at)>=start))add(l.playerId,l.storage_pool,Number(l.amount));
 const stored=[...buckets.values()].reduce((n,v)=>n+Math.max(0,v),0);
 return {received:deposits.reduce((n,l)=>n+Number(l.receipt_quantity??l.amount),0)+live.reduce((n,q)=>n+Number(q.receivedCreditCost??q.creditCost??1),0),stored,
  sung:completed.reduce((n,q)=>n+(q.items?.length||1),0),saved,reserved,available:saved-reserved};
}

const REQUEST_SOURCES=new Set(['manual','self','draw','cross_self','cross_draw','proxy_draw']);
function requestSource(payload,{playerSide=true}={}){
 if(payload.selfProvided!==undefined&&typeof payload.selfProvided!=='boolean')throw Error('自帶設定不正確');
 let source=payload.source??(payload.selfProvided?'self':'manual');
 if(!REQUEST_SOURCES.has(source))throw Error('歌曲來源不正確');
 if(source==='manual'&&payload.selfProvided)source='self';
 if(!playerSide&&['draw','cross_draw'].includes(source))source='proxy_draw';
 return {source,selfProvided:source!=='manual'};
}
function requestSourceLabel(row){
 if(!row.selfProvided)return '';
 return ['draw','cross_draw','proxy_draw','streamer_draw'].includes(row.source)?'🎲 骰子自帶（不計熱門／常聽）':'自帶（不計熱門／常聽）';
}

const NATIVE_BINDING_BATCH_LIMIT=2000;
const NATIVE_BINDING_CREDENTIAL_KEYS=new Set(['password','currentpassword','token','refreshtoken','accesstoken','secret']);
const NATIVE_BINDING_IDENTITY_KEYS=new Set(['accountid','account_id','membershipid','membership_id','spaceid','space_id']);
const nativeBindingObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
function nativeBindingRequire(ok,message='玩家帳號綁定資料不正確'){if(!ok)throw Error(message);}
function nativeBindingId(value){
 nativeBindingRequire(typeof value==='string'&&value.length>0&&value.length<=200&&value.trim()===value&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value));
 return value;
}
function nativeBindingUuid(value){
 nativeBindingRequire(typeof value==='string'&&/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(value));
 return value.toLowerCase();
}
function nativeBindingBatch(value){
 nativeBindingRequire(Array.isArray(value)&&value.length<=NATIVE_BINDING_BATCH_LIMIT,'玩家帳號綁定每批最多 2000 筆');
 return value;
}
function nativeBindingProfileSafe(data){
 let nodes=0;
 function visit(value,depth){
  nativeBindingRequire(depth<=20&&++nodes<=10000,'玩家資料層級或大小超出綁定檢查上限');
  if(value===null||typeof value==='string'||typeof value==='boolean')return;
  if(typeof value==='number'){nativeBindingRequire(Number.isFinite(value));return;}
  nativeBindingRequire(value&&typeof value==='object','玩家資料必須是可儲存的純資料');
  if(Array.isArray(value)){for(const item of value)visit(item,depth+1);return;}
  for(const [key,item] of Object.entries(value)){
   const name=key.toLowerCase();
   // Core's exact empty scaffold is removed by the existing native commit.
   if(depth===0&&key==='password'&&item==='')continue;
   nativeBindingRequire(!NATIVE_BINDING_CREDENTIAL_KEYS.has(name)&&!NATIVE_BINDING_IDENTITY_KEYS.has(name),'登入與帳號身分資料不能寫入玩家資料');
   visit(item,depth+1);
  }
 }
 visit(data,0);
}

// This checks explicit mappings, not eligibility or authority. The existing SQL
// commit still verifies the current Account, Membership, profile and revision.
function buildNativePlayerBindings(options){
 nativeBindingRequire(nativeBindingObject(options));
 const {source,changes,eligible=[],selections=[]}=options,spaceId=nativeBindingId(options.spaceId);
 nativeBindingRequire(spaceId!=='space-001'&&nativeBindingObject(source)&&source.currentStreamer?.spaceId===spaceId&&Array.isArray(source.players),'玩家帳號綁定不屬於目前 Space');
 nativeBindingBatch(changes);nativeBindingBatch(eligible);nativeBindingBatch(selections);
 const existing=new Set();
 for(const profile of source.players){
  nativeBindingRequire(nativeBindingObject(profile));const id=nativeBindingId(profile.playerId);
  nativeBindingRequire(!existing.has(id));
  nativeBindingRequire((profile.spaceId===undefined||profile.spaceId===spaceId)&&(profile.space_id===undefined||profile.space_id===spaceId),'玩家資料不屬於目前 Space');
  existing.add(id);
 }
 const changed=new Set(),newIds=[];
 for(const patch of changes){
  nativeBindingRequire(nativeBindingObject(patch)&&typeof patch.kind==='string');
  if(patch.kind!=='players')continue;
  const id=nativeBindingId(patch.id);
  nativeBindingRequire(!changed.has(id)&&nativeBindingObject(patch.data)&&patch.data.playerId===id);
  nativeBindingProfileSafe(patch.data);changed.add(id);
  if(!existing.has(id))newIds.push(id);
 }
 const eligiblePairs=new Set(),eligibleAccounts=new Set(),eligibleMemberships=new Set();
 for(const choice of eligible){
  nativeBindingRequire(nativeBindingObject(choice)&&choice.spaceId===spaceId,'可綁定帳號不屬於目前 Space');
  const account=nativeBindingUuid(choice.accountId),membership=nativeBindingUuid(choice.membershipId);
  nativeBindingRequire(!eligibleAccounts.has(account)&&!eligibleMemberships.has(membership));
  eligibleAccounts.add(account);eligibleMemberships.add(membership);eligiblePairs.add(account+':'+membership);
 }
 const added=new Set(newIds),selected=new Map(),accounts=new Set(),memberships=new Set();
 for(const choice of selections){
  nativeBindingRequire(nativeBindingObject(choice));
  const id=nativeBindingId(choice.playerId),account=nativeBindingUuid(choice.accountId),membership=nativeBindingUuid(choice.membershipId);
  nativeBindingRequire(added.has(id)&&!selected.has(id)&&!accounts.has(account)&&!memberships.has(membership),'新增玩家必須各自選擇唯一帳號綁定');
  nativeBindingRequire(eligiblePairs.has(account+':'+membership),'請重新選擇目前 Space 已核對的玩家帳號');
  selected.set(id,Object.freeze({player_id:id,account_id:account,membership_id:membership}));accounts.add(account);memberships.add(membership);
 }
 nativeBindingRequire(selected.size===newIds.length,'每位新增玩家都必須明確選擇帳號綁定');
 return Object.freeze(newIds.map(id=>selected.get(id)));
}

// Service-side identity and visibility rules; anonymous projections never contain actor keys.
function boardActor(who){
 if(who?.role==='player'&&who.playerId)return {key:'player:'+who.playerId,role:'player',room:null};
 if(who?.role==='streamer_admin'&&who.streamer_id)return {key:'streamer:'+who.streamer_id,role:'streamer',room:who.streamer_id};
 if(['admin','super_admin'].includes(who?.role))return {key:'super',role:'super',room:null};
 throw Error('請先登入後使用留言板');
}
const boardModerator=(a,p)=>a.role==='super'||a.role==='streamer'&&p.scope==='streamer'&&a.room===p.streamer_id;
function boardCanChange(a,p,operation){
 if(!p||!['edit','remove','restore'].includes(operation))return false;
 const owner=a.key===p.author_key,moderator=boardModerator(a,p);
 if(operation==='edit')return owner&&!p.deleted&&!p.moderated;
 return moderator||owner&&!p.moderated;
}
function boardVisible(a,p,blocks=[]){
 if(!p)return false;
 if(boardModerator(a,p)||p.author_key===a.key)return true;
 // Filtering anonymous posts by a known account lets readers infer their author.
 if(!p.anonymous&&blocks.includes(p.author_key))return false;
 if(p.visibility==='public')return true;
 if(p.visibility==='include')return p.targets.includes(a.key);
 if(p.visibility==='exclude')return !p.targets.includes(a.key);
 if(p.visibility==='streamers')return a.role==='streamer';
 return false;
}
function boardThreadVisible(a,p,root,blocks=[]){return !!root&&boardVisible(a,root,blocks)&&(boardVisible(a,p,blocks)||root.author_key===a.key&&(p.anonymous||!blocks.includes(p.author_key)));}
function boardProjection(a,p,authorName){
 const owner=a.key===p.author_key,moderator=boardModerator(a,p),reveal=moderator;
 return {id:p.id,seq:p.seq,root_id:p.root_id,body:p.deleted?'':p.body,anonymous:p.anonymous,author:p.anonymous?'匿名使用者':authorName,
  ...(p.anonymous&&reveal?{managedAuthor:authorName}:{}),created_at:p.created_at,updated_at:p.updated_at,version:p.version,deleted:p.deleted,moderated:p.moderated===true,
  visibility:p.visibility,canEdit:boardCanChange(a,p,'edit'),canManage:boardCanChange(a,p,p.deleted?'restore':'remove'),canBlock:!owner&&!moderator};
}
function boardContent(value){if(typeof value!=='string'||!value.trim()||value.trim().length>2000)throw Error('請輸入 1～2,000 字的留言');return value.trim();}
function boardAudience(visibility,targets){
 if(!['public','include','exclude','streamers'].includes(visibility))throw Error('請選擇可見範圍');
 if(!Array.isArray(targets)||targets.length>50||targets.some(k=>typeof k!=='string'||!(/^(player|streamer):[A-Za-z0-9_-]{1,100}$/.test(k))))throw Error('對象名單格式不正確');
 const list=[...new Set(targets)];if(visibility==='include'&&!list.length)throw Error('請至少選擇一位可見對象');
 return {visibility,targets:['include','exclude'].includes(visibility)?list:[]};
}
function boardUuid(id){if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||''))throw Error('留言編號不正確');return id;}

const BOARD_FIELDS='id,seq,scope,streamer_id,origin_room,root_id,author_key,anonymous,visibility,targets,body,deleted,version,created_at,updated_at,moderated,space_id';
async function boardOperation(b:any,who:any,s:any){
 const a=boardActor(who),room=scopeState(s,b.streamer||'papa').currentStreamer;
 const space=room.spaceId||who?.spaceId||'space-001',native=space!=='space-001';
 if(who?.spaceId&&who.spaceId!==space)throw Error('留言不存在或無權查看');
 const namespace=native?'space:'+Array.from(new TextEncoder().encode(space),v=>v.toString(16).padStart(2,'0')).join('')+':':'';
 const storedKey=(key:string)=>namespace+key,localKey=(key:string)=>{
  if(typeof key!=='string'||!key.startsWith(namespace))throw Error('留言不存在或無權查看');
  return key.slice(namespace.length);
 };
 const localPost=(p:any)=>({...p,author_key:localKey(p.author_key),targets:p.targets.map(localKey)});
 const actorContext={role:who.role,account_id:who.accountId||null,space_id:space,player_id:who.playerId||null,
  actor_streamer_id:who.streamer_id||null,streamer_id:room.id};
 if(!room.active&&a.role!=='super')throw Error('此主播暫未開放');
 if(b.op==='boardRooms')return {rooms:s.streamers.filter((r:any)=>r.active).map((r:any)=>({slug:r.slug,name:r.display_name}))};
 const scope=b.scope==='global'?'global':'streamer',roomId=scope==='global'?(native?'__global__:'+namespace.slice(6,-1):'__global__'):room.id;
 // Most board calls are the eight-second feed refresh. Resolve only the
 // player IDs on that page; an explicit directory search is handled below.
 const players=new Map<string,any>();
 const loadPlayers=async(keys:string[])=>{
  const ids=[...new Set(keys.filter((key:string)=>key.startsWith('player:')).map((key:string)=>key.slice(7)).filter((id:string)=>(native?[...id].length>=1&&[...id].length<=200:/^[A-Za-z0-9_-]{1,100}$/.test(id))&&!players.has(id)))];
  if(!ids.length)return;
  const rows=native?(await api('/rest/v1/rpc/papa_communication_player_names',{chosen_space:space,chosen_players:ids})).map((row:any)=>({id:row.player_id,name:row.player_name})):
   await api('/rest/v1/papa_v2_entities?kind=eq.players&id=in.('+ids.join(',')+')&select=id,name:data->>name');
  for(const id of ids)players.set(id,null);
  for(const row of rows)players.set(row.id,{name:row.name});
 };
 const nameOf=(key:string)=>key==='super'?'PA Party總裁':key.startsWith('player:')?(players.get(key.slice(7))?.name||'玩家'):(s.streamers.find((r:any)=>'streamer:'+r.id===key)?.display_name||'主播');
 const validKey=(key:string)=>key.startsWith('player:')?!!players.get(key.slice(7)):s.streamers.some((r:any)=>r.active&&'streamer:'+r.id===key);
 const blockFilter='space_id=eq.'+encodeURIComponent(space)+'&owner_key=eq.'+encodeURIComponent(storedKey(a.key));
 const blocks=(await api('/rest/v1/papa_board_blocks?'+blockFilter)).map((r:any)=>localKey(r.target_key));
 const getPost=async(id:string)=>{const [p]=await api('/rest/v1/papa_board_posts?id=eq.'+boardUuid(id)+'&space_id=eq.'+encodeURIComponent(space)+'&select='+BOARD_FIELDS);if(!p||p.streamer_id!==roomId||(p.space_id||'space-001')!==space)throw Error('留言不存在或無權查看');return localPost(p);};
 const readable=async(p:any)=>{const root=p.root_id?await getPost(p.root_id):p;if(!boardThreadVisible(a,p,root,blocks))throw Error('留言不存在或無權查看');return root;};
 if(b.op==='boardDirectory'){
  const q=String(b.query||'').trim().toLowerCase();if(q.length<1||q.length>80)return {rows:[]};
  // Database-side substring search returns at most 30 names, not full player
  // profiles or the global song/lyric snapshot.
  const matches=(await api('/rest/v1/rpc/'+(native?'papa_board_directory_in_space':'papa_board_directory'),{search_text:q,...(native?{chosen_space:space}:{})})).map((r:any)=>({key:'player:'+r.player_id,name:r.player_name,role:'玩家'}));
  const streamers=s.streamers.filter((r:any)=>r.active&&r.display_name.toLowerCase().includes(q)).map((r:any)=>({key:'streamer:'+r.id,name:r.display_name,role:'主播'}));
  return {rows:[...streamers,...matches].slice(0,30)};
 }
 if(b.op==='boardBlocks'){await loadPlayers(blocks);return {rows:blocks.map((key:string)=>({key,name:nameOf(key)}))};}
 if(b.op==='boardUnblock'){if(typeof b.key!=='string'||!blocks.includes(b.key))throw Error('找不到屏蔽對象');await api('/rest/v1/papa_board_blocks?'+blockFilter+'&target_key=eq.'+encodeURIComponent(storedKey(b.key)),undefined,'DELETE');return {ok:true};}
 if(b.op==='boardBlock'){
  // Anonymous identities cannot be inferred from a block-list entry.
  const p=await getPost(b.id);await readable(p);if(p.anonymous)throw Error('無法由匿名留言辨識或屏蔽帳號');
  if(p.author_key===a.key)throw Error('不能屏蔽自己');
  const r=await fetch(SB_URL+'/rest/v1/papa_board_blocks?on_conflict=space_id,owner_key,target_key',{method:'POST',headers:{...headers,Prefer:'resolution=ignore-duplicates'},body:JSON.stringify({space_id:space,owner_key:storedKey(a.key),target_key:storedKey(p.author_key)})});if(!r.ok)throw Error('屏蔽儲存失敗');return {ok:true};
 }
 if(b.op==='boardList'){
  const before=chatCursor(b.before),root=b.rootId?await getPost(b.rootId):null;if(root){if(root.root_id)throw Error('請開啟原始留言');await readable(root);}
  const rows=(await api('/rest/v1/papa_board_posts?space_id=eq.'+encodeURIComponent(space)+'&streamer_id=eq.'+encodeURIComponent(roomId)+(root?'&root_id=eq.'+root.id:'&root_id=is.null')+(before?'&seq=lt.'+before:'')+'&select='+BOARD_FIELDS+'&order=seq.desc&limit=101')).map(localPost);
  const scanned=rows.slice(0,100),visible=scanned.filter((p:any)=>boardThreadVisible(a,p,root||p,blocks));
  await loadPlayers([...visible,...(root?[root]:[])].filter((p:any)=>!p.anonymous||boardModerator(a,p)).map((p:any)=>p.author_key));
  return {rows:visible.map((p:any)=>boardProjection(a,p,nameOf(p.author_key))),root:root?boardProjection(a,root,nameOf(root.author_key)):null,next:rows.length>100?scanned.at(-1).seq:null,scannedThrough:scanned.at(-1)?.seq||null};
 }
 if(b.op==='boardCreate'){
  const visibility=b.visibility||'public',targets=b.targets||[];
  if(native&&(!['public','include','exclude','streamers'].includes(visibility)||!Array.isArray(targets)||targets.length>50||targets.some((key:any)=>typeof key!=='string'||!(key.startsWith('player:')&&[...key.slice(7)].length>=1&&[...key.slice(7)].length<=200||key.startsWith('streamer:')&&[...key.slice(9)].length>=1&&[...key.slice(9)].length<=200))||visibility==='include'&&!targets.length))throw Error('對象名單格式不正確');
  let root=null,audience=native?{visibility,targets:['include','exclude'].includes(visibility)?[...new Set<string>(targets)]:[]}:boardAudience(visibility,targets);
  if(b.rootId){root=await getPost(b.rootId);if(root.root_id||root.deleted)throw Error('此留言暫時無法回覆');await readable(root);audience={visibility:root.visibility,targets:root.targets};}
  await loadPlayers(audience.targets);
  if(audience.targets.some((key:string)=>!validKey(key)))throw Error('名單含不存在或未開放的對象');
  const payload={scope,space_id:space,streamer_id:roomId,origin_room:root?.origin_room||room.id,root_id:root?.id||null,author_key:a.key,anonymous:b.anonymous===true,...audience,body:boardContent(b.body),client_id:boardUuid(b.clientId)};
  const participants=root?(await api('/rest/v1/rpc/papa_board_participants_in_space',{post_id:root.id,allowed_space:space})).map(localKey):[];
  const candidates=new Set<string>([...participants,...(audience.visibility==='include'?audience.targets:[])]);
  candidates.add(scope==='global'?'super':'streamer:'+room.id);
  const recipientBlocks=(await api('/rest/v1/rpc/papa_board_recipient_blocks_in_space',{owner_keys:[...candidates].map(storedKey),allowed_space:space})).map((v:any)=>({owner:localKey(v.owner),target:localKey(v.target)}));
  const notices:any[]=[];
  for(const key of candidates){if(key===a.key)continue;
   const recipientActor=key==='super'?{key,role:'super',room:null}:key.startsWith('streamer:')?{key,role:'streamer',room:key.slice(9)}:{key,role:'player',room:null};
   const theirBlocks=recipientBlocks.filter((v:any)=>v.owner===key).map((v:any)=>v.target);
   if(!boardThreadVisible(recipientActor,payload,root||payload,theirBlocks))continue;
   const targetRoom=recipientActor.role==='streamer'?recipientActor.room:payload.origin_room,targetName=scope==='global'?'PA Party 全站留言':nameOf('streamer:'+room.id)+'留言板';
   notices.push({room:targetRoom,name:targetName,recipient:recipientActor.role==='super'?'__super__':recipientActor.role==='streamer'?'__admin__':key.slice(7),body:targetName+'｜'+(root?'留言收到新回覆':'有新的留言')});
  }
  const result=await api('/rest/v1/rpc/papa_board_create_in_space',{payload:{...payload,author_key:storedKey(a.key),targets:audience.targets.map(storedKey)},notices,allowed_space:space,actor_context:actorContext});for(const n of notices)schedulePush(n.room,[n.recipient]);return result;
 }
 const p=await getPost(b.id);await readable(p);
 if(b.op==='boardChange'){
  if(!boardCanChange(a,p,b.action))throw Error(p.moderated?'此留言由管理者隱藏，請聯絡管理者恢復':'無法修改此留言');
  if(!['edit','remove','restore'].includes(b.action))throw Error('操作不正確');
  if(!Number.isInteger(b.version)||b.version<1)throw Error('請重新整理留言');
  await api('/rest/v1/rpc/papa_board_change_in_space',{post_id:p.id,expected:b.version,actor_key:storedKey(a.key),operation:b.action,content:b.action==='edit'?boardContent(b.body):null,allowed_space:space,actor_context:actorContext});return {ok:true};
 }
 throw Error('未知留言操作');
}

// Actor and room are verified on the server, never accepted from the form.
function chatAccess(who,room,requestedPlayer){
 if(!who)throw Error('請先登入');
 if(who.role==='streamer_admin'&&who.streamer_id!==room.id)throw Error('只能查看自己的主播私訊');
 const manager=['admin','super_admin','streamer_admin'].includes(who.role);
 if(!manager&&who.role!=='player')throw Error('請先登入');
 if(!manager&&(!room.active||requestedPlayer&&requestedPlayer!==who.playerId))throw Error('無法查看此私訊');
 const player=manager?requestedPlayer:who.playerId;
 if(player!==undefined&&player!==null&&!/^[A-Za-z0-9_-]{1,100}$/.test(player))throw Error('玩家格式不正確');
 return {player:player||null,manager,side:manager?'manager':'player',reader:manager?(who.role==='streamer_admin'?'streamer':'super'):'player',sender:manager?(who.role==='streamer_admin'?'streamer:'+room.id:'super'):who.playerId};
}
function cleanChatMessage(body,clientId){
 if(typeof body!=='string'||!body.trim()||body.trim().length>2000)throw Error('請輸入 1～2,000 字的訊息');
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(clientId||''))throw Error('訊息編號不正確，請重新開啟私訊');
 return {body:body.trim(),clientId};
}
function chatCursor(value){if(value===undefined||value===null)return null;if(!/^\d{1,15}$/.test(String(value))||Number(value)<1)throw Error('訊息頁碼不正確');return Number(value);}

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
  const rows=await api('/rest/v1/rpc/papa_chat_inbox',{room:room.id,owner_player:a.manager?null:a.player,reader_key:a.reader,page_number:Math.max(0,Math.min(100000,Math.floor(Number(b.page)||0)))});
  const visible=rows.slice(0,50),players=await chatPlayers([...visible.map((r:any)=>r.player_id),...(a.player?[a.player]:[])],space);
  if(a.player&&!players.has(a.player))throw Error('找不到玩家');
  return {rows:visible.map((r:any)=>({...r,player_name:players.get(r.player_id)?.name||'玩家'})),hasMore:rows.length>50};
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

const HOME_MODULES={hero:'本日狀態與主圖',search:'點歌查詢',fresh:'新練歌曲',fate:'抽歌',credits:'我的存歌',popular:'熱門點歌',recommendations:'為你推薦',crowns:'冠歌',ranking:'存歌排行榜',cards:'卡片牆',wishes:'許願池',recap:'本晚回顧',manual:'說明書'};
const HERO_FIELDS={title:'首頁標題',subtitle:'副標題',status:'目前狀態',message:'自訂一句話',nowPlaying:'目前待播歌曲',preparation:'準備時間',hour:'本小時提歌額度',sung:'本場已唱次數',queue:'待播數量'};
const THEME_COLORS={secondary:'副色',button:'按鈕色',background:'背景色',panel:'卡片色',accent:'強調色',line:'邊框色'};
const ordered=(input,keys)=>[...new Set([...(Array.isArray(input)?input:[]).filter(x=>keys.includes(x)),...keys])];
function normalizeHome(input){
 const v=input&&typeof input==='object'&&!Array.isArray(input)?input:{},keys=Object.keys(HOME_MODULES),fields=Object.keys(HERO_FIELDS);
 return {themeColors:Object.fromEntries(Object.keys(THEME_COLORS).filter(k=>/^#[0-9a-f]{6}$/i.test(v.themeColors?.[k]||'')).map(k=>[k,v.themeColors[k]])),color:/^#[0-9a-f]{6}$/i.test(v.color||'')?v.color:'#a886cc',imageMode:['default','custom','none'].includes(v.imageMode)?v.imageMode:'default',imageUrl:typeof v.imageUrl==='string'&&/^https:\/\//.test(v.imageUrl)?v.imageUrl:'',title:String(v.title||'').slice(0,80),subtitle:String(v.subtitle||'').slice(0,160),statusText:String(v.statusText||'').slice(0,80),message:String(v.message||'').slice(0,240),order:ordered(v.order,keys),visible:Object.fromEntries(keys.map(k=>[k,v.visible?.[k]!==false])),fieldOrder:ordered(v.fieldOrder,fields),fields:Object.fromEntries(fields.map(k=>[k,typeof v.fields?.[k]==='boolean'?v.fields[k]:!['sung','queue'].includes(k)]))};
}
function validateHome(value){
 if(value===null)return null;
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('首頁設定格式不正確');
 if(!/^#[0-9a-f]{6}$/i.test(value.color||''))throw Error('請選有效的主題顏色');
 if(!['default','custom','none'].includes(value.imageMode))throw Error('請選主圖顯示方式');
 if(String(value.imageUrl||'').length>2048)throw Error('主圖網址過長，請重新上傳圖片');
 if(value.imageMode==='custom'){try{const u=new URL(value.imageUrl);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch{throw Error('請先上傳或填寫有效的 HTTPS 主圖網址');}}
 if(value.themeColors!==undefined&&(!value.themeColors||typeof value.themeColors!=='object'||Array.isArray(value.themeColors)||Object.entries(value.themeColors).some(([k,v])=>!Object.hasOwn(THEME_COLORS,k)||!/^#[0-9a-f]{6}$/i.test(v))))throw Error('細部配色請填有效的六碼色彩');
 return normalizeHome(value);
}
function themePalette(color,overrides={}){
 const rgb=normalizeHome({color}).color.match(/[a-f0-9]{2}/gi).map(v=>parseInt(v,16)),mix=(ratio,base)=>'#'+rgb.map(n=>Math.round(n*ratio+base*(1-ratio)).toString(16).padStart(2,'0')).join('');
 const palette={accent:mix(.65,255),secondary:mix(.4,255),button:mix(.45,0),panel:mix(.12,15),background:mix(.04,8),line:mix(.22,25),glow:mix(.2,12),...normalizeHome({themeColors:overrides}).themeColors};
 const foreground=value=>{const rgb=value.match(/[a-f0-9]{2}/gi).map(v=>parseInt(v,16));return rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>145?'#1a1421':'#f4edf9';};
 return {...palette,text:foreground(palette.background),panelText:foreground(palette.panel),buttonText:foreground(palette.button)};
}

// PA Party theme engine (pure, no DOM, no network).
// Shared by the browser editor, page renderer and the Edge reducer bundle, so
// every top-level name is prefixed to avoid clashes inside the Edge bundle.
// A theme is one compact JSON object. Images are stored as Storage paths only;
// opacity, focus and masks are numbers rendered by CSS, never baked into files.

const THEME_VERSION=1;
const THEME_COLOR_KEYS=['background','nav','logo','panel','line','button','button2','buttonText','title','text','accent'];
const THEME_BANNER_COLOR_KEYS=['bannerMask','bannerTitle','bannerText'];
function themeColorValue(theme,key){return theme.colors[key]||theme.colors[{bannerMask:'background',bannerTitle:'title',bannerText:'text'}[key]];}
const THEME_COLOR_LABELS={background:'頁面底色',nav:'頂部導覽列',logo:'Logo 區底色',panel:'卡片底色',line:'邊框顏色',button:'按鈕主色',button2:'按鈕漸層第二色',buttonText:'按鈕文字',title:'一般標題文字',text:'一般說明文字',bannerMask:'橫幅遮罩顏色',bannerTitle:'橫幅標題文字',bannerText:'橫幅說明文字',accent:'強調色'};
const THEME_TEMPLATES=[
 {id:'violet-night',name:'紫夜',base:'#8b5cf6',mode:'dark'},
 {id:'peach',name:'蜜桃',base:'#ff8a7a',mode:'light'},
 {id:'mint',name:'薄荷',base:'#2fbf8f',mode:'light'},
 {id:'star-blue',name:'星藍',base:'#3b82f6',mode:'dark'},
 {id:'milk-tea',name:'奶茶',base:'#b98b62',mode:'light'}
];
// Thirty coordinated gradients: the editor applies a whole palette, not just a background image.
const THEME_GRADIENTS=[
 {"id":"violet-dream","name":"紫藤夢境","colors":["#7546b8","#b16fb9","#df9cae"]},
 {"id":"lavender-moon","name":"薰衣草月光","colors":["#494b86","#9983c4","#d0b5d9"]},
 {"id":"rose-mist","name":"玫瑰薄霧","colors":["#a14a6c","#d08c9d","#efc6b7"]},
 {"id":"peach-cloud","name":"蜜桃雲朵","colors":["#ef947f","#f4c6ac","#e8c4dc"]},
 {"id":"sakura","name":"櫻花奶霜","colors":["#d98ba6","#f1c7d5","#f5dfca"]},
 {"id":"berry","name":"莓果微醺","colors":["#6c284f","#a84e75","#d597a2"]},
 {"id":"midnight","name":"午夜星河","colors":["#142951","#493c82","#926b9c"]},
 {"id":"blue-hour","name":"藍調時刻","colors":["#173b62","#396a9c","#7b9ab6"]},
 {"id":"aurora","name":"極光漫遊","colors":["#164e54","#477794","#8764a4"]},
 {"id":"ocean","name":"深海珍珠","colors":["#124454","#318c94","#a1c7bc"]},
 {"id":"glacier","name":"冰川晨曦","colors":["#547e9c","#9bc1ce","#d3dfde"]},
 {"id":"rain","name":"雨後天空","colors":["#507b92","#92b6ba","#d0d6c1"]},
 {"id":"mint","name":"薄荷森林","colors":["#296b59","#70a68c","#c5d5ad"]},
 {"id":"jade","name":"翡翠湖畔","colors":["#185d55","#3a8f7c","#9ac0a3"]},
 {"id":"moss","name":"苔蘚微光","colors":["#4c674b","#8b9c69","#c9c39a"]},
 {"id":"spring","name":"春日茶園","colors":["#6a8d55","#b0bc86","#e1d7ad"]},
 {"id":"matcha","name":"抹茶奶綠","colors":["#7d9067","#b7bf96","#e5ddbd"]},
 {"id":"olive","name":"橄欖暮色","colors":["#4e5944","#8d895c","#c6ad7f"]},
 {"id":"sunset","name":"夕陽橘光","colors":["#b75a53","#e99868","#f2c481"]},
 {"id":"apricot","name":"杏桃奶油","colors":["#d49b6f","#efc79c","#f2e0b9"]},
 {"id":"coral","name":"珊瑚海岸","colors":["#cc777d","#dfab94","#9dbfb6"]},
 {"id":"honey","name":"蜂蜜琥珀","colors":["#946337","#c99958","#e9cc8c"]},
 {"id":"maple","name":"楓葉午後","colors":["#864d43","#b97b56","#d5ac7c"]},
 {"id":"sand","name":"沙丘暖陽","colors":["#a18469","#c7ad8e","#e2cfb0"]},
 {"id":"tea","name":"奶茶絲絨","colors":["#897064","#b59a8b","#d9c6b7"]},
 {"id":"cocoa","name":"可可摩卡","colors":["#4d3c3b","#856962","#b89b85"]},
 {"id":"champagne","name":"香檳玫瑰","colors":["#ad8d86","#d0b7a0","#e7d9bd"]},
 {"id":"pearl","name":"珍珠霧灰","colors":["#77808b","#abb1ba","#d4cbd5"]},
 {"id":"obsidian","name":"黑曜流光","colors":["#242733","#49485d","#786779"]},
 {"id":"neon","name":"霓虹夜遊","colors":["#343175","#854782","#bd6d8f"]}
];
/* Curated theme recipes. Each gradient has its own button pair and accent.
   The existing eleven theme colour keys remain unchanged, so saved themes,
   Cloud's editor, drafts, hall themes and API validation stay compatible. */
const THEME_GRADIENT_DESIGNS=Object.freeze(Object.fromEntries([
 ["violet-dream","dark","#9a6bce","#9659c7","#d78bac","#e6b7e9"],
 ["lavender-moon","dark","#8989c8","#6764b3","#bb8bcb","#d7c5ff"],
 ["rose-mist","light","#b95178","#a43e69","#d7778c","#972d5d"],
 ["peach-cloud","light","#e5876e","#be625d","#ed9c76","#9b4a44"],
 ["sakura","light","#cc7e9e","#b45b86","#df91aa","#a04276"],
 ["berry","dark","#a64e75","#a0467f","#dd78a2","#f6acd2"],
 ["midnight","dark","#4c4ca5","#424ba5","#8274c2","#b4b9ff"],
 ["blue-hour","dark","#4776a8","#376baf","#699bc8","#b7d6ff"],
 ["aurora","dark","#368e91","#248f88","#6b77b8","#99ede5"],
 ["ocean","dark","#318c94","#247e87","#64b2ac","#9df3e8"],
 ["glacier","light","#6dabc6","#347c9e","#69a4bd","#2c6d89"],
 ["rain","light","#7f9fb2","#497d94","#86aab7","#346c80"],
 ["mint","light","#65a68a","#287f70","#74ad8d","#236958"],
 ["jade","dark","#2c8f7b","#217d6d","#58a99b","#a3edcf"],
 ["moss","dark","#80996b","#62824e","#aab47e","#cce3b1"],
 ["spring","light","#91ae67","#63894d","#a2b874","#4f7440"],
 ["matcha","light","#9da86f","#74824d","#a9b982","#617044"],
 ["olive","dark","#8c926a","#747c4c","#b1a16a","#d2dbaa"],
 ["sunset","dark","#dc7858","#bc514b","#f09c66","#ffd0a7"],
 ["apricot","light","#d8a26f","#a66e4c","#d99e65","#925834"],
 ["coral","light","#d1847f","#af5b70","#e1a47e","#935361"],
 ["honey","dark","#c99958","#ab732c","#dca65c","#ffda92"],
 ["maple","dark","#ae7453","#944d44","#c1875c","#f5b68c"],
 ["sand","light","#b99a7a","#8e6c4f","#bd9673","#74563e"],
 ["tea","light","#b59a8b","#977269","#c4a08d","#77564c"],
 ["cocoa","dark","#906b64","#94625e","#b49378","#eac4b6"],
 ["champagne","light","#c2a18a","#9b746c","#caa896","#87645f"],
 ["pearl","light","#a0a7b5","#66788e","#a8a2c4","#55667b"],
 ["obsidian","dark","#737188","#595575","#8f7897","#d3c7dc"],
 ["neon","dark","#854782","#7d48ba","#d16ba3","#f1a1df"]
].map(([id,mode,base,button,button2,accent])=>[id,{mode,base,button,button2,accent}])));

function themeGradientPalette(id,requestedMode){
 const preset=THEME_GRADIENTS.find(x=>x.id===id),design=THEME_GRADIENT_DESIGNS[id];
 if(!preset||!design)return null;
 const mode=requestedMode==='dark'||requestedMode==='light'?requestedMode:design.mode;
 const dark=mode==='dark',original=themeSmartPalette(design.base,mode),p={...original};
 // Individually curated stops softly tint the UI surfaces, not just the page.
 p.background=themeMix(original.background,preset.colors[0],dark?.14:.075);
 p.nav=themeMix(original.nav,preset.colors[1],dark?.08:.045);
 p.logo=themeMix(original.logo,preset.colors[0],dark?.12:.05);
 p.panel=themeMix(original.panel,preset.colors[2],dark?.10:.05);
 p.line=themeMix(original.line,preset.colors[1],dark?.35:.24);
 Object.assign(p,themeFitButtons(design.button,design.button2));
 p.accent=themeEnsureContrast(design.accent,p.panel,3);
 p.title=themeEnsureContrast(themeEnsureContrast(original.title,p.panel,7),p.background,7);
 p.text=themeEnsureContrast(themeEnsureContrast(original.text,p.panel,4.5),p.background,4.5);
 return {base:design.base,mode,colors:p};
}

function themeGradientColors(theme){
 const t=themeNormalize(theme),preset=THEME_GRADIENTS.find(p=>p.id===t.gradient);
 if(!preset)return [];
 // Blend into the existing background to preserve the chosen dark/light palette.
 return preset.colors.map(color=>{
  let amount=t.mode==='light'?.28:.43;
  const readable=bg=>['text','title'].every(k=>themeContrast(t.colors[k],bg)>=4.5);
  while(amount>0&&!readable(themeMix(t.colors.background,color,amount)))amount=Math.max(0,amount-.01);
  return themeMix(t.colors.background,color,amount);
 });
}
function themeGradientFill(theme){
 const colors=themeGradientColors(theme);
 return colors.length?`linear-gradient(135deg,${colors.join(',')})`:'';
}
const THEME_SWATCHES=['#ff0000','#ff4d8d','#ff8a7a','#f59e0b','#facc15','#84cc16','#2fbf8f','#14b8a6','#06b6d4','#3b82f6','#6366f1','#8b5cf6','#a855f7','#d946ef','#b98b62','#64748b'];
// Recommended source sizes and compression targets per image role.
const THEME_IMAGE_ROLES={
 background:{label:'整頁背景圖片',max:2000,targetKB:350,source:'2000 × 2000 px'},
 banner:{label:'首頁橫幅',max:1600,targetKB:300,source:'1600 × 800 px'},
 card:{label:'統一卡片底圖',max:1200,targetKB:200,source:'1200 × 800 px'},
 decor:{label:'裝飾圖片',max:800,targetKB:150,source:'800 × 800 px'}
};
const THEME_DECOR_LIMIT=6;
// How a decoration moves. All of them run in the browser only: no extra
// download, no database write while scrolling or tapping.
const THEME_DECOR_MOTIONS={none:'不動',fixed:'固定在螢幕上',follow:'捲動時慢慢跟上',tap:'點擊位置冒出來',float:'原地輕輕浮動'};
const THEME_MAX_BYTES=8192;
const themeHexPattern=/^#[0-9a-f]{6}$/i;
// Only the platform's own content-addressed theme objects are accepted.
const themeAssetPattern=/^https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/papa-photos\/themes\/(s|h)\/([A-Za-z0-9_-]{1,200})\/([a-f0-9]{64})\.webp$/;
// The hall card default (22%) matches how the hall page already shows streamer images.
// Thin line above the hourly quota inside the homepage banner. No colour means
// it follows the border colour; length is a percentage of the text column.
// Card background opacity (0–100). Only the card's background layer fades; text,
// buttons and inputs stay fully opaque. 100 = the original solid card (not stored).
const THEME_CARD_ALPHA_DEFAULT=100;
const THEME_DIVIDER_DEFAULTS={length:100,thickness:1,opacity:55};
const themeDividerRanges={length:[0,100],thickness:[1,6],opacity:[0,100]};
const THEME_IMAGE_DEFAULTS={
 background:{x:50,y:50,opacity:100,mask:35},
 banner:{x:60,y:35,opacity:100,mask:85,maskWidth:45,maskPosition:20,maskFeather:55,hallX:50,hallY:35,hallOpacity:22},
 card:{x:50,y:50,opacity:100,mask:65}
};
const themeImageRanges={x:[0,100],y:[0,100],opacity:[0,100],mask:[0,95],maskWidth:[0,100],maskPosition:[0,100],maskFeather:[0,100],hallX:[0,100],hallY:[0,100],hallOpacity:[0,100]};

// ---------- colour maths ----------
function themeRgb(hex){const v=String(hex).replace('#','');return [0,2,4].map(i=>parseInt(v.slice(i,i+2),16));}
function themeHex(rgb){return '#'+rgb.map(n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,'0')).join('');}
function themeHsl(hex){
 const [r,g,b]=themeRgb(hex).map(n=>n/255),max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2;
 if(max===min)return [0,0,l];
 const d=max-min,s=l>.5?d/(2-max-min):d/(max+min);
 const h=max===r?((g-b)/d+(g<b?6:0)):max===g?((b-r)/d+2):((r-g)/d+4);
 return [h*60,s,l];
}
function themeFromHsl(h,s,l){
 h=((h%360)+360)%360;s=Math.max(0,Math.min(1,s));l=Math.max(0,Math.min(1,l));
 const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 const [r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
 return themeHex([(r+m)*255,(g+m)*255,(b+m)*255]);
}
function themeLuminance(hex){return themeRgb(hex).map(n=>{n/=255;return n<=.03928?n/12.92:((n+.055)/1.055)**2.4;}).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);}
function themeContrast(a,b){const x=themeLuminance(a),y=themeLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
// Moves only the lightness of fg until it reaches the target contrast on bg.
function themeEnsureContrast(fg,bg,target){
 if(themeContrast(fg,bg)>=target)return fg;
 const [h,s,l]=themeHsl(fg),lighter=themeLuminance(bg)<.4;
 for(let step=1;step<=40;step++){const next=themeFromHsl(h,s,lighter?Math.min(1,l+step*.025):Math.max(0,l-step*.025));if(themeContrast(next,bg)>=target)return next;}
 return lighter?'#ffffff':'#111111';
}
function themeMix(hex,over,amount){const a=themeRgb(hex),b=themeRgb(over);return themeHex(a.map((n,i)=>n*(1-amount)+b[i]*amount));}
function themeShade(hex,delta){const [h,s,l]=themeHsl(hex);return themeFromHsl(h,s,l+delta);}
function themeAlpha(hex,alpha){const [r,g,b]=themeRgb(hex);return `rgba(${r},${g},${b},${Math.max(0,Math.min(1,alpha)).toFixed(3).replace(/\.?0+$/,'')||'0'})`;}

// ---------- smart palette ----------
const themePaletteCache=new Map();
function themeSmartPalette(base,mode='dark'){
 const color=themeHexPattern.test(base||'')?base.toLowerCase():'#8b5cf6',key=color+mode;
 if(themePaletteCache.has(key))return {...themePaletteCache.get(key)};
 const [h,rawS,rawL]=themeHsl(color),s=rawS<.08?0:Math.max(.45,rawS),tint=rawS<.08?0:1,keepL=Math.max(.32,Math.min(.68,rawL)),bs=rawS<.08?0:rawS;
 let p;
 if(mode==='light'){
  p={background:themeFromHsl(h,.55*tint,.965),nav:themeFromHsl(h,.5*tint,.985),logo:themeFromHsl(h,.4*tint,.15),panel:themeFromHsl(h,.6*tint,.995),line:themeFromHsl(h,.35*tint,.84),
   button:themeFromHsl(h,bs,keepL),button2:themeFromHsl(h+24,bs,Math.min(.78,keepL+.06)),accent:themeFromHsl(h,Math.max(.6,s)*tint,.4),title:themeFromHsl(h,.45*tint,.15),text:themeFromHsl(h,.15*tint,.33)};
 }else{
  p={background:themeFromHsl(h,.35*tint,.07),nav:themeFromHsl(h,.35*tint,.085),logo:themeFromHsl(h,.4*tint,.13),panel:themeFromHsl(h,.3*tint,.12),line:themeFromHsl(h,.35*tint,.27),
   button:themeFromHsl(h,bs,keepL),button2:themeFromHsl(h+24,bs,Math.min(.78,keepL+.06)),accent:themeFromHsl(h,Math.max(.55,s)*tint,.74),title:themeFromHsl(h,.45*tint,.95),text:themeFromHsl(h,.18*tint,.8)};
 }
 p.title=themeEnsureContrast(themeEnsureContrast(p.title,p.panel,7),p.background,7);
 p.text=themeEnsureContrast(themeEnsureContrast(p.text,p.panel,4.5),p.background,4.5);
 p.accent=themeEnsureContrast(p.accent,p.panel,3);
 Object.assign(p,themeFitButtons(p.button,p.button2));
 themePaletteCache.set(key,p);if(themePaletteCache.size>64)themePaletteCache.delete(themePaletteCache.keys().next().value);
 return {...p};
}
// Picks white or dark button text, nudging the button pair the fewest steps
// (darker for white text, lighter for dark text) until both ends reach 4.5:1.
function themeFitButtons(button,button2){
 let best=null;
 for(const [text,delta] of [['#ffffff',-.02],['#17121f',.02]]){
  let a=button,b=button2,steps=0;
  while(Math.min(themeContrast(text,a),themeContrast(text,b))<4.5&&steps<30){a=themeShade(a,delta);b=themeShade(b,delta);steps++;}
  // White text is the house style; dark text wins only when clearly cheaper.
  if(!best||steps+3<best.steps)best={steps,button:a,button2:b,buttonText:text};
 }
 return {button:best.button,button2:best.button2,buttonText:best.buttonText};
}
// Button text must stay readable on both gradient ends.
function themeButtonText(button,button2=button){
 const candidates=['#ffffff','#17121f'],score=c=>Math.min(themeContrast(c,button),themeContrast(c,button2));
 return candidates.sort((a,b)=>score(b)-score(a))[0];
}
function themeContrastReport(theme){
 const c=themeNormalize(theme).colors,rows=[
  ['標題文字／卡片',themeContrast(c.title,c.panel),4.5],['說明文字／卡片',themeContrast(c.text,c.panel),4.5],['說明文字／頁面',themeContrast(c.text,c.background),4.5],
  ['按鈕文字／按鈕',Math.min(themeContrast(c.buttonText,c.button),themeContrast(c.buttonText,c.button2)),4.5],['強調色／卡片',themeContrast(c.accent,c.panel),3]];
 return rows.map(([label,ratio,need])=>({label,ratio:Math.round(ratio*10)/10,ok:ratio>=need,need}));
}

// ---------- schema ----------
function themeDividerValue(theme){const t=themeNormalize(theme);return {...THEME_DIVIDER_DEFAULTS,...(t.divider||{}),color:t.divider?.color||t.colors.line,follows:!t.divider?.color};}
function themeDividerVariables(theme){const d=themeDividerValue(theme);return {'--theme-divider-color':themeAlpha(d.color,d.opacity/100),'--theme-divider-length':d.length+'%','--theme-divider-size':d.thickness+'px'};}
function themeDefault(){return {v:THEME_VERSION,base:'#8b5cf6',mode:'dark',button:'gradient',colors:themeSmartPalette('#8b5cf6','dark'),images:{},decor:[]};}
function themeAsset(url){const m=typeof url==='string'&&url.length<=600?url.match(themeAssetPattern):null;return m?{kind:m[1],owner:m[2],hash:m[3]}:null;}
const themeNumber=(value,[min,max],fallback)=>{const n=Number(value);return Number.isFinite(n)?Math.round(Math.max(min,Math.min(max,n))):fallback;};
function themeImage(role,input,hall){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const defaults=THEME_IMAGE_DEFAULTS[role],out={},url=themeAsset(input.url)?input.url:'';
 if(url)out.url=url;
 for(const key of Object.keys(defaults)){if(hall&&key.startsWith('hall'))continue;const v=themeNumber(input[key],themeImageRanges[key],defaults[key]);if(v!==defaults[key])out[key]=v;}
 // Background and card layers exist only with an uploaded image; banner settings
 // also shape the original banner image, so they are kept without a new upload.
 if(!url&&role!=='banner')return null;
 return Object.keys(out).length?out:null;
}
// Lenient: turns anything into a safe, complete-enough theme (defaults omitted).
function themeNormalize(input,{hall=false}={}){
 const v=input&&typeof input==='object'&&!Array.isArray(input)?input:{},base=themeHexPattern.test(v.base||'')?v.base.toLowerCase():'#8b5cf6',mode=v.mode==='light'?'light':'dark';
 const auto=(v.gradient?themeGradientPalette(v.gradient,mode):null)?.colors||themeSmartPalette(base,mode),colors={};
 for(const key of THEME_COLOR_KEYS)colors[key]=themeHexPattern.test(v.colors?.[key]||'')?v.colors[key].toLowerCase():auto[key];
 for(const key of THEME_BANNER_COLOR_KEYS)if(themeHexPattern.test(v.colors?.[key]||''))colors[key]=v.colors[key].toLowerCase();
 const images={};
 for(const role of ['background','banner','card']){const image=themeImage(role,v.images?.[role],hall);if(image)images[role]=image;}
 const decor=(Array.isArray(v.decor)?v.decor:[]).filter(d=>d&&themeAsset(d.url)).slice(0,THEME_DECOR_LIMIT).map(d=>({url:d.url,x:themeNumber(d.x,[0,100],50),y:themeNumber(d.y,[0,100],20),size:themeNumber(d.size,[4,60],18),opacity:themeNumber(d.opacity,[0,100],100),...(Object.hasOwn(THEME_DECOR_MOTIONS,d.motion)&&d.motion!=='none'?{motion:d.motion}:{})}));
 // Colours the user tuned by hand survive a base/mode change until the next one-click palette.
 const manual=[...new Set((Array.isArray(v.manual)?v.manual:[]).filter(k=>[...THEME_COLOR_KEYS,...THEME_BANNER_COLOR_KEYS].includes(k)))];
 const divider={},dv=v.divider&&typeof v.divider==='object'&&!Array.isArray(v.divider)?v.divider:{};
 if(themeHexPattern.test(dv.color||''))divider.color=dv.color.toLowerCase();
 for(const [k,range] of Object.entries(themeDividerRanges)){const n=themeNumber(dv[k],range,THEME_DIVIDER_DEFAULTS[k]);if(n!==THEME_DIVIDER_DEFAULTS[k])divider[k]=n;}
 const cardAlpha=themeNumber(v.cardAlpha,[0,100],THEME_CARD_ALPHA_DEFAULT);
 return {...(THEME_GRADIENTS.some(p=>p.id===v.gradient)?{gradient:v.gradient}:{}),v:THEME_VERSION,base,mode,button:v.button==='solid'?'solid':'gradient',colors,images,decor,...(Object.keys(divider).length?{divider}:{}),...(manual.length?{manual}:{}),...(cardAlpha!==THEME_CARD_ALPHA_DEFAULT?{cardAlpha}:{})};
}
// Strict, used before any save: rejects malformed input instead of guessing.
function themeValidate(value,{hall=false,owner=null}={}){
 if(value===null)return null;
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('主題設定格式不正確');
 if(value.gradient!==undefined&&!THEME_GRADIENTS.some(p=>p.id===value.gradient))throw Error('請選有效的漸層配色');
 if(!themeHexPattern.test(value.base||''))throw Error('請選有效的主色');
 if(value.colors!==undefined&&(!value.colors||typeof value.colors!=='object'||Array.isArray(value.colors)||Object.entries(value.colors).some(([k,c])=>![...THEME_COLOR_KEYS,...THEME_BANNER_COLOR_KEYS].includes(k)||!themeHexPattern.test(c))))throw Error('配色請使用有效的六碼色彩');
 const urls=[...['background','banner','card'].map(r=>value.images?.[r]?.url).filter(Boolean),...(Array.isArray(value.decor)?value.decor.map(d=>d?.url):[])];
 if(Array.isArray(value.decor)&&value.decor.length>THEME_DECOR_LIMIT)throw Error('裝飾圖片最多 '+THEME_DECOR_LIMIT+' 張');
 for(const url of urls){const asset=themeAsset(url);if(!asset)throw Error('圖片尚未上傳完成，請重新選擇圖片');if(asset.kind!==(hall?'h':'s')||owner!==null&&asset.owner!==owner)throw Error('圖片不屬於目前的主播或廳，請重新上傳');}
 const theme=themeNormalize(value,{hall});
 if(JSON.stringify(theme).length>THEME_MAX_BYTES)throw Error('主題設定過大');
 return theme;
}
function themeImageUrls(theme){if(!theme)return [];const t=themeNormalize(theme);return [...Object.values(t.images).map(i=>i.url).filter(Boolean),...t.decor.map(d=>d.url)];}
function themeChangedImages(before,after){const a=new Set(themeImageUrls(before)),b=themeImageUrls(after);return b.some(u=>!a.has(u))||a.size!==new Set(b).size;}
function themeSame(a,b){return JSON.stringify(a?themeNormalize(a):null)===JSON.stringify(b?themeNormalize(b):null);}

// ---------- rendering helpers (strings only) ----------
function themeImageValue(image,role){return {...THEME_IMAGE_DEFAULTS[role],...(image||{})};}
// Band mask: solid between the band edges, feathered ramps outside them.
function themeBannerMask(theme,banner){
 const t=themeNormalize(theme),b=themeImageValue(banner??t.images.banner,'banner'),color=themeColorValue(t,'bannerMask'),alpha=b.mask/100;
 if(alpha<=0||b.maskWidth<=0)return 'none';
 const half=b.maskWidth/2,ramp=b.maskFeather/100*35,p=b.maskPosition;
 const stops=[[p-half-ramp,0],[p-half,alpha],[p+half,alpha],[p+half+ramp,0]].map(([at,a])=>`${themeAlpha(color,a)} ${Math.round(at*10)/10}%`);
 return `linear-gradient(90deg,${stops.join(',')})`;
}
const themeCssUrl=url=>/^(https:|blob:|data:image\/)/.test(url)&&!/["\\\n\r]/.test(url)?`url("${url}")`:'none';
// One background shorthand that keeps text crisp: image opacity is simulated by
// a translucent panel-coloured veil, so only the picture appears to fade.
function themeLayeredBackground(color,image,role,urlOverride){
 const img=themeImageValue(image,role),url=urlOverride||img.url;
 if(!url)return color;
 const veil=themeAlpha(color,1-img.opacity/100),layers=[];
 if(img.mask>0)layers.push(`linear-gradient(${themeAlpha(color,img.mask/100)},${themeAlpha(color,img.mask/100)})`);
 if(img.opacity<100)layers.push(`linear-gradient(${veil},${veil})`);
 layers.push(`${themeCssUrl(url)} ${img.x}% ${img.y}%/cover no-repeat`);
 return layers.join(',')+','+color;
}
function themeButtonFill(theme){const t=themeNormalize(theme);return t.button==='solid'?t.colors.button:`linear-gradient(135deg,${t.colors.button},${t.colors.button2})`;}
// CSS custom properties applied to :root (real pages) or a preview container.
function themeCssVariables(theme,{resolve=u=>u}={}){
 const t=themeNormalize(theme),c=t.colors,card=t.images.card;
 return {
  '--home-background':c.background,'--home-panel':c.panel,'--home-line':c.line,'--home-button':themeButtonFill(t),'--home-buttonText':c.buttonText,
  '--home-accent':c.accent,'--home-secondary':c.button2,'--home-glow':themeAlpha(c.accent,.14),'--home-text':c.text,'--home-panelText':c.text,
  '--theme-banner-title':themeColorValue(t,'bannerTitle'),'--theme-banner-text':themeColorValue(t,'bannerText'),'--theme-banner-muted':c.bannerText||themeAlpha(c.text,.78),'--theme-banner-quota':c.bannerTitle||c.text,
  '--theme-title':c.title,'--theme-nav':c.nav,
  // The logo area stays transparent unless the streamer picked a colour by hand.
  '--theme-logo':(t.manual||[]).includes('logo')?c.logo:'transparent','--theme-button-solid':c.button,'--theme-muted':themeAlpha(c.text,.78),
  // Opaque on purpose: the browser's own dropdown list cannot show a see-through colour
  // and falls back to a light grey, so this is the panel colour pre-darkened by 28%.
  '--theme-input':t.mode==='light'?'#ffffff':themeMix(c.panel,'#000000',.28),'--theme-soft':themeAlpha(c.line,t.mode==='light'?.35:.4),
  // Unselected toggles: a light tint of the chosen button colour on the card colour.
  '--theme-button-soft':themeMix(c.panel,c.button,t.mode==='light'?.16:.3),
  '--theme-card-fill':card?.url?themeLayeredBackground(c.panel,card,'card',resolve(card.url)):c.panel,
  '--theme-card-alpha':String((t.cardAlpha??THEME_CARD_ALPHA_DEFAULT)/100),
  '--theme-banner-mask':themeBannerMask(t),
  ...themeDividerVariables(t),
  '--theme-scheme':t.mode
 };
}
function themePageLayer(theme,{resolve=u=>u}={}){
 const t=themeNormalize(theme),bg=t.images.background,gradient=t.gradient?themeGradientFill(t):'';
 if(!bg?.url)return gradient;
 const layered=themeLayeredBackground(t.colors.background,bg,'background',resolve(bg.url));
 // An uploaded picture stays available with a preset: image above gradient,
 // rather than silently disappearing when the streamer chooses a theme.
 return gradient&&layered.endsWith(','+t.colors.background)
  ?layered.slice(0,-t.colors.background.length)+gradient:layered;
}

// Theme feature authorization (pure). The Edge function is the only place that
// enforces these rules; the browser uses the same table only to grey out UI.
const THEME_STREAMER_FEATURES=['theme_streamer_basic','theme_streamer_images','theme_streamer_publish'];
const THEME_HALL_FEATURES=['theme_hall_basic','theme_hall_images','theme_hall_publish'];
const THEME_FEATURE_LABELS={theme_streamer_basic:'主播配色與基本主題',theme_streamer_images:'主播背景、橫幅、卡片及裝飾圖片',theme_streamer_publish:'主播主題草稿與發布',theme_hall_basic:'廳首頁基本主題',theme_hall_images:'廳首頁圖片編輯',theme_hall_publish:'廳首頁草稿與發布'};
// The six confirmed plans. No prices are stored or shown anywhere.
const THEME_PLANS=[
 ['lifetime_free_full','終身免費全功能',true],
 ['founding','創始會員',true],
 ['founding_lifetime','創始終身會員',true],
 ['basic_plus_single','基本免費＋單項新功能授權',false],
 ['general_full','一般全功能會員',true],
 ['free_songbook','免費歌本＋手動升級',false]
];
const THEME_LOCKED_MESSAGE='此功能尚未開放，目前會員方案不包含此功能。如需使用，請聯絡平台管理員。';
const themePlanIds=new Set(THEME_PLANS.map(p=>p[0]));
const themeFullPlans=new Set(THEME_PLANS.filter(p=>p[2]).map(p=>p[0]));
function themePlanFeatures(row,now=Date.now()){
 if(!row||!themePlanIds.has(row.plan)||row.status!=='active')return [];
 if(row.valid_until&&!(Date.parse(row.valid_until)>now))return [];
 if(themeFullPlans.has(row.plan))return [...THEME_STREAMER_FEATURES];
 // Plans 4 and 6 open only what the president ticked by hand.
 return (Array.isArray(row.features)?row.features:[]).filter(f=>THEME_STREAMER_FEATURES.includes(f));
}
function themePlanInput(input){
 const v=input&&typeof input==='object'&&!Array.isArray(input)?input:null;
 if(!v||!themePlanIds.has(v.plan))throw Error('請選擇會員方案');
 if(!['active','suspended'].includes(v.status))throw Error('請選擇方案狀態');
 if(v.validUntil!==null&&v.validUntil!==undefined&&v.validUntil!==''&&(typeof v.validUntil!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.validUntil)||Number.isNaN(Date.parse(v.validUntil+'T23:59:59+08:00'))))throw Error('有效期限格式不正確');
 const features=Array.isArray(v.features)?[...new Set(v.features)]:[];
 if(features.some(f=>!THEME_STREAMER_FEATURES.includes(f)))throw Error('主播主題功能代碼不正確');
 return {plan:v.plan,status:v.status,valid_until:v.validUntil?v.validUntil+'T23:59:59+08:00':null,features};
}
// What a save needs, comparing the stored settings with the requested ones.
// Basic + publish are needed for any theme change; images only when the set of
// image files changes. Returns the missing feature keys (empty = allowed).
function themeSaveRequirements(changes,granted,{hall=false}={}){
 const [basic,images,publish]=hall?THEME_HALL_FEATURES:THEME_STREAMER_FEATURES,need=new Set();
 if(changes.theme)need.add(basic).add(publish);
 if(changes.images)need.add(images);
 return [...need].filter(f=>!granted.includes(f));
}

// These pure projections accept an already scoped room. Core owns ledger writes,
// quota checks and the atomic commit; a venue is never a canonical Space ID.
function venuePolicyPool(value){
 if(!['shengma','radio'].includes(value))throw Error('場域或存歌來源不正確');
 return value;
}
function venuePolicyQuotedCost(value){
 if(typeof value!=='number'||!Number.isFinite(value)||!Number.isSafeInteger(value*2)||value<0.5||value>=1000000)throw Error('提歌首數請用 0.5 的倍數');
 return value;
}
function venuePolicySettings(settings={}){
 if(settings.radio_enabled!==undefined&&typeof settings.radio_enabled!=='boolean')throw Error('電台啟用設定不正確');
 if(settings.current_space!==undefined)venuePolicyPool(settings.current_space);
 const radio_enabled=settings.radio_enabled===true;
 return Object.freeze({radio_enabled,current_space:radio_enabled?(settings.current_space??'shengma'):'shengma'});
}
function venuePolicyRequestVenue(room,{venue,allowOverride=false}={}){
 const settings=venuePolicySettings(room.settings);
 if(venue===undefined)return settings.current_space;
 if(allowOverride!==true)throw Error('玩家不能自行選擇場域');
 venuePolicyPool(venue);
 if(venue==='radio'&&!settings.radio_enabled)throw Error('主播尚未啟用電台');
 return venue;
}
// Unknown historical venues remain unknown, even after a streamer switches venues.
function venuePolicyHistoryVenue(row){return row?.venue==null?null:venuePolicyPool(row.venue);}
function venuePolicyLedgerPool(row){return venuePolicyPool(row?.storage_pool??'shengma');}
function venuePolicyConsumedPool(queue){return venuePolicyPool(queue?.consumed_storage_pool??'shengma');}
function venuePolicyQueueSnapshot(queue){
 const venue=venuePolicyHistoryVenue(queue),consumed_storage_pool=queue?.consumed_storage_pool==null?(queue?.kind==='saved'?'shengma':null):venuePolicyConsumedPool(queue);
 if(venue==='shengma'&&consumed_storage_pool==='radio')throw Error('聲瑪提歌不能使用電台存歌');
 return Object.freeze({venue,consumed_storage_pool});
}
function venuePolicyBalance(room,playerId,pool='shengma'){
 venuePolicyPool(pool);
 return (room.ledger||[]).filter(row=>row.playerId===playerId&&venuePolicyLedgerPool(row)===pool).reduce((total,row)=>{
  const amount=Number(row.amount);
  if(!Number.isFinite(amount))throw Error('存歌帳目首數不正確');
  return total+amount;
 },0);
}
function venuePolicyReservedCredits(room,playerId,pool='shengma',{excludeQueueId}={}){
 venuePolicyPool(pool);
 return (room.queue||[]).filter(queue=>queue.playerId===playerId&&(queue.kind==='saved'||queue.kind==='live'&&queue.allocation_model==='reservation-v1')&&['pending','waiting'].includes(queue.status)&&(excludeQueueId===undefined||queue.id!==excludeQueueId)&&(queue.allocation_model==='reservation-v1'?venuePolicyLedgerPool({storage_pool:queue.allocation_storage_pool}):venuePolicyConsumedPool(queue))===pool)
  .reduce((total,queue)=>total+venuePolicyQuotedCost(queue.creditCost??1),0);
}
function venuePolicyAvailableCredits(room,playerId,pool='shengma',options={}){
 return venuePolicyBalance(room,playerId,pool)-venuePolicyReservedCredits(room,playerId,pool,options);
}
function venuePolicySavedSnapshot(room,playerId,quotedCost,options={}){
 const cost=venuePolicyQuotedCost(quotedCost),venue=venuePolicyRequestVenue(room,options);
 // One request always consumes one pool; never combine two insufficient pools.
 const pools=venue==='radio'?['radio','shengma']:['shengma'];
 const consumed_storage_pool=pools.find(pool=>venuePolicyAvailableCredits(room,playerId,pool,options)>=cost);
 if(!consumed_storage_pool)throw Error('可用存歌不足，請先核對玩家餘額');
 return Object.freeze({venue,consumed_storage_pool});
}

const NEW_PRACTICE_GAP=1024;
const NEW_PRACTICE_RENUMBER_LIMIT=2000;
const NEW_PRACTICE_ORDER_MAX=Math.floor(Number.MAX_SAFE_INTEGER/NEW_PRACTICE_GAP);
const NEW_PRACTICE_TAG='新練';

const practiceTags=song=>Array.isArray(song?.tags)?[...new Set(song.tags.filter(tag=>typeof tag==='string').map(tag=>tag.trim()).filter(Boolean))]:[];
function isNewPracticeSong(song){return song?.new===true||practiceTags(song).includes(NEW_PRACTICE_TAG);}
function newPracticeSongTags(song){
 const tags=practiceTags(song);if(isNewPracticeSong(song)&&!tags.includes(NEW_PRACTICE_TAG))tags.push(NEW_PRACTICE_TAG);return tags;
}
function newPracticeDate(song){
 return typeof song?.newPracticeAt==='string'&&song.newPracticeAt.length<=50&&Number.isFinite(Date.parse(song.newPracticeAt))?song.newPracticeAt:null;
}
// Only a transition into the list gets a date. Legacy membership with unknown
// dates stays undated, and callers cannot supply a replacement historical date.
function setNewPracticeSong(song,enabled,time,tags=song?.tags){
 if(typeof enabled!=='boolean')throw Error('新練設定不正確');
 const next={...song,new:enabled,tags:practiceTags({tags}).filter(tag=>tag!==NEW_PRACTICE_TAG)};
 if(enabled){
  next.tags.push(NEW_PRACTICE_TAG);
  if(!isNewPracticeSong(song)){
   if(typeof time!=='string'||!Number.isFinite(Date.parse(time)))throw Error('新練日期不正確');
   next.newPracticeAt=new Date(time).toISOString();
  }
 }else if(isNewPracticeSong(song)||Object.hasOwn(next,'newPracticeAt'))next.newPracticeAt=null;
 return next;
}

function newPracticeRank(value){return typeof value==='number'&&Number.isSafeInteger(value)?value:null;}
function newPracticeOrder(value){
 return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=NEW_PRACTICE_ORDER_MAX?value:null;
}
function newPracticeIdCompare(a,b){return a<b?-1:a>b?1:0;}
function newPracticeEntries(songs){
 if(!Array.isArray(songs))throw Error('新練歌單資料不正確');
 const entries=songs.map((song,index)=>({song,index,order:newPracticeOrder(song?._order),id:String(song?.songId??'')}));
 const canonical=[...entries].sort((a,b)=>(a.order??0)-(b.order??0)||newPracticeIdCompare(a.id,b.id));
 canonical.forEach((entry,index)=>{entry.rank=newPracticeRank(entry.song.sort_order)??(entry.order===null?index:entry.order)*NEW_PRACTICE_GAP;});
 return entries.filter(entry=>isNewPracticeSong(entry.song)).sort((a,b)=>a.rank-b.rank||(a.order??0)-(b.order??0)||newPracticeIdCompare(a.id,b.id));
}

// Pass the full scoped room, including old/hidden songs; filter public visibility after sorting.
function newPracticeSongs(songs){return newPracticeEntries(songs).map(entry=>entry.song);}
function newPracticeRanks(songs){return new Map(newPracticeEntries(songs).map(entry=>[entry.id,entry.rank]));}

// Adjacent anchors are resolved against the complete canonical room list, never a UI page.
function newPracticeReorder(songs,payload){
 if(!payload||typeof payload!=='object'||Array.isArray(payload)||Object.keys(payload).length!==3||!Object.keys(payload).every(key=>['songId','targetId','position'].includes(key)))throw Error('新練歌曲排序資料不正確');
 for(const key of ['songId','targetId'])if(typeof payload[key]!=='string'||!payload[key].trim()||payload[key].length>128)throw Error('新練歌曲編號不正確');
 if(!['before','after'].includes(payload.position))throw Error('新練歌曲排序位置不正確');
 const entries=newPracticeEntries(songs),known=new Set();
 for(const entry of entries){if(!entry.id||known.has(entry.id))throw Error('新練歌單包含不明或重複歌曲');known.add(entry.id);}
 const moved=entries.find(entry=>entry.id===payload.songId),target=entries.find(entry=>entry.id===payload.targetId);
 if(!moved||!target)throw Error('找不到目前主播的新練歌曲');
 if((moved.song.streamer_id??null)!==(target.song.streamer_id??null))throw Error('新練歌曲必須屬於同一位主播');
 const sameRoom=entries.filter(entry=>(entry.song.streamer_id??null)===(moved.song.streamer_id??null));
 const result={songs:[...songs],changes:[],renumbered:false};
 if(moved===target)return result;
 const ordered=sameRoom.filter(entry=>entry!==moved),targetIndex=ordered.indexOf(target);
 ordered.splice(targetIndex+(payload.position==='after'?1:0),0,moved);
 if(ordered.every((entry,index)=>entry===sameRoom[index]))return result;
 const at=ordered.indexOf(moved),left=ordered[at-1]?.rank,right=ordered[at+1]?.rank;
 let rank;
 if(left===undefined){rank=right-NEW_PRACTICE_GAP;if(!Number.isSafeInteger(rank))rank=right-1;}
 else if(right===undefined){rank=left+NEW_PRACTICE_GAP;if(!Number.isSafeInteger(rank))rank=left+1;}
 else rank=Math.trunc(left/2+right/2);
 const fits=Number.isSafeInteger(rank)&&(left===undefined||rank>left)&&(right===undefined||rank<right);
 const ranks=fits?[[moved,rank]]:ordered.map((entry,index)=>[entry,index*NEW_PRACTICE_GAP]);
 if(!fits){
  if(songs.length>NEW_PRACTICE_RENUMBER_LIMIT)throw Error('排序間隔不足，歌單超過安全整理上限');
  result.renumbered=true;
 }
 for(const [entry,nextRank] of ranks){
  if(entry.rank===nextRank)continue;
  result.songs[entry.index]={...entry.song,sort_order:nextRank};
  result.changes.push({songId:entry.id,sort_order:nextRank});
 }
 return result;
}

const {pricingFromSettings,normalizePricing,quoteLive,PRICING_NOTE,hallPricingInput,blankHallPricing,legacyHallPricing}=(()=>{// PA Party shared pricing engine (pricing spec 2026/10/27, sections 2–8 and 19).
// One pure decision used by the player confirm dialog, the price guide and the
// server when a request is submitted, so all three show the same numbers.
// It only describes the gift values a request should carry; it never records a
// payment. Amounts are gift values in the Space's own unit (聲瑪: 探鑽).

const PARTIES=['singer','host','hall'];
const MODES=['double','single','none'];
const POLICIES=['fixed','auto','streamer'];
const SHENGMA_NAMES=Object.freeze({singer:'歌手',host:'2號位主持',hall:'聲瑪樂團'});
const DEFAULT_NAMES=Object.freeze({singer:'主播',host:'主持',hall:'廳主號'});
const PRICING_NOTE='以上數值僅供參考，最終以實際狀況為主。';

const money=value=>{const n=Number(value);return Number.isFinite(n)&&n>=0?n:0;};
const text=(value,fallback,max=20)=>typeof value==='string'&&value.trim()&&value.trim().length<=max?value.trim():fallback;
const triple=(row={})=>({singer:money(row.singer),host:money(row.host),hall:money(row.hall)});

// Legacy crown cards are listed cheapest first; a hall stores them by level,
// level 1 (the highest card) first (spec 7.2).
const byLevel=tiers=>[...tiers].sort((a,b)=>money(b.fee)-money(a.fee));

// The legacy (current production) settings carry one live price, one "雙費"
// value that is each of host and hall, save-song plans whose `double` is
// likewise each of host and hall, and crown cards that share one opening
// "雙費" (crownDouble). A Space with its own hall pricing (papa_space_policies
// 'pricing', passed as `hall`) uses that instead; so does a room `pricing` object.
function pricingFromSettings(settings={},{shengma=true,hall=null}={}){
 if(hall&&typeof hall==='object'&&!Array.isArray(hall))return normalizePricing(hall);
 const own=settings&&typeof settings.pricing==='object'&&settings.pricing?settings.pricing:null;
 const legacy=legacyPricing(settings,{shengma});
 return normalizePricing(own?{...legacy,...own,names:{...legacy.names,...(own.names||{})},perUnit:{...legacy.perUnit,...(own.perUnit||{})}}:legacy);
}
function legacyPricing(settings={},{shengma=true}={}){
 const extra=Number(settings.liveDouble??(shengma?500:0)),opening=Number(settings.crownDouble)||0;
 return {
  mode:'double',
  names:shengma?SHENGMA_NAMES:DEFAULT_NAMES,
  unit:shengma?'探鑽':'',
  perUnit:{singer:Number(settings.livePrice)||0,host:extra,hall:extra},
  plans:(Array.isArray(settings.plans)?settings.plans:[]).map((plan,index)=>({id:'plan-'+(index+1),name:String(plan.name||''),units:Number(plan.amount),
   singer:Number(plan.fee)||0,host:Number(plan.double)||0,hall:Number(plan.double)||0,live:true,enabled:true})),
  tiers:byLevel(Array.isArray(settings.tiers)?settings.tiers:[]).map((tier,index)=>({id:'tier-'+(index+1),name:String(tier.name||''),fee:Number(tier.fee)||0,
   price:Number(tier.price)||0,host:opening,hall:opening,months:Number(tier.months)||0,enabled:true})),
  policy:'auto',
 };
}

function normalizePricing(value={}){
 const mode=MODES.includes(value.mode)?value.mode:'double';
 const names={};for(const party of PARTIES)names[party]=text(value.names?.[party],DEFAULT_NAMES[party]);
 const singleFee=value.singleFee==='hall'?'hall':'host';
 const limit=row=>{const r=triple(row);if(mode==='none'){r.host=0;r.hall=0;}if(mode==='single'){if(singleFee==='host')r.hall=0;else r.host=0;}return r;};
 const plans=(Array.isArray(value.plans)?value.plans:[]).filter(plan=>plan&&plan.enabled!==false&&Number.isSafeInteger(Number(plan.units))&&Number(plan.units)>=1)
  .map(plan=>({id:String(plan.id||plan.name),name:String(plan.name||''),units:Number(plan.units),...limit(plan),live:plan.live!==false}));
 const tiers=(Array.isArray(value.tiers)?value.tiers:[]).filter(tier=>tier&&tier.enabled!==false&&typeof tier.name==='string'&&tier.name.trim())
  .map(tier=>{const fees=limit({singer:tier.fee,host:tier.host,hall:tier.hall});return Object.freeze({id:String(tier.id||tier.name),name:tier.name.trim(),
   fee:fees.singer,price:money(tier.price),host:fees.host,hall:fees.hall,months:Number.isSafeInteger(Number(tier.months))&&Number(tier.months)>0?Number(tier.months):0});});
 return Object.freeze({mode,singleFee,names:Object.freeze(names),unit:typeof value.unit==='string'?value.unit.trim().slice(0,10):'',
  perUnit:Object.freeze(limit(value.perUnit)),plans:Object.freeze(plans),tiers:Object.freeze(tiers),policy:POLICIES.includes(value.policy)?value.policy:'auto',
  streamerUsesPlans:value.streamerUsesPlans===true});
}

// ---- Hall pricing as stored (papa_space_policies, policy_key 'pricing') ----
// One object per 廳／獨立主播 Space; streamers inherit it. Amounts are whole gift
// values. Crown cards are in level order: the first one is level 1 (highest).
const HALL_PRICING_VERSION=1;
const HALL_PRICING_LIMITS=Object.freeze({amount:100000000,plans:20,tiers:10,units:100,months:120,name:10,label:20});
const control=/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u;
const itemId=/^[a-z0-9][a-z0-9-]{0,39}$/;
function words(value,label,max,{required=true}={}){
 if(typeof value!=='string'||control.test(value))throw Error(label+'格式不正確');
 const v=value.trim();
 if(required&&!v)throw Error('請填'+label);
 if(v.length>max)throw Error(label+'最多 '+max+' 個字');
 return v;
}
function amount(value,label){
 const n=typeof value==='string'&&value.trim()!==''?Number(value):value;
 if(!Number.isSafeInteger(n)||n<0||n>HALL_PRICING_LIMITS.amount)throw Error(label+'請填 0 以上的整數');
 return n;
}
const bool=(value,fallback)=>value===undefined?fallback:value===true;
/**
 * Validates and canonicalises a hall pricing form. Throws one plain-language
 * error for the first thing the form must fix; returns the object to store.
 */
function hallPricingInput(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['v','mode','singleFee','names','unit','perUnit','policy','plans','tiers'].includes(k)))throw Error('價目設定格式不正確');
 if(value.v!==undefined&&value.v!==HALL_PRICING_VERSION)throw Error('價目設定版本不正確，請重新開啟');
 if(!MODES.includes(value.mode))throw Error('請選擇計費方式');
 if(value.mode==='single'&&!['host','hall'].includes(value.singleFee))throw Error('單費模式請選擇收給誰');
 const mode=value.mode,singleFee=value.singleFee==='hall'?'hall':'host';
 const names={singer:words(value.names?.singer,'主播稱呼',HALL_PRICING_LIMITS.name),host:words(value.names?.host,'主持稱呼',HALL_PRICING_LIMITS.name),hall:words(value.names?.hall,'廳主號稱呼',HALL_PRICING_LIMITS.name)};
 const unit=words(value.unit??'','禮物單位',HALL_PRICING_LIMITS.name,{required:false});
 const fees=(row,label)=>{const r={singer:amount(row?.singer,label+'的'+names.singer),host:amount(row?.host??0,label+'的'+names.host),hall:amount(row?.hall??0,label+'的'+names.hall)};
  if(mode==='none'&&(r.host||r.hall))throw Error(label+'：無雙費模式不收'+names.host+'或'+names.hall+'費');
  if(mode==='single'&&r[singleFee==='host'?'hall':'host'])throw Error(label+'：單費模式只收'+names[singleFee]+'費');
  return r;};
 const perUnit=fees(value.perUnit,'一般每首');
 if(!POLICIES.includes(value.policy??'auto'))throw Error('請選擇存歌方案的優惠方式');
 const list=(rows,label,max)=>{if(rows===undefined)return [];if(!Array.isArray(rows))throw Error(label+'格式不正確');if(rows.length>max)throw Error(label+'最多 '+max+' 個');return rows;};
 const seen=new Set(),uniqueId=(id,label)=>{if(typeof id!=='string'||!itemId.test(id)||seen.has(id))throw Error(label+'識別碼不正確，請重新開啟');seen.add(id);return id;};
 const plans=list(value.plans,'存歌方案',HALL_PRICING_LIMITS.plans).map((plan,index)=>{
  const label='存歌方案第 '+(index+1)+' 個';
  if(!plan||typeof plan!=='object'||Array.isArray(plan))throw Error(label+'格式不正確');
  const name=words(plan.name,label+'的名稱',HALL_PRICING_LIMITS.label),units=Number(plan.units);
  if(!Number.isSafeInteger(units)||units<1||units>HALL_PRICING_LIMITS.units)throw Error('「'+name+'」的首數請填 1～'+HALL_PRICING_LIMITS.units+' 的整數');
  return {id:uniqueId(plan.id,label),name,units,...fees(plan,'「'+name+'」'),live:bool(plan.live,true),enabled:bool(plan.enabled,true)};
 });
 const tierNames=new Set();
 const tiers=list(value.tiers,'冠歌卡',HALL_PRICING_LIMITS.tiers).map((tier,index)=>{
  const label='冠歌卡第 '+(index+1)+' 張';
  if(!tier||typeof tier!=='object'||Array.isArray(tier))throw Error(label+'格式不正確');
  const name=words(tier.name,label+'的名稱',HALL_PRICING_LIMITS.label);
  if(tierNames.has(name))throw Error('冠歌卡名稱「'+name+'」重複了');tierNames.add(name);
  const opening=fees({singer:tier.fee,host:tier.host,hall:tier.hall},'「'+name+'」辦卡'),months=Number(tier.months??0);
  if(!Number.isSafeInteger(months)||months<0||months>HALL_PRICING_LIMITS.months)throw Error('「'+name+'」的期限請填 0～'+HALL_PRICING_LIMITS.months+' 個月（0＝永久）');
  return {id:uniqueId(tier.id,label),name,fee:opening.singer,price:amount(tier.price,'「'+name+'」冠後每首的'+names.singer),host:opening.host,hall:opening.hall,months,enabled:bool(tier.enabled,true)};
 });
 return {v:HALL_PRICING_VERSION,mode,singleFee,names,unit,perUnit,policy:value.policy??'auto',plans,tiers};
}

/** A new hall starts blank: default names, no unit, no prices, plans or cards (spec 2.2). */
function blankHallPricing({names={},unit='',mode='double',singleFee='host'}={}){
 return hallPricingInput({mode,singleFee,names:{...DEFAULT_NAMES,...names},unit,perUnit:{singer:0,host:0,hall:0},policy:'auto',plans:[],tiers:[]});
}

/** 聲瑪 today, expressed as hall pricing (used once to fill the new record, and as the editor's starting point). */
function legacyHallPricing(settings={},{shengma=true}={}){
 const legacy=legacyPricing(settings,{shengma});
 return hallPricingInput({...legacy,names:{...legacy.names},singleFee:'host'});
}

// Returns problems with a pricing form, so management screens can refuse an
// impossible fee combination before it is saved (spec 2.3).
function pricingProblems(value={}){
 const problems=[];const mode=value.mode;
 if(!MODES.includes(mode))problems.push('請選擇計費模式');
 const rows=[['一般每首',value.perUnit],...(Array.isArray(value.plans)?value.plans:[]).map(plan=>[plan?.name||'方案',plan])];
 for(const [label,row] of rows){
  for(const party of PARTIES){const n=Number(row?.[party]??0);if(!Number.isFinite(n)||n<0)problems.push(label+'的金額需為 0 以上的數字');}
  const host=Number(row?.host)||0,hall=Number(row?.hall)||0;
  if(mode==='none'&&(host||hall))problems.push(label+'：無雙費模式不收主持或廳主號費');
  if(mode==='single'&&host&&hall)problems.push(label+'：單費模式只能收主持或廳主號其中一項');
 }
 return [...new Set(problems)];
}

const halves=units=>{const h=Number(units)*2;if(!Number.isSafeInteger(h)||h<1||h>2000)throw Error('首數請用 0.5 的倍數');return h;};
const sum=row=>row.singer+row.host+row.hall;

// The cheapest legal way to price one song that occupies `units` slots, using
// whole save-song plans and single slots at the per-slot price (spec 5.3).
function bestCombination(perUnit,plans,units){
 const total=halves(units),best=new Array(total+1).fill(null);best[0]={cost:0,pieces:[],row:{singer:0,host:0,hall:0}};
 const options=[{kind:'base',name:'一般',halves:1,row:{singer:perUnit.singer/2,host:perUnit.host/2,hall:perUnit.hall/2}},
  ...plans.map(plan=>({kind:'plan',id:plan.id,name:plan.name,halves:plan.units*2,row:{singer:plan.singer,host:plan.host,hall:plan.hall}}))];
 for(let h=1;h<=total;h++)for(const option of options){
  if(option.halves>h||!best[h-option.halves])continue;
  const prev=best[h-option.halves],row={singer:prev.row.singer+option.row.singer,host:prev.row.host+option.row.host,hall:prev.row.hall+option.row.hall};
  const cost=sum(row),pieces=[...prev.pieces,option],current=best[h];
  // Lowest total; then fewer separate pieces; then plans before single slots.
  const better=!current||cost<current.cost-1e-9||Math.abs(cost-current.cost)<1e-9&&(pieces.length<current.pieces.length||pieces.length===current.pieces.length&&pieces.filter(p=>p.kind==='plan').length>current.pieces.filter(p=>p.kind==='plan').length);
  if(better)best[h]={cost,pieces,row};
 }
 return best[total];
}

function groupPieces(pieces){
 // Plans are listed one by one (grouped when repeated); any remaining single
 // slots at the per-slot price are one "一般 N 首" entry. Pure per-slot pricing
 // has no pieces to show.
 const groups=new Map();let baseHalves=0;
 for(const piece of pieces){
  if(piece.kind==='base'){baseHalves+=piece.halves;continue;}
  const g=groups.get(piece.id)||{kind:'plan',id:piece.id,name:piece.name,units:piece.halves/2,count:0};g.count++;groups.set(piece.id,g);
 }
 if(!groups.size)return [];
 const list=[...groups.values()].sort((a,b)=>b.units-a.units);
 if(baseHalves)list.push({kind:'base',id:null,name:'一般',units:baseHalves/2,count:1});
 return list;
}

const round=n=>Math.round(n*100)/100;

/**
 * Gift values for one live request.
 * crown: an active crown on this song ({playerId, price}); another player pays
 *  the crown price per slot for the singer, host and hall stay at the normal
 *  per-slot values, and no plan or card discount applies (spec 7.4, 13).
 * card: a valid card benefit {name, perUnit:{singer?,host?,hall?}}; a missing
 *  party inherits, an explicit 0 means no fee for that party (spec 8.2).
 * usePlans: whether this room applies save-song plans to live requests (spec 5.5).
 */
function quoteLive(pricingValue,{units=1,crown=null,playerId=null,card=null,usePlans}={}){
 const pricing=pricingValue?.perUnit&&Object.isFrozen(pricingValue)?pricingValue:normalizePricing(pricingValue);
 halves(units);
 const base={...pricing.perUnit};
 if(crown&&crown.playerId!==playerId){
  const row={singer:round(money(crown.price)*units),host:round(base.host*units),hall:round(base.hall*units)};
  return {units,...row,total:sum(row),source:'crown',pieces:[],card:null};
 }
 let source='base',cardName=null;
 if(card&&card.perUnit){
  for(const party of PARTIES)if(card.perUnit[party]!==undefined&&card.perUnit[party]!==null&&card.perUnit[party]!=='')base[party]=money(card.perUnit[party]);
  const limited=normalizePricing({...pricing,perUnit:base});Object.assign(base,limited.perUnit);source='card';cardName=String(card.name||'');
 }
 const plansAllowed=usePlans??(pricing.policy==='auto'||pricing.policy==='streamer'&&pricing.streamerUsesPlans);
 const plans=plansAllowed?pricing.plans.filter(plan=>plan.live):[];
 const best=bestCombination(base,plans,units);
 const row={singer:round(best.row.singer),host:round(best.row.host),hall:round(best.row.hall)};
 const pieces=groupPieces(best.pieces),usesPlan=pieces.some(p=>p.kind==='plan');
 return {units,...row,total:round(sum(row)),source:usesPlan?(source==='card'?'card+plan':'plan'):source,pieces,card:cardName};
}

/** The parties a Space actually collects for, for compact displays. */
function shownParties(pricing){
 const p=pricing?.perUnit?pricing:normalizePricing(pricing);
 return PARTIES.filter(party=>party==='singer'||p.mode==='double'||p.mode==='single'&&p.singleFee===party);
}

function formatGift(value,unit=''){
 const n=Number(value)||0;const shown=Number.isInteger(n)?n.toLocaleString('en-US'):n.toLocaleString('en-US',{maximumFractionDigits:2});
 return unit?shown+' '+unit:shown;
}

/** Plain lines for the player dialog: "給歌手 5,555 探鑽" etc. */
function quoteLines(pricing,quote){
 return shownParties(pricing).map(party=>({party,label:'給'+pricing.names[party],amount:quote[party],text:'給'+pricing.names[party]+' '+formatGift(quote[party],pricing.unit)}));
}

function quoteSummary(pricing,quote){
 if(quote.source==='crown')return '冠歌價格';
 const plans=quote.pieces.filter(p=>p.kind==='plan');
 // Plan names drop 一般 (user 2026-10-29); single slots at the ordinary price stay 一般.
 const parts=quote.pieces.map(p=>(p.kind==='plan'?String(p.name).replace(/一般\s*/g,'').trim()||p.name:'一般 '+p.units+' 首')+(p.count>1?' × '+p.count:''));
 const prefix=quote.card?quote.card+'｜':'';
 return plans.length?prefix+'自動套用最優惠方案：'+parts.join(' ＋ '):prefix+(quote.units===1?'一般價格':'一般價格（每首 × '+quote.units+'）');
}
;return {pricingFromSettings,normalizePricing,quoteLive,PRICING_NOTE,hallPricingInput,blankHallPricing,legacyHallPricing};})();
const TABLES=['players','songs','ledger','queue','crowns','cards','wishes'];
const TIERS=[{name:'金卡',fee:55599,price:4200,months:1},{name:'鉑金卡',fee:125000,price:9999,months:1},{name:'鑽石卡',fee:375000,price:18188,months:1},{name:'黑卡',fee:500000,price:27999,months:3},{name:'至尊卡',fee:925000,price:55599,months:0}];
const DEFAULTS={status:'空閒中',hourlyLimit:2,opening:'19:00～01:00（可能加班）',audition:387,livePrice:2990,liveDouble:500,crownDouble:18188,tiers:TIERS,plans:[{name:'一般 2 首',amount:2,fee:5555,double:990},{name:'一般 3 首',amount:3,fee:7299,double:1399},{name:'一般 6 首',amount:6,fee:13999,double:2799},{name:'🏅 金牌歌單',amount:10,fee:22887,double:4200}],tags:['嗨歌','傷感','甜歌','怪歌','慢歌'],manual:'1. 先登入玩家，再挑首喜歡的歌 ♡\n2. 提歌扣存歌，每小時有上限。\n3. 現點送出後，等{streamer}確認禮物。\n4. 冠歌主人照一般規則；其他玩家依卡別現點。'};
let mutationIds=null;
const uid=()=>{if(!mutationIds)return crypto.randomUUID();if(mutationIds.replay){if(mutationIds.index>=mutationIds.ids.length)throw Error('草稿操作識別碼不足');return mutationIds.ids[mutationIds.index++];}const id=crypto.randomUUID();mutationIds.ids.push(id);return id;};
// Core mutations are synchronous. Record their generated identities so later
// draft operations can refer to the same rows when the server replays them.
function withMutationIds(context,run){const previous=mutationIds;mutationIds=context;try{const value=run();if(value&&typeof value.then==='function')throw Error('草稿操作必須同步完成');return value;}finally{mutationIds=previous;}}
function captureMutationIds(run){const context={ids:[],replay:false};const value=withMutationIds(context,run);return {value,ids:context.ids};}
function replayMutationIds(ids,run){if(!Array.isArray(ids)||ids.length>2000||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)))throw Error('草稿操作識別碼不正確');const context={ids:[...ids],index:0,replay:true},value=withMutationIds(context,run);if(context.index!==ids.length)throw Error('草稿操作識別碼與操作不符');return value;}
const list=x=>[...new Set((Array.isArray(x)?x:String(x||'').split(/[,，、；;]/)).map(x=>String(x).trim()).filter(Boolean))];
const norm=x=>String(x??'').trim().toLocaleLowerCase();
function empty(){return {schemaVersion:2,revision:0,settings:structuredClone(DEFAULTS),...Object.fromEntries(TABLES.map(k=>[k,[]]))};}
function stamp(t=Date.now()){return new Date(t).toISOString();}
// New requests require acknowledgment; missing flags preserve existing queues.
const queueConfirmed=q=>q.status==='waiting'&&q.awaitingAcknowledgment!==true;
const queuePrepared=q=>queueConfirmed(q)&&q.awaitingPreparation!==true;
function queuePreparation(q,t=stamp()){if(q.awaitingAcknowledgment)return q.kind==='saved'?'收到提歌，等待回應':'等待確認禮物';if(q.awaitingPreparation)return '已確認，等待設定準備時間';if(q.preparationEndsAt){const remaining=Math.max(0,Math.ceil((timeValue(q.preparationEndsAt)-timeValue(t))/60000));return remaining?'準備中 · 約 '+remaining+' 分鐘':'已準備好';}return '已準備好';}
function timeValue(x){if(typeof x==='number')return x;if(!x)return NaN; if(/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[ T]\d/.test(x)&&!/(Z|[+-]\d\d:\d\d)$/.test(x)){const m=x.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);return Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]-8,+m[5],+(m[6]||0));}return Date.parse(x);}
const hourKey=t=>Math.floor(timeValue(t)/3600000);
const queueCrossedHour=(q,at)=>Number.isFinite(timeValue(q.quota_original_at||q.at))&&hourKey(at)>hourKey(q.quota_original_at||q.at);
const queueUsesQuota=q=>!q.voided_at&&!q.quota_exempt&&(q.kind==='saved'||q.kind==='live'&&q.status==='completed'&&q.quota_carried===true);
function carryQueueQuota(q,at,carry,t,historyCorrection=false){
 requireThat(typeof carry==='boolean','請選擇是否過檔');
 requireThat(!carry||['saved','live'].includes(q.kind)&&queueCrossedHour(q,at),'只有跨小時的提歌或現點可以過檔');
 q.quota_original_at??=q.at;q.quota_carried=carry;q.quota_effective_at=carry||historyCorrection&&q.kind==='saved'?at:q.at;q.quota_decided_at=t;
}
// A show day starts at the Space's daily rollover hour (聲瑪 19:00, Taipei time).
const roomRollover=s=>{const h=s?.summary?.rolloverHour;return Number.isInteger(h)&&h>=0&&h<24?h:(s?.currentStreamer?.spaceId&&s.currentStreamer.spaceId!=='space-001'?0:19);};
const liveDay=(t,rolloverHour=19)=>new Date(timeValue(t)+8*3600000-rolloverHour*3600000).toISOString().slice(0,10);
function addMonths(t,n){const d=new Date(timeValue(t)+8*3600000),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,end));return stamp(d.getTime()-8*3600000);}
const balance=(s,id,pool=venuePolicySettings(s.settings).current_space)=>venuePolicyBalance(s,id,pool);
const playerSearch=(s,q,includeArchived=false)=>s.players.filter(p=>(includeArchived===true||!p.archived)&&[p.name,p.playerId,...p.ids,...p.names].some(v=>norm(v).includes(norm(q))));
const isActive=(c,t)=>!!c.activatedAt&&timeValue(c.activatedAt)<=timeValue(t)&&(!c.expiresAt||timeValue(c.expiresAt)>timeValue(t));
// Crown.double is the card-opening fee, never the per-request fee.
// Live gift values come from the shared pricing engine: singer, host and hall
// each multiply by the slots the song occupies, a song occupying several slots
// takes the cheapest legal save-song plan combination, and a crowned song keeps
// its own crown price. `price` (singer) and `double` (host) stay for older
// screens; `fees` records every party and the plans used.
// Hall pricing (one per Space) wins over the streamer's legacy price fields.
const roomPricing=s=>pricingFromSettings(s.settings,{shengma:(s.currentStreamer?.spaceId||'space-001')==='space-001',hall:s.hallPricing||null});
function requestFees(s,c,playerId,cost=1){
 const quote=quoteLive(roomPricing(s),{units:Number(cost),crown:c&&c.playerId!==playerId?c:null,playerId});
 return {price:quote.singer,double:quote.host,fees:{version:1,units:quote.units,singer:quote.singer,host:quote.host,hall:quote.hall,source:quote.source,
  plans:quote.pieces.map(p=>({kind:p.kind,name:p.name,units:p.units,count:p.count}))}};
}
const crownFor=(s,id,t)=>s.crowns.find(c=>c.songId===id&&isActive(c,t));
const songPlays=(s,id)=>s.queue.filter(q=>q.status==='completed'&&!q.voided_at&&!q.test&&!q.selfProvided).reduce((n,q)=>n+(q.items?q.items.filter(i=>i.songId===id).reduce((v,i)=>v+i.performances,0):q.songId===id?1:0),0)+(s.songs.find(x=>x.songId===id)?.playAdjustment||0);
const stats=accountingStats;
function achievements(s,id,t){const p=s.players.find(p=>p.playerId===id),qs=s.queue.filter(q=>q.playerId===id&&q.acceptedAt&&!q.voided_at&&!q.test&&!q.selfProvided),done=qs.filter(q=>q.status==='completed'),tags=done.flatMap(q=>s.songs.find(x=>x.songId===q.songId)?.tags||[]),counts=done.reduce((a,q)=>(a[q.songId]=(a[q.songId]||0)+1,a),{}),artists=done.map(q=>s.songs.find(x=>x.songId===q.songId)?.artist),first=s.queue.filter(q=>q.acceptedAt&&!q.test&&!q.selfProvided&&liveDay(q.acceptedAt,roomRollover(s))===liveDay(t,roomRollover(s))).sort((a,b)=>timeValue(a.acceptedAt)-timeValue(b.acceptedAt))[0];return [qs.length&&'🌱 初來乍到',first?.playerId===id&&'🥇 今日第一麥',qs.some(q=>new Date(timeValue(q.at)+8*3600000).getUTCHours()<6)&&'🌙 夜貓點唱機',tags.filter(x=>x==='嗨歌').length>=3&&'🔥 嗨歌製造機',tags.filter(x=>x==='傷感').length>=3&&'💔 失戀專業戶',tags.filter(x=>x==='甜歌').length>=3&&'🍬 甜歌供應商',Object.values(counts).some(n=>n>=3)&&'🔁 這首是真愛',artists.length>=5&&new Set(artists).size===1&&'❤️ 專情派',s.crowns.some(c=>c.playerId===id&&isActive(c,t))&&'👑 冠歌守護者',balance(s,id)>=10&&'💾 存歌大戶'].filter(Boolean);}
function setPreparation(q,value,t){const minutes=integer(value,'準備分鐘',0);requireThat(minutes<=120,'準備時間最多 120 分鐘');q.awaitingPreparation=false;q.preparationMinutes=minutes;q.preparationStartedAt=t;q.preparationEndsAt=stamp(timeValue(t)+minutes*60000);q.readyAt=minutes===0?t:null;q.stage=minutes===0?'已準備好':'準備中';}
function requireThat(ok,message){if(!ok)throw new Error(message);}
function requestNoteText(value){
 requireThat(typeof value==='string'&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value),'點歌備註請填單行文字');
 const text=value.trim();requireThat([...text].length<=30,'點歌備註最多 30 個字');return text;
}
function integer(v,label,min=-1000000){const n=Number(v);requireThat(Number.isSafeInteger(n)&&n>=min&&n<=1000000000,`${label}請填有效整數`);return n;}
function requirePlayer(s,id){const p=s.players.find(p=>p.playerId===id);requireThat(p,'找不到玩家');return p;}
function log(s,p,amount,note,t,extra={}){s.ledger.push({id:uid(),playerId:p,amount,note,at:t,storage_pool:venuePolicySettings(s.settings).current_space,...extra});}
const allocated=q=>q.kind==='live'&&!!q.allocation_id;
const queueCost=q=>Number(q.creditCost??1);
const allocationPool=q=>venuePolicyLedgerPool({storage_pool:q.allocation_storage_pool});
function protectedSettlement(s,l){return !!l.queueId||!!l.allocationSettlement||!!l.reversal_of;}
function returnAllocation(s,q,t){
 if(!allocated(q)||reservationAllocation(q))return;
 requireThat(q.status!=='completed','已完成演唱不可退回');
 q.receivedCreditCost??=queueCost(q);
 if(q.allocationReturnedAt||s.ledger.some(l=>l.queueId===q.id&&l.allocationSettlement==='return'))return;
 const amount=queueCost(q);
 log(s,q.playerId,amount,'未演唱分配退回存歌：'+q.title,t,{queueId:q.id,allocation_id:q.allocation_id,allocationSettlement:'return',storage_pool:allocationPool(q),conversion:true,excludeStats:true,test:q.test,openingBalance:!!q.openingBalance});
 q.allocationReturnedAt=t;q.allocationReturnedCredits=amount;
}
function voidReceiptAllocation(s,source,t){
 const queues=s.queue.filter(q=>q.playerId===source.playerId&&(q.source_transaction_id===source.id||source.allocation_id&&q.allocation_id===source.allocation_id));
 requireThat(!queues.some(q=>q.status==='completed'||q.completedAt),'已完成演唱的收歌須使用可追溯更正，不能直接撤銷');
 const ids=new Set(queues.map(q=>q.id));
 requireThat(!source.allocation_id||queues.length,'原分配來源不完整，請先核對');
 for(const q of queues){if(['pending','waiting'].includes(q.status))cancelQueue(s,q,t,undefined,'receipt-void');if(q.status==='stored'){q.status='cancelled';q.cancelledAt=t;}q.receipt_voided_at=t;}
 const linked=s.ledger.filter(l=>l.id!==source.id&&!l.reversal_of&&!l.voided_at&&(l.source_transaction_id===source.id||source.allocation_id&&l.allocation_id===source.allocation_id));
 requireThat(linked.every(l=>l.playerId===source.playerId&&venuePolicyLedgerPool(l)===venuePolicyLedgerPool(source)&&ids.has(l.queueId)&&['return','adjustment'].includes(l.allocationSettlement)),'關聯結算不完整，請先核對');
 for(const row of [source,...linked]){log(s,row.playerId,-row.amount,'撤銷：'+row.note,t,{reversal_of:row.id,reversal_source_transaction_id:source.id,accounting_kind:'reversal',conversion:true,excludeStats:true,test:row.test,storage_pool:venuePolicyLedgerPool(row)});row.voided_at=t;row.reversal_id=s.ledger.at(-1).id;if(row!==source)row.void_source_transaction_id=source.id;}
 requireThat(venuePolicyAvailableCredits(s,source.playerId,venuePolicyLedgerPool(source))>=0,'可用存歌不足，不能撤銷已使用額度');
}
// 連動：把已存在的現點歌（待播或已完成）接到同玩家的一筆收歌／存歌紀錄上。
// 未唱的變成該筆的分配保留；已唱的用「現點→提歌」更正補一筆扣款，並記下連動來源。
const receiptLinkedCost=(s,r)=>s.queue.filter(q=>!['cancelled','stored'].includes(q.status)&&!q.voided_at&&(q.source_transaction_id===r.id||q.linked_receipt_id===r.id)).reduce((n,q)=>n+queueCost(q),0);
// 同一個整點小時內收到的存歌＝現點：提歌可連動到同小時的存歌，照扣存歌但不佔提歌額度。
const linkSameHour=(q,r)=>hourKey(quotaTime(q))===hourKey(r.effective_at||r.at);
function linkRowsToReceipt(s,receipt,ids,t,at,group=uid()){
 const rows=ids.map(id=>s.queue.find(x=>x.id===id));
 requireThat(rows.every(q=>!q||q.kind!=='saved'||linkSameHour(q,receipt)),'提歌只能連動同一個整點小時內收到的存歌');
 requireThat(rows.length&&rows.every(q=>q&&q.playerId===receipt.playerId&&(q.kind==='live'||q.kind==='saved')&&['pending','waiting','completed'].includes(q.status)&&!q.allocation_id&&!q.source_transaction_id&&!q.linked_receipt_id&&!q.voided_at),'所選歌曲不符或已連動');
 requireThat(receipt.amount>0&&!receipt.queueId&&!receipt.conversion&&!receipt.voided_at&&!receipt.allocation_id,'請選此玩家可連動的存歌紀錄');
 const cost=rows.reduce((n,q)=>n+queueCost(q),0),quantity=Number(receipt.receipt_quantity??receipt.amount),pool=venuePolicyLedgerPool(receipt);
 requireThat(receiptLinkedCost(s,receipt)+cost<=quantity,'連動的首數超過這筆存歌的剩餘首數');
 receipt.accounting_kind='receipt';receipt.receipt_quantity??=receipt.amount;
 for(const q of rows){
  if(q.kind==='saved'){q.linked_receipt_id=receipt.id;q.link_group=group;q.quota_exempt={at:t,receiptId:receipt.id};q.linked_existing_at=t;continue;}
  if(q.status==='completed'){changeQueueKind(s,q,'saved',t);q.linked_receipt_id=receipt.id;q.link_group=group;if(linkSameHour(q,receipt))q.quota_exempt={at:t,receiptId:receipt.id};}
  else{requireThat(venuePolicyAvailableCredits(s,q.playerId,pool)>=queueCost(q),'可用存歌不足');
   q.status='waiting';q.giftConfirmed=true;q.awaitingAcknowledgment=false;q.awaitingPreparation=q.awaitingPreparation??true;if(!q.acceptedAt)q.acceptedAt=at;
   q.allocation_id=group;q.allocation_model='reservation-v1';q.source_transaction_id=receipt.id;q.allocation_storage_pool=pool;q.receivedCreditCost=queueCost(q);q.openingBalance=!!receipt.openingBalance;}
  q.linked_existing_at=t;
 }
}
// One cancellation path for every unsung row, whatever button started it. The
// settlement snapshot records what this cancellation actually released, once.
function cancelQueue(s,q,t,playerId,via='cancel'){
 requireThat(['pending','waiting'].includes(q.status),'這筆已結束');
 requireThat(!q.cancel_settlement,'這首已取消');
 const cost=queueCost(q),base={version:1,at:t,via,cost};let settlement=null,pool=null;
 if(q.kind==='saved'){
  const at=quotaTime(q),split=new Map();if(at)savedQuota(s,at,q.playerId,split);const share=split.get(q.id)||{common:0,personal:0};
  pool=venuePolicyConsumedPool(q);settlement={...base,kind:'saved-reservation',credits:cost,storage_pool:pool,quota_hour:at?hourKey(at):null,quota_common:share.common,quota_personal:share.personal};
 }else if(reservationAllocation(q)){pool=allocationPool(q);settlement={...base,kind:'allocation-reservation',credits:cost,storage_pool:pool,source_transaction_id:q.source_transaction_id||null};}
 else if(allocated(q))pool=allocationPool(q);
 const before=pool&&q.playerId?venuePolicyAvailableCredits(s,q.playerId,pool):null;
 returnAllocation(s,q,t);q.status='cancelled';q.cancelledAt=t;
 if(playerId)q.cancelled_by=playerId;
 if(allocated(q)&&!reservationAllocation(q)){
  const row=s.ledger.find(l=>l.queueId===q.id&&l.allocationSettlement==='return'&&!l.voided_at);
  settlement=row?{...base,kind:'allocation-return',credits:Number(row.amount),storage_pool:pool,ledger_id:row.id}:{...base,kind:'allocation-return',credits:0,storage_pool:pool,ledger_id:null,unverified:true};
 }
 settlement??={...base,kind:'none',credits:0};
 if(before!==null)Object.assign(settlement,{available_before:before,available_after:venuePolicyAvailableCredits(s,q.playerId,pool)});
 q.cancel_settlement=settlement;
}
function deleteQueue(s,q,t,via='delete'){
 if(['pending','waiting'].includes(q.status)){cancelQueue(s,q,t,undefined,via);return;}
 // Old allocated terminal rows were already protected.
 if(allocated(q)&&!reservationAllocation(q))return;
 // Archive is presentation only. Completion, source and debit remain facts.
 q.archived_at??=t;
}
// 提歌⇄現點 correction for a row keyed in the wrong way (manager only).
// Unsung rows just switch kind. A completed row keeps its single consumption
// debit; the difference is settled with linked correction rows so the player's
// stored-song balance ends exactly where the right choice would have left it.
function changeQueueKind(s,q,kind,t){
 requireThat(!q.linked_receipt_id,'已連動存歌的歌不能再改點歌方式');
 requireThat(['saved','live'].includes(kind),'請選擇提歌或現點');
 requireThat(['saved','live'].includes(q.kind),'主播自帶的歌不能改');
 requireThat(q.kind!==kind,kind==='live'?'這首已經是現點':'這首已經是提歌');
 requireThat(!q.allocation_id&&!q.source_transaction_id,'分配來的歌請用分配功能更正');
 requireThat(q.playerId&&['pending','waiting','completed'].includes(q.status),'已取消或已轉存的紀錄不能改');
 const from=q.kind,cost=queueCost(q),title=q.title||'',record={at:t,from,to:kind};
 if(q.status!=='completed'){
  if(kind==='saved'){
   const snap=venuePolicySavedSnapshot(s,q.playerId,cost,{venue:q.venue,allowOverride:true});
   q.consumed_storage_pool=snap.consumed_storage_pool;
   if(q.status==='pending'){q.status='waiting';q.acceptedAt??=t;}
  }else delete q.consumed_storage_pool;
  q.kind=kind;q.kind_corrections=[...(q.kind_corrections||[]),record];return;
 }
 const linked=s.ledger.filter(l=>l.queueId===q.id&&!l.voided_at),net=linked.reduce((n,l)=>n+Number(l.amount),0);
 const consumption=s.ledger.find(l=>l.queueId===q.id&&l.accounting_kind==='consumption');
 if(kind==='saved'){
  const pool=consumption?venuePolicyLedgerPool(consumption):venuePolicySavedSnapshot(s,q.playerId,cost,{venue:q.venue,allowOverride:true}).consumed_storage_pool;
  requireThat(venuePolicyAvailableCredits(s,q.playerId,pool)>=cost+net,'玩家存歌不足，無法改成提歌');
  if(!consumption){
   log(s,q.playerId,-cost,'完成演唱：'+title,q.completedAt||t,{queueId:q.id,performance_id:q.id,source_transaction_id:null,allocation_id:null,accounting_kind:'consumption',test:q.test,storage_pool:pool,venue:venuePolicyHistoryVenue(q)});
   const debit=s.ledger.at(-1);debit.settlement_id=debit.id;q.performance_id=q.id;q.settlement_id=debit.id;record.ledger_id=debit.id;
  }else if(net!==-cost){
   log(s,q.playerId,-cost-net,'更正為提歌：'+title,t,{queueId:q.id,accounting_kind:'kind_correction',conversion:true,excludeStats:true,test:q.test,storage_pool:pool,venue:venuePolicyHistoryVenue(q)});record.ledger_id=s.ledger.at(-1).id;
  }
  q.consumed_storage_pool=pool;
 }else{
  if(net){
   const pool=venuePolicyLedgerPool(consumption||linked[0]);
   log(s,q.playerId,-net,'更正為現點，退回存歌：'+title,t,{queueId:q.id,accounting_kind:'kind_correction',conversion:true,excludeStats:true,test:q.test,storage_pool:pool,venue:venuePolicyHistoryVenue(q)});record.ledger_id=s.ledger.at(-1).id;
  }
  delete q.consumed_storage_pool;
 }
 q.kind=kind;record.credits=s.ledger.filter(l=>l.queueId===q.id&&!l.voided_at).reduce((n,l)=>n+Number(l.amount),0)-net;q.kind_corrections=[...(q.kind_corrections||[]),record];
}
// 刪除紀錄 (manager): a completed performance entered by mistake. The row stays
// in storage as a voided fact (accounting guards keep status, player, song and
// debit), every view and count drops it, its hourly slot is freed, and any
// stored song it consumed comes back through one linked correction row.
function voidQueue(s,q,t,reason){
 requireThat(q.status==='completed','只有已完成的紀錄可以刪除；未演唱的請用「取消」');
 requireThat(!q.voided_at,'這筆紀錄已刪除');
 requireThat(!q.allocation_id&&!q.source_transaction_id,'分配來的歌請用分配功能更正');
 requireThat(!s.queue.some(row=>row.performance_duplicate_of===q.id&&!row.voided_at),'另有紀錄標記為這筆的重登，請先處理那一筆');
 const linked=s.ledger.filter(l=>l.queueId===q.id&&!l.voided_at),net=linked.reduce((n,l)=>n+Number(l.amount),0);
 const record={at:t,reason:String(reason||'').slice(0,200),credits:0};
 if(net){
  const source=linked.find(l=>l.accounting_kind==='consumption')||linked[0],pool=venuePolicyLedgerPool(source);
  log(s,q.playerId,-net,'刪除演唱紀錄，退回存歌：'+(q.title||''),t,{queueId:q.id,accounting_kind:'void_correction',conversion:true,excludeStats:true,test:q.test,storage_pool:pool,venue:venuePolicyHistoryVenue(q)});
  record.ledger_id=s.ledger.at(-1).id;record.credits=-net;
 }
 q.voided_at=t;q.void_record=record;
}
// Archiving history never settles anything: no ledger row, status or debit changes.
function archiveQueue(s,q,t){
 requireThat(['completed','cancelled','stored'].includes(q.status),'尚未演唱的歌曲請使用「取消歌曲」');
 q.archived_at??=t;
}
// Read-only view of what a cancellation released. Old rows are inferred only from
// facts that prove the result; anything else stays "review" and is never backfilled.
function cancelRecovery(s,q){
 if(q?.status!=='cancelled')return null;
 const ledger=s?.ledger||[],linked=ledger.filter(l=>l.queueId===q.id),st=q.cancel_settlement;
 const review=reason=>({state:'review',credits:null,kind:st?.kind||null,reason});
 if(st&&typeof st==='object'){
  if(st.kind==='allocation-return'){
   const row=ledger.find(l=>l.id===st.ledger_id);
   if(st.unverified||!row||row.voided_at||row.queueId!==q.id||Number(row.amount)!==Number(st.credits))return review('找不到對應回補紀錄');
   return {state:'restored',credits:Number(st.credits),kind:st.kind,storage_pool:st.storage_pool,ledger_id:row.id};
  }
  if(['saved-reservation','allocation-reservation'].includes(st.kind)&&Number(st.credits)>0){
   if(linked.some(l=>!l.voided_at&&!l.reversal_of))return review('取消後仍有關聯扣歌紀錄');
   return {state:'restored',credits:Number(st.credits),kind:st.kind,storage_pool:st.storage_pool,quota_common:st.quota_common,quota_personal:st.quota_personal,available_before:st.available_before,available_after:st.available_after};
  }
  if(st.kind==='none')return linked.length?review('有未預期的存歌紀錄'):{state:'none',credits:0,kind:'none'};
  return review('結算紀錄不完整');
 }
 if(q.receipt_voided_at)return review('原收歌已撤銷');
 if(q.kind==='saved'){
  if(linked.length)return review('有關聯存歌紀錄');
  return {state:'restored',credits:queueCost(q),kind:'saved-reservation',storage_pool:venuePolicyConsumedPool(q),legacy:true};
 }
 if(reservationAllocation(q)){
  if(linked.length)return review('有關聯存歌紀錄');
  return {state:'restored',credits:queueCost(q),kind:'allocation-reservation',storage_pool:allocationPool(q),legacy:true};
 }
 if(allocated(q)){
  const returns=linked.filter(l=>l.allocationSettlement==='return'),live=returns.filter(l=>!l.voided_at);
  if(!q.allocationReturnedAt||returns.length!==1||live.length!==1)return review(returns.length>1?'重複回補紀錄':'找不到回補紀錄');
  const amount=Number(live[0].amount);
  if(!(amount>0)||q.allocationReturnedCredits!=null&&Number(q.allocationReturnedCredits)!==amount)return review('回補首數不一致');
  return {state:'restored',credits:amount,kind:'allocation-return',storage_pool:venuePolicyLedgerPool(live[0]),ledger_id:live[0].id,legacy:true};
 }
 if(linked.length)return review('有未預期的存歌紀錄');
 return {state:'none',credits:0,kind:'none'};
}

function editQueue(s,q,p,t,quoteAt){
 requireThat(['pending','waiting'].includes(q.status),'僅待確認或待唱紀錄可以編輯');
 requireThat(Object.keys(p).every(k=>['id','operation','songId','pairSongId','selfProvided','note','at','effective_at'].includes(k)),'只能修改待播歌曲、演唱方式、備註與實際時間');
 const songId=p.songId??q.songId,oldPair=q.items?.[1]?.songId||(q.items?.[0]?.performances===2?q.songId:''),pairSongId=p.pairSongId??(songId===q.songId?oldPair:'');
 const changed=songId!==q.songId||pairSongId!==oldPair||quoteAt!==undefined;
 const editedTime=p.effective_at!==undefined?p.effective_at:p.at;
 const at=editedTime===undefined?q.at:validTime(editedTime,t);
 if(allocated(q))q.receivedCreditCost??=queueCost(q);
 if(changed){
  const song=s.songs.find(x=>x.songId===songId);requireThat(song,'找不到目前主播的歌曲');
  const quoteTime=quoteAt??(at||t),crown=crownFor(s,songId,quoteTime),other=crown&&crown.playerId!==q.playerId;
  requireThat(!other||q.kind==='live','這首是冠歌，請依卡別現點 👑');
  const quote=quoteSong(s,songId,{pairSongId},q.playerId,quoteTime),oldCost=queueCost(q),delta=oldCost-quote.creditCost;
  if(q.kind==='saved')requireThat(venuePolicyAvailableCredits(s,q.playerId,venuePolicyConsumedPool(q),{excludeQueueId:q.id})>=quote.creditCost,'存歌不足，請先核對玩家餘額');
  if(reservationAllocation(q)){
   requireThat(venuePolicyAvailableCredits(s,q.playerId,allocationPool(q),{excludeQueueId:q.id})>=quote.creditCost,'可用存歌不足，無法增加分配首數');
   const source=s.ledger.find(l=>l.id===q.source_transaction_id),held=s.queue.filter(row=>row.id!==q.id&&row.source_transaction_id===q.source_transaction_id&&['pending','waiting','completed'].includes(row.status)).reduce((n,row)=>n+queueCost(row),0);
   requireThat(source&&!source.voided_at&&held+quote.creditCost<=source.amount,'原始收歌可分配額度不足');
  }
  if(allocated(q)&&!reservationAllocation(q)&&delta){
   requireThat(delta>0||venuePolicyAvailableCredits(s,q.playerId,allocationPool(q))>=-delta,'可用存歌不足，無法增加分配首數');
   log(s,q.playerId,delta,'分配歌曲更換差額：'+q.title+' → '+song.title,t,{queueId:q.id,allocation_id:q.allocation_id,allocationSettlement:'adjustment',storage_pool:allocationPool(q),conversion:true,excludeStats:true,test:q.test,openingBalance:!!q.openingBalance});
  }
  Object.assign(q,quote,{songId,title:song.title,artist:song.artist,...requestFees(s,crown,q.playerId,quote.creditCost),crownId:other?crown.id:null});
 }
 if(q.kind==='self'&&p.selfProvided===false)throw Error('主播自帶不能轉為玩家來源');
 if(p.selfProvided!==undefined){requireThat(typeof p.selfProvided==='boolean','自帶設定不正確');q.selfProvided=p.selfProvided;}
 if(p.note!==undefined)q.note=String(p.note).trim().slice(0,1000);
 if(editedTime!==undefined){if(at!==q.at)q.quota_original_at??=q.at;q.at=at;if(q.recordedAt)q.recordedAt=at;}
}
function ownQueueReplacementQuote(s,p,actor,t=stamp()){
 requireThat(actor?.role==='player'&&actor.playerId,'請先登入玩家');
 requireThat(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>['id','songId','pairSongId','giftConfirmed','expectedSong','expectedPair'].includes(k))&&typeof p.id==='string'&&typeof p.songId==='string'&&p.songId.length>0&&p.songId.length<=128&&(p.pairSongId===undefined||typeof p.pairSongId==='string'&&p.pairSongId.length<=128)&&(p.giftConfirmed===undefined||typeof p.giftConfirmed==='boolean'),'換歌資料不正確');
 const q=s.queue.find(row=>row.id===p.id&&row.playerId===actor.playerId&&(!row.streamer_id||row.streamer_id===s.currentStreamer?.id));
 requireThat(q&&['pending','waiting'].includes(q.status)&&['saved','live'].includes(q.kind),'只能更換自己尚未演唱的點歌');
 requireThat(!requirePlayer(s,actor.playerId).archived,'玩家已封存，請先恢復玩家');
 requireThat(s.currentStreamer?.active!==false,'主播頁暫未開放，仍可取消自己的點歌');
 const song=s.songs.find(row=>row.songId===p.songId);requireThat(song&&!song.hidden&&!song.deleted&&!song.disabled&&song.active!==false&&song.available!==false,'歌曲目前未開放');
 const pair=p.pairSongId?s.songs.find(row=>row.songId===p.pairSongId):null;
 requireThat(!p.pairSongId||pair&&!pair.hidden&&!pair.deleted&&!pair.disabled&&pair.active!==false&&pair.available!==false,'搭配歌曲目前未開放');
 const crown=crownFor(s,song.songId,t);requireThat(!crown||crown.playerId===actor.playerId||q.kind==='live','這首是冠歌，請依卡別現點 👑');
 const quote=quoteSong(s,song.songId,p,actor.playerId,t);
 if(q.kind==='saved'){
  requireThat(venuePolicyAvailableCredits(s,actor.playerId,venuePolicyConsumedPool(q),{excludeQueueId:q.id})>=quote.creditCost,'存歌不足，請先核對玩家餘額');
  if(quote.creditCost>queueCost(q))requireThat(canRequestSaved({...s,queue:s.queue.filter(row=>row.id!==q.id)},quotaTime(q)||t,quote.creditCost,actor.playerId),'原小時剩餘提歌額度不足，請選首數相同的歌曲');
 }
 if(allocated(q)&&quote.creditCost>queueCost(q))requireThat(venuePolicyAvailableCredits(s,actor.playerId,allocationPool(q))>=quote.creditCost-queueCost(q),'可用存歌不足，無法增加分配首數');
 return {...quote,...requestFees(s,crown,actor.playerId,quote.creditCost),songId:song.songId,title:song.title,artist:song.artist,kind:q.kind};
}
function mutateRoom(source,action,actor,t=stamp()){
 const s=structuredClone(source),a=action,payload=a.data||{};const admin=actor?.role==='admin';
 if(!['request','wish','self','cancelOwn','replaceOwn'].includes(a.type))requireThat(admin,'請先登入管理');
 if(['request','wish','self','cancelOwn','replaceOwn'].includes(a.type))requirePlayer(s,actor?.playerId);
 switch(a.type){
 case 'cancelOwn':{const q=s.queue.find(x=>x.id===payload.id);requireThat(q&&q.playerId===actor.playerId,'只能取消自己的點歌');cancelQueue(s,q,t,actor.playerId,'own');break;}
 case 'replaceOwn':{
  const quote=ownQueueReplacementQuote(s,payload,actor,t),q=s.queue.find(row=>row.id===payload.id);
  const performances=row=>JSON.stringify((row.items||[{songId:row.songId,performances:1}]).map(item=>[item.songId,item.performances||1]));
  const changed=quote.songId!==q.songId||performances(quote)!==performances(q);
  requireThat(changed,'請選擇不同歌曲或演唱方式');
  requireThat(q.kind!=='live'||payload.giftConfirmed===true,'請確認換歌後的現點禮物價格');
  const feesChanged=q.kind==='live'&&(quote.price!==q.price||quote.double!==q.double||quote.creditCost!==queueCost(q));
  editQueue(s,q,{id:q.id,operation:'edit',songId:payload.songId,pairSongId:payload.pairSongId||''},t,t);
  if(feesChanged)q.status='pending';q.awaitingAcknowledgment=true;q.awaitingPreparation=true;
  q.preparationMinutes=null;q.preparationStartedAt=null;q.preparationEndsAt=null;q.readyAt=null;q.stage='⏳ 等待中';
  q.replacedAt=t;q.replaced_by=actor.playerId;break;
 }
 case 'streamerDraw':{const item=s.songs.find(x=>x.songId===payload.songId);requireThat(item&&!item.hidden&&!item.deleted&&item.active!==false&&!item.disabled&&item.available!==false,'找不到可用歌曲');s.queue.push({id:uid(),songId:item.songId,title:item.title,artist:item.artist,playerId:null,venue:venuePolicyRequestVenue(s),kind:'self',source:'streamer_draw',selfProvided:true,creditCost:0,status:'waiting',at:t,acceptedAt:t,stage:'⏳ 等待中',items:[{songId:item.songId,title:item.title,artist:item.artist,performances:1}]});break;}
 case 'onBehalf':{const proxy={role:'admin',playerId:payload.playerId,loginId:''};const at=validTime(payload.effective_at||payload.at||t,t);let next=mutateRoom(s,{type:'request',data:payload},proxy,at);const q=next.queue.at(-1);q.recordedAt=payload.at?at:null;q.createdAt=t;q.created_at=t;q.effective_at=at;q.note=String(payload.note||'').trim().slice(0,1000);if(payload.completed){q.awaitingAcknowledgment=false;setPreparation(q,0,at);if(q.kind==='live')next=mutateRoom(next,{type:'queue',data:{id:q.id,operation:'approve',preparationMinutes:0}},actor,at);next=mutateRoom(next,{type:'queue',data:{id:q.id,operation:'complete'}},actor,at);}return next;}
 case 'request':{const p=requirePlayer(s,actor.playerId),song=s.songs.find(x=>x.songId===payload.songId);requireThat(!p.archived,'玩家已封存，請先恢復玩家再新增點歌');requireThat(song&&(admin||!song.hidden)&&!song.deleted&&!song.disabled&&song.active!==false&&song.available!==false,'找不到歌曲');if(!admin&&payload.pairSongId){const pair=s.songs.find(x=>x.songId===payload.pairSongId);requireThat(pair&&!pair.hidden&&!pair.deleted&&!pair.disabled&&pair.active!==false&&pair.available!==false,'搭配歌曲目前未開放');}requireThat(admin||s.settings.status!=='暫停點歌',(s.currentStreamer?.display_name||'主播')+'休息一下，等等再來 ♡');requireThat(['saved','live'].includes(payload.kind),'請選提歌或現點');const requestNote=payload.requestNote===undefined?'':requestNoteText(payload.requestNote);const c=crownFor(s,song.songId,t),other=c&&c.playerId!==p.playerId;requireThat(!other||payload.kind==='live','這首是冠歌，請依卡別現點 👑');const quote=quoteSong(s,song.songId,payload,p.playerId,t),venueOptions={venue:payload.venue,allowOverride:admin};let venueSnapshot={venue:venuePolicyRequestVenue(s,venueOptions)};if(payload.kind==='saved'){requireThat(admin||canRequestSaved(s,t,quote.creditCost,p.playerId),'本小時剩餘提歌額度不足，請改用現點或下個小時再提歌。');requireThat(admin||canRequestBesideCarry(s,t,quote.creditCost,p.playerId),CARRY_PENDING_MESSAGE);try{venueSnapshot=venuePolicySavedSnapshot(s,p.playerId,quote.creditCost,venueOptions);}catch(error){if(error.message==='可用存歌不足，請先核對玩家餘額')throw Error('存歌袋空空，風吹進去都有回音。');throw error;}}else requireThat(payload.giftConfirmed===true,'請先確認現點禮物價格');const q={...quote,...venueSnapshot,...(requestNote?{requestNote}:{}),id:uid(),songId:song.songId,playerId:p.playerId,loginId:actor.loginId||'',title:song.title,artist:song.artist,kind:payload.kind,...requestSource(payload,{playerSide:!admin}),status:payload.kind==='saved'?'waiting':'pending',awaitingAcknowledgment:true,awaitingPreparation:true,at:t,acceptedAt:payload.kind==='saved'?t:null,stage:'⏳ 等待中',test:!!p.test,...requestFees(s,c,p.playerId,quote.creditCost),crownId:other?c.id:null};s.queue.push(q);break;}
 case 'queue':{const q=s.queue.find(q=>q.id===payload.id);requireThat(q,'找不到紀錄');const pending=q.status==='pending',waiting=q.status==='waiting';switch(payload.operation){case 'correctDuplicate':{const canonical=s.queue.find(row=>row.id===payload.canonicalQueueId);requireThat(q.status==='completed'&&canonical?.status==='completed'&&canonical.id!==q.id&&canonical.playerId===q.playerId&&canonical.songId===q.songId&&!canonical.performance_duplicate_of&&!s.queue.some(row=>row.performance_duplicate_of===q.id),'請核對同一次演唱的主紀錄');requireThat(!q.performance_duplicate_of||q.performance_duplicate_of===canonical.id,'已有更正關聯');q.performance_duplicate_of=canonical.id;q.performance_corrected_at??=t;q.performance_correction_reason='同一次演唱重登';break;}case 'acknowledge':case 'approve':{requireThat(pending||waiting&&q.awaitingAcknowledgment,'這筆已確認或已結束');q.status='waiting';if(pending)q.acceptedAt=validTime(payload.effective_at||t,t);q.awaitingAcknowledgment=false;q.acknowledgedAt=t;if(payload.preparationMinutes===undefined){q.awaitingPreparation=true;}else setPreparation(q,payload.preparationMinutes,t);break;}case 'complete':{const completed=validTime(payload.effective_at||q.recordedAt||t,t);requireThat(waiting,'先確認禮物，再完成演唱');requireThat(queuePrepared(q),'請先確認收到並設定準備時間');if(payload.carryOver!==undefined)carryQueueQuota(q,completed,payload.carryOver,t);if(q.kind==='saved'||reservationAllocation(q)){const storage_pool=reservationAllocation(q)?allocationPool(q):venuePolicyConsumedPool(q);requireThat(venuePolicyAvailableCredits(s,q.playerId,storage_pool,{excludeQueueId:q.id})>=queueCost(q),'存歌不足，請先核對玩家餘額');log(s,q.playerId,-queueCost(q),'完成演唱：'+q.title,completed,{queueId:q.id,performance_id:q.id,source_transaction_id:q.source_transaction_id||null,allocation_id:q.allocation_id||null,allocationSettlement:reservationAllocation(q)?'consume':undefined,accounting_kind:'consumption',test:q.test,storage_pool,venue:venuePolicyHistoryVenue(q)});const debit=s.ledger.at(-1);debit.settlement_id=debit.id;q.performance_id=q.id;q.settlement_id=debit.id;}q.status='completed';q.completedAt=completed;q.completion_created_at=t;q.effective_at=completed;break;}case 'cancel':cancelQueue(s,q,validTime(payload.effective_at||t,t),undefined,'cancel');break;case 'archive':archiveQueue(s,q,t);break;case 'void':voidQueue(s,q,t,payload.reason);break;case 'changeKind':changeQueueKind(s,q,payload.kind,t);break;case 'link':{const receipt=s.ledger.find(l=>l.id===payload.receiptId);requireThat(receipt,'找不到存歌紀錄');linkRowsToReceipt(s,receipt,list(payload.ids||[q.id]),t,t);break;}case 'call':{requireThat(waiting&&q.playerId&&!q.awaitingAcknowledgment&&!q.awaitingPreparation,'這首還不能呼叫玩家');const last=Date.parse(q.calledAt||'');requireThat(!Number.isFinite(last)||Date.parse(t)-last>=30000,'剛剛呼叫過囉，等 30 秒再呼叫一次');q.calledAt=t;q.callCount=Number(q.callCount||0)+1;break;}case 'edit':editQueue(s,q,payload,t);break;case 'store':requireThat(waiting&&q.kind==='live','僅已確認、未演唱現點可轉存');requireThat(queueConfirmed(q),'請先確認禮物');q.status='stored';q.storedAt=validTime(payload.effective_at||t,t);if(allocated(q))returnAllocation(s,q,q.storedAt);else log(s,q.playerId,q.creditCost||1,'現點未唱轉存歌：'+q.title,q.storedAt,{queueId:q.id,test:q.test,conversion:true,storage_pool:venuePolicyHistoryVenue(q)??'shengma'});break;case 'delete':deleteQueue(s,q,t);break;case 'stage':requireThat(queueConfirmed(q),'請先確認收到');setPreparation(q,payload.preparationMinutes,t);break;case 'move':{const indexes=s.queue.map((q,i)=>q.status==='waiting'?i:-1).filter(i=>i>=0),i=indexes.indexOf(s.queue.indexOf(q)),j=indexes[i+(payload.direction<0?-1:1)];if(i>=0&&j!==undefined)[s.queue[indexes[i]],s.queue[j]]=[s.queue[j],s.queue[indexes[i]]];break;}default:throw new Error('未知操作');}break;}
 case 'queueBulkDelete':{const ids=list(payload.ids);requireThat(ids.length&&ids.every(id=>s.queue.some(q=>q.id===id)),'所選紀錄已異動');for(const id of ids)deleteQueue(s,s.queue.find(q=>q.id===id),t,'bulk');break;}
 case 'queueBulkArchive':{const ids=list(payload.ids);requireThat(ids.length&&ids.every(id=>s.queue.some(q=>q.id===id)),'所選紀錄已異動');const rows=ids.map(id=>s.queue.find(q=>q.id===id));requireThat(rows.every(q=>['completed','cancelled','stored'].includes(q.status)),'尚未演唱的歌曲請使用「取消歌曲」');for(const q of rows)archiveQueue(s,q,t);break;}
 case 'player':{const old=s.players.find(x=>x.playerId===payload.playerId),ids=list(payload.ids).filter(x=>x!=='未知');requireThat(String(payload.name||'').trim(),'請填玩家名稱');requireThat(!s.players.some(p=>p!==old&&p.ids.some(id=>ids.includes(id))),'這個平台 ID 已綁定其他玩家');const p={...old,playerId:old?.playerId||uid(),...(!old?{createdAt:t}:{}),name:String(payload.name).trim(),ids,names:list([...(old?.names||[]),old?.name,...list(payload.names),payload.name].filter(Boolean)),note:String(payload.note||''),password:String(payload.password??old?.password??''),certification:String(payload.certification||''),test:!!payload.test};if(old)Object.assign(old,p);else{s.players.push(p);const amount=creditNumber(payload.balance||0,true);if(amount)log(s,p.playerId,amount,'初始存歌',t,{test:p.test,openingBalance:true});}break;}
 case 'self':{const p=requirePlayer(s,actor.playerId);if(payload.name?.trim()){p.names=list([...p.names,p.name,payload.name.trim()]);p.name=payload.name.trim();}if(payload.password!==undefined){requireThat(!p.password||payload.currentPassword===p.password,'目前密碼不正確');requireThat(!payload.password||payload.password.length>=4,'密碼至少 4 個字');p.password=payload.password;}if(payload.birthday!==undefined){const m=/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(String(payload.birthday));requireThat(m,'生日格式不正確');requireThat(+m[2]<=[31,29,31,30,31,30,31,31,30,31,30,31][+m[1]-1],'這個日期不存在');p.birthday=m[0];}if(payload.welcomeDone===true)p.welcomeAt=t;if(payload.pushIssue!==undefined)p.pushIssue=payload.pushIssue?{at:t,reason:String(payload.pushIssue).slice(0,80)}:null;break;}
 case 'ledger':{
 requirePlayer(s,payload.playerId);requireThat(payload.accounting_adjustment===undefined||typeof payload.accounting_adjustment==='boolean','請選擇正確的帳務用途');const old=s.ledger.find(x=>x.id===payload.id);
 if(old){
  requireThat(old.playerId===payload.playerId,'玩家不符');
  requireThat(!protectedSettlement(s,old),'系統保留結算，不可獨立修改或刪除');
  requireThat(!old.voided_at,'紀錄已撤銷');
  requireThat(payload.storage_pool===undefined||payload.storage_pool===venuePolicyLedgerPool(old),'既有存歌紀錄不能移到另一個存歌池');
  const amount=payload.remove?0:creditNumber(payload.amount,true,true);
  if(payload.remove&&(old.allocation_id||s.queue.some(q=>q.source_transaction_id===old.id))){voidReceiptAllocation(s,old,t);break;}
  if(payload.remove||amount!==old.amount){
   requireThat(!old.allocation_id&&!s.queue.some(q=>q.source_transaction_id===old.id||q.allocation_id&&q.source_transaction_id===undefined&&q.playerId===old.playerId),'已有分配或歷史來源待核對，請使用關聯更正流程');
   requireThat(venuePolicyAvailableCredits(s,old.playerId,venuePolicyLedgerPool(old))+amount-old.amount>=0,'可用存歌不足，不能撤銷已使用額度');
   log(s,old.playerId,-old.amount,'撤銷：'+old.note,t,{reversal_of:old.id,accounting_kind:'reversal',conversion:true,excludeStats:true,test:old.test,storage_pool:venuePolicyLedgerPool(old)});
   old.voided_at=t;old.reversal_id=s.ledger.at(-1).id;
   if(!payload.remove)log(s,old.playerId,amount,String(payload.note||old.note),payload.at?validTime(payload.at,t):old.at,{correction_of:old.id,accounting_kind:amount>0&&!((payload.accounting_adjustment??old.accounting_adjustment)===true)?'receipt':'adjustment',receipt_quantity:amount>0?amount:undefined,accounting_adjustment:amount<0||((payload.accounting_adjustment??old.accounting_adjustment)===true),test:old.test,openingBalance:payload.openingBalance??old.openingBalance,storage_pool:venuePolicyLedgerPool(old)});
  }else {const adjustment=payload.accounting_adjustment??old.accounting_adjustment,opening=payload.openingBalance??old.openingBalance;requireThat((!!adjustment===!!old.accounting_adjustment&&!!opening===!!old.openingBalance)||!old.allocation_id&&!s.queue.some(q=>q.source_transaction_id===old.id),'已有分配，不可改變原收歌用途');old.note=String(payload.note||'');old.at=validTime(payload.at,t);if(payload.openingBalance!==undefined)old.openingBalance=!!opening;if(payload.accounting_adjustment!==undefined)old.accounting_adjustment=!!adjustment;}
 }else{
  requireThat(!payload.remove,'紀錄已異動');const amount=creditNumber(payload.amount,true,true),pool=venuePolicyRequestVenue(s,{venue:payload.storage_pool,allowOverride:admin});
  requireThat(amount>=0||venuePolicyAvailableCredits(s,payload.playerId,pool)>=-amount,'可用存歌不足，不能扣除已保留額度');
  log(s,payload.playerId,amount,String(payload.note||'手動存歌'),payload.at?validTime(payload.at,t):t,{accounting_kind:amount>0&&!payload.accounting_adjustment?'receipt':'adjustment',receipt_quantity:amount>0?amount:undefined,accounting_adjustment:amount<0||payload.accounting_adjustment===true,test:!!requirePlayer(s,payload.playerId).test,openingBalance:!!payload.openingBalance,storage_pool:pool});
 }break;}

 case 'song':{const old=s.songs.find(x=>x.songId===payload.songId);if(payload.remove){requireThat(old,'歌曲不存在');requireThat(!s.crowns.some(c=>c.songId===old.songId&&isActive(c,t)),'請先處理這首的有效冠歌');s.songs=s.songs.filter(x=>x!==old);break;}requireThat(payload.title?.trim(),'請填歌名');const title=payload.title.trim(),artist=String(payload.artist||'未分類').trim();const ver=norm(String(payload.version!==undefined?payload.version:old?.version||''));requireThat(old&&norm(old.title)===norm(title)&&norm(old.artist)===norm(artist)&&norm(old.version||'')===ver||!s.songs.some(x=>x!==old&&norm(x.title)===norm(title)&&norm(x.artist)===norm(artist)&&norm(x.version||'')===ver),'同名同歌手同版本已在曲庫');requireThat(payload.new===undefined||typeof payload.new==='boolean','新練設定不正確');const tags=payload.tags===undefined?old?.tags||[]:list(payload.tags),enabled=payload.new??(payload.tags===undefined?isNewPracticeSong(old):tags.includes(NEW_PRACTICE_TAG));const song={...setNewPracticeSong(old||{},enabled,t,tags),songId:old?.songId||uid(),...(!old?{createdAt:t}:{}),title,artist,hidden:payload.hidden===undefined?!!old?.hidden:!!payload.hidden,cat:payload.cat==='國語'?'華語':payload.cat||'華語',artistType:payload.artistType||'其他',...(payload.version!==undefined||old?.version!==undefined?{version:String(payload.version??old?.version??'').slice(0,120)}:{}),...(payload.catalogCandidateFamily&&/^[a-f0-9-]{36}$/.test(payload.catalogCandidateFamily)?{catalogCandidateFamily:payload.catalogCandidateFamily}:{}),murmur:String(payload.murmur||'').slice(0,40),hostNote:String(payload.hostNote??old?.hostNote??'').trim().slice(0,60),lyrics:String(payload.lyrics??old?.lyrics??''),playAdjustment:old?.playAdjustment||0,creditCost:creditNumber(payload.creditCost??old?.creditCost??1),shortMode:payload.shortMode??old?.shortMode??'repeat',pairSongIds:list(payload.pairSongIds??old?.pairSongIds??[])};requireThat(['repeat','pair','both'].includes(song.shortMode),'半首方式不正確');requireThat(song.pairSongIds.every(id=>id!==song.songId&&s.songs.some(x=>x.songId===id&&Number(x.creditCost)===0.5)),'搭配歌曲必須是本主播的其他半首歌');if(payload.plays!==undefined)song.playAdjustment=integer(payload.plays,'次數',0)-(songPlays(s,song.songId)-(old?.playAdjustment||0));if(old)Object.assign(old,song);else s.songs.push(song);s.settings.tags=list([...s.settings.tags,...song.tags]);break;}
 case 'songsBulk':{
  const ids=[...new Set(payload.songIds||[])],rows=ids.map(id=>s.songs.find(x=>x.songId===id)),mode=payload.tagMode||'keep',tags=list(payload.tags||[]);
  requireThat(ids.length&&rows.every(Boolean),'所選歌曲有異動，請重新選取');
  if(payload.remove===true){
   requireThat(ids.length<=2000,'一次最多刪除 2000 首');
   const chosen=new Set(ids);
   requireThat(!s.crowns.some(c=>chosen.has(c.songId)&&isActive(c,t)),'所選歌曲有有效冠歌，請先處理冠歌');
   requireThat(!s.queue.some(q=>['pending','waiting'].includes(q.status)&&(chosen.has(q.songId)||chosen.has(q.pairSongId)||(q.items||[]).some(x=>chosen.has(x.songId)))),'所選歌曲仍在待播，請先完成或取消');
   requireThat(!s.songs.some(x=>!chosen.has(x.songId)&&(x.pairSongIds||[]).some(id=>chosen.has(id))),'請先解除其他半首歌曲的搭配');
   s.songs=s.songs.filter(x=>!chosen.has(x.songId));break;
  }
  requireThat(['keep','add','remove','replace','clear'].includes(mode),'標籤處理方式不正確');
  requireThat(!['add','remove','replace'].includes(mode)||tags.length,'請勾選或填寫標籤；要全部移除請選清空');
  requireThat(payload.cat===undefined||['華語','韓語','台語','其他'].includes(payload.cat),'語言不正確');
  requireThat(payload.artistType===undefined||['女歌手','男歌手','團體','合唱','其他'].includes(payload.artistType),'歌手分類不正確');
  requireThat(payload.new===undefined||typeof payload.new==='boolean','新練設定不正確');
  requireThat(payload.murmur===undefined||typeof payload.murmur==='string'&&payload.murmur.length<=40,'碎碎念最多 40 字');
  requireThat(mode!=='keep'||['cat','artistType','new','murmur','creditCost'].some(k=>payload[k]!==undefined),'請先指定要修改的欄位');
  if(payload.creditCost!==undefined)payload.creditCost=creditNumber(payload.creditCost);for(const row of rows){let nextTags=list(row.tags||[]);if(mode==='add')nextTags=list([...nextTags,...tags]);if(mode==='remove')nextTags=nextTags.filter(tag=>!tags.includes(tag));if(mode==='replace')nextTags=tags.slice();if(mode==='clear')nextTags=[];const enabled=payload.new??(mode==='replace'||mode==='clear'?nextTags.includes(NEW_PRACTICE_TAG):mode==='add'&&tags.includes(NEW_PRACTICE_TAG)?true:mode==='remove'&&tags.includes(NEW_PRACTICE_TAG)?false:isNewPracticeSong(row));Object.assign(row,setNewPracticeSong(row,enabled,t,nextTags));for(const k of ['cat','artistType','murmur','creditCost'])if(payload[k]!==undefined)row[k]=payload[k];}
  s.settings.tags=list([...s.settings.tags,...rows.flatMap(r=>r.tags||[])]);break;
 }
 case 'restoreSongEdits':{
  const before=payload.before,after=payload.after,keys=['cat','artistType','tags','new','murmur','creditCost'];
  requireThat(Array.isArray(before)&&before.length&&Array.isArray(after)&&before.length===after.length,'找不到可復原的修改');
  requireThat(new Set(before.map(x=>x.songId)).size===before.length,'復原歌曲重複');
  const value=(row,key)=>JSON.stringify(row[key]??(key==='tags'?[]:key==='new'?false:''));
  for(const previous of before){const current=s.songs.find(x=>x.songId===previous.songId),expected=after.find(x=>x.songId===previous.songId);requireThat(current&&expected&&keys.every(k=>value(current,k)===value(expected,k))&&(!Object.hasOwn(expected,'newPracticeAt')||newPracticeDate(current)===newPracticeDate(expected)),'歌曲已有其他修改，無法覆蓋復原');}
  for(const previous of before){const current=s.songs.find(x=>x.songId===previous.songId),wasNew=isNewPracticeSong(current),enabled=isNewPracticeSong(previous);Object.assign(current,setNewPracticeSong(current,enabled,t,previous.tags));for(const k of keys.filter(key=>!['tags','new'].includes(key)))current[k]=structuredClone(previous[k]);if(enabled&&Object.hasOwn(previous,'newPracticeAt'))current.newPracticeAt=newPracticeDate(previous);else if(enabled&&!wasNew)delete current.newPracticeAt;}
  s.settings.tags=list([...s.settings.tags,...before.flatMap(r=>r.tags||[])]);break;
 }
 case 'tag':{const tag=String(payload.tag).trim();requireThat(tag!==NEW_PRACTICE_TAG||!payload.remove,'新練是保留標籤，請從新練歌單移除歌曲');if(payload.remove){s.settings.tags=s.settings.tags.filter(x=>x!==tag);s.songs.forEach(x=>x.tags=(x.tags||[]).filter(y=>y!==tag));}else if(tag)s.settings.tags=list([...s.settings.tags,tag]);break;}
 case 'crown':{const old=s.crowns.find(x=>x.id===payload.id);if(payload.remove){s.crowns=s.crowns.filter(x=>x.id!==payload.id);break;}requirePlayer(s,payload.playerId);requireThat(s.songs.some(x=>x.songId===payload.songId),'請選歌曲');const tier=roomPricing(s).tiers.find(x=>x.name===payload.tier);requireThat(tier,'請選卡別');const c={...old,id:old?.id||uid(),playerId:payload.playerId,songId:payload.songId,tier:tier.name,fee:integer(payload.fee??tier.fee,'辦卡費',0),price:integer(payload.price??tier.price,'現點價',0),double:integer(payload.double??(tier.host||tier.hall),'雙費',0),months:integer(payload.months??tier.months,'月數',0),note:String(payload.note||'')};if(payload.activate){requireThat(payload.singerPaid&&payload.bandPaid&&payload.hostPaid,'辦卡費與雙費都確認後才生效');requireThat(!old?.activatedAt,'已生效冠歌不能重新開始計時');c.activatedAt=t;c.expiresAt=c.months?addMonths(t,c.months):null;}if(c.activatedAt)requireThat(!s.crowns.some(x=>x.id!==c.id&&x.songId===c.songId&&isActive(x,t)),'這首已有有效冠歌');if(old)Object.assign(old,c);else s.crowns.push(c);break;}
 case 'card':{const old=s.cards.find(x=>x.id===payload.id);if(payload.operation==='move'){requireThat(old&&[-1,1].includes(payload.direction),'卡片排序不正確');const rows=orderedCards(s.cards),i=rows.indexOf(old),j=i+payload.direction;if(j>=0&&j<rows.length){const other=rows[j],a=Number.isFinite(old.sort_order)?old.sort_order:s.cards.indexOf(old),b=Number.isFinite(other.sort_order)?other.sort_order:s.cards.indexOf(other);old.sort_order=b;other.sort_order=a;}break;}if(payload.remove){s.cards=s.cards.filter(x=>x.id!==payload.id);break;}if(payload.playerId)requirePlayer(s,payload.playerId);requireThat(/^https:\/\//.test(payload.url||''),'請先上傳圖片');requireThat(Number.isFinite(timeValue(payload.startsAt)),'請填開始時間');requireThat(!payload.expiresAt||timeValue(payload.expiresAt)>timeValue(payload.startsAt),'到期時間要晚於開始');const c={...cardMediaInput(payload,old),id:old?.id||uid(),url:payload.url,thumbnail:payload.thumbnail||payload.url,playerId:payload.playerId||null,description:String(payload.description||''),startsAt:stamp(timeValue(payload.startsAt)),expiresAt:payload.expiresAt?stamp(timeValue(payload.expiresAt)):null};if(old)Object.assign(old,c);else s.cards.push(c);break;}
 case 'wish':requireThat(payload.title?.trim()&&payload.artist?.trim(),'請填歌名與歌手');requireThat(!payload.url||/^https?:\/\//.test(payload.url),'歌曲連結請用 http 或 https');s.wishes.push({id:uid(),playerId:actor.playerId,title:payload.title.trim(),artist:payload.artist.trim(),note:String(payload.note||''),url:payload.url||'',at:t,status:'收到'});break;
 case 'wishAdmin':{const w=s.wishes.find(x=>x.id===payload.id);requireThat(w,'找不到許願');if(payload.remove){s.wishes=s.wishes.filter(x=>x!==w);break;}requireThat(['收到','考慮中','學習中','已學會','暫不學'].includes(payload.status),'許願狀態不正確');if(w.status!==payload.status)w.events=[...(w.events||[]),{at:t,from:w.status,to:payload.status}].slice(-20);w.status=payload.status;if(Object.hasOwn(payload,'reply')){const reply=String(payload.reply??'').trim();requireThat([...reply].length<=200,'回覆最多 200 字');w.reply=reply;w.replyAt=reply?t:'';}if(payload.addSong){requireThat(w.status==='已學會','學會後再加入曲庫');let song=s.songs.find(x=>norm(x.title)===norm(w.title)&&norm(x.artist)===norm(w.artist));if(!song){song=setNewPracticeSong({songId:uid(),title:w.title,artist:w.artist,cat:'華語',artistType:'其他',tags:[],murmur:'',playAdjustment:0},true,t);s.songs.push(song);}else Object.assign(song,setNewPracticeSong(song,true,t));s.settings.tags=list([...s.settings.tags,...song.tags]);w.songId=song.songId;}break;}
 case 'settings':{const next={...s.settings,...payload};if(Object.hasOwn(payload,'home'))next.home=validateHome(payload.home);if(Object.hasOwn(payload,'practiceZone'))next.practiceZone=cleanPractice(payload.practiceZone);for(const key of ['theme','themeDraft'])if(Object.hasOwn(payload,key)){next[key]=themeValidate(payload[key],{owner:s.currentStreamer?.id??null});if(next[key]===null)delete next[key];}next.hourlyLimit=integer(next.hourlyLimit,'每小時上限',0);for(const k of ['livePrice','liveDouble','audition','crownDouble'])next[k]=integer(next[k],k,0);requireThat(['空閒中','忙碌中','準備中','暫停點歌'].includes(next.status),'狀態不正確');requireThat(Array.isArray(next.tiers)&&next.tiers.length<=10,'冠歌卡別格式不正確');for(const x of next.tiers)for(const k of ['fee','price','months'])x[k]=integer(x[k],k,0);for(const x of next.plans)for(const k of ['amount','fee','double'])x[k]=integer(x[k],k,k==='amount'?1:0);Object.assign(next,venuePolicySettings(next));s.settings=next;break;}
 case 'cleanup':throw new Error('全域資料清除已停用，請在各項紀錄內編輯');
 default:throw new Error('未知操作');
 }
 s.revision=(source.revision||0)+1;return s;
}

// Legacy balances are preserved by an explicit reconciliation entry, never silently recalculated.
function migrateLegacy(old,catalog=[]){if(old?.schemaVersion>=2)return structuredClone(old);const s=empty(),issues=[];const raw=old||{};s.settings={...s.settings,status:raw.status?.status||'空閒中',hourlyLimit:raw.status?.hourlyLimit??2,tags:list(raw.settings?.songTags??s.settings.tags)};
 s.songs=(raw.songs||catalog).map(x=>({...x,songId:'S'+x.id,artist:x.artist||list(x.artists).join('／'),tags:list(x.tags),murmur:x.murmur||'',playAdjustment:0}));
 const assigned=new Set();for(const u of raw.users||[]){const playerId='P'+u.id,ids=list(u.ids).filter(x=>x!=='未知');for(const id of ids){if(assigned.has(id))issues.push(`重複平台 ID：${id}，請核對玩家`);assigned.add(id);}const p={playerId,name:u.name,ids,names:list([u.name,...list(u.names)]),note:u.note||'',password:u.playerPassword||'',certification:u.certification||'',test:!!u.testAccount};s.players.push(p);for(const [i,l] of (u.logs||[]).entries()){const at=timeValue(l.time);s.ledger.push({id:playerId+'-L'+i,playerId,amount:Number(l.amount)||0,note:l.note||l.type||'',at:Number.isFinite(at)?stamp(at):null,legacyTime:l.time,test:p.test,excludeStats:!Number.isFinite(at)});}const difference=(Number(u.credits)||0)-balance(s,playerId);if(difference){s.ledger.push({id:playerId+'-opening',playerId,amount:difference,note:'V1 餘額核對差額（保留原餘額，請管理員核對）',at:null,excludeStats:true,test:p.test});issues.push(`${p.name}：原餘額與歷史差 ${difference} 首，已保留並列核對紀錄`);}}
 const resolve=(id,name)=>{const exact=s.players.filter(p=>p.ids.includes(String(id)));if(exact.length===1)return exact[0].playerId;const matches=s.players.filter(p=>p.name===name||p.names.includes(name));if(matches.length===1)return matches[0].playerId;return null;};
 s.queue=(raw.queue||[]).map(q=>{const at=timeValue(q.time),playerId=resolve(q.userId,q.name);if(!playerId)issues.push(`待播 ${q.id} 無法唯一對應玩家`);const status=({'完成':'completed','取消':'cancelled','已轉存歌':'stored','待主播確認':'pending'})[q.status]||'waiting',kind=q.saved?'saved':'live';return {id:'Q'+q.id,playerId,songId:q.songId?'S'+q.songId:null,title:q.crownTitle||s.songs.find(x=>x.songId==='S'+q.songId)?.title||'舊歌曲',artist:'',kind,status,at:Number.isFinite(at)?stamp(at):null,acceptedAt:null,completedAt:null,legacyTime:q.time,stage:'⏳ 等待中',selfProvided:!!(q.selfProvided||q.selfProvidedAccount),test:!!(q.test||q.testAccount)||!!s.players.find(p=>p.playerId===playerId)?.test};});
 // Old timestamps do not identify gift confirmation/completion time; do not fabricate per-show stats.
 for(const song of s.songs){const completed=s.queue.filter(q=>q.songId===song.songId&&q.status==='completed'&&!q.voided_at&&!q.test&&!q.selfProvided).length;song.playAdjustment=0;if(song.plays&&song.plays!==completed)issues.push(`${song.title}：舊點歌數 ${song.plays} 與完成 ${completed} 不同，新熱門按完成計算`);}
 s.crowns=(raw.crowns||[]).map(c=>{const song=s.songs.find(x=>x.songId==='S'+c.songId)||s.songs.find(x=>x.title===c.title&&x.artist===c.artist),playerId=resolve(c.crownedBy,c.crownedBy),tier=TIERS.find(x=>String(c.type).includes(x.name.replace('卡','')))||TIERS[4];issues.push(`冠歌 ${c.title}：需核對主人、款項與生效時間`);return {id:'C'+c.id,songId:song?.songId||null,playerId,title:c.title||song?.title||'',artist:c.artist||song?.artist||'',ownerName:c.crownedBy||'',legacyDisplay:true,tier:tier.name,fee:tier.fee,price:Number(c.price)||tier.price,double:18188,months:tier.months,activatedAt:null,expiresAt:null,note:'V1 待核對：'+[c.crownedBy,c.crownedAt,c.expires].join(' / ')};});
 s.migrationIssues=issues;return s;
}

function previewImport(s,kind,text){const rows=text.trim().split(/\r?\n/).filter(Boolean).map(line=>line.split(/[｜|\t]/).map(x=>x.trim()));if(['主要名稱','歌名','歌曲'].includes(rows[0]?.[0]))rows.shift();return rows.map((cells,index)=>{let data={},matches=[],error='';if(kind==='players'){const [name,id,other,names,amount,password,note,certification]=cells;data={name,ids:list([id,...list(other)].filter(Boolean)),names:list(names),balance:amount||0,password,note,certification};matches=s.players.filter(p=>p.ids.some(x=>data.ids.includes(x))||norm(p.name)===norm(name));if(!name)error='缺玩家名稱';}else if(kind==='songs'){const [title,artist,cat,artistType,tags,isNew,murmur,version]=cells;data={title,artist,cat,artistType,tags:list(tags),new:isNew?['是','1','true','新練'].includes(isNew):undefined,murmur,...(version?{version}:{})};matches=s.songs.filter(x=>norm(x.title)===norm(title)&&norm(x.artist)===norm(artist)&&norm(x.version||'')===norm(version||''));if(!title||!artist)error='缺歌名或歌手';}else{const [title,artist,owner,tier,activation,note]=cells,ps=s.players.filter(p=>[p.name,p.playerId,...p.ids,...p.names].includes(owner)),songs=s.songs.filter(x=>norm(x.title)===norm(title)&&norm(x.artist)===norm(artist));data={songId:songs[0]?.songId,playerId:ps[0]?.playerId,tier:s.settings.tiers.find(t=>t.name===tier||t.name.replace('卡','')===tier)?.name,note:[note,activation&&'匯入指定時間（待核對）：'+activation].filter(Boolean).join(' / ')};matches=s.crowns.filter(x=>x.songId===data.songId);if(ps.length!==1||songs.length!==1||!data.tier)error='請先唯一對應玩家、歌曲與卡別';}if(matches.length>1)error='多筆疑似重複，請先手動核對';return {line:index+1,data,match:matches[0],error};});}
function applyImport(s,kind,rows,choices,actor,t=stamp(),streamer='papa'){let next=structuredClone(s);for(const [i,r] of rows.entries()){if(choices[i]==='skip')continue;requireThat(!r.error,`第 ${r.line} 行：${r.error}`);const scoped=scopeState(next,streamer),refreshed=kind==='players'?scoped.players.filter(p=>p.ids.some(id=>r.data.ids.includes(id))||norm(p.name)===norm(r.data.name)):kind==='songs'?scoped.songs.filter(x=>norm(x.title)===norm(r.data.title)&&norm(x.artist)===norm(r.data.artist)&&norm(x.version||'')===norm(r.data.version||'')):scoped.crowns.filter(x=>x.songId===r.data.songId);requireThat(refreshed.length<=1,'匯入資料有多筆衝突');const match=refreshed[0];requireThat(!match||choices[i]==='update',`第 ${r.line} 行重複，請選更新或跳過`);next=mutate(next,{streamer,type:({players:'player',songs:'song',crowns:'crown'})[kind],data:{...match,...r.data,...(match?kind==='players'?{playerId:match.playerId}:kind==='songs'?{songId:match.songId}:{id:match.id}:{})}},actor,t);}return next;}

// Unpublished theme drafts stay with managers; players only receive the published theme.
function cleanPractice(v){requireThat(Array.isArray(v)&&v.length<=500,'待練區（含已學會）最多 500 首');const stages=['want','listen','sing','ready'],seen=new Set();return v.map(x=>{requireThat(x&&typeof x==='object','待練資料不正確');const id=String(x.id||'').slice(0,40);requireThat(id&&!seen.has(id),'待練資料重複');seen.add(id);const title=String(x.title||'').trim().slice(0,80),artist=String(x.artist||'').trim().slice(0,60);requireThat(title&&artist,'請填歌名與歌手');return {id,title,artist,lang:String(x.lang||'華語').slice(0,20),stage:stages.includes(x.stage)?x.stage:'want',tags:list(x.tags).slice(0,20).map(t=>String(t).slice(0,50)),source:x.source==='catalog'?'catalog':'manual',...(/^[a-f0-9-]{36}$/.test(String(x.variantId||''))?{variantId:x.variantId}:{}),due:/^\d{4}-\d{2}-\d{2}$/.test(String(x.due||''))?x.due:'',lyrics:String(x.lyrics||'').slice(0,8000),note:String(x.note||'').slice(0,1000),...(isoAt(x.addedAt)?{addedAt:x.addedAt}:{}),...(isoAt(x.learnedAt)?{learnedAt:x.learnedAt}:{}),...(x.published===true?{published:true}:{})};});}
const isoAt=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v)&&Number.isFinite(Date.parse(v))?v:'';
function playerSettings(settings){if(!settings||!Object.hasOwn(settings,'themeDraft')&&!Object.hasOwn(settings,'practiceZone'))return settings;const {themeDraft,practiceZone,...rest}=settings;return rest;}
// Views only: voided performances disappear, and history shows the songbook's
// current title/artist (a corrected 共同主資料 flows back). Stored rows keep
// their original snapshot; an unknown or removed song keeps that snapshot.
function queueViewRows(s,rows){
 const songs=new Map(s.songs.map(x=>[x.songId,x])),fix=(row,id)=>{const song=songs.get(id);return song&&(song.title!==row.title||song.artist!==row.artist)?{...row,title:song.title,artist:song.artist}:row;};
 return rows.filter(q=>!q.voided_at).map(q=>{
  const items=Array.isArray(q.items)?q.items.map(i=>fix(i,i.songId)):q.items,changed=items!==q.items&&items.some((i,n)=>i!==q.items[n]);
  const head=q.items?.length>1?q:fix(q,q.songId);
  return changed||head!==q?{...head,...(changed?{items}:{})}:q;
 });
}
function publicViewRoom(s,actor,t=stamp()){if(actor?.role==='admin'){const all=structuredClone(s);all.queue=queueViewRows(all,all.queue);return all;}const id=actor?.playerId,practiceRanks=newPracticeRanks(s.songs);const view={schemaVersion:2,revision:s.revision,settings:playerSettings(s.settings),songs:s.songs.filter(x=>!x.hidden).map(x=>({...publicSongFields(x),...(practiceRanks.has(x.songId)?{sort_order:practiceRanks.get(x.songId)}:{}),plays:songPlays(s,x.songId)})),crowns:s.crowns.filter(c=>c.activatedAt||c.legacyDisplay).map(c=>({...c,ownerName:s.players.find(p=>p.playerId===c.playerId)?.name||c.ownerName||'玩家'})),cards:s.cards.map(c=>({...c,playerName:s.players.find(p=>p.playerId===c.playerId)?.name||''})),players:[],ledger:[],queue:[],wishes:[],nowPlaying:(()=>{const q=s.queue.find(queuePrepared);return q?{title:q.title||s.songs.find(song=>song.songId===q.songId)?.title||'歌曲',stage:queuePreparation(q,t),preparationMinutes:q.preparationEndsAt?Math.max(0,Math.ceil((timeValue(q.preparationEndsAt)-timeValue(t))/60000)):0}:null;})(),summary:stats(s,t),waitingCount:s.queue.filter(q=>q.status==='waiting').length,hourlyUsed:usedHour(s,t),hourBucket:hourKey(t),rank:s.players.filter(p=>!p.test).map(p=>({id:p.playerId,amount:balance(s,p.playerId)})).sort((a,b)=>b.amount-a.amount).map((p,i)=>({rank:i+1,amount:p.amount,mine:p.id===id})).filter((p,i)=>i<5||p.mine)};if(id){const p=s.players.find(p=>p.playerId===id);if(p)view.players=[{playerId:p.playerId,name:p.name,ids:p.ids,names:p.names,certification:p.certification,test:p.test,archived:!!p.archived,hasPassword:!!p.password,birthday:p.birthday||'',welcomeAt:p.welcomeAt||'',quotaRights:extraQuotaRights(s,p.playerId)}];view.ledger=s.ledger.filter(x=>x.playerId===id);view.queue=queueViewRows(s,s.queue.filter(x=>x.playerId===id));view.wishes=s.wishes.filter(x=>x.playerId===id);view.badges=achievements(s,id,t);view.crowns=s.crowns.filter(c=>c.playerId===id||c.activatedAt||c.legacyDisplay).map(c=>({...c,ownerName:s.players.find(p=>p.playerId===c.playerId)?.name||c.ownerName||'玩家'}));}return view;}

// Public song responses use an allowlist so new private fields cannot leak.
function publicSongFields(song){const fields=Object.fromEntries(['id','songId','streamer_id','title','artist','cat','artistType','tags','new','murmur','creditCost','shortMode','pairSongIds','hidden','sort_order','_order'].filter(key=>Object.hasOwn(song,key)).map(key=>[key,structuredClone(song[key])]));return {...fields,...(isNewPracticeSong(song)?{new:true,tags:newPracticeSongTags(song)}:{}),...(Object.hasOwn(song,'newPracticeAt')?{newPracticeAt:newPracticeDate(song)}:{})};}
function matchesSong(song,query='',tags=[]){const songTags=newPracticeSongTags(song),words=norm(query).replaceAll('國語','華語').split(/\s+/).filter(Boolean),text=norm([song.title,song.artist,song.cat==='國語'?'華語':song.cat,song.artistType,song.lyrics,song.murmur,...songTags].join(' '));return words.every(w=>text.includes(w))&&tags.every(t=>songTags.includes(t));}

function creditNumber(value,zero=false,negative=false){const n=Number(value);requireThat(Number.isFinite(n)&&Number.isSafeInteger(n*2)&&n<1000000&&(negative||n>=(zero?0:0.5)),'首數請用 0.5 的倍數');return n;}
// Charge hourly capacity from each request's saved quote, not today's song price or row count.
const quotaTime=q=>q.quota_effective_at||q.at;
function savedQuota(s,t,playerId=null,capture=null){
 const roomId=s.currentStreamer?.id||'papa',caps=new Map((s.extraQuotas||[]).filter(x=>x.streamer_id===roomId&&x.enabled&&Number.isSafeInteger(x.extra_quota)&&x.extra_quota>0).map(x=>[x.player_id,x.extra_quota]));
 const usage=new Map();let used=0,reserved=0;
 const rows=s.queue.filter(q=>queueUsesQuota(q)&&['completed','pending','waiting'].includes(q.status)&&quotaTime(q)&&hourKey(quotaTime(q))===hourKey(t)&&(!q.streamer_id||q.streamer_id===roomId))
  .sort((a,b)=>timeValue(quotaTime(a))-timeValue(quotaTime(b)));
 for(const q of rows){const old=usage.get(q.playerId)||{used:0,reserved:0},spent=old.used+old.reserved,cost=Number(q.creditCost??1);
  const common=Math.min(cost,Math.max(0,Number(s.settings.hourlyLimit)-used-reserved)),personal=Math.min(cost-common,Math.max(0,(caps.get(q.playerId)||0)-spent));
  if(q.status==='completed'){used+=cost-personal;old.used+=personal;}else {reserved+=cost-personal;old.reserved+=personal;}usage.set(q.playerId,old);capture?.set(q.id,{common:cost-personal,personal});
 }
 const mine=usage.get(playerId)||{used:0,reserved:0},extraQuota=caps.get(playerId)||0,personalUsed=Math.min(extraQuota,mine.used+mine.reserved),extraRemaining=Math.max(0,extraQuota-personalUsed),commonRemaining=Math.max(0,Number(s.settings.hourlyLimit)-used-reserved);
 return {used,reserved,commonRemaining,extraQuota,personalUsed,extraRemaining,totalRemaining:commonRemaining+extraRemaining};
}
const usedHour=(s,t)=>savedQuota(s,t).used;
const reservedHour=(s,t)=>savedQuota(s,t).reserved;
const canRequestSaved=(s,t,cost,playerId=null)=>creditNumber(cost)<=savedQuota(s,t,playerId).totalRemaining;
// 過檔待定: an unsung row from an earlier hour whose 過檔 has not been decided yet may
// still land in this hour when the streamer completes it. Until the streamer decides,
// new 提歌 must leave room for it, so the hour can never be overfilled.
const queueCarryPending=(q,t)=>!q.voided_at&&q.quota_decided_at==null&&(q.kind==='saved'&&['pending','waiting'].includes(q.status)||q.kind==='live'&&q.status==='waiting')&&queueCrossedHour(q,t)&&(!q.quota_effective_at||hourKey(q.quota_effective_at)<hourKey(t));
function carryPendingQuota(s,t,playerId=null){
 const pending=s.queue.filter(q=>queueCarryPending(q,t)&&(!q.streamer_id||q.streamer_id===(s.currentStreamer?.id||'papa')));
 if(!pending.length)return {count:0,cost:0,quota:null};
 const ids=new Set(pending.map(q=>q.id)),view={...s,queue:s.queue.map(q=>ids.has(q.id)?{...q,kind:'saved',quota_effective_at:t}:q)};
 return {count:pending.length,cost:pending.reduce((n,q)=>n+Number(q.creditCost??1),0),quota:savedQuota(view,t,playerId)};
}
const canRequestBesideCarry=(s,t,cost,playerId=null)=>{const c=carryPendingQuota(s,t,playerId);return !c.quota||creditNumber(cost)<=c.quota.totalRemaining;};
const CARRY_PENDING_MESSAGE='目前仍有過檔歌曲進行中，請與主播確認後再提歌 🙏';
function extraQuotaRights(s,playerId){
 const rights=s.extraQuotaRights?.[playerId];
 if(Array.isArray(rights))return rights.filter(x=>x.extra_quota>0);
 return (s.extraQuotas||[]).filter(x=>x.player_id===playerId&&x.enabled&&x.extra_quota>0).flatMap(x=>{const room=s.streamers?.find(r=>r.id===x.streamer_id&&r.active);return room?[{streamer_id:room.id,streamer_name:room.display_name,extra_quota:x.extra_quota}]:[];});
}
const reservedCredits=(s,id,pool=venuePolicySettings(s.settings).current_space)=>venuePolicyReservedCredits(s,id,pool);
const songSelection=song=>{const value={title:song?.title,artist:song?.artist||''};requireThat(validSongSelection(value),'歌曲資料已更新，請重新選擇');return value;};
const validSongSelection=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(key=>['title','artist'].includes(key))&&typeof value.title==='string'&&value.title.length>0&&value.title.length<=1000&&typeof value.artist==='string'&&value.artist.length<=1000;
function assertSongSelection(song,expected){if(expected!==undefined)requireThat(validSongSelection(expected)&&song?.title===expected.title&&(song.artist||'')===expected.artist,'歌曲資料已更新，請重新選擇');}
function quoteSong(s,id,payload={},playerId,t=stamp()){
 const song=s.songs.find(x=>x.songId===id);requireThat(song,'找不到歌曲');assertSongSelection(song,payload.expectedSong);if(payload.expectedPair!==undefined)requireThat(!!payload.pairSongId&&validSongSelection(payload.expectedPair),'歌曲資料已更新，請重新選擇');const cost=creditNumber(song.creditCost??1),item=x=>({songId:x.songId,title:x.title,artist:x.artist,creditCost:Number(x.creditCost??1),performances:1});
 if(cost!==0.5)return {creditCost:cost,items:[item(song)]};
 const mode=song.shortMode||'repeat';if(payload.pairSongId===id){requireThat(mode!=='pair','此歌僅可搭配指定半首');assertSongSelection(song,payload.expectedPair);return {creditCost:1,items:[{...item(song),performances:2}]};}if(payload.pairSongId){requireThat(mode==='pair'||mode==='both','這首半首歌設定為唱兩次');const pair=s.songs.find(x=>x.songId===payload.pairSongId);requireThat(pair&&pair.songId!==id&&Number(pair.creditCost)===0.5&&(song.pairSongIds||[]).includes(pair.songId),'請選擇管理員指定的搭配半首歌曲');assertSongSelection(pair,payload.expectedPair);const crown=crownFor(s,pair.songId,t);requireThat(!crown||crown.playerId===playerId,'搭配歌曲有其他玩家的有效冠歌，請另選');return {creditCost:1,items:[item(song),item(pair)]};}
 // A half song never goes to the queue on its own (spec 6): sing it twice or
 // pair it with an allowed half song so the request is one whole slot.
 throw Error('半首歌不能單獨點，請選「本首唱兩次」或搭配一首半首歌');
}
const ROOM_TABLES=TABLES.filter(k=>k!=='players');
function upgradePlatform(source){const s=structuredClone(source||empty());if(s.schemaVersion>=3)return s;
 s.streamers=[{id:'papa',slug:'papa',display_name:'怕怕',home_title:'怕怕 PARTY',active:true,created_at:stamp(),updated_at:stamp()}];s.streamerSettings={papa:structuredClone(s.settings)};
 for(const k of ROOM_TABLES)for(const row of s[k])row.streamer_id=row.streamer_id||'papa';
 // Convert existing V2 prepaid waiting requests into reservations, retaining an audit trail.
 for(const q of s.queue.filter(q=>q.kind==='saved'&&['pending','waiting'].includes(q.status))){const paid=-s.ledger.filter(l=>l.queueId===q.id&&l.amount<0).reduce((n,l)=>n+l.amount,0);if(paid)s.ledger.push({id:'completion-migration-'+q.id,streamer_id:q.streamer_id,playerId:q.playerId,amount:paid,note:'改為完成演唱才扣：歸還原預扣額',at:stamp(),excludeStats:true,test:q.test,queueId:q.id});q.creditCost=q.creditCost||paid||1;}
 if(s.streamerSettings.papa.manual===DEFAULTS.manual)s.streamerSettings.papa.manual=s.streamerSettings.papa.manual.replace('提歌扣存歌','完成演唱才扣存歌');s.schemaVersion=3;return s;
}
function scopeState(source,streamer='papa'){const s=upgradePlatform(source),room=s.streamers.find(x=>x.id===streamer||x.slug===streamer);requireThat(room,'找不到主播');return {...s,currentStreamer:room,settings:structuredClone(s.streamerSettings[room.id]||DEFAULTS),...Object.fromEntries(ROOM_TABLES.map(k=>[k,s[k].filter(x=>x.streamer_id===room.id)]))};}
function mutateBase(source,action,actor,t=stamp()){
 const full=upgradePlatform(source),room=scopeState(full,action.streamer||source.currentStreamer?.id||'papa');
 if(action.type==='streamer'){requireThat(actor?.role==='admin','請先登入管理');const p=action.data||{},old=full.streamers.find(x=>x.id===p.id),slug=String(p.slug||old?.slug||'').trim();requireThat(/^[a-z0-9][a-z0-9-]{0,39}$/.test(slug),'網址名稱請使用小寫英文、數字或減號');requireThat(!full.streamers.some(x=>x!==old&&x.slug===slug),'主播網址已使用');requireThat(p.display_name?.trim(),'請填主播名稱');const r={...old,id:old?.id||uid(),slug,display_name:p.display_name.trim(),home_title:String(p.home_title||p.display_name),subtitle:String(p.subtitle||''),description:String(p.description||''),avatar_url:String(p.avatar_url||''),banner_url:String(p.banner_url||''),active:p.active!==false,created_at:old?.created_at||t,updated_at:t};if(old)Object.assign(old,r);else{full.streamers.push(r);full.streamerSettings[r.id]={...structuredClone(DEFAULTS),tags:[]};}full.revision++;return full;}
 // Reject cross-room identifiers instead of accidentally creating replacement rows.
 const target={song:['songs','songId'],ledger:['ledger','id'],crown:['crowns','id'],card:['cards','id']}[action.type];if(target&&action.data?.[target[1]])requireThat(room[target[0]].some(x=>x[target[1]]===action.data[target[1]]),'紀錄不屬於目前主播或已刪除');
 requireThat(room.currentStreamer.active||actor?.role==='admin','主播頁暫未開放');const next=mutateRoom(room,action,actor,t);full.players=next.players;for(const k of ROOM_TABLES)full[k]=[...full[k].filter(x=>x.streamer_id!==room.currentStreamer.id),...next[k].map(x=>({...x,streamer_id:room.currentStreamer.id}))];full.streamerSettings[room.currentStreamer.id]=next.settings;full.settings=full.streamerSettings.papa;full.revision=next.revision;return full;
}
function publicView(source,actor,t=stamp(),streamer='papa'){const room=scopeState(source,streamer),view=publicViewRoom(room,actor,t);requireThat(room.currentStreamer.active||actor?.role==='admin','主播頁暫未開放');if(actor?.role==='admin'){delete view.streamerSettings;view.players=view.players.map(p=>({...p,quotaRights:extraQuotaRights(room,p.playerId)}));}return {...view,hallPricing:room.hallPricing??null,currentStreamer:room.currentStreamer,streamers:room.streamers.filter(x=>actor?.role==='admin'||x.active),schemaVersion:3,hourlyUsed:usedHour(room,t),hourlyReserved:reservedHour(room,t),hourlyPersonal:savedQuota(room,t,actor?.playerId),hourlyCarry:(c=>c.count?{count:c.count,cost:c.cost,totalRemaining:c.quota.totalRemaining}:null)(carryPendingQuota(room,t,actor?.playerId)),hourBucket:hourKey(t)};}
function searchAcrossStreamers(source,query){const s=upgradePlatform(source);return s.songs.filter(song=>!song.hidden&&matchesSong(song,query)).flatMap(song=>{const r=s.streamers.find(r=>r.id===song.streamer_id&&r.active);return r?[{songId:song.songId,title:song.title,artist:song.artist,streamer:r.display_name,slug:r.slug}]:[];});}

// Release A: business time is editable; registration time is immutable.
function validTime(value,now){const n=timeValue(value);requireThat(Number.isFinite(n)&&n<=timeValue(now)+60000,'實際時間請選當下或過去');return stamp(n);}
function recordId(k,r){return k==='players'?r.playerId:k==='songs'?r.songId:r.id;}
function mutate(source,action,actor,t=stamp()){
 const before=upgradePlatform(source),room=scopeState(before,action.streamer||source.currentStreamer?.id||'papa'),p=action.data||{};
 let next;
 if(action.type==='newPracticeOrder'){
  requireThat(actor?.role==='admin','請先登入管理');const ordered=newPracticeReorder(room.songs,p),changed=new Map(ordered.changes.map(change=>[change.songId,change.sort_order]));
  next=structuredClone(before);for(const row of next.songs)if(row.streamer_id===room.currentStreamer.id&&changed.has(row.songId))row.sort_order=changed.get(row.songId);next.revision=before.revision+1;
 }else if(action.type==='newPracticeSet'){
  requireThat(actor?.role==='admin','請先登入管理');
  requireThat(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===2&&Object.keys(p).every(key=>['songIds','enabled'].includes(key))&&typeof p.enabled==='boolean'&&Array.isArray(p.songIds)&&p.songIds.length>0&&p.songIds.length<=100,'一次最多設定 100 首新練歌曲');
  requireThat(Array.from(p.songIds).every(id=>typeof id==='string'&&id.length>0&&id.length<=128&&id.trim()===id)&&new Set(p.songIds).size===p.songIds.length,'新練歌曲編號不正確或重複');
  const ids=new Set(p.songIds);requireThat(p.songIds.every(id=>room.songs.some(song=>song.songId===id)),'新練歌曲不屬於目前主播或已刪除');
  next=structuredClone(before);for(const song of next.songs)if(song.streamer_id===room.currentStreamer.id&&ids.has(song.songId))Object.assign(song,setNewPracticeSong(song,p.enabled,t));
  next.streamerSettings[room.currentStreamer.id]={...room.settings,tags:list([...(room.settings.tags||[]),...(p.enabled?[NEW_PRACTICE_TAG]:[])])};
  if(room.currentStreamer.id==='papa')next.settings=next.streamerSettings.papa;next.revision=before.revision+1;
 }else if(action.type==='extraQuota'){
  requireThat(actor?.role==='admin','請先登入管理');requirePlayer(room,p.player_id);
  requireThat(Object.keys(p).every(key=>['player_id','extra_quota','enabled'].includes(key))&&typeof p.enabled==='boolean','專屬額度資料不正確');
  const extra=integer(p.extra_quota,'專屬提歌額度',0);requireThat(extra<=100000,'專屬提歌額度過大');
  const grant={streamer_id:room.currentStreamer.id,player_id:p.player_id,extra_quota:extra,enabled:p.enabled&&extra>0};
  next=structuredClone(before);next.extraQuotas=(next.extraQuotas||[]).filter(x=>x.streamer_id!==grant.streamer_id||x.player_id!==grant.player_id);next.extraQuotas.push(grant);
  if(next.extraQuotaRights){const rights=(next.extraQuotaRights[p.player_id]||[]).filter(x=>x.streamer_id!==grant.streamer_id);if(grant.enabled)rights.push({streamer_id:grant.streamer_id,streamer_name:room.currentStreamer.display_name,extra_quota:extra});next.extraQuotaRights[p.player_id]=rights;}
  next.revision=before.revision+1;
 }else if(['recordTime','allocate'].includes(action.type)){
  requireThat(actor?.role==='admin','請先登入管理');
  if(action.type==='allocate'){
   const total=creditNumber(p.total),stored=creditNumber(p.stored||0,true),rows=Array.isArray(p.items)?p.items:[];
   requireThat(rows.length<=50,'一次最多分配 50 首');const player=requirePlayer(room,p.playerId);requireThat(!rows.length||!player.archived,'玩家已封存，請先恢復玩家再新增點歌');
   const at=validTime(p.effective_at||t,t),venue=venuePolicyRequestVenue(room,{venue:p.venue,allowOverride:true}),original=p.ledgerId?room.ledger.find(l=>l.id===p.ledgerId):null,storage_pool=original?venuePolicyLedgerPool(original):venue;requireThat(venue==='radio'||storage_pool==='shengma','聲瑪不能分配電台存歌'); if(p.ledgerId){requireThat(original&&original.playerId===p.playerId&&original.amount===total&&!original.queueId&&!original.conversion&&!original.accounting_adjustment,'請選此玩家可分配的存歌紀錄');requireThat(venuePolicyAvailableCredits(room,p.playerId,storage_pool)>=total-stored,'存歌已有使用或保留，無法重新分配');}const quotes=rows.map(x=>quoteSong(room,x.songId,x,p.playerId,at));
   const linkIds=[...new Set(Array.isArray(p.existingQueueIds)?p.existingQueueIds:[])];requireThat(linkIds.length<=50,'一次最多掛上 50 首');
   const linkRows=linkIds.map(id=>room.queue.find(q=>q.id===id));requireThat(linkRows.every(q=>q&&q.playerId===p.playerId&&q.kind==='live'&&['pending','waiting','completed'].includes(q.status)&&!q.allocation_id&&!q.source_transaction_id&&!q.linked_receipt_id&&!q.voided_at),'所選歌曲已異動或不符，不能連動');
   const linkCost=linkRows.reduce((n,q)=>n+queueCost(q),0);
   requireThat(stored+linkCost+quotes.reduce((n,q)=>n+q.creditCost,0)===total,'現點首數加存歌首數必須等於收到總首數');
   requireThat(!original?.voided_at&&!original?.allocation_id,'舊分配來源請先核對，不能重複分配');
   const cost=linkCost+quotes.reduce((n,q)=>n+q.creditCost,0),used=original?room.queue.filter(q=>q.source_transaction_id===original.id&&['pending','waiting','completed'].includes(q.status)).reduce((n,q)=>n+queueCost(q),0):0;
   requireThat(used+cost<=total,'此收歌交易可分配額度不足');
   requireThat(!original||venuePolicyAvailableCredits(room,p.playerId,storage_pool)>=cost,'可用存歌不足');
   next=structuredClone(before);const group=uid();
   if(!original)next=mutateBase(next,{streamer:room.currentStreamer.id,type:'ledger',data:{playerId:p.playerId,amount:total,at,note:p.note||'收到歌單',openingBalance:!!p.openingBalance,storage_pool}},actor,t);
   const receipt=original?next.ledger.find(l=>l.id===original.id):next.ledger.at(-1);
   receipt.accounting_kind='receipt';receipt.receipt_quantity??=receipt.amount;
   for(const x of rows){
    next=mutateBase(next,{streamer:room.currentStreamer.id,type:'onBehalf',data:{...x,venue,playerId:p.playerId,kind:'live',giftConfirmed:true,at,note:p.note||'',completed:false}},actor,t);
    const q=next.queue.at(-1);q.status='waiting';q.acceptedAt=at;q.awaitingAcknowledgment=false;q.awaitingPreparation=true;
    q.allocation_id=group;q.allocation_model='reservation-v1';q.source_transaction_id=receipt.id;q.allocation_storage_pool=storage_pool;q.receivedCreditCost=queueCost(q);q.openingBalance=!!receipt.openingBalance;
    if(x.completed){q.awaitingPreparation=false;next=mutateBase(next,{streamer:room.currentStreamer.id,type:'queue',data:{id:q.id,operation:'complete',effective_at:at}},actor,t);}
   }
   if(linkIds.length){
    const doneIds=linkIds.filter(id=>next.queue.find(q=>q.id===id)?.status==='completed'),openIds=linkIds.filter(id=>!doneIds.includes(id));
    // 已完成的歌要補扣存歌，帳要記在這位主播名下，所以走一般的 queue 連動。
    if(doneIds.length)next=mutateBase(next,{streamer:room.currentStreamer.id,type:'queue',data:{id:doneIds[0],operation:'link',receiptId:receipt.id,ids:doneIds}},actor,t);
    if(openIds.length)linkRowsToReceipt(next,next.ledger.find(l=>l.id===receipt.id),openIds,t,at,group);
   }

  }else{
   requireThat(['queue','ledger','crowns','cards','wishes'].includes(p.table),'不支援此紀錄');
   const current=room[p.table].find(x=>x.id===p.id);requireThat(current,'紀錄不屬於目前主播或已刪除');if(p.table==='ledger')requireThat(!protectedSettlement(room,current),'分配退回與調整紀錄由系統保留，不能直接修改或刪除');
   next=structuredClone(before);const row=next[p.table].find(x=>x.id===p.id&&x.streamer_id===room.currentStreamer.id);
   const fields={queue:['at','acceptedAt','completedAt','cancelledAt','storedAt','effective_at'],ledger:['at'],crowns:['activatedAt','expiresAt'],cards:['startsAt','expiresAt'],wishes:['at']}[p.table];
   requireThat(p.times&&Object.keys(p.times).length,'請填實際時間');
   const originalTimes=Object.fromEntries(fields.filter(key=>row[key]).map(key=>[key,row[key]]));
   if(p.table==='queue'&&['pending','waiting'].includes(row.status)&&(Object.hasOwn(p.times,'at')||Object.hasOwn(p.times,'effective_at')))row.quota_original_at??=row.at;
   for(const [key,value] of Object.entries(p.times)){requireThat(fields.includes(key),'不能修改登記時間');requireThat(row[key]||key==='at'||key==='startsAt'||p.table==='queue'&&key==='effective_at','請先完成對應操作');requireThat(value,'實際時間不可留空');row[key]=['expiresAt','startsAt'].includes(key)?stamp(timeValue(value)):validTime(value,t);}
   if(p.note!==undefined)row.note=String(p.note).slice(0,1000);
   if(p.table==='queue'){
    if(Object.hasOwn(p.times,'effective_at')){const statusField={completed:'completedAt',cancelled:'cancelledAt',stored:'storedAt'}[row.status]||'at';row[statusField]=row.effective_at;}
    const corrected=p.times.effective_at||p.times.completedAt||p.times.at;
    if(!['pending','waiting'].includes(row.status)&&corrected)row.history_effective_at=validTime(corrected,t);
    if(row.kind==='saved'&&corrected)row.quota_effective_at=validTime(corrected,t);if(row.status==='completed'&&['saved','live'].includes(row.kind)&&corrected)carryQueueQuota(row,validTime(corrected,t),queueCrossedHour(row,corrected),t,true);
    row.original_times??=originalTimes;row.time_corrected_at=t;
    row.time_corrected_by={role:actor.role,account_id:actor.accountId||null,streamer_id:actor.streamer_id||room.currentStreamer.id,player_id:actor.playerId||null};
    row.recordedAt=row.status==='completed'?row.completedAt:row.at;
    for(const l of next.ledger.filter(l=>l.queueId===row.id&&l.streamer_id===row.streamer_id&&(!protectedSettlement(room,l)||l.amount<0&&!l.allocationSettlement||l.accounting_kind==='consumption'))){if(l.amount<0&&row.completedAt)l.at=row.completedAt;else if(l.conversion&&row.storedAt)l.at=row.storedAt;}
   }
   if(p.table==='ledger'&&row.queueId&&row.amount<0&&Object.hasOwn(p.times,'at')){const linked=next.queue.find(q=>q.id===row.queueId&&q.streamer_id===row.streamer_id&&q.status==='completed');if(linked)linked.completedAt=row.at;}
   next.revision=before.revision+1;
  }
 }else next=mutateBase(before,action,actor,t);
 for(const k of TABLES){const old=new Map(before[k].map(r=>[recordId(k,r),r]));for(const r of next[k]){const o=old.get(recordId(k,r));if(o&&JSON.stringify(o)===JSON.stringify(r))continue;if(k==='queue'&&o?.status==='completed'&&r.status==='completed'&&r.completedAt!==o.completedAt){r.original_times??=Object.fromEntries(['at','acceptedAt','completedAt','effective_at'].filter(key=>o[key]).map(key=>[key,o[key]]));r.history_effective_at=r.completedAt;if(['saved','live'].includes(r.kind))carryQueueQuota(r,r.completedAt,queueCrossedHour(r,r.completedAt),t,true);r.time_corrected_at=t;r.time_corrected_by={role:actor.role,account_id:actor.accountId||null,streamer_id:actor.streamer_id||room.currentStreamer.id,player_id:actor.playerId||null};}r.created_at=o?(o.created_at||o.createdAt||null):t;r.updated_at=t;r.effective_at=(k==='queue'?(r.history_effective_at||(r.status==='completed'?r.completedAt:r.at)):k==='crowns'?r.activatedAt:k==='cards'?r.startsAt:r.at)||o?.effective_at||null;}}
 // Record only known genre facts at a new live request or real completion.
 // Stored credits have no song/genre identity. Existing history is not backfilled.
 const previousQueues=new Map(before.queue.map(q=>[q.id,q]));
 for(const q of next.queue){const old=previousQueues.get(q.id);
  const songSelectionChanged=old&&['pending','waiting'].includes(q.status)&&JSON.stringify([old.songId,old.items])!==JSON.stringify([q.songId,q.items]);
  if(songSelectionChanged||!q.achievement_tags&&(!old&&q.kind==='live'||q.status==='completed'&&old?.status!=='completed')){
   const ids=new Set(q.items?.map(i=>i.songId)||[q.songId]);
   q.achievement_tags=list(next.songs.filter(song=>song.streamer_id===q.streamer_id&&ids.has(song.songId)).flatMap(song=>song.tags||[])).filter(tag=>tag!==NEW_PRACTICE_TAG);
   if(q.items)q.items=q.items.map(item=>{
    const song=next.songs.find(song=>song.streamer_id===q.streamer_id&&song.songId===item.songId);
    return song?{...item,achievement_tags:list(song.tags||[]).filter(tag=>tag!==NEW_PRACTICE_TAG),
     achievement_performers:String(item.artist??song.artist??'').split(/[+＋&＆]/).map(value=>value.trim()).filter(Boolean)}:item;
   });
  }
 }
 return next;
}


function validateRequestBatch(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>50)throw Error('一次請選 1 到 50 首歌曲');
 const ids=new Set();
 return rows.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['songId','kind','pairSongId','giftConfirmed','selfProvided','source','requestNote','expectedSong','expectedPair'].includes(k))||typeof row.songId!=='string'||!row.songId||row.songId.length>128||ids.has(row.songId)||!['saved','live'].includes(row.kind)||row.selfProvided!==undefined&&typeof row.selfProvided!=='boolean'||row.source!==undefined&&!REQUEST_SOURCES.has(row.source)||row.giftConfirmed!==undefined&&typeof row.giftConfirmed!=='boolean'||row.pairSongId!==undefined&&(typeof row.pairSongId!=='string'||row.pairSongId.length>128)||row.requestNote!==undefined&&(typeof row.requestNote!=='string'||[...row.requestNote].length>30)||row.expectedSong!==undefined&&!validSongSelection(row.expectedSong)||row.expectedPair!==undefined&&(!row.pairSongId||!validSongSelection(row.expectedPair)))throw Error('批次點歌資料不正確');
  ids.add(row.songId);return {...row};
 });
}

// Sequential Core validation includes reservations made by earlier rows. The caller
// commits the returned state once, so a rejected row cannot leave a partial batch.
function applyPlayerRequestBatch(source,rows,actor,time,streamer){
 if(actor?.role!=='player'||!actor.playerId)throw Error('請先登入玩家');
 let next=source;
 for(const data of validateRequestBatch(rows))next=mutate(next,{type:'request',data,streamer},actor,time);
 return next;
}

function validateOwnQueueBatch(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>50)throw Error('一次請選 1 到 50 筆自己的待播');
 const ids=new Set();
 return rows.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['id','operation','songId','pairSongId','giftConfirmed','expectedSong','expectedPair'].includes(k))||typeof row.id!=='string'||!row.id||row.id.length>128||ids.has(row.id)||!['cancel','replace'].includes(row.operation)||row.operation==='cancel'&&Object.keys(row).some(k=>!['id','operation'].includes(k))||row.operation==='replace'&&(typeof row.songId!=='string'||!row.songId||row.songId.length>128||row.pairSongId!==undefined&&(typeof row.pairSongId!=='string'||row.pairSongId.length>128)||row.giftConfirmed!==undefined&&typeof row.giftConfirmed!=='boolean'||row.expectedSong!==undefined&&!validSongSelection(row.expectedSong)||row.expectedPair!==undefined&&(!row.pairSongId||!validSongSelection(row.expectedPair))))throw Error('自己的待播操作資料不正確');
  ids.add(row.id);return {...row};
 });
}
function applyOwnQueueBatch(source,rows,actor,time,streamer){
 if(actor?.role!=='player'||!actor.playerId)throw Error('請先登入玩家');
 let next=source;
 for(const {operation,...data} of validateOwnQueueBatch(rows))next=mutate(next,{type:operation==='cancel'?'cancelOwn':'replaceOwn',data,streamer},actor,time);
 return next;
}

const stateRecordId=(kind,data)=>String(kind==='players'?data.playerId:kind==='songs'?data.songId:data.id);
const operational=new Set(['request','queue','queueBulkDelete','queueBulkArchive','cancelOwn','replaceOwn','onBehalf','streamerDraw','ledger','allocate','allocateStored','wish','wishAdmin']);
function scopedOperationalAction(action){return !!action&&!(action.type==='wishAdmin'&&action.data?.addSong)&&(operational.has(action.type)||action.type==='recordTime'&&['queue','ledger','wishes'].includes(action.data?.table));}
const roomMutations=new Set(['song','songsBulk','newPracticeOrder','newPracticeSet','restoreSongEdits','tag','crown','card','settings','wishAdmin','player','self','extraQuota']);
function scopedRoomMutationAction(action){return !!action&&(roomMutations.has(action.type)||action.type==='recordTime'&&TABLES.includes(action.data?.table));}
const stateMetaEntries=state=>[{kind:'settings',id:'1',data:state.settings},{kind:'meta',id:'1',data:{schemaVersion:3,streamers:state.streamers,streamerSettings:state.streamerSettings,migrationIssues:state.migrationIssues||[]}}];
function stateEntries(state){return [...TABLES.flatMap(kind=>state[kind].map((data,index)=>({kind,id:stateRecordId(kind,data),data:{...data,_order:index}}))),
 ...stateMetaEntries(state)];}
function orderedEntries(before,after){
 const rows=[];
 for(const kind of TABLES){
  const old=new Map(before[kind].map((data,index)=>[stateRecordId(kind,data),Number.isFinite(Number(data._order))?Number(data._order):index]));
  const ids=after[kind].map(data=>stateRecordId(kind,data)),present=new Set(ids);
  const previous=before[kind].map(data=>stateRecordId(kind,data)).filter(id=>present.has(id));
  const retained=ids.filter(id=>old.has(id)),reordered=previous.some((id,index)=>id!==retained[index]);
  const weights=previous.map(id=>old.get(id));let slot=0,next=[...old.values()].reduce((max,value)=>Math.max(max,value),-1)+1;
  for(const data of after[kind]){const id=stateRecordId(kind,data),weight=old.has(id)?(reordered?weights[slot++]:old.get(id)):next++;
   rows.push({kind,id,data:{...data,_order:weight}});
  }
 }
 return [...rows,...stateMetaEntries(after)];
}
// Compare the JSON that will actually be sent, independent of object key order.
// Arrays remain ordered; null, absent values and numeric/string types stay distinct.
function canonicalJSON(value){
 return JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)
  ?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
}
function stateChanges(before,after,{preserveOrder=true}={}){
 const previous=preserveOrder?orderedEntries(before,before):stateEntries(before),next=preserveOrder?orderedEntries(before,after):stateEntries(after);
 const old=new Map(previous.map(row=>[row.kind+':'+row.id,row])),keys=new Set(next.map(row=>row.kind+':'+row.id));
 return {changes:next.filter(row=>canonicalJSON(old.get(row.kind+':'+row.id)?.data)!==canonicalJSON(row.data)),removed:previous.filter(row=>!keys.has(row.kind+':'+row.id)).map(({kind,id})=>({kind,id}))};
}


const MAX_ROWS=2000;
const CHOICES=new Set(['add','update','skip']);

function applyRoomImport(state,kind,text,choices,actor,time,streamer='papa'){
 if(!['players','songs','crowns'].includes(kind))throw Error('匯入類型不正確');
 if(typeof text!=='string'||!text.trim())throw Error('請填匯入資料');
 // Preview may include one header row; bound the work before matching source rows.
 if(text.trim().split(/\r?\n/).filter(Boolean).length>MAX_ROWS+1)throw Error('一次最多匯入 2000 行');
 if(!Array.isArray(choices)||choices.length>MAX_ROWS||!Array.from(choices).every(choice=>CHOICES.has(choice)))throw Error('匯入選項不正確');
 const room=scopeState(state,streamer),rows=previewImport(room,kind,text);
 if(!rows.length)throw Error('請填匯入資料');
 if(rows.length>MAX_ROWS)throw Error('一次最多匯入 2000 行');
 if(choices.length!==rows.length)throw Error('匯入選項與資料行數不符');
 const next=applyImport(state,kind,rows,choices,actor,time,room.currentStreamer.id);
 if(kind==='songs'){
  const omittedLyrics=new Set(room.songs.filter(song=>!Object.hasOwn(song,'lyrics')).map(song=>song.songId));
  // Scoped source rows omit private bodies. Do not turn that omission into a deletion on merge.
  for(const song of next.songs)if(song.streamer_id===room.currentStreamer.id&&omittedLyrics.has(song.songId)&&song.lyrics==='')delete song.lyrics;
 }
 return next;
}


const MAX_DRAFT_ACTIONS=200,MAX_DRAFT_IDS=2000,MAX_DRAFT_BYTES=6*1024*1024;
const draftObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
function draftRoom(state,streamer){const room=scopeState(state,streamer).currentStreamer;return {spaceId:room.spaceId||'space-001',streamerId:room.id};}
function draftAction(action,room){
 if(!draftObject(action)||!draftObject(action.data)||typeof action.type!=='string'
  ||Object.keys(action).some(key=>!['type','data','streamer'].includes(key))
  ||action.streamer&&action.streamer!==room.streamerId
  ||!scopedOperationalAction(action)&&!scopedRoomMutationAction(action))throw Error('此操作不適用目前主播草稿');
 if(action.type==='extraQuota')throw Error('專屬提歌權請在正式管理頁設定，不能放入草稿');
 if(room.spaceId!=='space-001'&&['player','self'].includes(action.type)&&Object.keys(action.data).some(key=>/password|token|secret/i.test(key)))throw Error('登入資料由帳號管理，不能寫入玩家草稿');
 return {...structuredClone(action),streamer:room.streamerId};
}
function draftTime(time,now){if(typeof time!=='string'||!Number.isFinite(timeValue(time))||stamp(timeValue(time))!==time||timeValue(time)>timeValue(now)+60000)throw Error('草稿操作時間不正確');return time;}
function draftExistingTarget(state,action,room){
 const target={song:['songs','songId'],player:['players','playerId'],crown:['crowns','id'],card:['cards','id'],ledger:['ledger','id']}[action.type];
 if(!target)return action;const [kind,key]=target,id=action.data[key];
 if(id&&!state[kind].some(row=>row[key]===id&&(kind==='players'||row.streamer_id===room.streamerId)))throw Error('紀錄不屬於目前主播或已刪除');
 return action;
}
function protectDraftLyrics(before,after,action,room){
 if(action?.type!=='song'||Object.hasOwn(action.data,'lyrics'))return after;
 const source=before.songs.find(song=>song.songId===action.data.songId&&song.streamer_id===room.streamerId);
 if(source&&!Object.hasOwn(source,'lyrics')){const song=after.songs.find(song=>song.songId===source.songId);if(song&&song.lyrics==='')delete song.lyrics;}
 return after;
}
function createRoomDraft(state,streamer){
 if(!Number.isSafeInteger(state.revision)||state.revision<0||state.schemaVersion!==3)throw Error('請先取得正式資料');
 return {formatVersion:1,...draftRoom(state,streamer),baseRevision:state.revision,actions:[]};
}
function validateRoomDraft(journal,room,revision){
 if(!draftObject(journal)||journal.formatVersion!==1||journal.spaceId!==room.spaceId||journal.streamerId!==room.streamerId
  ||journal.baseRevision!==revision||!Array.isArray(journal.actions)||journal.actions.length>MAX_DRAFT_ACTIONS)throw Error('草稿已過期或不屬於目前主播，請先下載備份再重新建立');
 if(JSON.stringify(journal).length>MAX_DRAFT_BYTES)throw Error('草稿資料過多，請分批處理');
 return journal;
}
function appendDraftEntry(journal,state,entry,run){
 const room=draftRoom(state,journal.streamerId);validateRoomDraft(journal,room,journal.baseRevision);
 if(journal.actions.length>=MAX_DRAFT_ACTIONS)throw Error('一次草稿最多 200 項操作');
 const {value,ids}=captureMutationIds(run),next={...journal,actions:[...journal.actions,{...entry,ids}]};
 if(next.actions.reduce((n,item)=>n+(item.ids?.length||0),0)>MAX_DRAFT_IDS)throw Error('草稿資料過多，請分批處理');
 validateRoomDraft(next,room,journal.baseRevision);return {state:value,journal:next};
}
function recordRoomDraftAction(state,journal,action,actor,time){
 const room=draftRoom(state,journal.streamerId),prepared=draftExistingTarget(state,draftAction(action,room),room);draftTime(time,time);
 return appendDraftEntry(journal,state,{kind:'mutate',action:prepared,time},()=>protectDraftLyrics(state,mutate(state,prepared,actor,time),prepared,room));
}
function recordRoomDraftImport(state,journal,kind,text,choices,actor,time){
 const room=draftRoom(state,journal.streamerId);draftTime(time,time);
 if(room.spaceId!=='space-001'&&kind==='players')throw Error('此空間的玩家匯入須先指定帳號與成員資格');
 return appendDraftEntry(journal,state,{kind:'import',importKind:kind,text,choices:structuredClone(choices),time},()=>applyRoomImport(state,kind,text,choices,actor,time,room.streamerId));
}
function replayRoomDraft(state,journal,actor,now,prepareAction=action=>action){
 const room=draftRoom(state,journal?.streamerId);validateRoomDraft(journal,room,state.revision);
 const occupied=new Set(TABLES.flatMap(kind=>state[kind].flatMap(row=>[String(kind==='players'?row.playerId:kind==='songs'?row.songId:row.id),row.allocation_id].filter(Boolean))));
 let next=state,generated=0;
 for(const entry of journal.actions){
  if(!draftObject(entry)||!Array.isArray(entry.ids))throw Error('草稿操作格式錯誤');
  generated+=entry.ids.length;if(generated>MAX_DRAFT_IDS)throw Error('草稿資料過多，請分批處理');
  for(const id of entry.ids){if(occupied.has(id))throw Error('草稿識別碼與正式資料重複');occupied.add(id);}
  const time=draftTime(entry.time,now);
  if(entry.kind==='mutate'){
   const action=prepareAction(draftExistingTarget(next,draftAction(entry.action,room),room),next,room.streamerId),before=next;
   next=replayMutationIds(entry.ids,()=>protectDraftLyrics(before,mutate(before,{...action,streamer:room.streamerId},actor,time),action,room));
  }else if(entry.kind==='import'){
   if(room.spaceId!=='space-001'&&entry.importKind==='players')throw Error('此空間的玩家匯入須先指定帳號與成員資格');
   next=replayMutationIds(entry.ids,()=>applyRoomImport(next,entry.importKind,entry.text,entry.choices,actor,time,room.streamerId));
  }else throw Error('草稿操作格式錯誤');
 }
 return next;
}

const NOTICE_TYPES={
 live:['玩家現點',2],saved:['玩家提歌',2],cancel:['取消點歌／提歌',2],ready:['準備好了／即將演唱',2],call:['主播呼叫',2],accepted:['提歌成功／已收到／準備時間',2],completed:['完成演唱',1],credit:['存歌異動',1],status:['操作狀態修改',1],failed:['提歌額度已滿',1],message:['私人訊息',2],comment:['公開留言／回覆',1],announcement:['公告',1],achievement:['取得勳章',2],wish:['許願收到／處理結果',2],system:['系統異常',2],delivery:['推播傳送失敗',1]
};
function cleanNoticePrefs(input={}){const v={muteAll:input.muteAll===true,muteSound:input.muteSound===true,pushEnabled:input.pushEnabled===true,types:{}};for(const [type,[,level]] of Object.entries(NOTICE_TYPES)){const src=input.types?.[type]||{};v.types[type]=Object.fromEntries(['center','popup','sound','push','badge'].map(k=>[k,type==='cancel'&&k==='sound'?false:typeof src[k]==='boolean'?src[k]:['center','badge'].includes(k)||level===2]));}return v;}
function noticeChannels(prefs,type){const p=cleanNoticePrefs(prefs),v={...(p.types[type]||p.types.system)};v.sound=v.sound&&!p.muteSound&&!p.muteAll;v.popup=v.popup&&!p.muteAll;v.push=v.push&&p.pushEnabled&&!p.muteAll;return v;}
// Recheck delayed push retries against the current queue, never against a stale
// notification payload. This does not remove the historical inbox entry.
function queueNoticeCurrent(notice,row){
 if(!['accepted','ready'].includes(notice.type)||!notice.entity_id)return true;
 const q=row?.data;
 if(!q||row.space_id!==notice.space_id||q.streamer_id!==notice.streamer_id||q.playerId!==notice.recipient||q.status!=='waiting'||q.archived_at||q.voided_at)return false;
 if(Date.parse(q.preparationStartedAt)>Date.parse(notice.created_at))return false;
 return notice.type!=='ready'||Boolean(q.readyAt)&&q.awaitingAcknowledgment!==true&&q.awaitingPreparation!==true;
}
// Cancellation wording comes only from the settlement written in the same commit,
// so a notice never claims a return the ledger did not make.
const noticeCredits=n=>{const v=Number(n);return Number.isFinite(v)?String(Math.round(v*2)/2):'0';};
function cancelNoticeText(q,player,title){
 const st=q.cancel_settlement,credits=Number(st?.credits);
 if(st&&st.kind!=='none'&&!st.unverified&&credits>0){
  const after=Number.isFinite(Number(st.available_after))?`，目前可用 ${noticeCredits(st.available_after)} 首`:'';
  return {player:`🎵 點歌已取消｜額度已回補：您點播的${title}已取消，已補回 ${noticeCredits(credits)} 首歌單額度${after}。`,admin:`🎵 歌曲取消通知：玩家《${player}》的${title}已取消，歌單額度 ${noticeCredits(credits)} 首已返還。`};
 }
 if(st&&st.kind==='none')return {player:`🎵 點歌已取消：您點播的${title}已取消，這首未使用歌單額度，無額度變動。`,admin:`🎵 歌曲取消通知：玩家《${player}》的${title}已取消，無額度變動。`};
 return {player:`🎵 點歌已取消：您點播的${title}已取消，額度回補待核對。`,admin:`🎵 歌曲取消通知：玩家《${player}》的${title}已取消，額度回補待核對。`};
}
// Only business differences produce notifications. Ordering, timestamps and migration
// backfills cannot replay old requests. Personal operation feedback remains a toast.
function deriveNotices(before,after,context,t=new Date().toISOString()){
 const roomId=context.streamer_id,room=after.streamers?.find(x=>x.id===roomId);if(!room)return [];
 const name=room.display_name||room.home_title||'主播',rows=[];
 const add=(recipient,type,text,entityId)=>{if(!recipient)return;rows.push({id:crypto.randomUUID(),streamer_id:roomId,streamer_name:name,recipient,type,level:NOTICE_TYPES[type][1],body:`${name}｜${text}`,entity_id:entityId,created_at:t});};
 const prior=new Map(before.queue.filter(q=>q.streamer_id===roomId).map(q=>[q.id,q]));
 for(const q of after.queue.filter(q=>q.streamer_id===roomId)){
  const old=prior.get(q.id),title=`《${q.title||'歌曲'}》`,player=after.players.find(p=>p.playerId===q.playerId)?.name||'玩家';
  if(!old){if(context.role==='player')add('__admin__',q.kind==='saved'?'saved':'live',`${player}${q.kind==='saved'?'提出存歌':'現點'}${title}`,q.id);if(q.kind==='saved'&&q.status==='waiting')add(q.playerId,'accepted',q.awaitingAcknowledgment?`${title}已收到你的提歌囉，正在等待主播回應`:`${title}提歌成功，已加入待播`,q.id);continue;}
  const preparationChanged=old.preparationStartedAt!==q.preparationStartedAt||old.stage!==q.stage||old.preparationMinutes!==q.preparationMinutes;
  if(context.role==='player'&&['ownQueueBatch','replaceOwn'].includes(context.action)&&(old.songId!==q.songId||JSON.stringify(old.items)!==JSON.stringify(q.items))){add('__admin__',q.kind==='saved'?'saved':'live',`${player}把《${old.title||'歌曲'}》更換為${title}，請重新確認`,q.id);add(q.playerId,'accepted',`${title}換歌已送出，等待主播重新確認`,q.id);}
  // 呼叫玩家: its own notice type (not the countdown's 準備好了), one per tap.
  if(q.calledAt&&old.calledAt!==q.calledAt&&q.playerId&&q.status==='waiting')rows.push({id:crypto.randomUUID(),streamer_id:roomId,streamer_name:name,recipient:q.playerId,type:'call',level:NOTICE_TYPES.call[1],body:`📣 ${name}呼叫中，速回！${title}`,entity_id:q.id,created_at:t});
  if(old.status!==q.status){
   if(q.status==='cancelled'&&q.playerId){const text=cancelNoticeText(q,player,title),toPlayer=()=>add(q.playerId,'cancel',text.player,q.id),toAdmin=()=>add('__admin__','cancel',text.admin,q.id);if(context.role==='player'){toAdmin();toPlayer();}else{toPlayer();toAdmin();}}
   else if(q.status==='completed')add(q.playerId,'completed',`${title}已完成演唱`,q.id);
   else if(q.status==='stored')add(q.playerId,'status',`${title}已轉為存歌`,q.id);
   else if(q.status==='waiting'&&!preparationChanged)add(q.playerId,'accepted',`${title}已確認，加入待播`,q.id);
  }
  if(q.status==='waiting'&&!q.archived_at&&!q.voided_at&&q.awaitingAcknowledgment!==true&&q.awaitingPreparation!==true&&preparationChanged&&!(old.readyAt&&q.readyAt&&q.preparationMinutes===0))add(q.playerId,q.preparationMinutes===0?'ready':'accepted',q.preparationMinutes===0?`${title}準備好演唱囉 🎤`:`${title}主播已收到你的點歌，預計準備 ${q.preparationMinutes??5} 分鐘。`,q.id);
 }
 const oldLedger=new Map(before.ledger.filter(x=>x.streamer_id===roomId).map(x=>[x.id,x]));
 for(const x of after.ledger.filter(x=>x.streamer_id===roomId)){const old=oldLedger.get(x.id);if(!old||old.amount!==x.amount){const delta=Number(x.amount)-Number(old?.amount||0);add(x.playerId,'credit',`${delta>=0?'新增':'扣除'} ${Math.abs(delta)} 首存歌${x.openingBalance?'（初始存歌）':''}`,x.id);}else if(old.note!==x.note||old.at!==x.at)add(x.playerId,'credit','存歌紀錄已修改',x.id);oldLedger.delete(x.id);}
 for(const x of oldLedger.values())add(x.playerId,'credit','存歌明細已移除，請查看最新餘額',x.id);
 const oldWishes=new Map((before.wishes||[]).filter(row=>row.streamer_id===roomId).map(row=>[row.id,row]));
 for(const wish of (after.wishes||[]).filter(row=>row.streamer_id===roomId)){
  const old=oldWishes.get(wish.id),title=`《${wish.title||'歌曲'}》`;
  if(!old&&context.role==='player'){add('__admin__','wish','收到玩家許願 '+title,wish.id);add(wish.playerId,'wish',title+'許願已收到，等待主播回覆',wish.id);}
  else if(old){const added=!old.songId&&wish.songId,changed=old.status!==wish.status;if(changed&&wish.status==='已學會')add(wish.playerId,'wish','🎉 願望成真！'+title+'學會了'+(added?'，已加入歌本，現在可以點囉':''),wish.id);else if(changed)add(wish.playerId,'wish',title+'許願回覆：'+(wish.status||'收到'),wish.id);else if(added)add(wish.playerId,'wish','🎵 '+title+'已加入歌本，現在可以點囉',wish.id);}
 }
 return rows;
}
function validPushSubscription(s){try{const u=new URL(s?.endpoint);return u.protocol==='https:'&&u.port===''&&!u.username&&!u.password&&['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].some(h=>u.hostname===h||u.hostname.endsWith('.'+h))&&/^[A-Za-z0-9_-]{87}$/.test(s.keys?.p256dh||'')&&/^[A-Za-z0-9_-]{22}$/.test(s.keys?.auth||'');}catch{return false;}}
// Platform-neutral target. Web, Android, Desktop, and future iOS adapters may
// open the same notification without embedding a browser URL in its identity.
function canonicalNoticeLink(notice,streamerSlug){return {
 version:1,spaceId:notice.space_id||null,streamerId:notice.streamer_id,
 streamerSlug:streamerSlug||'papa',section:['admin','center'].includes(notice.section)?notice.section:['__admin__','__super__'].includes(notice.recipient)?'admin':'center',
 // A push is shown by whatever service worker the phone already has. Older ones drop
 // unknown types, so 主播呼叫 links as 'ready' (same queue landing); the inbox keeps 'call'.
 entityType:(notice.type==='call'?'ready':notice.type)||null,entityId:notice.entity_id||null,notificationId:notice.id
};}
function webNoticePath(link){
 const pairs=[['streamer',link.streamerSlug],['streamerId',link.streamerId],['spaceId',link.spaceId],['entityType',link.entityType],['entityId',link.entityId],['notificationId',link.notificationId]];
 return './?'+pairs.filter(([,value])=>value!=null).map(([key,value])=>key+'='+encodeURIComponent(value)).join('&')+'#'+link.section;
}

// Push transport freshness only: never removes or expires the inbox record.
function noticePushWindow(notice,now=Date.now()){
 const seconds={ready:300,accepted:900,live:900,saved:900,status:900,failed:900,cancel:3600,completed:3600};
 const age=Object.hasOwn(seconds,notice.type)?seconds[notice.type]:86400;
 const created=Date.parse(notice.created_at);
 if(!Number.isFinite(created)||!Number.isFinite(now))return {ttl:0,expiresAt:null};
 const expiresAt=created+age*1000;
 return {ttl:Math.max(0,Math.min(age,Math.ceil((expiresAt-now)/1000))),expiresAt};
}

const isSuper=who=>['admin','super_admin'].includes(who?.role);
const isManager=who=>isSuper(who)||who?.role==='streamer_admin';
const coreActor=who=>isManager(who)?{...who,role:'admin'}:who;
function requireRoom(who,room){if(who?.role==='streamer_admin'&&who.streamer_id!==room)throw Error('只能管理自己的主播空間');}
function authorizeManagerOperation(who,body,room){
 requireRoom(who,room);if(isSuper(who))return;
 if(who?.role!=='streamer_admin')throw Error('請先登入管理');
 if(['read','events','upload'].includes(body.op))return;
 if(body.op==='import'&&['songs','crowns'].includes(body.kind))return;
 if(body.op==='mutate'&&['player','song','songsBulk','newPracticeOrder','newPracticeSet','restoreSongEdits','tag','crown','card','wishAdmin','ledger','allocate','allocateStored','queue','queueBulkDelete','queueBulkArchive','onBehalf','streamerDraw','settings','recordTime','extraQuota'].includes(body.action?.type)){
  if(body.action.type==='recordTime'&&body.action.data?.table==='players')throw Error('玩家共用資料由PA Party總裁修改');return;
 }
 throw Error('此操作僅限PA Party總裁');
}
// The core uses the shared admin role, so protected fields must come from the
// full server snapshot rather than the manager's redacted player projection.
function prepareManagerAction(who,action,state){
 if(who?.role!=='streamer_admin'||action?.type!=='player')return action;
 const input=action.data||{},allowed=['playerId','name','ids','names','certification'];
 if(typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!allowed.includes(key)))throw Error('主播只能修改玩家名稱、平台 ID、別名與認證');
 const old=input.playerId?state.players.find(p=>p.playerId===input.playerId):null;
 if(input.playerId&&!old)throw Error('找不到玩家，請重新整理後再試');
 const data={};
 for(const key of allowed)if(Object.hasOwn(input,key))data[key]=input[key];else if(old&&Object.hasOwn(old,key))data[key]=old[key];
 // New players have no opening balance. Existing secrets and private flags
 // stay intact when the core rebuilds its legacy player row.
 data.note=old?.note??'';data.password=old?.password??'';data.test=!!old?.test;data.balance=0;
 return {...action,data};
}
function managementView(view,who){
 if(who?.role!=='streamer_admin')return view;
 requireRoom(who,view.currentStreamer.id);
 return {...view,players:view.players.map(({playerId,name,ids,names,certification,test,quotaRights,archived,birthday})=>({playerId,name,ids,names,certification,test,quotaRights,archived:!!archived,birthday:birthday||''})),streamers:[view.currentStreamer],migrationIssues:[],streamerSettings:undefined};
}
function noticeIdentity(who,room){
 requireRoom(who,room);
 if(isSuper(who))return {room:'__global__',recipient:'__super__'};
 if(who?.role==='streamer_admin')return {room,recipient:'__admin__'};
 if(who?.role==='player'&&who.playerId)return {room,recipient:who.playerId};
 throw Error('請先登入');
}
const canReplaceSound=who=>isManager(who);
function validNoticeAudio(data){return typeof data==='string'&&/^data:audio\/(mp4|mpeg|wav|x-wav|ogg|webm);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)&&data.length<=350000;}

// Catalog endpoints use targeted service-role queries. Never call load() or add
// catalog/lyrics rows to the generic platform snapshot or ordinary read view.
const CATALOG_OPS=new Set(['catalogCandidateEdit','catalogLyricSources','catalogLyricAdopt','catalogRooms','catalogSearch','catalogSuggestions','catalogVariantInfo','catalogMergeSame','catalogScan','catalogReviewList','catalogReview','catalogGovernance','catalogLanguageFilter','catalogLanguageFilterSave','catalogTemplates','catalogTemplateChange','catalogLyrics','catalogLyricSave','catalogLyricChoice','catalogBatchAdd','songSearchRoom','catalogLinkSong','catalogLinkInfo','catalogFamilySingers','catalogImportMatches','catalogImportLink','catalogIssueReport','catalogIssues','catalogIssueStatus','catalogSongbook','publicLobbySongs']);
const catalogUuid=(v:any)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const catalogPage=(b:any)=>({limit:Math.max(1,Math.min(50,Math.floor(Number(b.limit)||20))),offset:Math.max(0,Math.min(10000,Math.floor(Number(b.offset)||0)))});
const catalogActor=(who:any)=>who?.accountId?'verified:'+JSON.stringify({account_id:who.accountId,role:who.role,space_id:who.spaceId||null,actor_streamer_id:who.streamer_id||null,player_id:who.playerId||null}):isSuper(who)?'president':who?.role==='streamer_admin'?'streamer:'+who.streamer_id:'player:'+String(who?.playerId||'anonymous');
const CATALOG_COMMON_FIELDS=['title','artist','cat','artistType','version','catalogVariantId'];
function catalogMetadataView(view:any,rows:any[],management=false){
 const byId=new Map(rows.map((r:any)=>[r.songId,r]));
 const track=(item:any)=>{
  const common=byId.get(item.songId);
  return common?{...item,...Object.fromEntries(['title','artist','version'].filter(k=>common[k]!=null).map(k=>[k,common[k]]))}:item;
 };
 return {...view,songs:view.songs.map((song:any)=>{const common=byId.get(song.songId);return common?{...song,...Object.fromEntries([...CATALOG_COMMON_FIELDS,'hasLyrics','lyricsMode',...(management?['catalogStatus','catalogFamilyId','otherStreamerCount']:[])].filter(k=>common[k]!=null).map(k=>[k,common[k]]))}:song;}),
  ...(view.queue?{queue:view.queue.map((q:any)=>({...(q.items?.length>1?q:track(q)),...(Array.isArray(q.items)?{items:q.items.map(track)}:{})}))}:{})};
}
// A local tag/note edit must not persist the displayed shared metadata into the
// original song. Explicitly changed common fields still become new candidates.
function catalogPreserveSource(action:any,state:any,room:string,rows:any[]){
 if(action?.type!=='song'||!action.data?.songId||action.data.remove)return action;
 const source=state.songs.find((s:any)=>s.songId===action.data.songId&&s.streamer_id===room),common=rows.find((s:any)=>s.songId===action.data.songId);
 if(!source||!common)return action;
 const data={...action.data};
 for(const field of CATALOG_COMMON_FIELDS)if(field!=='catalogVariantId'&&data[field]===common[field]){
  if(Object.hasOwn(source,field))data[field]=source[field];else delete data[field];
 }
 return {...action,data};
}

async function catalogRoom(who:any,requested:any,allowInactive=false){
 const rooms=await api('/rest/v1/rpc/papa_streamer_directory',{});
 const room=rooms.find((r:any)=>r.id===requested||r.slug===requested);
 if(!room)throw Error('找不到主播');
 requireRoom(who,room.id);
 const spaceId=room.spaceId||'space-001';
 if(!isSuper(who)&&spaceId!==(who?.spaceId||'space-001'))throw Error('找不到主播');
 if(spaceId!=='space-001'&&!who)throw Error('請先登入');
 if(!room.active&&!allowInactive&&!isManager(who))throw Error('主播頁暫未開放');
 return room;
}

async function catalogOperation(b:any,who:any){
 const page=catalogPage(b),op=b.op;
 if(op==='catalogSongbook'||op==='publicLobbySongs'){
  const q=String(b.q||'').trim();
  if(q.length>100)return {rows:[],total:0,hasMore:false};
  const language=String(b.language||''),performer=String(b.performerType||''),version=String(b.versionKind||'');
  if([language,performer,version].some(v=>v.length>100))return {rows:[],total:0,hasMore:false};
  // Discovery covers only the existing public legacy Space. Actor, URL hints
  // and the chosen streamer cannot turn the lobby into a private Space read.
  const room=op==='publicLobbySongs'?{spaceId:'space-001'}:await catalogRoom(who,b.streamer||who?.streamer_id||'papa');
  return await api('/rest/v1/rpc/papa_catalog_public_page_filtered_v2_in_space',{query_text:q,language_filter:language,performer_filter:performer,version_filter:version,page_limit:Math.min(page.limit,op==='publicLobbySongs'?12:20),page_offset:page.offset,requested_space:room.spaceId||'space-001',sort_order:checkedListSort(b.sort),version_label_filter:checkedVersionLabel(b.versionLabel)});
 }
 if(op==='catalogLinkInfo'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(typeof b.songId!=='string'||!b.songId||b.songId.length>200)throw Error('請選擇歌曲');
  return await api('/rest/v1/rpc/papa_catalog_link_info',{room_id:room.id,song_id:b.songId});
 }
 if(op==='catalogFamilySingers'){
  if(!isManager(who)||!catalogUuid(b.familyId))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id||'papa',true);
  return await api('/rest/v1/rpc/papa_catalog_family_singers_in_space',{chosen_family:b.familyId,requested_space:room.spaceId||'space-001'});
 }
 if(op==='catalogImportMatches'){
  if(!isManager(who)||!Array.isArray(b.rows)||b.rows.length>100)throw Error('匯入資料過多');
  const rows=b.rows.map((r:any)=>({line:Number(r.line),title:String(r.title||'').slice(0,300),artist:String(r.artist||'').slice(0,300),cat:String(r.cat||'').slice(0,100)}));
  if(rows.some((r:any)=>!Number.isInteger(r.line)||r.line<1||!r.title||!r.artist))throw Error('匯入歌曲不完整');
  return await api('/rest/v1/rpc/papa_catalog_import_matches',{import_rows:rows});
 }
 if(op==='catalogImportLink'){
  if(!isManager(who)||!Array.isArray(b.selections)||b.selections.length>100)throw Error('匯入關聯過多');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  const selections=b.selections.map((x:any)=>({songId:x.songId,variantId:x.variantId,title:x.title,artist:x.artist}));
  if(selections.some((x:any)=>!catalogUuid(x.variantId)||typeof x.songId!=='string'||x.songId.length>200||typeof x.title!=='string'||typeof x.artist!=='string'))throw Error('匯入關聯不正確');
  return await api('/rest/v1/rpc/papa_catalog_import_link_batch',{room_id:room.id,selections,actor_id:catalogActor(who)});
 }
 if(op==='catalogLinkSong'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(!catalogUuid(b.variantId)||b.expectedVariant!=null&&!catalogUuid(b.expectedVariant)||
   typeof b.songId!=='string'||!b.songId||b.songId.length>200||
   typeof b.expectedSource!=='string'||!/^[a-f0-9]{32}$/.test(b.expectedSource))throw Error('共同歌曲關聯已更新，請重新選擇');
  return await api('/rest/v1/rpc/papa_catalog_link_room_song',{room_id:room.id,song_id:b.songId,
   target_variant:b.variantId,expected_source:b.expectedSource,expected_variant:b.expectedVariant||null,
   actor_id:catalogActor(who),require_same_family:b.sameFamilyOnly===true});
 }
 if(op==='catalogIssueReport'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(!catalogUuid(b.familyId)||b.variantId!=null&&!catalogUuid(b.variantId))throw Error('請先選擇共同歌曲');
  return await api('/rest/v1/rpc/papa_catalog_report_issue',{room_id:room.id,family_id:b.familyId,
   variant_id:b.variantId||null,issue_type:b.issueType,description:String(b.description||'').slice(0,3000),
   suggestion:String(b.suggestion||'').slice(0,3000)},undefined,{role:who.role,account_id:who.accountId,space_id:room.spaceId||'space-001',actor_streamer_id:who.streamer_id||null});
 }
 if(op==='catalogIssues'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const r=await api('/rest/v1/rpc/papa_catalog_issue_page',{room_id:who?.role==='streamer_admin'?who.streamer_id:null,
   report_status:['all','pending','processing','fixed','declined'].includes(b.status)?b.status:'pending',
   page_limit:page.limit,page_offset:page.offset});
  return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore};
 }
 if(op==='catalogIssueStatus'){
  if(!isSuper(who)||!catalogUuid(b.issueId))throw Error('僅限 PA Party總裁');
  return await api('/rest/v1/rpc/papa_catalog_issue_set_status',{issue_id:b.issueId,next_status:b.status,actor_id:catalogActor(who)});
 }
 if(op==='catalogCandidateEdit'||op==='catalogLyricSources'||op==='catalogLyricAdopt'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(op==='catalogCandidateEdit'){
   if(!catalogUuid(b.candidateId)||!/^[a-f0-9]{32}$/.test(b.expectedSource||''))throw Error('候選資料已更新');
   return await api('/rest/v1/rpc/papa_catalog_candidate_edit',{candidate_id:b.candidateId,expected_source:b.expectedSource,metadata:b.metadata||{},actor_id:catalogActor(who)});
  }
  if(!catalogUuid(b.variantId))throw Error('共同版本不正確');
  if(op==='catalogLyricSources')return await api('/rest/v1/rpc/papa_catalog_lyric_sources',{chosen_variant:b.variantId,page_limit:Math.min(page.limit,3),page_offset:page.offset});
  if(typeof b.streamerSongId!=='string'||typeof b.sourceStreamer!=='string'||!Number.isFinite(Date.parse(b.expectedUpdated)))throw Error('歌詞來源已更新');
  return await api('/rest/v1/rpc/papa_catalog_adopt_lyric',{chosen_variant:b.variantId,room_id:b.sourceStreamer,song_id:b.streamerSongId,actor_id:catalogActor(who),skip:b.skip===true,expected_updated:b.expectedUpdated});
 }
 if(op==='catalogRooms'){
  if(!isManager(who))throw Error('請先登入主播管理');if(!catalogUuid(b.variantId))throw Error('共同版本不正確');
  const room=isSuper(who)&&!b.streamer?null:await catalogRoom(who,b.streamer||who.streamer_id||'papa',true);
  return await api('/rest/v1/rpc/papa_catalog_variant_rooms_v3_in_space',{chosen_variant:b.variantId,page_limit:page.limit,page_offset:page.offset,requested_space:room?room.spaceId||'space-001':null});
 }
 if(op==='catalogScan'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  const cursor=String(b.afterSongId||'');if(cursor.length>200)throw Error('掃描位置不正確');
  return await api('/rest/v1/rpc/papa_catalog_reconcile_songs',{after_song_id:cursor,page_limit:Math.max(1,Math.min(100,Math.floor(Number(b.limit)||50)))});
 }
 if(op==='songSearchRoom'){
  const room=await catalogRoom(who,b.streamer||'papa');
  const q=String(b.q||'').trim().replaceAll('國語','華語');if(q.length>100)throw Error('搜尋文字過長');
  const tags=Array.isArray(b.tags)?b.tags.filter((x:any)=>typeof x==='string'&&x.length<=50).slice(0,20):[];
  const language=b.language==null?null:String(b.language).replaceAll('國語','華語');if(language&&language.length>100)throw Error('語言名稱過長');
  const management=isManager(who),visibility=management?(b.visibility||'all'):'visible',status=management?(b.catalogStatus||'all'):'all';
  if(!['all','visible','hidden'].includes(visibility)||!['all','linked','unlinked','pending'].includes(status))throw Error('歌曲篩選不正確');
  return await api('/rest/v1/rpc/papa_song_search_room_v4',{room_id:room.id,requested_space:room.spaceId||'space-001',query_text:q,tags,page_limit:page.limit,page_offset:page.offset,language_name:language||null,visibility,catalog_status:status,sort_order:checkedListSort(b.sort),tag_match:b.tagMatch===undefined?'any':checkedTagMatch(b.tagMatch)});
 }
 if(op==='catalogLanguageFilter'||op==='catalogLanguageFilterSave'){
  if(op==='catalogLanguageFilterSave'&&!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who?.streamer_id||'papa');
  if(op==='catalogLanguageFilter')return await api('/rest/v1/rpc/papa_catalog_language_filter',{room_id:room.id});
  if(!['auto','custom'].includes(b.mode)||!Array.isArray(b.languageIds)||b.languageIds.length>100||b.languageIds.some((id:any)=>typeof id!=='string'||!/^[a-z0-9_-]{1,100}$/.test(id))||new Set(b.languageIds).size!==b.languageIds.length)throw Error('請選擇有效語言');
  return await api('/rest/v1/rpc/papa_catalog_language_filter_save',{room_id:room.id,mode:b.mode,language_ids:b.languageIds,actor_id:catalogActor(who)});
 }
 if(op==='catalogMergeSame'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');const ids=b.variantIds,versions=b.expectedVersions;
  if(!Array.isArray(ids)||ids.length<2||ids.length>50||ids.some((id:any)=>!catalogUuid(id))||new Set(ids).size!==ids.length||!ids.includes(b.targetVariant)||!versions||ids.some((id:any)=>typeof versions[id]!=='string'||!Number.isFinite(Date.parse(versions[id]))))throw Error('請選擇有效共同版本');
  return await api('/rest/v1/rpc/papa_catalog_merge_same_versions',{variant_ids:ids,target_variant:b.targetVariant,expected_versions:Object.fromEntries(ids.map((id:any)=>[id,versions[id]])),actor_id:catalogActor(who)});
 }
 if(op==='catalogGovernance'){

  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(!['update_variant','merge_family','split_variant'].includes(b.action))throw Error('共同曲庫管理操作不正確');
  const ids=b.variantIds,candidates=b.candidateIds||[],versions=b.expectedVersions,sources=b.expectedSources||{};
  if(!Array.isArray(ids)||!ids.length||ids.length>50||ids.some((id:any)=>!catalogUuid(id))||new Set(ids).size!==ids.length||b.action!=='merge_family'&&ids.length!==1)throw Error('請選擇有效共同版本（最多 50 個）');
  if(!versions||typeof versions!=='object'||Array.isArray(versions)||ids.some((id:any)=>typeof versions[id]!=='string'||versions[id].length>50||!Number.isFinite(Date.parse(versions[id]))))throw Error('共同版本已更新，請重新選取');
  if(!Array.isArray(candidates)||candidates.length>50||candidates.some((id:any)=>!catalogUuid(id))||new Set(candidates).size!==candidates.length||b.action==='split_variant'&&!candidates.length)throw Error('請選擇有效來源歌曲');
  if(!sources||typeof sources!=='object'||Array.isArray(sources)||candidates.some((id:any)=>typeof sources[id]!=='string'||!/^[a-f0-9]{32}$/.test(sources[id])))throw Error('來源歌曲已更新，請重新選取');
  if(b.action==='merge_family'&&!catalogUuid(b.targetFamilyId))throw Error('請選擇有效歌曲家族');
  const metadata=b.metadata||{},allowed=['title','artist','languageId','performerTypeId','versionLabel','active'];
  if(typeof metadata!=='object'||Array.isArray(metadata)||Object.keys(metadata).some(k=>!allowed.includes(k)))throw Error('共同歌曲欄位不正確');
  for(const [key,value] of Object.entries(metadata)){
   if(key==='active'){if(typeof value!=='boolean')throw Error('歌曲狀態不正確');}
   else if(key==='languageId'||key==='performerTypeId'){if(value!=null&&(typeof value!=='string'||!/^[a-z0-9_-]{1,100}$/.test(value)))throw Error('歌曲模板不正確');}
   else if(typeof value!=='string'||value.length>(key==='versionLabel'?120:300)||key==='title'&&!value.trim())throw Error('共同歌曲內容不正確');
  }
  if(b.action==='update_variant'&&b.details){
   const details=b.details;
   if(typeof details!=='object'||Array.isArray(details)||Object.entries(details).some(([key,value])=>
    !['versionKind','performerDetail','versionNote','suggestedTags'].includes(key)||typeof value!=='string'||value.length>(key==='versionNote'?500:key==='versionKind'?80:300)))throw Error('版本說明內容不正確');
   return await api('/rest/v1/rpc/papa_catalog_update_variant_synced',{chosen_variant:ids[0],metadata,
    details,expected_version:versions[ids[0]],actor_id:catalogActor(who)});
  }
  if(b.action==='update_variant')return await api('/rest/v1/rpc/papa_catalog_update_variant_synced',{chosen_variant:ids[0],metadata,details:null,expected_version:versions[ids[0]],actor_id:catalogActor(who)});
  return await api('/rest/v1/rpc/papa_catalog_governance',{action:b.action,variant_ids:ids,candidate_ids:candidates,target_family:b.action==='merge_family'?b.targetFamilyId:null,metadata,expected_versions:Object.fromEntries(ids.map((id:any)=>[id,versions[id]])),expected_sources:Object.fromEntries(candidates.map((id:any)=>[id,sources[id]])),actor_id:catalogActor(who)});
 }
 if(op==='catalogSuggestions'){
  if(!isSuper(who)||!catalogUuid(b.candidateId))throw Error('僅限 PA Party總裁查看候選');
  return await api('/rest/v1/rpc/papa_catalog_suggest_variants',{chosen_candidate:b.candidateId,page_limit:8});
 }
 if(op==='catalogVariantInfo'){
  if(!isSuper(who)||!catalogUuid(b.variantId))throw Error('僅限 PA Party總裁');
  return await api('/rest/v1/rpc/papa_catalog_variant_info',{chosen_variant:b.variantId});
 }
 if(op==='catalogSearch'){
  if(!isManager(who))throw Error('請先登入管理');
  const room=who?.role==='streamer_admin'||b.streamer?await catalogRoom(who,b.streamer||who.streamer_id,true):null;
  const q=String(b.q||'').trim();if(q.length>100)throw Error('搜尋文字過長');
  if(b.inactive&&!isSuper(who))throw Error('僅限 PA Party總裁');
  if(!['metadata','lyrics'].includes(b.searchMode||'metadata')||String(b.language||'').length>100||String(b.performerType||'').length>100)throw Error('共同曲庫篩選不正確');
  const r=await api('/rest/v1/rpc/'+(b.inactive?'papa_catalog_inactive_search':'papa_catalog_search_filtered_v2'),{query_text:q,page_limit:page.limit,page_offset:page.offset,room_id:room?.id||null,...(b.inactive?{}:{language_filter:b.language||null,performer_filter:b.performerType||null,search_mode:b.searchMode||'metadata',requested_space:room?.spaceId||who?.spaceId||'space-001',membership_filter:checkedMembership(b.membership),sort_order:checkedListSort(b.sort),version_filter:String(b.versionKind||'').slice(0,100),version_label_filter:checkedVersionLabel(b.versionLabel)})});
  return {items:(r.rows||[]).map((x:any)=>({...x,variantId:x.id})),total:r.total||0,hasMore:!!r.hasMore,filters:r.filters};
 }
 if(op==='catalogReviewList'){
  if(b.status==='families'){
   if(!isManager(who))throw Error('請先登入主播管理');
   const room=isSuper(who)&&!b.streamer?null:await catalogRoom(who,b.streamer||who.streamer_id||'papa',true);
   if([b.q,b.language,b.versionKind].some(v=>String(v||'').length>100))throw Error('共同曲庫篩選不正確');
   const r=await api('/rest/v1/rpc/papa_catalog_families_page_v4_in_space',{query_text:String(b.q||''),
    lyrics_filter:(isSuper(who)?['all','with','without','proposals']:['all','with','without']).includes(b.lyricsFilter)?b.lyricsFilter:'all',
    language_filter:String(b.language||''),version_filter:String(b.versionKind||''),viewer_room:room?.id||null,requested_space:room?room.spaceId||'space-001':null,
    page_limit:page.limit,page_offset:page.offset,membership_filter:checkedMembership(b.membership),sort_order:checkedListSort(b.sort),version_label_filter:checkedVersionLabel(b.versionLabel)});
   return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore,filters:r.filters};
  }
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(['singles','duplicates','families'].includes(b.status)){
   const r=await api('/rest/v1/rpc/'+(b.status==='duplicates'?'papa_catalog_review_page_matches':'papa_catalog_review_page'),{section:b.status,query_text:String(b.q||'').slice(0,100),language_name:String(b.language||'').slice(0,100),page_limit:page.limit,page_offset:page.offset,chosen_group:b.groupId||null});
   return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore,counts:r.counts};
  }
  const status=['pending','approved','rejected','removed','history'].includes(b.status)?b.status:'pending';
  if(status==='history'){const r=await api('/rest/v1/rpc/papa_event_page_v2',{room_id:'__global__',page_number:Math.floor(page.offset/50),include_global:true,module_filter:'shared_catalog',page_limit:page.limit,page_offset:page.offset});return {items:r.rows.map((x:any)=>({...x,actorId:x.actor_role,createdAt:x.created_at,title:x.after_data?.titles?.join('、')||x.after_data?.details?.title,details:x.after_data})),total:r.total||0,hasMore:r.hasMore};}
  const r=await api('/rest/v1/rpc/papa_catalog_review_feed',{status,query_text:String(b.q||'').trim().slice(0,100),page_limit:page.limit,page_offset:page.offset});
  return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore};
 }
 if(op==='catalogReview'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  const decisions=['confirm_same','different_versions','independent','approve_new','link_variant','create_variant','reject','remove','unlink'];
  if(!decisions.includes(b.decision))throw Error('此審核操作尚未開放');
  const ids=Array.isArray(b.candidateIds)?[...new Set(b.candidateIds)].filter(catalogUuid).slice(0,50):[];
  if(!ids.length||ids.length!==b.candidateIds?.length)throw Error('請選擇有效候選歌曲（最多 50 首）');
  const sources=b.expectedSources;
  if(!sources||typeof sources!=='object'||Array.isArray(sources)||ids.some((id:any)=>typeof sources[id]!=='string'||!/^[a-f0-9]{32}$/.test(sources[id])))throw Error('候選資料已更新，請重新選取後審核');
  const targetVariant=b.variantId==null?null:catalogUuid(b.variantId)?b.variantId:null;
  const targetFamily=b.familyId==null?null:catalogUuid(b.familyId)?b.familyId:null;
  if(b.variantId!=null&&!targetVariant||b.familyId!=null&&!targetFamily)throw Error('共同歌曲識別碼錯誤');
  if(b.lyricsSource!=null&&(!catalogUuid(b.lyricsSource)||!ids.includes(b.lyricsSource))||b.sharedBody!=null&&(typeof b.sharedBody!=='string'||b.sharedBody.length>100000))throw Error('歌詞來源不正確');
  if(b.pageReview===true){
   const updates=b.expectedUpdates;
   if(!['link_variant','independent','confirm_same','different_versions','create_variant'].includes(b.decision)||ids.some((id:any)=>typeof updates?.[id]!=='string'||!Number.isFinite(Date.parse(updates[id]))))throw Error('候選資料已更新，請重新預覽');
   return await api('/rest/v1/rpc/papa_catalog_review_page_submit',{decision:b.decision,candidate_ids:ids,expected_sources:sources,expected_updates:Object.fromEntries(ids.map((id:any)=>[id,updates[id]])),actor_id:catalogActor(who),target_variant:targetVariant,options:Object.fromEntries(Object.entries(b).filter(([k])=>['automatic','familyId','commonMetadata','variantMetadata','variantDetails','lyricsSource','sharedBody','variantLabel'].includes(k)))});
  }
  if(b.decision==='confirm_same'&&b.variantDetails){
   if(typeof b.variantDetails!=='object'||Array.isArray(b.variantDetails)||Object.entries(b.variantDetails).some(([key,value])=>
    !['versionKind','performerDetail','versionNote'].includes(key)||typeof value!=='string'||value.length>(key==='versionNote'?500:key==='versionKind'?80:300)))throw Error('版本資料不正確');
   return await api('/rest/v1/rpc/papa_catalog_review_same_full',{candidate_ids:ids,
    expected_sources:Object.fromEntries(ids.map((id:any)=>[id,sources[id]])),actor_id:catalogActor(who),
    common_metadata:b.commonMetadata||{},variant_details:b.variantDetails,lyrics_source:b.lyricsSource||null,shared_body:b.sharedBody??null});
  }
  if(b.decision==='different_versions'&&b.variantMetadata){
   if(!b.variantMetadata||typeof b.variantMetadata!=='object'||Array.isArray(b.variantMetadata)||
    Object.keys(b.variantMetadata).some(id=>!ids.includes(id)))throw Error('版本資料不正確');
   return await api('/rest/v1/rpc/papa_catalog_review_versions',{candidate_ids:ids,
    expected_sources:Object.fromEntries(ids.map((id:any)=>[id,sources[id]])),actor_id:catalogActor(who),
    common_metadata:b.commonMetadata||{},variant_metadata:b.variantMetadata,target_family:targetFamily});
  }
  if(!['reject','remove','unlink'].includes(b.decision))return await api('/rest/v1/rpc/papa_catalog_review_selected',{decision:b.decision,candidate_ids:ids,expected_sources:Object.fromEntries(ids.map((id:any)=>[id,sources[id]])),actor_id:catalogActor(who),target_family:targetFamily,target_variant:targetVariant,common_metadata:{...(b.commonMetadata||{}),...(b.variantLabel?{versionLabel:String(b.variantLabel).slice(0,100)}:{})},lyrics_source:b.lyricsSource||null,shared_body:b.sharedBody??null,version_labels:b.versionLabels||{}});
  return await api('/rest/v1/rpc/papa_catalog_review_v2',{decision:b.decision,candidate_ids:ids,target_variant:targetVariant,target_family:targetFamily,version_label:String(b.variantLabel||'').slice(0,100),actor_id:catalogActor(who),expected_sources:Object.fromEntries(ids.map((id:any)=>[id,sources[id]])),common_metadata:b.commonMetadata||{}});
 }
 if(op==='catalogTemplates'){
  if(!isManager(who))throw Error('請先登入管理');
  const [languages,performerTypes]=await Promise.all([
   api('/rest/v1/papa_catalog_languages?select=id,name,sort_order,active&order=sort_order.asc,id.asc&limit=100'),
   api('/rest/v1/papa_catalog_performer_types?select=id,name,sort_order,active&order=sort_order.asc,id.asc&limit=100')
  ]);
  return {languages:languages.filter((x:any)=>!x.name.startsWith('已合併至華語')),performerTypes};
 }
 if(op==='catalogTemplateChange'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  const actions:any={create:'create',update:'update',rename:'update',reorder:'update',enable:'activate',disable:'deactivate'};
  if(!['language','performerType'].includes(b.kind)||!actions[b.action])throw Error('模板操作不正確');
  const id=b.action==='create'?'custom_'+crypto.randomUUID().replaceAll('-',''):String(b.id||'');
  if(!/^[a-z0-9_-]{1,100}$/.test(id)||b.name!=null&&(typeof b.name!=='string'||b.name.length>100)||b.sortOrder!=null&&!Number.isInteger(b.sortOrder))throw Error('模板內容不正確');
  return await api('/rest/v1/rpc/papa_catalog_template_change',{kind:b.kind==='performerType'?'performer_type':'language',action:actions[b.action],template_id:id,template_name:b.name==='國語'?'華語':b.name||null,sort_order:b.sortOrder??null,active:b.active??null,actor_id:catalogActor(who)});
 }
 if(op==='catalogLyrics'){
  if(!isManager(who))throw Error('歌詞僅供主播與總裁查看');
  if(b.includeHistory&&!isSuper(who))throw Error('僅限 PA Party總裁查看共同歌詞歷史');
  const room=who?.role==='streamer_admin'?await catalogRoom(who,b.streamer||who.streamer_id,true):b.streamer?await catalogRoom(who,b.streamer,true):null;
  if(who?.role==='streamer_admin'&&!b.streamerSongId)throw Error('請先選擇自己的歌曲');
  // The RPC resolves a room song against its current source hash. Do not trust
  // a raw link (or caller-supplied variant) after a local metadata edit.
  const roomSong=room&&typeof b.streamerSongId==='string'&&b.streamerSongId.length>0&&b.streamerSongId.length<=200;
  const variantId=roomSong?null:b.variantId;
  if(variantId&&!catalogUuid(variantId)||!variantId&&!roomSong)throw Error('共同版本識別碼錯誤');
  const r=await api('/rest/v1/rpc/papa_catalog_get_lyrics',{variant_id:variantId||null,room_id:room?.id||null,song_id:b.streamerSongId||null});
  const resolvedVariant=r.variantId||null;
  if(b.sharedOnly){if(!roomSong||!resolvedVariant)throw Error('這首尚未連結共同歌詞');return {...await api('/rest/v1/rpc/papa_catalog_get_lyrics',{variant_id:resolvedVariant,room_id:null,song_id:null}),linked:true,variantId:resolvedVariant};}
  if(b.includeHistory){if(!resolvedVariant)throw Error('這首尚未連結共同歌詞');const history=await api('/rest/v1/rpc/papa_catalog_lyric_history',{variant_id:resolvedVariant,page_limit:page.limit,page_offset:page.offset});return {...r,linked:true,variantId:resolvedVariant,history:history.rows||[],historyTotal:history.total||0,historyHasMore:!!history.hasMore};}
  return {...r,linked:!!resolvedVariant,variantId:resolvedVariant};
 }
 if(op==='catalogLyricSave'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(!catalogUuid(b.variantId)||typeof b.body!=='string'||b.body.length>100000)throw Error('歌詞內容不正確');
  return await api('/rest/v1/rpc/papa_catalog_save_lyric',{variant_id:b.variantId,body:b.body,actor_id:catalogActor(who),active:b.active!==false});
 }
 if(op==='catalogLyricChoice'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(!['shared','copy','own'].includes(b.mode)||typeof b.streamerSongId!=='string'||!b.streamerSongId)throw Error('歌詞模式或歌曲錯誤');
  if(typeof b.body!=='string'&&b.body!=null||String(b.body||'').length>100000||String(b.privateNote||'').length>5000)throw Error('歌詞或註記過長');
  return await api('/rest/v1/rpc/papa_catalog_lyric_choice',{room_id:room.id,song_id:b.streamerSongId,mode:b.mode,body:b.body??null,private_note:b.privateNote??null,actor_id:catalogActor(who)});
 }
 if(op==='catalogBatchAdd'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  const ids=Array.isArray(b.variantIds)?[...new Set(b.variantIds)].filter(catalogUuid).slice(0,50):[];
  if(!ids.length||ids.length!==b.variantIds?.length||!['shared','copy','own'].includes(b.lyricsMode))throw Error('請選擇有效歌曲與歌詞模式（最多 50 首）');
  return await api('/rest/v1/rpc/papa_catalog_batch_add',{room_id:room.id,variant_ids:ids,lyrics_mode:b.lyricsMode,actor_id:catalogActor(who)});
 }
 throw Error('未知共同曲庫操作');
}

function checkedMembership(value:any){if(value===undefined)return 'all';if(!['all','added','missing'].includes(value))throw Error('歌本篩選不正確');return value;}
function checkedVersionLabel(value:any){if(value===undefined)return '';if(typeof value!=='string'||value.length>120)throw Error('版本名稱不正確');return value;}
function checkedTagMatch(value:any){if(!['any','all'].includes(value))throw Error('標籤篩選不正確');return value;}

// 12.04-ANN.1 公告（主播→自己玩家、總裁→所有主播）。Plain JS so it can be
// spliced into a release bundle as is; it uses index.ts's api, scopeState,
// isSuper, requireRoom, schedulePush and loadCommunicationState.
const ANN_OPS=['annFeed','annRead','annManage','annCreate','annRemove','annReaders','annRemind'];
const ANN_FIELDS='id,scope,streamer_id,author_name,title,body,audience,targets,pinned,require_ack,push,created_at,expires_at,removed_at';
const annEnc=v=>encodeURIComponent(v);
const annNowIso=()=>new Date().toISOString();
const annTaipeiDayStart=()=>new Date(Date.parse(new Date(Date.now()+8*3600e3).toISOString().slice(0,10)+'T00:00:00+08:00')).toISOString();
const annActive=r=>!r.removed_at&&(!r.expires_at||Date.parse(r.expires_at)>Date.now());
const annUuid=v=>{if(typeof v!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v))throw Error('找不到公告');return v;};
function annText(v,max,label){const t=typeof v==='string'?v.trim():'';if(!t||[...t].length>max)throw Error(label+'請填 1～'+max+' 字');return t;}
function annActor(who,room){
 if(who?.role==='player'&&who.playerId)return {kind:'player',key:'player:'+who.playerId,id:who.playerId,super:false};
 if(who?.role==='streamer_admin'&&who.streamer_id){requireRoom(who,room.id);return {kind:'manager',key:'streamer:'+room.id,id:room.id,super:false};}
 if(isSuper(who))return {kind:'manager',key:'streamer:'+room.id,id:room.id,super:true};
 throw Error('請先登入');
}
// A reader sees room announcements of the current room (players) or platform
// announcements addressed to the current room (streamer managers).
function annVisibleTo(a,r,roomId){
 if(!annActive(r))return false;
 if(a.kind==='player')return r.scope==='room'&&r.streamer_id===roomId&&(r.audience==='all'||r.targets.includes(a.id));
 return !a.super&&r.scope==='platform'&&(r.audience==='all'||r.targets.includes(roomId));
}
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
 if(!room.active&&!a.super)throw Error('此主播暫未開放');
 const platform=b.platform===true;
 if(platform&&!a.super)throw Error('只有 PA Party總裁可以發平台公告');
 if(b.op==='annFeed'){
  if(a.super)return {rows:[]};
  const target=a.kind==='player'?'scope=eq.room&streamer_id=eq.'+annEnc(room.id):'scope=eq.platform&streamer_id=eq.__global__';
  const list=(await api('/rest/v1/papa_announcements?'+target+'&removed_at=is.null&or=(expires_at.is.null,expires_at.gt.'+annEnc(annNowIso())+')&order=created_at.desc&limit=30&select='+ANN_FIELDS)).filter(r=>annVisibleTo(a,r,room.id)).slice(0,10);
  const reads=list.length?await api('/rest/v1/papa_announcement_reads?reader=eq.'+annEnc(a.key)+'&announcement_id=in.('+list.map(r=>r.id).join(',')+')&select=announcement_id,read_at,acked_at'):[];
  const byId=new Map(reads.map(r=>[r.announcement_id,r]));
  return {rows:list.map(r=>({id:r.id,scope:r.scope,author:r.author_name,title:r.title,body:r.body,pinned:r.pinned,requireAck:r.require_ack,created_at:r.created_at,expires_at:r.expires_at,read_at:byId.get(r.id)?.read_at||null,acked_at:byId.get(r.id)?.acked_at||null}))};
 }
 if(b.op==='annRead'){
  const r=await annGet(b.id);if(!annVisibleTo(a,r,room.id))throw Error('找不到公告');
  return await api('/rest/v1/rpc/papa_announcement_mark',{ann:r.id,who:a.key,ack:b.ack===true&&r.require_ack});
 }
 if(a.kind!=='manager')throw Error('只有主播可以管理公告');
 if(b.op==='annManage'){
  const where=platform?'streamer_id=eq.__global__':'streamer_id=eq.'+annEnc(room.id);
  const list=await api('/rest/v1/papa_announcements?'+where+'&order=created_at.desc&limit=30&select='+ANN_FIELDS);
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
  const target=typeof b.target==='string'&&b.target.startsWith('streamer:')?b.target.slice(9):'';
  const x=(await loadCommunicationState(null)).streamers.find(y=>y.id===target&&y.active);
  if(!x||!(r.audience==='all'||r.targets.includes(x.id)))throw Error('找不到主播');
  await annNotify([{streamer_id:x.id,streamer_name:x.display_name,recipient:'__admin__',type:'announcement',level:1,entity_id:'ann:'+r.id,body:'📌 再提醒一次：'+r.title}]);
  return {ok:true};
 }
 throw Error('未知公告操作');
}

// 12.04-CAST.1 群發私訊。Plain JS (spliced into the release bundle). Uses
// index.ts's api, scopeState, isSuper, requireRoom, loadCommunicationState.
const CAST_OPS=['visitPing','catFound','dmRooms','bcThread','bcManage','bcCreate','bcCancel','bcPending','bcDecide'];
const CAST_FIELDS='id,streamer_id,streamer_name,audience,recipients,body,link,status,send_at,created_at,sent_at,decided_note,show_tag';
const castEnc=v=>encodeURIComponent(v);
const castPlayerId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const castDayStart=()=>new Date(Date.parse(new Date(Date.now()+8*3600e3).toISOString().slice(0,10)+'T00:00:00+08:00')).toISOString();
function castUuid(v){if(typeof v!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v))throw Error('找不到群發');return v;}
function castLink(v){if(v==null||v==='')return '';const t=String(v).trim();let u;try{u=new URL(t);}catch{throw Error('連結格式不正確');}if(u.protocol!=='https:'||t.length>300)throw Error('連結請用 https:// 開頭，300 字以內');return u.href;}
async function castGet(id){const [r]=await api('/rest/v1/papa_broadcasts?id=eq.'+castUuid(id)+'&select='+CAST_FIELDS);if(!r)throw Error('找不到群發');return r;}
async function castNotify(rows){if(rows.length)await api('/rest/v1/papa_notifications',rows);}
async function broadcastOperation(b,who,s){
 const room=scopeState(s,b.streamer||'papa').currentStreamer;
 if(who?.spaceId&&who.spaceId!==(room.spaceId||'space-001'))throw Error('找不到群發');
 const player=who?.role==='player'&&who.playerId?who.playerId:null;
 const superUser=isSuper(who);
 const manager=!player&&(superUser||who?.role==='streamer_admin');
 if(manager&&!superUser)requireRoom(who,room.id);
 if(!player&&!manager)throw Error('請先登入');
 if(!room.active&&!superUser)throw Error('此主播暫未開放');
 // 12.05-STREAK.1 連續來聽天數、小貓隱藏勳章：只給登入玩家，用登入身分，不收前端傳來的玩家 ID。
 if(b.op==='visitPing'||b.op==='catFound'){
  if(!player)return {skipped:true};
  return await api('/rest/v1/rpc/'+(b.op==='visitPing'?'papa_visit_touch':'papa_cat_found'),{p_space:who.spaceId||room.spaceId||'space-001',p_player:player});
 }
 // 12.04-DM.1 玩家的跨主播私訊列表（唯讀，不動已讀）
 if(b.op==='dmRooms'){
  if(!player)throw Error('請先登入玩家');
  const rooms=(await loadCommunicationState(who.spaceId||'space-001')).streamers.filter(r=>r.active);
  const rows=rooms.length?await api('/rest/v1/rpc/papa_chat_player_rooms',{p_player:player,p_rooms:rooms.map(r=>r.id)}):[];
  const byId=new Map(rooms.map(r=>[r.id,r]));
  return {rows:rows.filter(r=>byId.has(r.streamer_id)).map(r=>({id:r.streamer_id,slug:byId.get(r.streamer_id).slug,name:byId.get(r.streamer_id).display_name,body:r.last_body,side:r.last_side,at:r.last_at,unread:Number(r.unread)||0})).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))};
 }
 if(b.op==='bcThread'){
  const pid=player||b.playerId;if(!castPlayerId(pid))throw Error('找不到玩家');
  const rows=await api('/rest/v1/papa_broadcasts?streamer_id=eq.'+castEnc(room.id)+'&status=eq.sent&recipients=cs.'+castEnc('{'+pid+'}')+'&order=sent_at.desc&limit=10&select=id,body,link,sent_at,show_tag');
  return {rows};
 }
 if(!manager)throw Error('只有主播可以群發');
 if(b.op==='bcManage'){
  const rows=await api('/rest/v1/papa_broadcasts?streamer_id=eq.'+castEnc(room.id)+'&order=created_at.desc&limit=20&select='+CAST_FIELDS);
  const start=Date.parse(castDayStart());
  const today=rows.filter(r=>Date.parse(r.created_at)>=start&&!['rejected','cancelled'].includes(r.status)).length;
  const subs=await api('/rest/v1/papa_push_subscriptions?streamer_id=eq.'+castEnc(room.id)+'&select=recipient');
  return {rows:rows.map(r=>({...r,count:r.recipients.length,recipients:undefined})),today,dailyLimit:2,push:[...new Set(subs.map(x=>x.recipient).filter(x=>typeof x==='string'&&!x.startsWith('__')))],super:superUser};
 }
 if(b.op==='bcCreate'){
  const body=typeof b.body==='string'?b.body.trim():'';if(!body||[...body].length>300)throw Error('內容請填 1～300 字');
  const link=castLink(b.link);
  const audience=['requested','custom','all'].includes(b.audience)?b.audience:'custom';
  if(!Array.isArray(b.recipients)||!b.recipients.length)throw Error('請至少選 1 位玩家');
  const recipients=[...new Set(b.recipients)];if(recipients.length>1000||recipients.some(x=>!castPlayerId(x)))throw Error('收件名單不正確');
  let sendAt=Date.now();
  if(b.sendAt){const t=Date.parse(b.sendAt);if(!Number.isFinite(t)||t<Date.now()-60e3||t>Date.now()+30*86400e3)throw Error('定時請選 30 天內的未來時間');sendAt=Math.max(t,Date.now());}
  const done=await api('/rest/v1/papa_broadcasts?streamer_id=eq.'+castEnc(room.id)+'&status=not.in.(rejected,cancelled)&created_at=gte.'+castEnc(castDayStart())+'&select=id');
  if(done.length>=2)throw Error('今天的群發已達 2 次上限，明天再發吧');
  const review=audience==='all'&&!superUser;
  let row=await api('/rest/v1/rpc/papa_broadcast_create',{p_streamer:room.id,p_space:room.spaceId||'space-001',p_name:room.display_name,p_author:superUser?'super':'streamer:'+room.id,p_audience:audience,p_recipients:recipients,p_body:body,p_link:link,p_status:review?'review':'scheduled',p_send_at:new Date(sendAt).toISOString()});
  if(Array.isArray(row))row=row[0];
  if(b.showTag===false)await api('/rest/v1/papa_broadcasts?id=eq.'+row.id,{show_tag:false},'PATCH');
  if(review)await castNotify([{streamer_id:room.id,streamer_name:room.display_name,recipient:'__super__',type:'system',level:2,entity_id:'bc:'+row.id,body:'📢 '+room.display_name+'申請群發給全體玩家（'+recipients.length+' 位），請到訊息泡泡審核'}]);
  else if(sendAt<=Date.now()+5e3)await api('/rest/v1/rpc/papa_broadcast_release',{});
  return {id:row.id,status:review?'review':sendAt<=Date.now()+5e3?'sent':'scheduled'};
 }
 if(b.op==='bcPending'){
  if(!superUser)throw Error('只有 PA Party總裁可以審核');
  const rows=await api('/rest/v1/papa_broadcasts?status=eq.review&order=created_at.asc&limit=20&select='+CAST_FIELDS);
  return {rows:rows.map(r=>({...r,count:r.recipients.length,recipients:undefined}))};
 }
 const r=await castGet(b.id);
 if(b.op==='bcCancel'){
  if(r.streamer_id!==room.id&&!superUser)throw Error('找不到群發');
  if(!['review','scheduled'].includes(r.status))throw Error('已送出的群發不能取消');
  await api('/rest/v1/papa_broadcasts?id=eq.'+r.id+'&status=in.(review,scheduled)',{status:'cancelled',decided_at:new Date().toISOString()},'PATCH');
  return {ok:true};
 }
 if(b.op==='bcDecide'){
  if(!superUser)throw Error('只有 PA Party總裁可以審核');
  if(r.status!=='review')throw Error('這則群發已經處理過了');
  const approve=b.approve===true,note=typeof b.note==='string'?b.note.trim().slice(0,200):'';
  await api('/rest/v1/papa_broadcasts?id=eq.'+r.id+'&status=eq.review',{status:approve?'scheduled':'rejected',decided_at:new Date().toISOString(),decided_note:note||null},'PATCH');
  await castNotify([{streamer_id:r.streamer_id,streamer_name:r.streamer_name,recipient:'__admin__',type:'system',level:2,entity_id:'bc:'+r.id,body:approve?'📢 你的群發已通過審核，'+(Date.parse(r.send_at)<=Date.now()?'已送出':'會準時送出'):'📢 你的群發被退回'+(note?'：'+note:'')}]);
  if(approve&&Date.parse(r.send_at)<=Date.now())await api('/rest/v1/rpc/papa_broadcast_release',{});
  return {ok:true};
 }
 throw Error('未知群發操作');
}

// No browser access to tables or VAPID secrets. All recipient keys come from actor().
import webpush from 'npm:web-push@3.6.7';

async function noticeKeys(){
 let rows=await api('/rest/v1/papa_notice_config?id=eq.vapid');
 if(!rows.length){const key=webpush.generateVAPIDKeys();const r=await fetch(SB_URL+'/rest/v1/papa_notice_config',{method:'POST',headers:{...headers,Prefer:'resolution=ignore-duplicates'},body:JSON.stringify({id:'vapid',value:key})});if(!r.ok)throw Error('推播設定暫時無法建立');rows=await api('/rest/v1/papa_notice_config?id=eq.vapid');}
 return rows[0].value;
}
async function notificationOperation(b:any,who:any,s:any){
 if(!who)throw Error('請先登入');
 const source=scopeState(s,b.streamer||'papa').currentStreamer,sourceRoom=source.id,{room,recipient}=noticeIdentity(who,sourceRoom);
 if(!recipient)throw Error('請先登入');
 if(['messageCenter','messageCenterCounts','messageCenterRead','messageCenterPreferences'].includes(b.op))return messageCenterOperation(b,who,source);
 if(b.op==='noticeTarget')return noticeTarget(b,who,source);
 const filter='streamer_id=eq.'+encodeURIComponent(room)+'&recipient=eq.'+encodeURIComponent(recipient),noticeFilter=(room==='__global__'?'':('streamer_id=eq.'+encodeURIComponent(room)+'&'))+'recipient=eq.'+encodeURIComponent(recipient);
 if(b.op==='noticeDelta'){
  if(typeof b.afterTime!=='string'||!Number.isFinite(Date.parse(b.afterTime))||typeof b.afterId!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(b.afterId))throw Error('通知同步游標不正確');
  return await api('/rest/v1/rpc/papa_notice_delta',{room,owner_id:recipient,after_time:b.afterTime,after_id:b.afterId});
 }
 if(b.op==='notifications'){
  const inbox=await api('/rest/v1/rpc/papa_notice_inbox',{room,owner_id:recipient,page_number:Math.max(0,Math.min(100000,Math.floor(Number(b.page)||0)))});
  inbox.deltaSupported=true;
  if(isManager(who))return {...inbox,playerSoundVersion:null};
  const playerSoundVersion=await api('/rest/v1/rpc/papa_notice_sound_version',{});
  if(b.soundVersion===playerSoundVersion)return {...inbox,playerSoundVersion};
  const [audio]=await api('/rest/v1/papa_notice_config?id=eq.player_sound&select=value&limit=1');
  return {...inbox,playerSoundVersion,playerSound:audio?.value?.data||null};
 }
 if(b.op==='noticeSound'){if(!isSuper(who))throw Error('只有PA Party總裁可設定玩家音效');if(b.data!==null&&!validNoticeAudio(b.data))throw Error('請選擇 256 KB 以下的支援音效');const r=await fetch(SB_URL+'/rest/v1/papa_notice_config?on_conflict=id',{method:'POST',headers:{...headers,Prefer:'resolution=merge-duplicates'},body:JSON.stringify({id:'player_sound',value:{data:b.data}})});if(!r.ok)throw Error('音效儲存失敗');return {ok:true};}
 if(b.op==='noticeRead'){
  const ids=Array.isArray(b.ids)?b.ids.filter((id:any)=>/^[a-f0-9-]{36}$/.test(String(id))).slice(0,50):[];
  if(ids.length)await api('/rest/v1/papa_notifications?'+noticeFilter+'&id=in.('+ids.join(',')+')',{read_at:new Date().toISOString()},'PATCH');
  return {ok:true};
 }
 if(b.op==='noticePreferences'){
  const preferences=cleanNoticePrefs(b.preferences);
  await api('/rest/v1/rpc/papa_notice_inbox',{room,owner_id:recipient,page_number:0});
  await api('/rest/v1/papa_notice_preferences?'+filter,{preferences},'PATCH');
  return {preferences};
 }
 if(b.op==='noticeTest'){
  const [recent]=await api('/rest/v1/papa_notifications?'+noticeFilter+'&entity_id=eq.notification-test&created_at=gt.'+encodeURIComponent(new Date(Date.now()-30000).toISOString())+'&limit=1');
  if(recent)throw Error('測試通知已送出，請稍候 30 秒再試');
  const source=scopeState(s,b.streamer||'papa').currentStreamer.display_name||'主播';
  await api('/rest/v1/papa_notifications',{streamer_id:sourceRoom,streamer_name:source,recipient,type:'system',level:2,entity_id:'notification-test',body:source+'｜通知測試成功 ♡'});
  schedulePush(sourceRoom,[recipient]);return {ok:true};
 }
 if(b.op==='pushDiagnostic'){const d=b.diagnostic&&typeof b.diagnostic==='object'&&!Array.isArray(b.diagnostic)?b.diagnostic:{};const pick=(v:any,m=40)=>typeof v==='string'?v.slice(0,m).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g,''):typeof v==='boolean'||Number.isFinite(v)?v:null;console.log('PUSH_DIAG '+JSON.stringify({room,recipient,device:who.deviceSessionId||null,permission:pick(d.permission),supported:pick(d.supported),standalone:pick(d.standalone),ios:pick(d.ios),inApp:pick(d.inApp),subscription:pick(d.subscription),endpointHost:pick(d.endpointHost),bound:pick(d.bound),pushEnabled:pick(d.pushEnabled),worker:pick(d.worker),error:pick(d.error,80),app:pick(d.app)}));return {ok:true};}
 if(b.op==='pushKey')return {publicKey:(await noticeKeys()).publicKey};
 if(b.op==='pushSubscribe'){
  if(b.expectedDeviceSessionId&&b.expectedDeviceSessionId!==who.deviceSessionId)throw Error('登入身分已變更，請重新啟用推播');
  if(!validPushSubscription(b.subscription))throw Error('推播訂閱格式不正確或此瀏覽器尚不支援');
  const endpoint=b.subscription.endpoint;
  if(!/^(player|admin|streamer|device):/.test(b.token)){
   const claims=JSON.parse(atob(b.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
   const expires=new Date(Math.min(Number(claims.exp)*1000,Date.now()+43200000));
   if(!Number.isFinite(expires.getTime()))throw Error('請重新登入管理');
   await fetch(SB_URL+'/rest/v1/papa_v2_sessions?on_conflict=token_hash',{method:'POST',headers:{...headers,Prefer:'resolution=merge-duplicates'},body:JSON.stringify({token_hash:await hash(b.token),player_id:'__admin__',login_id:'',expires_at:expires.toISOString()})});
  }
  const r=await fetch(SB_URL+'/rest/v1/papa_push_subscriptions?on_conflict=streamer_id,endpoint,recipient',{method:'POST',headers:{...headers,Prefer:'resolution=merge-duplicates'},body:JSON.stringify({streamer_id:room,recipient,endpoint,subscription:{endpoint,keys:b.subscription.keys},session_hash:await hash(b.token),device_session_id:who.deviceSessionId||null})});
  if(!r.ok)throw Error('推播訂閱儲存失敗');return {ok:true};
 }
 if(b.op==='pushUnsubscribe'){
  if(typeof b.endpoint==='string')await api('/rest/v1/papa_push_subscriptions?'+filter+'&endpoint=eq.'+encodeURIComponent(b.endpoint),undefined,'DELETE');return {ok:true};
 }
 throw Error('未知通知操作');
}
async function deliverPush(){
 const jobs=await api('/rest/v1/rpc/papa_claim_push',{});if(!jobs.length)return;
 const keys=await noticeKeys();
 const streamers=await api('/rest/v1/rpc/papa_streamer_directory',{});
 const slugByRoom=new Map((Array.isArray(streamers)?streamers:[]).map((room:any)=>[room.id,room.slug]));
 await Promise.allSettled(jobs.map(async(job:any)=>{
  const jobFilter='id=eq.'+job.id+'&lease=eq.'+job.lease;
  try{
   const [n]=await api('/rest/v1/papa_notifications?id=eq.'+job.notice_id),[sub]=await api('/rest/v1/papa_push_subscriptions?id=eq.'+job.subscription_id);
   if(!n||!sub){await api('/rest/v1/papa_push_jobs?'+jobFilter,{status:'skipped',last_error:'missing_notice_or_subscription'},'PATCH');return;}
   const pushWindow=noticePushWindow(n);if(!pushWindow.ttl){await api('/rest/v1/papa_push_jobs?'+jobFilter,{status:'skipped',last_error:'push_expired_inbox_retained'},'PATCH');return;}
   if(['accepted','ready'].includes(n.type)&&n.entity_id){const [queue]=await api('/rest/v1/papa_v2_entities?kind=eq.queue&id=eq.'+encodeURIComponent(n.entity_id)+'&select=space_id,data&limit=1');if(!queueNoticeCurrent(n,queue)){await api('/rest/v1/papa_push_jobs?'+jobFilter,{status:'skipped',last_error:'queue_state_superseded'},'PATCH');return;}}
   const preferenceRoom=n.recipient==='__super__'?'__global__':n.streamer_id;const [prefs]=await api('/rest/v1/papa_notice_preferences?streamer_id=eq.'+encodeURIComponent(preferenceRoom)+'&recipient=eq.'+encodeURIComponent(n.recipient));
   const sess=sub.device_session_id?null:await api('/rest/v1/rpc/papa_verified_session_actor',{session_hash:sub.session_hash,requested_room:null});
   const sessionAllowed=sub.device_session_id?await api('/rest/v1/rpc/papa_device_push_recipient',{chosen_device:sub.device_session_id,chosen_room:n.streamer_id,chosen_recipient:sub.recipient}):sess&&(sub.recipient==='__super__'?sess.role==='super_admin':sub.recipient==='__admin__'?sess.role==='streamer_admin'&&sess.streamerId===n.streamer_id:sess.role==='player'&&sess.playerId===sub.recipient);const skipReason=!sessionAllowed?'authorization_invalid':n.recipient!==sub.recipient||sub.streamer_id!==preferenceRoom&&n.recipient.startsWith('__')?'recipient_scope_mismatch':n.read_at?'already_read':!noticeChannels(!n.recipient.startsWith('__')&&typeof prefs?.preferences?.pushEnabled!=='boolean'?{...(prefs?.preferences||{}),pushEnabled:true}:prefs?.preferences,n.type).push?'push_disabled':null;if(skipReason){await api('/rest/v1/papa_push_jobs?'+jobFilter,{status:'skipped',last_error:skipReason},'PATCH');return;}
   const slug=slugByRoom.get(n.streamer_id);if(!slug){await api('/rest/v1/papa_push_jobs?'+jobFilter,{status:'skipped',last_error:'room_route_unavailable'},'PATCH');return;}
   const link=canonicalNoticeLink(n,slug);
   const payload=JSON.stringify({id:n.id,title:'PA • PARTY · '+n.streamer_name,
    body:n.body,url:webNoticePath(link),link,recipient:n.recipient,deliveryId:String(job.id),expiresAt:pushWindow.expiresAt});
   const details=webpush.generateRequestDetails(sub.subscription,payload,{vapidDetails:{subject:'https://lacylovebap-cell.github.io/papa-party/',publicKey:keys.publicKey,privateKey:keys.privateKey},TTL:pushWindow.ttl,urgency:'high'});
   const response=await fetch(details.endpoint,{method:'POST',headers:details.headers,body:details.body,redirect:'error',signal:AbortSignal.timeout(12000)});
   if(response.status===404||response.status===410){await api('/rest/v1/papa_push_jobs?'+jobFilter,{status:'failed',last_error:'subscription_expired_'+response.status},'PATCH');return;}
   if(!response.ok)throw Error('HTTP '+response.status);
   await api('/rest/v1/papa_push_jobs?'+jobFilter,{status:'sent',last_error:null},'PATCH');
  }catch(e){
   const failed=job.attempts>=5;
   await api('/rest/v1/papa_push_jobs?'+jobFilter,{status:failed?'failed':'pending',available_at:new Date(Date.now()+Math.min(3600,30*2**job.attempts)*1000).toISOString(),last_error:'推播服務暫時無法送達'},'PATCH');
   if(failed){const [n]=await api('/rest/v1/papa_notifications?id=eq.'+job.notice_id);if(n&&n.type!=='delivery')await api('/rest/v1/papa_notifications',{streamer_id:n.streamer_id,streamer_name:n.streamer_name,recipient:'__admin__',type:'delivery',level:1,body:n.streamer_name+'｜有一則推播重試後仍無法送達；通知中心紀錄保留',entity_id:n.id});}
  }
 }));
}
async function signalNotices(room:string,recipients:string[]){
 const prefs=await api('/rest/v1/papa_notice_preferences?or=(streamer_id.eq.'+encodeURIComponent(room)+',streamer_id.eq.__global__)&select=recipient,topic');if(recipients.includes('__admin__'))recipients=[...recipients,'__super__'];
 const messages=prefs.filter((p:any)=>recipients.includes(p.recipient)).map((p:any)=>({topic:'papa-notice:'+p.topic,event:'changed',payload:{},private:false}));
 if(messages.length)await fetch(SB_URL+'/realtime/v1/api/broadcast',{method:'POST',headers,body:JSON.stringify({messages})});
}
function schedulePush(room?:string,recipients:string[]=[]){EdgeRuntime.waitUntil(Promise.allSettled([room?signalNotices(room,recipients):Promise.resolve(),deliverPush()]));}

// Authentication is checked here for every operation; no browser service key.
const SB_URL=Deno.env.get('SUPABASE_URL')!,KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,ADMIN=Deno.env.get('PAPA_ADMIN_USER_ID');
const headers={apikey:KEY,Authorization:`Bearer ${KEY}`,'Content-Type':'application/json'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,authorization,apikey','Access-Control-Allow-Methods':'POST, OPTIONS'};
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const revisionConflictMessage='資料剛更新了，請重新整理後再試一次';
const revisionConflictCommits=new Set(['papa_management_business_commit','papa_management_guarded_rpc','papa_v2_commit','papa_release_b_commit','papa_room_operational_commit','papa_room_operational_commit_receipted','papa_room_admin_commit','papa_room_admin_commit_with_player_bindings','papa_streamer_registry_commit','papa_manage_player_extra_quota','papa_player_archive','papa_players_archive']);
function revisionConflictError(){return Object.assign(Error(revisionConflictMessage),{code:'VERSION_CONFLICT',notCommitted:true});}
// Only a known atomic write RPC's actual SQL rejection proves that write was
// rolled back. A failed fetch/5xx or a later projection cannot provide proof.
function rejectedRevisionConflict(path:string,status:number,detail:any){
 const rpc=/^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(path)?.[1];
 return status>=400&&status<500&&revisionConflictCommits.has(rpc||'')&&detail?.message==='VERSION_CONFLICT'&&['PT409','40001','P0001'].includes(detail.code);
}
function unknownOperationOutcome(error:any){return Object.assign(error instanceof Error?error:Error('資料讀取失敗'),{notCommitted:false,outcome:'unknown'});}
function operationErrorResponse(error:any){
 if(error?.code==='NOTICE_SNAPSHOT_INVALID')return {error:error.message,code:'NOTICE_SNAPSHOT_INVALID'};
 const definite=error?.notCommitted===true&&error.outcome!=='unknown';
 return {error:error?.message||'操作失敗',...(definite?{...(error?.code==='VERSION_CONFLICT'?{code:'VERSION_CONFLICT'}:{}),notCommitted:true}:{outcome:'unknown'})};
}
function missingRoomSyncHead(path:string,status:number,detail:any){
 return path==='/rest/v1/rpc/papa_room_sync_head'&&status===404&&detail?.code==='PGRST202'
  &&typeof detail.message==='string'&&/^Could not find the function public\.papa_room_sync_head(?:\(|\s|$)/.test(detail.message);
}
// Bounded per-isolate cache of the existing catalog metadata projection only.
// Every reuse requires an exact database signature in the same scoped RPC.
// Always load/authorize the room snapshot and compute accounting independently.
function createCatalogMetadataCache(transport:any,options:any={}){
 const entries=new Map(),now=options.now||Date.now,maxBytes=options.maxBytes??1048576,
  maxEntries=options.maxEntries??8,ttl=options.ttl??300000;
 let bytes=0,unavailableUntil=0;
 const remove=(key:string)=>{const old=entries.get(key);if(old){bytes-=old.bytes;entries.delete(key);}};
 const remember=(key:string,signature:string,rows:any[])=>{
  const serialized=JSON.stringify(rows),size=serialized.length*2;
  remove(key);
  if(size>maxBytes||maxEntries<1)return;
  while(entries.size>=maxEntries||bytes+size>maxBytes)remove(entries.keys().next().value);
  entries.set(key,{signature,serialized,bytes:size,at:now()});bytes+=size;
 };
 const pending=new Map<string,Promise<any[]>>();
 async function readFresh(room:any,force=false){
  const spaceId=room.spaceId||'space-001',roomId=room.id,key=JSON.stringify([spaceId,roomId]);
  if(typeof roomId!=='string'||!roomId||typeof spaceId!=='string'||!spaceId)throw Error('Invalid catalog metadata scope');
  const full=()=>transport('/rest/v1/rpc/papa_catalog_song_metadata_in_space',{room_id:roomId});
  if(now()<unavailableUntil)return full();
  let cached=entries.get(key);
  if(cached&&now()-cached.at>=ttl){remove(key);cached=null;}
  let result;
  try{result=await transport('/rest/v1/rpc/papa_catalog_song_metadata_conditional',
   {room_id:roomId,known_signature:!force&&cached?cached.signature:null});}
  catch(error:any){
   if(error?.catalogMetadataConditionalUnavailable!==true)throw error;
   unavailableUntil=now()+ttl;return full();
  }
  if(!result||result.spaceId!==spaceId||result.roomId!==roomId
   ||typeof result.signature!=='string'||!/^[a-f0-9]{64}$/.test(result.signature)
   ||typeof result.unchanged!=='boolean')throw Error('Invalid catalog metadata response');
  if(result.unchanged){
   if(force||!cached||result.signature!==cached.signature||Object.hasOwn(result,'rows'))throw Error('Invalid catalog metadata cache confirmation');
   return JSON.parse(cached.serialized);
  }
  if(!Array.isArray(result.rows))throw Error('Invalid catalog metadata rows');
  remember(key,result.signature,result.rows);
  return result.rows;
 }
 return {async read(room:any,force=false){
  // Only coalesce simultaneous public metadata reads in the same Space/room.
  // Forced post-write reads always start fresh. No accounting or auth is cached.
  if(force)return readFresh(room,true);
  const key=JSON.stringify([room.spaceId||'space-001',room.id]);
  let request=pending.get(key);
  if(!request){request=readFresh(room);pending.set(key,request);}
  try{return JSON.parse(JSON.stringify(await request));}
  finally{if(pending.get(key)===request)pending.delete(key);}
 },snapshot:()=>({entries:entries.size,bytes})};
}
let catalogMetadataReadCache:any;
async function readCatalogMetadata(room:any,force=false){
 catalogMetadataReadCache??=createCatalogMetadataCache(api);
 return catalogMetadataReadCache.read(room,force);
}
function missingConditionalCatalogMetadata(path:string,status:number,detail:any){
 return path==='/rest/v1/rpc/papa_catalog_song_metadata_conditional'&&status===404&&detail?.code==='PGRST202'
  &&typeof detail.message==='string'&&/^Could not find the function public\.papa_catalog_song_metadata_conditional(?:\(|\s|$)/.test(detail.message);
}
async function api(path:string,body?:unknown,method?:string,verifiedContext?:any){
 ({path,body}=managementRpcRequest(path,body,verifiedContext));
 let r:any,text:string;try{r=await fetch(SB_URL+path,{method:method||(body?'POST':'GET'),headers,body:body?JSON.stringify(body):undefined});text=await r.text();}catch(error){throw unknownOperationOutcome(error);}
 if(!r.ok){
  const messages:any={DEVICE_SWITCH_SPACE_INVALID:'找不到可使用的空間',DEVICE_SWITCH_ROOM_INVALID:'此登入不適用選擇的主播',DEVICE_SWITCH_MEMBERSHIP_REQUIRED:'你沒有此空間的使用權限',DEVICE_SWITCH_PROFILE_REQUIRED:'此空間的玩家資料尚未建立',DEVICE_SWITCH_IDENTITY_INVALID:'裝置登入已到期，請重新登入',DEVICE_SWITCH_INSTALLATION_INVALID:'裝置登入已到期，請重新登入',DEVICE_SWITCH_INVALID:'裝置資訊不正確',ACCOUNT_DISABLED:'登入已到期，請重新登入',MEMBERSHIP_REQUIRED:'登入已到期，請重新登入',MEMBERSHIP_SUSPENDED:'登入已到期，請重新登入',SESSION_ACCOUNT_MISMATCH:'登入已到期，請重新登入',DEVICE_IDENTITY_MISMATCH:'登入已到期，請重新登入',BOARD_MODERATED:'此留言由管理者隱藏，請聯絡管理者恢復',BOARD_RATE_LIMIT:'留言送得太快，請稍候三秒再試',BOARD_RETRY_CHANGED:'重試內容不同，請重新開啟留言板',CHAT_RATE_LIMIT:'訊息送得太快，請稍候再送',CHAT_MINUTE_LIMIT:'一分鐘內傳太多則了，請稍候再送',CHAT_MEDIA_LIMIT:'一次最多 4 張圖片，或 1 支影片',CHAT_MEDIA_INVALID:'附件格式不正確，請重新選擇',CHAT_REPLY_MISSING:'找不到要回覆或置頂的訊息',CHAT_PIN_LIMIT:'每個對話最多置頂 2 則，請先取消一則',CHAT_PIN_INVALID:'置頂設定不正確',CHAT_BLOCKED:'目前無法傳送訊息',CHAT_REQUEST_REUSED:'訊息重試內容不同，請重新開啟私訊',PLAYER_ARCHIVE_PENDING_QUEUE:'此玩家仍有待播歌曲，請先完成或取消後再封存',PLAYER_ARCHIVE_TARGET_INVALID:'找不到此空間的玩家',PLAYER_ARCHIVE_ACTOR_INVALID:'只有 PA Party總裁可以封存或恢復玩家',VERSION_CONFLICT:'資料剛更新了，請重新整理後再試一次',OPERATION_RECEIPT_REUSED:'這筆送出內容已變更，請關閉後重新開啟',OPERATION_RECEIPT_INPUT_INVALID:'送出識別碼不正確',CATALOG_SELECTION_STALE:'共同資料剛更新，請重新選取後再操作',CATALOG_SOURCE_STALE:'原歌曲剛更新，請重新選取後再審核',CATALOG_CANDIDATE_STALE:'候選歌曲剛更新，請重新選取後再審核',CATALOG_TEMPLATE_MISSING:'這個模板已停用或不存在，請重新選擇',CATALOG_ALREADY_LINKED:'歌曲已建立共同關聯，請重新整理',CATALOG_AMBIGUOUS_TARGET:'存在多筆同版本共同歌曲，請選擇既有目標後再連結',CATALOG_BATCH_DIFFERENT_VERSIONS:'所選歌曲屬於不同版本，請分批處理'};
  Object.assign(messages,{LISTENING_HISTORY_SCOPE_INVALID:'找不到主播的常聽歌單',LISTENING_HISTORY_ACTOR_INVALID:'無法查看其他玩家的常聽歌單',LISTENING_HISTORY_PLAYER_INVALID:'找不到此玩家',LISTENING_HISTORY_PAGE_INVALID:'常聽歌單分頁資料不正確',SONG_FAVORITES_SCOPE_INVALID:'找不到可收藏的主播空間',SONG_FAVORITES_ACTOR_INVALID:'登入已到期，請重新登入',SONG_FAVORITES_SONG_INVALID:'歌曲已隱藏或更新，請重新選擇',SONG_FAVORITES_INPUT_INVALID:'收藏資料不正確',SONG_FAVORITES_PAGE_INVALID:'收藏分頁資料不正確',NEW_PRACTICE_SCOPE_INVALID:'找不到主播的新練歌曲',NEW_PRACTICE_PAGE_INVALID:'新練歌曲分頁資料不正確',STREAMER_REGISTRY_DUPLICATE:'主播網址已使用',STREAMER_REGISTRY_ACTOR_INVALID:'總裁登入已到期，請重新登入',
   STREAMER_REGISTRY_SCOPE_INVALID:'請切換到該主播空間再編輯',STREAMER_REGISTRY_ROOM_INVALID:'找不到主播',
   STREAMER_REGISTRY_SPACE_INVALID:'找不到可使用的空間',STREAMER_REGISTRY_DESCRIPTOR_INVALID:'主播資料格式錯誤'});
  Object.assign(messages,{MANAGEMENT_ACCESS_DENIED:'管理授權已變更，請重新確認',MANAGEMENT_VERSION_CONFLICT:'管理資料剛更新，請重新開啟後再操作',SPACE_PROVISIONING_REQUIRED:'此空間尚需完成營運啟用設定',STREAMER_DISABLE_BEFORE_ARCHIVE:'請先停用主播，再進行封存',STREAMER_ARCHIVED:'此主播已封存，請先還原封存',OWNER_TRANSFER_REQUIRED:'負責人交接需要另行確認',PERMISSION_ESCALATION:'無法授予超出自己範圍的權限'});if(typeof MANAGEMENT_PROVISION_MESSAGES==='object')Object.assign(messages,MANAGEMENT_PROVISION_MESSAGES);
  let rejected=false,conflict=false,headUnavailable=false,catalogUnavailable=false,snapshotInvalid=false;try{const detail=JSON.parse(text);rejected=path.startsWith('/rest/v1/rpc/')&&r.status<500&&typeof detail?.code==='string'&&/^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(detail.code);conflict=rejectedRevisionConflict(path,r.status,detail);headUnavailable=missingRoomSyncHead(path,r.status,detail);catalogUnavailable=missingConditionalCatalogMetadata(path,r.status,detail);snapshotInvalid=path==='/rest/v1/rpc/papa_notice_category_page'&&r.status>=400&&r.status<500&&detail.code==='P0001'&&detail.message==='NOTICE_SNAPSHOT_INVALID';}catch{}
  if(snapshotInvalid)throw Object.assign(Error('通知列表已更新，請重新讀取第一頁'),{code:'NOTICE_SNAPSHOT_INVALID',rpcRejected:true});
  if(conflict)throw Object.assign(revisionConflictError(),{rpcRejected:rejected});
  throw Object.assign(Error(Object.entries(messages).find(([code])=>text.includes(code))?.[1]||'資料庫操作失敗'),{rpcRejected:rejected,roomSyncHeadUnavailable:headUnavailable,catalogMetadataConditionalUnavailable:catalogUnavailable});
 }
 return text?JSON.parse(text):null;
}
function snapshotState(snap:any){const s=empty();s.revision=snap.revision;s.extraQuotas=snap.extraQuotas||[];s.extraQuotaRights=snap.extraQuotaRights||{};for(const r of snap.rows){if(r.kind==='settings')s.settings=r.data;else if(r.kind==='meta')Object.assign(s,r.data);else if(TABLES.includes(r.kind))s[r.kind].push(r.data);}for(const k of TABLES)s[k].sort((a:any,b:any)=>(a._order||0)-(b._order||0));return upgradePlatform(s);}
// The room's hall pricing (one tiny policy read) is fetched alongside the snapshot.
async function load(lean=false,requestedRoom='papa',allowedSpace='space-001',writeSongs:string[]|null=null,quotaPlayer:string|null=null){const [snap,pricing]=await Promise.all([api('/rest/v1/rpc/'+(writeSongs?(quotaPlayer?'papa_v2_room_write_snapshot_with_quota':'papa_v2_room_write_snapshot_in_space'):lean?(quotaPlayer?'papa_v2_scoped_read_snapshot_with_quota':'papa_v2_scoped_read_snapshot_in_space'):'papa_v2_snapshot'),writeSongs?{requested_room:requestedRoom,selected_song_ids:writeSongs,allowed_space:allowedSpace,...(quotaPlayer?{quota_player:quotaPlayer}:{})}:lean?{requested_room:requestedRoom,allowed_space:allowedSpace,...(quotaPlayer?{quota_player:quotaPlayer}:{})}:{}),spacePricing().forSpace(allowedSpace)]);const s=snapshotState(snap),room=s.streamers.find((r:any)=>r.id===requestedRoom||r.slug===requestedRoom),space=room?.spaceId||'space-001';s.hallPricing=space===allowedSpace?pricing:await spacePricing().forSpace(space);return s;}
// Use verified display metadata only during a song-selection operation. The
// original song rows are restored before diff/commit, so no source is overwritten.
function catalogSelectionIds(source:any,room:string,actions:any[]){
 const ids=new Set<string>();
 const add=(data:any)=>{for(const id of [data?.songId,data?.pairSongId])if(typeof id==='string'&&id)ids.add(id);};
 for(const action of actions){const data=action?.data||{};
  if(['request','onBehalf','replaceOwn','streamerDraw','failedRequest','ownQueueQuote'].includes(action?.type))add(data);
  if(action?.type==='allocate'&&Array.isArray(data.items))data.items.forEach(add);
  if(action?.type==='queue'&&data.operation==='edit'&&(data.songId!==undefined||data.pairSongId!==undefined)){
   const q=source.queue.find((q:any)=>q.streamer_id===room&&q.id===data.id);add({songId:data.songId??q?.songId,pairSongId:data.pairSongId??(data.songId===undefined||data.songId===q?.songId?q?.items?.[1]?.songId:null)});
  }
 }
 return [...ids];
}
async function catalogSelectionContext(source:any,streamer:string,actions:any[]){
 const room=scopeState(source,streamer).currentStreamer,ids=catalogSelectionIds(source,room.id,actions);
 if(!ids.length)return {state:source,finish:(next:any)=>next};
 const result=await api('/rest/v1/rpc/papa_catalog_request_metadata',{requested_space:room.spaceId||'space-001',requested_room:room.id,selected_song_ids:ids});
 if(result?.version!==1||result.scope?.spaceId!==(room.spaceId||'space-001')||result.scope?.roomId!==room.id
  ||!Number.isSafeInteger(result.revision)||!Array.isArray(result.songs)||result.songs.length!==ids.length
  ||new Set(result.songs.map((r:any)=>r?.songId)).size!==ids.length||result.songs.some((r:any)=>!ids.includes(r?.songId)||typeof r.title!=='string'||!r.title||r.title.length>1000||typeof r.artist!=='string'||r.artist.length>1000))throw Error('歌曲資料已更新，請重新選擇');
 if(result.revision!==source.revision)throw revisionConflictError();
 const byId=new Map(result.songs.map((r:any)=>[r.songId,r]));
 const state={...source,songs:source.songs.map((song:any)=>{const metadata:any=song.streamer_id===room.id?byId.get(song.songId):null;return metadata?{...song,title:metadata.title,artist:metadata.artist}:song;})};
 return {state,finish:(next:any)=>({...next,songs:source.songs})};
}
async function mutateStreamerRegistry(b:any,who:any,t:string){
 if(!isSuper(who)||!who.accountId)throw Error('僅限 PA Party總裁');
 const data=b.action?.data;
 if(!data||typeof data!=='object'||Array.isArray(data)
  ||Object.keys(data).some(key=>!['id','slug','display_name','home_title','subtitle','description','avatar_url','banner_url','active'].includes(key))
  ||Object.hasOwn(data,'active')&&typeof data.active!=='boolean')throw Error('主播資料格式錯誤');
 const snapshot=await api('/rest/v1/rpc/papa_streamer_registry_snapshot',{requested_room:b.streamer||'papa',subject:who.accountId});
 const source=snapshotState(snapshot),space=snapshot.canonicalSpace?.id,room=snapshot.canonicalRoom;
 if(!space||!room)throw Error('找不到主播空間');
 if(b.spaceId!==undefined&&b.spaceId!==space)throw Error('主播不屬於選擇的廳');
 if(b.revision!==source.revision)throw revisionConflictError();
 const previous=data.id?source.streamers.find((r:any)=>r.id===data.id):null;
 if(data.id&&!previous||previous&&previous.spaceId!==space)throw Error('請切換到該主播空間再編輯');
 const next=mutate(source,{...b.action,streamer:room},coreActor(who),t);
 const replacement=previous?next.streamers.find((r:any)=>r.id===previous.id):next.streamers.find((r:any)=>!source.streamers.some((old:any)=>old.id===r.id));
 if(!replacement)throw Error('主播資料格式錯誤');
 replacement.spaceId=space;
 next.revision=await api('/rest/v1/rpc/papa_streamer_registry_commit',{expected:source.revision,requested_space:space,
  replacement_room:replacement,room_settings:next.streamerSettings[replacement.id]||{},
  actor_context:{role:who.role,account_id:who.accountId,space_id:space,streamer_id:replacement.id,action:'streamer'}});
 const fields=['id','slug','display_name','home_title','subtitle','description','avatar_url','banner_url','active','created_at','updated_at','spaceId'];
 const rows=next.streamers.filter((r:any)=>r.spaceId===space).map((r:any)=>Object.fromEntries(fields.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]])));
 return {state:{revision:next.revision,schemaVersion:3,streamers:rows,currentStreamer:rows.find((r:any)=>r.id===room)},now:t,ready:true};
}
// Chat, board and notices need room metadata, not the full song/history snapshot.
// Space hints from the page (only used when the caller has no signed-in Space).
const spaceHint=(value:any)=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$/.test(value)?value:null;
async function loadCommunicationState(allowedSpace:string|null='space-001',requestedRoom:string|null=null,allowNative=false){
 let streamers=await api('/rest/v1/rpc/'+(allowedSpace===null?'papa_streamer_directory':'papa_streamer_directory_in_space'),allowedSpace===null?{}:{chosen_space:allowedSpace});
 if(!Array.isArray(streamers))throw Error('找不到主播設定');
 if(requestedRoom){
  const room=streamers.find((r:any)=>r.id===requestedRoom||r.slug===requestedRoom);
  if(!room)throw Error('找不到主播');
  const roomSpace=room.spaceId||'space-001';
  if(allowedSpace!==null&&roomSpace!==allowedSpace)throw Error('找不到主播');
  // Business pages of an open Space are served; its message centre, private
  // chat and board open in a later batch, so communication paths stay closed.
  if(roomSpace!=='space-001'&&!allowNative)throw Error('這個空間的訊息中心、私訊與留言板將在下一階段開放');
  streamers=streamers.filter((r:any)=>(r.spaceId||'space-001')===roomSpace);
 }
 return {...empty(),schemaVersion:3,streamers,streamerSettings:{}};
}
async function accountingSummary(room:any,day:string|null){
 const summary=await api('/rest/v1/rpc/papa_accounting_summary',{requested_space:room.spaceId||'space-001',requested_room:room.id,requested_day:day});
 if(!summary||summary.scope?.spaceId!==(room.spaceId||'space-001')||summary.scope?.roomId!==room.id||day!==null&&summary.day!==day||!/^\d{4}-\d{2}-\d{2}$/.test(summary.day)||!Number.isInteger(summary.rolloverHour)||summary.rolloverHour<0||summary.rolloverHour>23||summary.timezone!=='Asia/Taipei'
  ||['received','sung','saved','stored','reserved','available'].some(key=>typeof summary[key]!=='number'||!Number.isFinite(summary[key]))
  ||!Number.isSafeInteger(summary.revision)||summary.received<0||summary.stored<0||summary.sung<0||summary.reserved<0
  ||summary.available!==summary.saved-summary.reserved)throw Error('帳務摘要範圍或數量不正確');
 return summary;
}
async function managerRoom(who:any,requestedRoom:string){
 if(!isManager(who))throw Error('請先登入管理');
 const snapshot=await loadCommunicationState(isSuper(who)?null:who.spaceId||'space-001');
 const room=scopeState(snapshot,requestedRoom).currentStreamer;requireRoom(who,room.id);
 if(!isSuper(who)&&(room.spaceId||'space-001')!==(who.spaceId||'space-001'))throw Error('找不到主播');
 // An open (active) Space's own managers and the president may manage it; the
 // directory only lists open Spaces.
 return room;
}
// Private exports are explicit. Ordinary views and draft sources omit lyric bodies.
function leanSongView(view:any){return {...view,songs:view.songs.map(({lyrics,lyricNotes,privateNote,privateNotes,lyricHistory,lyricsHistory,...song}:any)=>song)};}
function operationIntent(value:any):any{
 if(Array.isArray(value))return value.map(operationIntent);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,operationIntent(value[key])]));
 return value;
}
async function operationProof(b:any,who:any,room:any,intent:any){
 if(typeof b.operationId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(b.operationId))throw Error('送出識別碼不正確');
 if(!who)throw Error('請先登入');requireRoom(who,room.id);
 const space=room.spaceId||'space-001';
 if((!isSuper(who)&&space!==(who.spaceId||'space-001'))||(space!=='space-001'&&!who.accountId))throw Error('找不到主播');
 const actorKey=await hash(JSON.stringify([who.accountId||await hash(b.token),who.role,who.playerId||null,who.streamer_id||null]));
 return {operation_id:b.operationId,actor_key:actorKey,
  request_hash:await hash(JSON.stringify(operationIntent({version:1,intent}))),quota_player:who.playerId||null,
  ...(space!=='space-001'?{actor_context:{role:who.role,account_id:who.accountId,player_id:who.playerId||null,actor_streamer_id:who.streamer_id||null,space_id:space,streamer_id:room.id}}:{})};
}
async function lookupOperation(proof:any,room:any){
 const space=room.spaceId||'space-001',native=space!=='space-001';
 // Native lookup must recheck Account/Membership even when a previous delivery
 // already committed. Keep the legacy lookup and business activation guards.
 if(native&&(!proof.actor_context?.account_id||proof.actor_context.space_id!==space||proof.actor_context.streamer_id!==room.id))throw Error('送出結果範圍不正確');
 const result=await api('/rest/v1/rpc/'+(native?'papa_native_operation_receipt':'papa_operation_receipt'),{requested_room:room.id,requested_space:space,requested_actor:proof.actor_key,requested_operation:proof.operation_id,...(native?{actor_context:proof.actor_context}:{})});
 if(!result||typeof result.committed!=='boolean'||result.committed&&(!Number.isSafeInteger(result.revision)||result.revision<0||typeof result.requestHash!=='string'||!/^[a-f0-9]{64}$/.test(result.requestHash)))throw Error('送出結果尚未確認');
 if(result.committed&&result.requestHash!==proof.request_hash)throw Error('這筆送出內容已變更，請關閉後重新開啟');
 return result;
}
async function commit(before:any,after:any,context:any={}){
 const scoped=!!(context.roomScoped||context.roomWriteScoped),native=scoped&&context.space_id&&context.space_id!=='space-001';
 // Core's legacy platform settings alias points to papa. Native room writes
 // retain their own settings; credentials belong to Account, not this profile.
 if(native)after.settings=after.streamerSettings?.[context.streamer_id]||before.settings;
 const patch=stateChanges(before,after,{preserveOrder:true}),notices=deriveNotices(before,after,context);
 const changes=native?patch.changes.map((row:any)=>{
  if(row.kind!=='players'||row.data?.password!=='')return row;
  const {password,...data}=row.data;return {...row,data};
 }):patch.changes;
 const provision=native&&Array.isArray(context.player_bindings)&&context.player_bindings.length>0;
 const {player_bindings,receipt,...actorContext}=context;
 // Evaluate only a real business delta, reusing the verified room snapshot.
 // Do not issue another history read or attach private history to the payload.
 const badgeRooms=new Set([...changes,...patch.removed].filter((row:any)=>['queue','ledger'].includes(row.kind))
  .map((row:any)=>row.data?.streamer_id||before[row.kind]?.find((old:any)=>old.id===row.id)?.streamer_id).filter(Boolean));
 if(badgeRooms.size&&context.action!=='migrate'&&context.action!=='import'){
  const evaluatedAt=new Date().toISOString(),byRoom:any={};
  for(const roomId of badgeRooms){
   const spaceId=after.streamers?.find((row:any)=>row.id===roomId)?.spaceId||context.space_id||'space-001';
   byRoom[roomId as string]=roomBadgeChanges(before,after,{spaceId,roomId,asOf:evaluatedAt});
  }
  actorContext.badgeRuleVersion=2;actorContext.badgeChangesByRoom=byRoom;
 }
 const receipted=!!(context.roomScoped&&receipt);
 if(receipted&&receipt.attempt)receipt.attempt.started=true;
 const commitName=(receipted?'papa_room_operational_commit_receipted':provision?'papa_room_admin_commit_with_player_bindings':context.roomScoped?'papa_room_operational_commit':context.roomWriteScoped?'papa_room_admin_commit':'papa_release_b_commit');
 const commitArguments={expected:before.revision,changes,removed:patch.removed,actor_context:actorContext,notices,...(scoped?{requested_room:context.streamer_id}:{}),...(provision?{player_bindings:player_bindings}:{}),...(receipted?{operation_id:receipt.operation_id,actor_key:receipt.actor_key,request_hash:receipt.request_hash}:{})};
 const result=await api('/rest/v1/rpc/'+(context.role==='streamer_admin'?'papa_management_business_commit':commitName),context.role==='streamer_admin'?{commit_name:commitName,arguments:commitArguments}:commitArguments);
 if(receipted){
  if(!result||!Number.isSafeInteger(result.revision)||result.revision<0||typeof result.duplicate!=='boolean')throw unknownOperationOutcome(Error('送出結果尚未確認'));
  if(result.duplicate)return load(true,context.streamer_id,context.space_id,null,receipt.quota_player||context.player_id||null);
  after.revision=result.revision;
 }else after.revision=result;
 schedulePush(context.streamer_id,[...new Set(notices.map((n:any)=>n.recipient))]);return after;
}
async function actor(token:string,requestedRoom:string|null=null){
 if(typeof token!=='string'||!/^(player|admin|streamer|device):/.test(token))return null;
 const sessionHash=await hash(token),r=await api('/rest/v1/rpc/papa_verified_session_actor',{session_hash:sessionHash,requested_room:requestedRoom});
 const record=(value:any)=>!!value&&typeof value==='object'&&!Array.isArray(value);
 const id=(value:any)=>typeof value==='string'&&value.length>0&&value.length<=200&&value.trim()===value&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value);
 const account=(value:any)=>typeof value==='string'&&/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(value);
 if(!record(r))return null;
 const device=token.startsWith('device:');
 const expectedRole=device?r.role:token.startsWith('admin:')?'super_admin':token.startsWith('streamer:')?'streamer_admin':'player';
 if(r.role!==expectedRole||!['super_admin','streamer_admin','player'].includes(r.role))return null;
 if(r.role==='super_admin'&&(r.spaceId!=null||r.streamerId!=null||r.playerId!=null)
  ||r.role==='streamer_admin'&&(!id(r.spaceId)||!id(r.streamerId)||r.playerId!=null)
  ||r.role==='player'&&(!id(r.spaceId)||!id(r.playerId)||r.streamerId!=null))return null;
 if(r.accountId==null){
  if(device||r.deviceSessionId!=null||r.role==='player'&&r.spaceId!=='space-001')return null;
  // The binder locks this verified token and preserves any existing Account.
  // Its role/scope must agree with the original requested-room authorization.
  const bound=await api('/rest/v1/rpc/papa_bind_verified_legacy_session',{session_hash:sessionHash});
  if(!record(bound)||!account(bound.accountId)||bound.role!==(r.role==='super_admin'?'president':r.role)
   ||bound.spaceId!==(r.role==='super_admin'?null:r.spaceId)
   ||(bound.streamerId??null)!==(r.role==='streamer_admin'?r.streamerId:null)
   ||bound.playerId!=null&&bound.playerId!==(r.role==='player'?r.playerId:null))return null;
  r.accountId=bound.accountId;
 }
 if(!account(r.accountId))return null;
 if(r.role==='super_admin')return {role:'super_admin',accountId:r.accountId,deviceSessionId:r.deviceSessionId};
 if(r.role==='streamer_admin')return {role:'streamer_admin',streamer_id:r.streamerId,spaceId:r.spaceId,accountId:r.accountId,deviceSessionId:r.deviceSessionId};
 return {role:'player',playerId:r.playerId,loginId:r.loginId,spaceId:r.spaceId,accountId:r.accountId,deviceSessionId:r.deviceSessionId};
}
async function nativePushOperation(b:any,who:any){
 const uuid=(value:any)=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
 if(typeof b.token!=='string'||!b.token.startsWith('device:')||!who||!uuid(who.accountId)||!uuid(who.deviceSessionId))throw Error('請使用此裝置登入後再啟用推播');
 if(!uuid(b.expectedDeviceSessionId)||b.expectedDeviceSessionId!==who.deviceSessionId)throw Error('登入身分已變更，請重新啟用推播');
 if(!['fcm','desktop_os'].includes(b.transport))throw Error('原生推播類型不正確');
 const common={subject:who.accountId,chosen_session:who.deviceSessionId,chosen_transport:b.transport};
 let result;
 if(b.op==='nativePushRegister'){
  const permission=b.permission===undefined?'granted':b.permission;
  if(typeof b.destination!=='string'||b.destination.length<8||b.destination.length>4096||/[\s\u0000-\u001f\u007f-\u009f]/u.test(b.destination)||!['granted','prompt','denied','unsupported'].includes(permission))throw Error('原生推播設定不正確');
  result=await api('/rest/v1/rpc/papa_register_native_push',{...common,chosen_destination:b.destination,chosen_permission:permission});
 }else{
  if(b.op!=='nativePushDisable'||!uuid(b.registrationId))throw Error('原生推播裝置不正確');
  result=await api('/rest/v1/rpc/papa_disable_native_push',{...common,chosen_registration:b.registrationId});
 }
 if(!result||!uuid(result.registrationId)||!['granted','prompt','denied','unsupported'].includes(result.permission)||typeof result.enabled!=='boolean'||typeof result.changed!=='boolean'||b.op==='nativePushDisable'&&(result.registrationId!==b.registrationId||result.enabled))throw Error('原生推播設定尚未確認');
 // Never return destinations, credentials or any account/session identifiers.
 return {registrationId:result.registrationId,permission:result.permission,enabled:result.enabled,changed:result.changed};
}
function sessionIdentity(who:any){
 return {role:who.role,accountId:who.accountId,spaceId:who.role==='super_admin'?null:who.spaceId,
  playerId:who.role==='player'?who.playerId:null,streamerId:who.role==='streamer_admin'?who.streamer_id:null};
}
async function roomSyncHead(b:any,who:any){
 // Initial aggregate heads are manager-only. Player-private heads and private
 // channel authorization are separate capabilities, not inferred from counters.
 if(!isManager(who)||!who.accountId)throw Error('請先登入管理');
 const valid=(value:any)=>typeof value==='string'&&value.length>0&&value.length<=200&&value.trim()===value&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value);
 if(!valid(b.streamer)||!valid(b.spaceId))throw Error('同步空間資料不正確');
 requireRoom(who,b.streamer);
 if(!isSuper(who)&&who.spaceId!==b.spaceId)throw Error('找不到主播');
 const capabilities={scopedRevision:false,authoritative:false,delta:false,realtime:false};
 let head:any;
 try{head=await api('/rest/v1/rpc/papa_room_sync_head',{requested_room:b.streamer,requested_space:b.spaceId});}
 catch(error:any){if(error?.roomSyncHeadUnavailable===true)return {supported:false,reason:'migration_unavailable',capabilities};throw error;}
 const record=(value:any)=>!!value&&typeof value==='object'&&!Array.isArray(value);
 if(!record(head)||head.version!==1||head.spaceId!==b.spaceId||head.streamerId!==b.streamer
  ||head.capabilities?.scopedRevision!==true||head.capabilities?.authoritative!==false
  ||head.capabilities?.delta!==false||head.capabilities?.realtime!==false
  ||!Number.isSafeInteger(head.globalRevision)||head.globalRevision<0)throw Error('同步摘要資料不正確');
 const counters=(value:any,domains:string[])=>{
  if(!record(value))throw Error('同步摘要資料不正確');
  return Object.fromEntries(domains.map(domain=>{const revision=value[domain]??0;
   if(!Number.isSafeInteger(revision)||revision<0)throw Error('同步摘要資料不正確');
   return [domain,revision];}));
 };
 // Projection remains a bounded diagnostic head. It cannot advance write CAS,
 // suppress a snapshot, supply record authority or advertise a live channel.
 return {supported:true,head:{version:1,spaceId:b.spaceId,streamerId:b.streamer,
  room:counters(head.room,['songs','queue','ledger','crowns','cards','wishes','settings']),
  space:counters(head.space,['players','settings','directory','metadata','catalog_relations']),
  catalog:counters(head.catalog,['shared_catalog']),globalRevision:head.globalRevision,
  capabilities:{...capabilities,scopedRevision:true}}};
}
async function messageCenterOperation(b:any,who:any,room:any){
 if(!who?.accountId)throw Error('請重新登入');
 const spaceId=room.spaceId||'space-001',scopeMode=b.scopeMode??'room';
 if(b.spaceId!==undefined&&b.spaceId!==spaceId||!['room','space'].includes(scopeMode)
  ||scopeMode==='space'&&!isSuper(who)&&who.role!=='player')throw Error('通知空間資料不正確');
 const common={requested_space:spaceId,requested_room:room.id,scope_mode:scopeMode,
  actor_context:{role:who.role,account_id:who.accountId,space_id:spaceId,
   player_id:who.role==='player'?who.playerId:null,actor_streamer_id:who.role==='streamer_admin'?who.streamer_id:null}};
 const expectedScope={spaceId,streamerId:scopeMode==='room'?room.id:null,mode:scopeMode};
 const checkScope=(value:any)=>{
  if(value?.version!==1||value.scope?.spaceId!==expectedScope.spaceId||value.scope?.streamerId!==expectedScope.streamerId||value.scope?.mode!==expectedScope.mode)throw Error('通知空間資料不正確');
 };
 if(b.op==='messageCenterPreferences'){
  const settings=b.settings??null;
  if(settings!==null&&(!settings||typeof settings!=='object'||Array.isArray(settings)||Object.keys(settings).some(k=>k!=='types')||!settings.types||typeof settings.types!=='object'||Array.isArray(settings.types)||Object.entries(settings.types).some(([type,value]:any)=>!Object.hasOwn(NOTICE_TYPES,type)||!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['center','badge'].includes(k))||typeof value.center!=='boolean'||typeof value.badge!=='boolean')))throw Error('訊息顯示設定不正確');
  const result=await api('/rest/v1/rpc/papa_notice_center_preferences_set',{...common,display_settings:settings});checkScope(result);
  if(!result.settings?.types||typeof result.settings.types!=='object'||Array.isArray(result.settings.types))throw Error('訊息顯示設定未確認');
  const types=Object.fromEntries(Object.keys(NOTICE_TYPES).map(type=>{const value=result.settings.types[type];if(typeof value?.center!=='boolean'||typeof value?.badge!=='boolean')throw Error('訊息顯示設定未確認');return [type,{center:value.center,badge:value.badge}];}));
  return {version:1,scope:expectedScope,settings:{types}};
 }
 const category=b.category,v2=b.categories===2,CATS=v2?['system','catalog','activity','message','board','wish']:['system','message','board'],rpc=(name:string)=>'/rest/v1/rpc/'+name+(v2?'_v2':'');
 const categoryOf=(row:any)=>v2?row.category:row.type==='message'?'message':['comment','announcement'].includes(row.type)?'board':'system';
 if(!['messageCenterCounts','messageCenterPreferences'].includes(b.op)&&!(CATS.includes(category)||v2&&category==='all'))throw Error('通知分類不正確');
 if(b.op==='messageCenter'){
  const page=b.page??0,snapshotAt=b.snapshotAt??null,snapshotId=b.snapshotId??null;
  if(!Number.isSafeInteger(page)||page<0||page>100000||snapshotAt!==null&&(typeof snapshotAt!=='string'||snapshotAt.length>40||!/^\d{4}-\d{2}-\d{2}T/.test(snapshotAt)||!Number.isFinite(Date.parse(snapshotAt))))throw Error('通知分頁資料不正確');
  if(snapshotId!==null&&!boardUuid(snapshotId))throw Error('通知分頁資料不正確');
  const result=await api(rpc('papa_notice_category_page'),{...common,category_filter:category,page_number:page,snapshot_at:snapshotAt,snapshot_id:snapshotId});
  checkScope(result);
  if(result.category!==category||result.page!==page||result.pageSize!==50||!Number.isSafeInteger(result.total)||result.total<0
   ||typeof result.snapshotAt!=='string'||!Number.isFinite(Date.parse(result.snapshotAt))||!boardUuid(result.snapshotId)
   ||snapshotId!==null&&result.snapshotId!==snapshotId||typeof result.hasMore!=='boolean'
   ||!Array.isArray(result.rows)||result.rows.length>50)throw Error('通知分頁資料不正確');
  const recipient=noticeIdentity(who,room.id).recipient,ids=new Set();
  const rows=result.rows.map((row:any)=>{
   if(!row||!boardUuid(row.id)||ids.has(row.id)||row.space_id!==spaceId||scopeMode==='room'&&row.streamer_id!==room.id
    ||row.recipient!==recipient||typeof row.type!=='string'||row.type.length>100||typeof row.body!=='string'
    ||row.body.length>10000||typeof row.created_at!=='string'||!Number.isFinite(Date.parse(row.created_at))
    ||row.read_at!==null&&(typeof row.read_at!=='string'||!Number.isFinite(Date.parse(row.read_at)))
    ||!Number.isSafeInteger(row.level)||row.level<1||row.level>2
    ||!CATS.includes(categoryOf(row))||category!=='all'&&categoryOf(row)!==category)throw Error('通知分頁資料不正確');
   ids.add(row.id);
   return {id:row.id,space_id:spaceId,streamer_id:row.streamer_id,streamer_name:String(row.streamer_name||'').slice(0,200),
    section:['__admin__','__super__'].includes(recipient)?'admin':'center',category:categoryOf(row),type:row.type,level:row.level,body:row.body,entity_id:typeof row.entity_id==='string'?row.entity_id.slice(0,200):null,
    created_at:row.created_at,read_at:row.read_at};
  });
  return {version:1,scope:expectedScope,category,page,pageSize:50,total:result.total,snapshotAt:result.snapshotAt,snapshotId:result.snapshotId,hasMore:result.hasMore,rows};
 }
 if(b.op==='messageCenterRead'){
  const ids=b.ids??null;
  if(ids===null&&b.all!==true||ids!==null&&(b.all===true||!Array.isArray(ids)||ids.length>50||ids.some((id:any)=>!boardUuid(id))||new Set(ids).size!==ids.length))throw Error('通知編號不正確');
  const result=await api(rpc('papa_notice_category_read'),{...common,category_filter:category,notice_ids:ids});
  checkScope(result);
  if(result.category!==category||!Number.isSafeInteger(result.marked)||result.marked<0)throw Error('通知已讀結果不正確');
  return {version:1,scope:expectedScope,category,marked:result.marked};
 }
 const result=await api(rpc('papa_notice_category_counts'),common);checkScope(result);
 const counts=(value:any,types=false)=>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>100)throw Error('通知計數不正確');
  const entries=Object.entries(value);
  if(entries.some(([key,count])=>typeof count!=='number'||!Number.isSafeInteger(count)||count<0||key.length>100||!types&&!CATS.includes(key)))throw Error('通知計數不正確');
  return Object.fromEntries(entries);
 };
 return {version:1,scope:expectedScope,totalsByCategory:counts(result.totalsByCategory),unreadByCategory:counts(result.unreadByCategory),
  unreadByType:counts(result.unreadByType,true),badgeUnreadByCategory:counts(result.badgeUnreadByCategory)};
}

async function noticeTarget(b:any,who:any,room:any){
 if(!who?.accountId)throw Error('請先登入');
 const notificationId=boardUuid(b.notificationId),space=room.spaceId||'space-001';
 const {recipient}=noticeIdentity(who,room.id);
 if(!isSuper(who)&&who.spaceId!==space)throw Error('通知目前無法查看');
 const notices=await api('/rest/v1/papa_notifications?id=eq.'+notificationId
  +'&space_id=eq.'+encodeURIComponent(space)+'&streamer_id=eq.'+encodeURIComponent(room.id)
  +'&recipient=eq.'+encodeURIComponent(recipient)+'&select=id,type,entity_id,streamer_id,space_id,recipient&limit=1');
 const notice=Array.isArray(notices)&&notices.length===1?notices[0]:null;
 if(!notice||notice.id!==notificationId||notice.space_id!==space||notice.streamer_id!==room.id||notice.recipient!==recipient)return {found:false,kind:'generic'};
 const kind=notice.type==='message'?'chat':['comment','announcement'].includes(notice.type)?'board':'generic';
 const unavailable={found:false,kind};
 if(kind==='generic'||typeof notice.entity_id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(notice.entity_id))return unavailable;
 if(kind==='chat'){
  // Player equality is part of the query before any conversation locator can
  // leave the server. Notice entity/type fields always come from its own row.
  const access=chatAccess(who,room),rows=await api('/rest/v1/papa_chat_messages?id=eq.'+notice.entity_id
   +'&streamer_id=eq.'+encodeURIComponent(room.id)+(access.manager?'':'&player_id=eq.'+encodeURIComponent(access.player))
   +'&select=id,seq,player_id,streamer_id&limit=1');
  const message=Array.isArray(rows)&&rows.length===1?rows[0]:null;
  if(!message||message.id!==notice.entity_id||message.streamer_id!==room.id
   ||!access.manager&&message.player_id!==who.playerId||!Number.isSafeInteger(message.seq)||message.seq<1)return unavailable;
  try{chatAccess(who,room,message.player_id);}catch{return unavailable;}
  return {found:true,kind,spaceId:space,streamerId:room.id,playerId:message.player_id,messageId:message.id,seq:message.seq};
 }
 const actor=boardActor(who);
 if(!room.active&&actor.role!=='super')return unavailable;
 const namespace=space==='space-001'?'':'space:'+Array.from(new TextEncoder().encode(space),value=>value.toString(16).padStart(2,'0')).join('')+':';
 const globalRoom=space==='space-001'?'__global__':'__global__:'+namespace.slice(6,-1);
 const stored=(key:string)=>namespace+key,local=(key:any)=>typeof key==='string'&&key.startsWith(namespace)?key.slice(namespace.length):null;
 const fields='id,seq,scope,streamer_id,origin_room,root_id,author_key,anonymous,visibility,targets,deleted,moderated,space_id';
 const getPost=async(id:string)=>{
  const rows=await api('/rest/v1/papa_board_posts?id=eq.'+boardUuid(id)+'&space_id=eq.'+encodeURIComponent(space)+'&select='+fields+'&limit=1');
  const post=Array.isArray(rows)&&rows.length===1?rows[0]:null;
  if(!post||post.id!==id||post.space_id!==space||!['global','streamer'].includes(post.scope)
   ||post.streamer_id!==(post.scope==='global'?globalRoom:room.id)||post.scope==='streamer'&&post.origin_room!==room.id
   ||!Number.isSafeInteger(post.seq)||post.seq<1||!Array.isArray(post.targets)||post.targets.length>50)return null;
  const author=local(post.author_key),targets=post.targets.map(local);
  if(!author||targets.some((key:any)=>key===null))return null;
  return {...post,author_key:author,targets};
 };
 const post=await getPost(notice.entity_id);if(!post)return unavailable;
 let root=post;
 if(post.root_id){
  if(typeof post.root_id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(post.root_id))return unavailable;
  root=await getPost(post.root_id);
 }
 if(!root||root.root_id||root.scope!==post.scope||root.streamer_id!==post.streamer_id||root.origin_room!==post.origin_room)return unavailable;
 // Only two necessary nonanonymous author block keys are queried together.
 // An anonymous locator never returns or resolves its hidden author identity.
 const keys=[...new Set<string>([post,root].filter(item=>!item.anonymous).map(item=>stored(item.author_key)))];
 const quoted=(value:string)=>encodeURIComponent('"'+value.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"');
 const blocks=keys.length?await api('/rest/v1/papa_board_blocks?space_id=eq.'+encodeURIComponent(space)
  +'&owner_key=eq.'+encodeURIComponent(stored(actor.key))+'&target_key=in.('+keys.map(quoted).join(',')+')&select=target_key&limit=2'):[];
 const blocked=Array.isArray(blocks)?blocks.map((row:any)=>local(row.target_key)).filter((key:any)=>key!==null):[];
 if(!boardThreadVisible(actor,post,root,blocked))return unavailable;
 return {found:true,kind,spaceId:space,streamerId:room.id,scope:post.scope,rootId:root.id,postId:post.id,seq:post.seq,canReply:!root.deleted&&!root.moderated};
}
function managerPasswordError(result:any,kind:string){
 const messages:any={expired:'登入已到期，請重新登入',rate_limit:'嘗試過多，請 15 分鐘後再試',invalid_current:'目前密碼不正確',weak_password:kind==='president'?'總裁新密碼請使用至少 8 字、72 位元組以內':'主播新密碼請使用至少 4 字、72 位元組以內',same_password:'新密碼不能與目前密碼相同',same_as_president:'主播密碼不能與 PA Party總裁密碼相同',same_as_streamer:'總裁密碼不能與任一主播密碼相同',password_required:'請先設定主播密碼'};
 if(!result?.ok)throw Error(messages[result?.reason]||'密碼設定未完成，請重新登入後再試');
}

const activityLast=new Map<string,{at:number,page:string,visible:boolean}>();
function observeActivity(b:any,who:any){
 if(who?.role!=='player'||!who.accountId||typeof b.activityVisible!=='boolean'||!['home','book','common-book','center','gallery'].includes(b.activityPage))return;
 const key=JSON.stringify([who.accountId,who.deviceSessionId||who.sessionId||b.token,who.spaceId,b.streamer||'papa']),now=Date.now(),previous=activityLast.get(key);
 if(previous&&now-previous.at<120000&&previous.page===b.activityPage&&previous.visible===b.activityVisible)return;
 activityLast.delete(key);activityLast.set(key,{at:now,page:b.activityPage,visible:b.activityVisible});while(activityLast.size>128)activityLast.delete(activityLast.keys().next().value);
 const work=(async()=>{try{const actorKey=await hash(String(who.deviceSessionId||who.sessionId||b.token));await api('/rest/v1/rpc/papa_activity_record',{requested_space:who.spaceId||'space-001',requested_room:b.streamer||'papa',requested_actor_key:actorKey,page_name:b.activityPage,is_visible:b.activityVisible,actor_context:{role:who.role,account_id:who.accountId,space_id:who.spaceId||'space-001',player_id:who.playerId}});}catch{ /* Observational failure must not reject/replay a business operation. */ }})();
 if(typeof EdgeRuntime!=='undefined'&&EdgeRuntime.waitUntil)EdgeRuntime.waitUntil(work);
}
const eventTotals=new Map();
async function eventTotal(room:any,global:boolean){const key=JSON.stringify([room.spaceId,room.id,global]),cached=eventTotals.get(key);if(cached&&Date.now()-cached.at<60000)return cached.total;const total=await api('/rest/v1/rpc/papa_event_total',{room_id:room.id,include_global:global});if(typeof total!=='number'||!Number.isSafeInteger(total)||total<0)throw Error('操作歷史頁數尚未確認');if(eventTotals.size>=128)eventTotals.delete(eventTotals.keys().next().value);eventTotals.set(key,{at:Date.now(),total});return total;}
const publicRoutes=createPublicRoutes({api});
const themeApi=createThemeApi({api,publicBase:SB_URL,isSuper,isManager,managerRoom,
 storage:(path:string,init:any)=>fetch(SB_URL+path,{...init,headers:{apikey:KEY,Authorization:'Bearer '+KEY,...(init.headers||{})}})});
const publicAppHomes=createPublicAppHomes({api});
const zodiacApi=createZodiacApi({api:(path:string,body?:unknown)=>api(path,body),env:(k:string)=>Deno.env.get(k)});
// Created on first platform use so isolated handler harnesses need no extra globals.
let spacePricingInstance:any=null;
const spacePricing=()=>spacePricingInstance||=createSpacePricing({api:(path:string,body?:unknown)=>api(path,body),log:(message:string)=>console.warn(message)});
let managementProvisionInstance:any=null;
const managementProvision=()=>managementProvisionInstance||=createManagementProvision({api:(path:string,body?:unknown)=>api(path,body),defaults:DEFAULTS,adminUser:ADMIN||null});
Deno.serve(async req=>{const operationAttempt={started:false};let receiptedRequest=false,activityRequest:any=null;if(req.method==='OPTIONS')return new Response(null,{headers:cors});const respond=(data:any,status=200)=>{if(status===200&&activityRequest)observeActivity(activityRequest.body,activityRequest.who);return new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});};try{if(req.method!=='POST')return respond({error:'Method not allowed'},405);const b=await req.json();receiptedRequest=!!(b.operationId&&(b.op==='mutate'&&scopedOperationalAction(b.action)||['requestsBatch','ownQueueBatch'].includes(b.op)));if(b.op==='releaseInfo')return respond({version:'11.02-CARRY.1',carryPending:1,queueVoid:1,catalogMasterSync:1,playerAllNotices:1,callLinkReady:1,pushPerRecipient:1,queueCall:1,queueKindChange:1,pushUrgency:1,pushDiagnostic:1,themeBannerColors:1,themeCardAlpha:1,themeGradients:30,pricingEngine:2,hallPricing:1,spaceOperations:1,cancelSettlement:1,managementProvision:1,homepageThemes:1,themeDivider:1,themeDecorMotion:1,spaceCenterDirectory:1,notificationFinal:1,platformDirectory:1,platformManagement:2,managementDisplayNumbers:1,topLayerFeedback:1,weightedSongCredits:1,compactMenu:1,publicAppHomes:1,pwaInstallSource:1,publicLinks:1,publicLobby:1,medalProgress:1,medalManagement:4,medalEvidence:1,cleanerPlayerDice:1,playerDiceOnly:1,medalRevocation:1,badgeRules:2,achievements:true,activityMonitoring:true,cardVideo:true,operationReceipts:true,conditionalCatalogMetadata:true,messageCenterV2:true,scopedRealtimeV2:false,nativeApps:false});if(b.op==='publicRouteResolve')return respond(await publicRoutes.resolve(b.path));if(b.op==='publicRouteInfo')return respond(await publicRoutes.info(b));if(b.op==='publicAppHomes')return respond(await publicAppHomes.list(b));if(b.op==='publicAppHome')return respond(await publicAppHomes.one(b));if(b.op==='publicLobbyRooms')return respond(await publicLobbyRooms(b));if(b.op==='publicLobbySongs')return respond(await catalogOperation(b,null));if(b.op==='publicHallTheme')return respond(await themeApi.hallPublic(b));const credentialOperation=['deviceRefresh','deviceLogout','deviceSwitchSpace','deviceSpacePreferences'].includes(b.op),who=credentialOperation?null:await actor(b.token||'',['platformManagementSession','platformAccounts','platformProvisionStreamer','platformStreamerLogin','platformStreamerLoginStatus','platformSpaceReadiness','platformDeleteReview','platformDelete','platformSpaceDirectory','platformManageSpace','platformManagementDirectory','platformManagementDetail','platformManagementDependencies','platformStreamerSave','platformDirectory','spaces','spaceResolve','spaceEntry','nativePushRegister','nativePushDisable','publicRouteSettings','publicRouteCheck','publicRouteSave'].includes(b.op)?null:b.streamer||'papa'),t=new Date().toISOString();
 if(typeof b.op==='string'&&b.op.startsWith('platform')&&b.op!=='platformManagementSession'&&(!isSuper(who)||!who.accountId))throw Error('平台管理中心僅限總裁帳號');
 if(who?.role==='streamer_admin'){
  const permission=managerPermissionRequirement(b);
  if(permission&&await api('/rest/v1/rpc/papa_management_room_permission',{subject:who.accountId,requested_streamer:who.streamer_id,permission_name:permission})!==true)throw Error('你沒有操作此功能的授權');
 }
 if(['nativePushRegister','nativePushDisable'].includes(b.op))return respond(await nativePushOperation(b,who));
 if(b.op==='publicRouteSettings')return respond(await publicRoutes.settings(who,b));
 if(b.op==='publicRouteCheck')return respond(await publicRoutes.check(who,b));
 if(b.op==='publicRouteSave'){if(Deno.env.get('PUBLIC_ROUTES_READ_ONLY')==='true')throw Error('專屬網址目前暫停修改，既有網址與分享仍可使用');return respond(await publicRoutes.save(who,b));}
 activityRequest={body:b,who};
 if(b.op==='activityPage'){if(!isSuper(who)||!who.accountId)throw Error('只有 PA Party總裁可查看活動');const room=await catalogRoom(who,b.streamer||'papa'),space=room.spaceId||'space-001';if(b.spaceId!==undefined&&b.spaceId!==space||!Number.isInteger(b.page??0)||(b.page??0)<0||(b.page??0)>100000)throw Error('活動頁碼或範圍不正確');const result=await api('/rest/v1/rpc/papa_activity_page',{requested_space:space,requested_room:room.id,actor_context:{role:who.role,account_id:who.accountId,space_id:space},page_number:b.page??0});if(result?.version!==1||result.spaceId!==space||result.page!==(b.page??0)||result.pageSize!==50||!Array.isArray(result.rows)||result.rows.length>50)throw Error('活動資料尚未確認');return respond({...result,rows:result.rows.map((r:any)=>({player_id:r.player_id,streamer_id:r.streamer_id,page:r.page,last_seen:r.last_seen,online:r.online}))});}
 // Homepage themes: every write below re-checks role, room/space and plan.
 if(b.op==='zodiacDaily')return respond(await zodiacApi.get(who,b));
 if(b.op==='themeAccess')return respond(await themeApi.access(who,b));
 if(b.op==='themeUpload')return respond(await themeApi.upload(who,b));
 if(b.op==='themeCleanup')return respond(await themeApi.cleanup(who,b));
 if(b.op==='hallThemeEdit')return respond(await themeApi.hallEdit(who,b));
 if(b.op==='hallThemeSave')return respond(await themeApi.hallSave(who,b));
 if(b.op==='themePlans')return respond(await themeApi.plans(who,b));
 if(b.op==='uploadVideo'){
  if(!isManager(who))throw Error('只有管理員能上傳');await managerRoom(who,b.streamer||'papa');
  if(typeof b.video!=='string'||b.video.length>Math.ceil(20*1024*1024/3)*4||!['video/mp4','video/webm'].includes(b.mime))throw Error('影片僅支援 MP4／WebM，最多 20 MB');
  const binary=Uint8Array.from(atob(b.video),c=>c.charCodeAt(0));if(!validCardUpload(binary,b.mime))throw Error('影片格式或大小不正確');
  const path=crypto.randomUUID()+(b.mime==='video/mp4'?'.mp4':'.webm'),r=await fetch(SB_URL+'/storage/v1/object/papa-card-media/'+path,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':b.mime},body:binary});
  if(!r.ok)throw Error('影片上傳失敗');return respond({url:SB_URL+'/storage/v1/object/public/papa-card-media/'+path});
 }
 if(b.op==='achievementCollection'){
  if(!who?.accountId)throw Error('請重新登入');const room=await catalogRoom(who,b.streamer||'papa'),space=room.spaceId||'space-001';
  if(!['room','global','global_single','global_streamers','global_total','songs_room','songs_global','rooms','gallery','mine'].includes(b.view)||typeof(b.query??'')!=='string'||(b.query??'').length>100||!Number.isInteger(b.page??0)||(b.page??0)<0||(b.page??0)>100000||b.playerKey!==undefined&&!/^[a-f0-9]{32}$/.test(b.playerKey)||b.room!==undefined&&(typeof b.room!=='string'||b.room.length>200))throw Error('勳章查詢不正確');
  return respond(await api('/rest/v1/rpc/papa_achievement_collection',{requested_space:space,requested_room:room.id,actor_context:{role:who.role,account_id:who.accountId,space_id:space,player_id:who.role==='player'?who.playerId:null,actor_streamer_id:who.role==='streamer_admin'?who.streamer_id:null},view_mode:b.view,query_text:b.query??'',page_number:b.page??0,public_player:b.playerKey??null,target_room:b.room??null}));
 }
  if(['achievements','achievementVisibility','achievementPublicSet','achievementManagement','achievementManualGrant','achievementManualGrantBatch','achievementRevoke'].includes(b.op)){
  if(!who?.accountId)throw Error('請重新登入');
  const room=await catalogRoom(who,b.streamer||'papa'),space=room.spaceId||'space-001';
  if(b.spaceId!==undefined&&b.spaceId!==space)throw Error('勳章空間不正確');
  const common={requested_space:space,requested_room:room.id,actor_context:{role:who.role,account_id:who.accountId,space_id:space,player_id:who.role==='player'?who.playerId:null,actor_streamer_id:who.role==='streamer_admin'?who.streamer_id:null}};
  if(b.op==='achievementPublicSet'){
    throw Error('勳章顯示方式由主播統一管理');
  }
   if(b.op==='achievementManagement'){
    if(!isManager(who)||!['catalog','recipients','candidates','recipientRooms','evidence'].includes(b.view)||typeof(b.query??'')!=='string'
     ||(b.query??'').length>100||!Number.isInteger(b.page??0)||(b.page??0)<0||(b.page??0)>100000
     ||b.view!=='catalog'&&(typeof b.code!=='string'||!/^[a-z0-9_]{1,40}$/.test(b.code))
     ||b.view==='recipientRooms'&&!isSuper(who)
     ||['recipientRooms','evidence'].includes(b.view)&&(typeof b.playerKey!=='string'||!/^[a-f0-9]{32}$/.test(b.playerKey))
     ||b.view==='evidence'&&b.evidenceKey!==undefined&&(typeof b.evidenceKey!=='string'||!/^[a-f0-9]{32}$/.test(b.evidenceKey)))throw Error('勳章管理查詢不正確');
    const result=await api('/rest/v1/rpc/papa_achievement_management',{...common,actor_context:{...common.actor_context,management_subject:['recipientRooms','evidence'].includes(b.view)?b.playerKey:null,management_evidence:b.view==='evidence'?b.evidenceKey??null:null},requested_view:b.view,requested_code:b.code??null,query_text:b.query??'',page_number:b.page??0});
    if(result?.version!==1||result.scope?.spaceId!==space||result.scope?.streamerId!==room.id
     ||!Array.isArray(result.rows)||result.rows.length>(b.view==='catalog'?100:20))throw Error('勳章管理範圍尚未確認');
    return respond(result);
   }
   if(b.op==='achievementRevoke'){
    if(!isManager(who)||typeof b.code!=='string'||!/^[a-z0-9_]{1,40}$/.test(b.code)
     ||typeof b.awardKey!=='string'||!/^[a-f0-9]{32}$/.test(b.awardKey)||typeof b.reason!=='string'||b.reason.trim().length<4||b.reason.length>500)throw Error('勳章摘除資料不正確');
    const result=await api('/rest/v1/rpc/papa_achievement_revoke',{...common,requested_code:b.code,requested_award:b.awardKey,requested_reason:b.reason.trim()});
    if(result?.ok!==true||typeof result.alreadyRevoked!=='boolean')throw Error('勳章摘除結果尚未確認');return respond(result);
   }
   if(b.op==='achievementManualGrantBatch'){
    if(b.certificationAt!==undefined&&(typeof b.certificationAt!=='string'||!Number.isFinite(Date.parse(b.certificationAt))||Date.parse(b.certificationAt)>Date.now()))throw Error('原達成時間不正確');
    if(!isManager(who)||!Array.isArray(b.playerIds)||b.playerIds.length<1||b.playerIds.length>50
     ||new Set(b.playerIds).size!==b.playerIds.length||b.playerIds.some((p:any)=>typeof p!=='string'||p.length<1||p.length>200)
     ||typeof b.code!=='string'||!/^[a-z0-9_]{1,40}$/.test(b.code)||typeof b.reason!=='string'||b.reason.trim().length<4||b.reason.length>500
     ||b.showDay!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(b.showDay))throw Error('批量勳章授予資料不正確');
    const result=await api('/rest/v1/rpc/papa_achievement_manual_grant_batch',{...common,actor_context:{...common.actor_context,certification_at:b.certificationAt??null},requested_players:b.playerIds,requested_code:b.code,requested_reason:b.reason.trim(),requested_show_day:b.showDay??null});
    if(result?.ok!==true||!Number.isInteger(result.granted)||!Number.isInteger(result.alreadyRecorded)||result.granted<0||result.alreadyRecorded<0||result.granted+result.alreadyRecorded!==b.playerIds.length)throw Error('批量授予結果尚未確認');
    return respond(result);
   }
  if(b.op==='achievementManualGrant'){
   if(b.certificationAt!==undefined&&(typeof b.certificationAt!=='string'||!Number.isFinite(Date.parse(b.certificationAt))||Date.parse(b.certificationAt)>Date.now()))throw Error('原達成時間不正確');
   if(!isManager(who)||typeof b.playerId!=='string'||b.playerId.length<1||b.playerId.length>200
    ||typeof b.code!=='string'||!/^[a-z0-9_]{1,40}$/.test(b.code)
    ||typeof b.reason!=='string'||b.reason.trim().length<4||b.reason.length>500
    ||b.showDay!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(b.showDay))throw Error('勳章認證資料不正確');
   const result=await api('/rest/v1/rpc/papa_achievement_manual_grant',{...common,actor_context:{...common.actor_context,certification_at:b.certificationAt??null},requested_player:b.playerId,requested_code:b.code,
    requested_reason:b.reason.trim(),requested_show_day:b.showDay??null});
   if(result?.ok!==true||typeof result.alreadyRecorded!=='boolean')throw Error('勳章認證尚未確認');
   return respond(result);
  }
  if(b.op==='achievementVisibility'){
   if(!isManager(who)||typeof b.code!=='string'||!/^[a-z0-9_]{1,40}$/.test(b.code)||!['public','condition_hidden','hidden','after_award'].includes(b.visibility))throw Error('勳章顯示設定不正確');
   const result=await api('/rest/v1/rpc/papa_achievement_visibility_set',{...common,requested_code:b.code,requested_visibility:b.visibility});
   if(result?.ok!==true)throw Error('勳章設定尚未確認');return respond({ok:true});
  }
  const player=who.role==='player'?who.playerId:b.playerId;
  if(typeof player!=='string'||player.length<1||player.length>200||who.role==='player'&&b.playerId!==undefined&&b.playerId!==player)throw Error('勳章玩家不正確');
  const result=await api('/rest/v1/rpc/papa_achievement_page',{...common,requested_player:player});
  if(result?.version!==1||result.scope?.spaceId!==space||result.scope?.streamerId!==room.id||result.scope?.playerId!==player||!Array.isArray(result.rows)||result.rows.length>100)throw Error('勳章資料尚未確認');
  const rows=result.rows.map((r:any)=>({code:r.code,badgeId:r.badgeId,emoji:r.emoji,scope:r.scope,retired:r.retired,name:r.name,condition:r.condition,lifetime:r.lifetime,visibility:r.visibility,qualified:r.qualified,currentActive:r.currentActive,acquiredAt:r.acquiredAt,expiresAt:r.expiresAt,recorded:r.recorded,manualVerified:r.manualVerified===true,manualAllowed:r.manualAllowed===true,progress:r.progress,revoked:r.revoked===true,revokedAt:r.revokedAt,revocationReason:r.revocationReason,...(isManager(who)?{managementKey:r.managementKey,managementEvidenceKey:r.managementEvidenceKey}:{})}));
  return respond({version:1,scope:{spaceId:space,streamerId:room.id,playerId:player},rows,totalDefinitions:result.totalDefinitions,unlocked:result.unlocked});
 }
 if(b.op==='roomSyncHead')return respond(await roomSyncHead(b,who));
 // The website's 管理登入／玩家登入 picker: open Spaces and their open rooms, names only.
 if(b.op==='portalDirectory'){
  const [rooms,spaces]=await Promise.all([api('/rest/v1/rpc/papa_streamer_directory',{}),api('/rest/v1/papa_spaces?status=eq.active&deleted_at=is.null&select=id,display_name,tenant_kind&order=display_name')]);
  const list=(Array.isArray(spaces)?spaces:[]).map((space:any)=>({id:space.id,name:space.display_name,kind:space.tenant_kind==='independent'?'independent':'hall',
   streamers:(Array.isArray(rooms)?rooms:[]).filter((room:any)=>room.spaceId===space.id&&room.active!==false).map((room:any)=>({slug:room.slug,name:room.display_name}))}))
   .filter((space:any)=>space.streamers.length);
  return respond({spaces:list});
 }
 if(b.op==='entryLegacyRooms'){
  const rooms=await api('/rest/v1/rpc/papa_streamer_directory_in_space',{chosen_space:'space-001'});
  return respond({rooms:rooms.map((room:any)=>({id:room.id,slug:room.slug,display_name:room.display_name}))});
 }
 if(b.op==='platformManagementSession')return respond(await readManagementSession(api,who));
 if(b.op==='platformAccounts')return respond(await managementProvision().accounts(b,who));
 if(b.op==='platformProvisionStreamer')return respond(await managementProvision().provision(b,who));
 if(b.op==='platformStreamerLogin')return respond(await managementProvision().login(b,who));
 if(b.op==='platformStreamerLoginStatus')return respond(await managementProvision().loginStatus(b,who));
 if(b.op==='platformSpaceReadiness')return respond(await managementProvision().readiness(b,who));
 if(b.op==='platformSpacePricing')return respond(await spacePricing().read(b,who));
 if(b.op==='platformSpacePricingSave')return respond(await spacePricing().save(b,who));
 if(b.op==='platformDeleteReview')return respond(await managementProvision().deleteReview(b,who));
 if(b.op==='platformDelete')return respond(await managementProvision().remove(b,who));
 if(b.op==='platformSpaceDirectory'){
  if(!isSuper(who)||!who.accountId)throw Error('平台管理中心僅限總裁帳號');
  if(!['all','hall','independent'].includes(b.category)||typeof b.q!=='string'||b.q.length>100||!Number.isSafeInteger(b.page)||b.page<1||b.page>100000||b.spaceId!=null&&(typeof b.spaceId!=='string'||!b.spaceId||b.spaceId.length>200))throw Error('空間查詢格式不正確');
  return respond(await api('/rest/v1/rpc/papa_space_center_directory',{subject:who.accountId,category:b.category,search_text:b.q,requested_page:b.page,requested_space:b.spaceId||null}));
 }
 if(b.op==='platformManagementDirectory'){
  if(!who?.accountId)throw Error('請先登入');
  if(!['overview','halls','streamers','accounts','cleanup'].includes(b.section)||typeof b.q!=='string'||b.q.length>100||!Number.isInteger(b.page)||b.page<1||b.page>100000)throw Error('管理查詢格式不正確');
  const result=await api('/rest/v1/rpc/papa_management_directory',{subject:who.accountId,section_name:b.section,search_text:b.q,requested_page:b.page});
  if(b.section==='accounts'&&result.rows?.length){
   const numbers=await api('/rest/v1/rpc/papa_management_account_numbers',{subject:who.accountId,requested_accounts:result.rows.map((row:any)=>row.id)});
   result.rows=result.rows.map((row:any)=>({...row,displayNumber:numbers[row.id]||null}));
  }
  if(b.section==='overview'){
   const [rooms,logins]=await Promise.all([api('/rest/v1/rpc/papa_streamer_directory',{}),api('/rest/v1/papa_streamer_accounts?select=enabled&enabled=eq.true')]);
   if(!Array.isArray(rooms)||!Array.isArray(logins))throw Error('主播統計尚未確認');
   const active=rooms.filter((room:any)=>room.active!==false).length,archived=result.summary?.archivedStreamers??0;
   result.summary={...result.summary,registeredStreamers:result.summary?.streamers,activeStreamers:active,inactiveStreamers:Math.max(0,(result.summary?.streamers??rooms.length)-active-archived),enabledStreamerLogins:logins.length};
  }
  return respond(result);
 }
 if(b.op==='platformManageSpace'){
  if(!who?.accountId)throw Error('請先登入');
  if(typeof b.operationId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(b.operationId)||!['create','edit','suspend','restore','membership','archive_streamer','restore_streamer'].includes(b.action)||!b.payload||typeof b.payload!=='object'||Array.isArray(b.payload))throw Error('管理操作格式不正確');
  return respond(await api('/rest/v1/rpc/papa_manage_space',{subject:who.accountId,operation:b.operationId,action_name:b.action,payload:b.payload}));
 }
 if(b.op==='platformManagementDetail'){
  if(!who?.accountId)throw Error('請先登入');
  if(typeof b.spaceId!=='string'||!b.spaceId||b.spaceId.length>200||b.streamerId!=null&&(typeof b.streamerId!=='string'||!b.streamerId||b.streamerId.length>200)||typeof b.q!=='string'||b.q.length>100||!Number.isSafeInteger(b.page)||b.page<1||b.page>100000)throw Error('管理查詢格式不正確');
  const detail=await api('/rest/v1/rpc/papa_management_detail',{subject:who.accountId,requested_space:b.spaceId,requested_streamer:b.streamerId||null,search_text:b.q,requested_page:b.page});
  if(detail.memberships?.length){
   const numbers=await api('/rest/v1/rpc/papa_management_account_numbers',{subject:who.accountId,requested_accounts:[...new Set(detail.memberships.map((member:any)=>member.accountId))]});
   detail.memberships=detail.memberships.map((member:any)=>({...member,displayNumber:numbers[member.accountId]||null}));
  }
  return respond({...detail,canEditSpace:isSuper(who)||detail?.space?.ownerAccountId===who.accountId});
 }
 if(b.op==='platformManagementDependencies'){
  if(!isSuper(who)||!who.accountId)throw Error('僅限平台總裁');
  if(typeof b.spaceId!=='string'||!b.spaceId||b.spaceId.length>200||typeof b.streamerId!=='string'||!b.streamerId||b.streamerId.length>200)throw Error('管理查詢格式不正確');
  return respond(await api('/rest/v1/rpc/papa_management_dependencies',{subject:who.accountId,requested_space:b.spaceId,requested_streamer:b.streamerId}));
 }
 if(b.op==='platformStreamerSave'){
  if(!isSuper(who)||!who.accountId)throw Error('僅限平台總裁');
  if(typeof b.spaceId!=='string'||!b.spaceId||b.spaceId.length>200||typeof b.anchorStreamer!=='string'||!b.anchorStreamer||b.anchorStreamer.length>200||!Number.isSafeInteger(b.revision)||b.revision<0)throw Error('主播資料格式錯誤');
  return respond(await mutateStreamerRegistry({streamer:b.anchorStreamer,spaceId:b.spaceId,revision:b.revision,action:{type:'streamer',data:b.descriptor}},who,t));
 }
 if(b.op==='platformDirectory'){
  if(!isSuper(who)||!who.accountId)throw Error('僅限平台總裁');
  if(typeof b.q!=='string'||b.q.length>100||!['all','active','suspended'].includes(b.status)||!Number.isInteger(b.page)||b.page<1||b.page>100000)throw Error('管理查詢格式不正確');
  return respond(await api('/rest/v1/rpc/papa_platform_directory',{subject:who.accountId,search_text:b.q,status_filter:b.status,requested_page:b.page}));
 }
 if(b.op==='spaceEntry'){
  if(!who?.accountId)throw Error('請先重新登入');
  if(b.slug!=null&&(typeof b.slug!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(b.slug))
   ||b.hostname!=null&&(typeof b.hostname!=='string'||b.hostname.length>253||!/^[a-z0-9][a-z0-9.-]*$/.test(b.hostname)))
   throw Error('空間網址不正確');
  const entry=await api('/rest/v1/rpc/papa_account_space_entry',{
   subject:who.accountId,actor_role:isSuper(who)?'president':who.role,
   chosen_streamer:who.role==='streamer_admin'?who.streamer_id:typeof b.streamer==='string'&&b.streamer.length<=200?b.streamer:null,
   requested_slug:b.slug||null,requested_hostname:b.hostname||null,
   page_limit:Math.max(1,Math.min(100,Math.floor(Number(b.limit)||50))),
   page_offset:Math.max(0,Math.min(10000,Math.floor(Number(b.offset)||0)))});
  return respond({...entry,sessionIdentity:sessionIdentity(who)});
 }
 if(b.op==='spaces'||b.op==='spaceResolve'){
  if(!who?.accountId)throw Error('請先重新登入');
  if(b.op==='spaces')return respond({spaces:await api('/rest/v1/rpc/papa_account_space_list',{subject:who.accountId})});
  if(typeof b.slug!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(b.slug))throw Error('找不到可使用的空間');
  const space=await api('/rest/v1/rpc/papa_account_space_by_slug',{subject:who.accountId,requested_slug:b.slug});
  if(!space)throw Error('找不到可使用的空間');return respond({space});
 }
 if(b.op==='deviceStart'){
  if(!who?.accountId)throw Error('請先重新登入，才能記住此裝置');
  if(typeof b.installationId!=='string'||!/^[a-f0-9-]{36}$/i.test(b.installationId)
   ||!['web','android','desktop','ios'].includes(b.platform))throw Error('裝置資訊不正確');
  const refreshToken='refresh:'+crypto.randomUUID()+crypto.randomUUID();
  const role=who.role==='super_admin'?'president':who.role;
  const registration=await api('/rest/v1/rpc/papa_start_device_session',{
   subject:who.accountId,chosen_installation:b.installationId,chosen_platform:b.platform,
   chosen_version:String(b.appVersion||'').slice(0,64),chosen_role:role,
   chosen_space:who.spaceId||null,chosen_streamer:who.streamer_id||null,
   new_refresh_hash:await hash(refreshToken),chosen_login_id:who.loginId||''});
  if(!registration?.sessionId)throw Error('裝置登入尚未完成');
  return respond({...registration,refreshToken,...(who.role==='player'?{playerId:who.playerId,loginId:who.loginId||''}:{})});
 }
 if(b.op==='deviceSwitchSpace'||b.op==='deviceSpacePreferences'){
  if(typeof b.sessionId!=='string'||!/^[a-f0-9-]{36}$/i.test(b.sessionId)
   ||typeof b.refreshToken!=='string'||!b.refreshToken.startsWith('refresh:')||b.refreshToken.length>200)
   throw Error('裝置登入已到期，請重新登入');
  const current_refresh_hash=await hash(b.refreshToken);
  if(b.op==='deviceSpacePreferences'){
   const preferences=await api('/rest/v1/rpc/papa_read_device_space_preferences',{chosen_session:b.sessionId,current_refresh_hash});
   if(!preferences)throw Error('裝置登入已到期，請重新登入');
   return respond(preferences);
  }
  if(typeof b.slug!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(b.slug)
   ||b.streamer!=null&&(typeof b.streamer!=='string'||!b.streamer.trim()||b.streamer.length>200))
   throw Error('找不到可使用的空間');
  const refreshToken='refresh:'+crypto.randomUUID()+crypto.randomUUID();
  const switched=await api('/rest/v1/rpc/papa_switch_device_space',{
   chosen_session:b.sessionId,current_refresh_hash,requested_slug:b.slug,
   requested_streamer:b.streamer||null,new_refresh_hash:await hash(refreshToken)});
  if(!switched?.sessionId)throw Error('裝置登入已到期，請重新登入');
  return respond({sessionId:switched.sessionId,refreshToken,
   role:switched.role==='president'?'super_admin':switched.role,
   spaceId:switched.spaceId||null,streamerId:switched.streamerId||null,
   spaceSlug:switched.spaceSlug,selectedSpace:switched.selectedSpace,
   selectedStreamerId:switched.selectedStreamerId||null,
   homeSpace:switched.homeSpace||null,lastSpace:switched.lastSpace||null,
   ...(switched.role==='player'?{playerId:switched.playerId,loginId:switched.loginId||''}:{})});
 }
 if(b.op==='deviceRefresh'){
  if(typeof b.sessionId!=='string'||!/^[a-f0-9-]{36}$/i.test(b.sessionId)
   ||typeof b.refreshToken!=='string'||!b.refreshToken.startsWith('refresh:'))
   throw Error('裝置登入已到期，請重新登入');
  const token='device:'+crypto.randomUUID()+crypto.randomUUID(),refreshToken='refresh:'+crypto.randomUUID()+crypto.randomUUID();
  const refreshed=await api('/rest/v1/rpc/papa_refresh_device_access',{
   chosen_session:b.sessionId,old_refresh_hash:await hash(b.refreshToken),
   new_refresh_hash:await hash(refreshToken),new_access_hash:await hash(token)});
  if(!refreshed)throw Error('裝置登入已到期，請重新登入');
  return respond({token,refreshToken,sessionId:refreshed.sessionId,
   role:refreshed.role==='president'?'super_admin':refreshed.role,
   streamerId:refreshed.streamerId,spaceId:refreshed.spaceId,
   ...(Object.hasOwn(refreshed,'homeSpace')?{homeSpace:refreshed.homeSpace,lastSpace:refreshed.lastSpace,
    selectedSpace:refreshed.selectedSpace,selectedStreamerId:refreshed.selectedStreamerId,spaceSlug:refreshed.spaceSlug}:{}),
   ...(refreshed.role==='player'?{playerId:refreshed.playerId,loginId:refreshed.loginId||''}:{}),expiresIn:43200});
 }
 if(b.op==='deviceLogout'){
  if(typeof b.sessionId!=='string'||!/^[a-f0-9-]{36}$/i.test(b.sessionId)
   ||typeof b.refreshToken!=='string'||!b.refreshToken.startsWith('refresh:'))
   throw Error('裝置資訊不正確');
  const revoked=await api('/rest/v1/rpc/papa_revoke_device_with_refresh',{
   chosen_session:b.sessionId,current_refresh_hash:await hash(b.refreshToken)});
  if(!revoked)throw Error('裝置登入已到期，請重新登入');
  return respond({ok:true});
 }
 if(b.op==='logout'){
  if(String(b.token||'').startsWith('device:'))throw Error('請使用裝置登出');
  if(who)await api('/rest/v1/papa_push_subscriptions?session_hash=eq.'+await hash(b.token),undefined,'DELETE');
  if(/^(player|admin|streamer):/.test(b.token||''))
   await api('/rest/v1/papa_v2_sessions?token_hash=eq.'+await hash(b.token),undefined,'DELETE');
  return respond({ok:true});
 }
 if(b.op==='backup'){
  if(!isSuper(who)||!who.accountId)throw Error('僅限 PA Party總裁備份');
  const snapshot=await api('/rest/v1/rpc/papa_president_full_backup',{subject:who.accountId});
  if(snapshot.architecture?.formatVersion!==1)throw Error('備份資料格式錯誤');
  return respond({backup:{...snapshotState(snapshot),architecture:snapshot.architecture},now:t});
 }
 if(b.op==='streamerLogin'){
  // Every open (active) Space; a streamer's own Space comes from the directory.
  const snapshot=await loadCommunicationState(null);let r:any;
  try{r=scopeState(snapshot,b.streamer).currentStreamer;}catch(error){
   // A streamer provisioned in a new Space already has its login, but that
   // Space's operational pages open only with the verified native release.
   // The public directory lists active Spaces only, so a new (suspended) Space
   // is found through the registry and the streamer's own Space mapping.
   const code=String(b.streamer||'').slice(0,200);
   const registry=code?await api('/rest/v1/papa_v2_entities?kind=eq.meta&id=eq.1&select=streamers:data->streamers').catch(()=>null):null;
   const listed=Array.isArray(registry?.[0]?.streamers)?registry[0].streamers.find((room:any)=>room?.id===code||room?.slug===code):null;
   const mapped=listed?.id?await api('/rest/v1/papa_space_streamers?streamer_id=eq.'+encodeURIComponent(String(listed.id))+'&deleted_at=is.null&select=space_id').catch(()=>null):null;
   const home=Array.isArray(mapped)&&mapped.length===1?String(mapped[0]?.space_id||''):'';
   const live=home&&home!=='space-001'?await api('/rest/v1/papa_spaces?id=eq.'+encodeURIComponent(home)+'&deleted_at=is.null&select=id').catch(()=>null):null;
   if(Array.isArray(live)&&live.length===1)
    throw Error('此空間的營運功能尚未開放，開放後即可用同一組代碼與密碼登入');
   throw error;
  }
  const token='streamer:'+crypto.randomUUID()+crypto.randomUUID();
  const sessionHash=await hash(token);
  if(typeof b.password!=='string'||!await api('/rest/v1/rpc/papa_manager_login',{kind:'streamer',room:r.id,password:b.password,auth_user:ADMIN||null,session_hash:sessionHash}))throw Error('主播密碼不正確、尚未啟用或嘗試過多，請稍後再試');
  const identity=await api('/rest/v1/rpc/papa_bind_verified_legacy_session',{session_hash:sessionHash});
  if(identity?.role!=='streamer_admin'||identity?.streamerId!==r.id)throw Error('主播登入身分尚未完成設定');
  return respond({token,role:'streamer_admin',streamerId:r.id,streamerSlug:r.slug,expiresIn:43200,legacy:true});
 }
 if(b.op==='platformStreamerCredentials'){
  if(!isSuper(who)||!who.accountId)throw Error('僅限平台總裁');
  if(typeof b.streamerId!=='string'||!b.streamerId||b.streamerId.length>200||typeof b.spaceId!=='string'||!b.spaceId||b.spaceId.length>200)throw Error('主播資料格式錯誤');
  const room=await managerRoom(who,b.streamerId);if((room.spaceId||'space-001')!==b.spaceId)throw Error('主播不屬於選擇的廳');const rows=await api('/rest/v1/papa_streamer_accounts?select=enabled&streamer_id=eq.'+encodeURIComponent(room.id)+'&limit=1');
  if(!Array.isArray(rows)||rows.length>1||rows[0]&&typeof rows[0].enabled!=='boolean')throw Error('登入設定尚未確認');
  return respond({exists:rows.length===1,enabled:rows[0]?.enabled===true});
 }
 if(b.op==='streamerAccounts'){if(!isSuper(who))throw Error('僅限 PA Party總裁');return respond({accounts:await api('/rest/v1/papa_streamer_accounts?select=streamer_id,enabled,updated_at')});}
 if(b.op==='setStreamerAccount'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');const target=await managerRoom(who,b.streamer||'papa'),room=target.id;
  // New Spaces keep login, Account and authorization together: only the management centre changes them.
  if((target.spaceId||'space-001')!=='space-001')throw Error('新空間的主播登入尚未開放在這裡設定，請到管理中心設定');
  if(b.password!=null&&typeof b.password!=='string')throw Error('密碼格式不正確');
  const result=await api('/rest/v1/rpc/papa_manage_streamer_login',{room,password:b.password||null,active:b.enabled===true,auth_user:ADMIN||null});managerPasswordError(result,'streamer');return respond({ok:true});
 }
 if(b.op==='adminLogin'){
  const token='admin:'+crypto.randomUUID()+crypto.randomUUID();
  const sessionHash=await hash(token);
  if(typeof b.password!=='string'||!await api('/rest/v1/rpc/papa_manager_login',{kind:'president',room:null,password:b.password,auth_user:ADMIN||null,session_hash:sessionHash}))throw Error('總裁密碼不正確或嘗試過多，請稍後再試');
  const identity=await api('/rest/v1/rpc/papa_bind_verified_legacy_session',{session_hash:sessionHash});
  if(identity?.role!=='president')throw Error('總裁登入身分尚未完成設定');
  return respond({token,role:'super_admin',expiresIn:43200,legacy:true});
 }
 if(b.op==='refreshAdmin')throw Error('請使用總裁密碼重新登入');
 if(b.op==='changeManagerPassword'){
  if(!isManager(who))throw Error('請先登入管理');
  if(typeof b.currentPassword!=='string'||typeof b.newPassword!=='string')throw Error('請填寫目前密碼及新密碼');
  const kind=isSuper(who)?'president':'streamer',room=isSuper(who)?null:who.streamer_id;
  const result=await api('/rest/v1/rpc/papa_change_manager_password',{kind,room,current_password:b.currentPassword,new_password:b.newPassword,auth_user:ADMIN||null,session_hash:await hash(b.token)});
  managerPasswordError(result,kind);return respond({ok:true,signOut:true});
 }
 if(b.op==='upload'){if(!isManager(who))throw new Error('只有管理員能上傳');await managerRoom(who,b.streamer||'papa');const binary=Uint8Array.from(atob(b.image),c=>c.charCodeAt(0));if(binary.length>3145728||b.mime!=='image/webp')throw new Error('請使用壓縮後圖片');const path=crypto.randomUUID()+'.webp',r=await fetch(SB_URL+'/storage/v1/object/papa-photos/'+path,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'image/webp'},body:binary});if(!r.ok)throw new Error('圖片上傳失敗');return respond({url:SB_URL+'/storage/v1/object/public/papa-photos/'+path});}
 if(b.op==='favoriteAudience'){
  if(!isManager(who)||!who.accountId)throw Error('請先登入管理');
  const room=await catalogRoom(who,b.streamer||'papa',true),space=room.spaceId||'space-001';
  if(!Array.isArray(b.songIds)||!b.songIds.length||b.songIds.length>50||b.songIds.some((id:any)=>typeof id!=='string'||!id||id.length>200)||!Number.isInteger(b.page??0)||(b.page??0)<0||(b.page??0)>100000||b.songId!==undefined&&(typeof b.songId!=='string'||!b.songIds.includes(b.songId)))throw Error('收藏名單資料不正確');
  return respond(await api('/rest/v1/rpc/papa_song_favorite_audience',{requested_space:space,requested_room:room.id,actor_context:{role:who.role,account_id:who.accountId,space_id:space,actor_streamer_id:who.role==='streamer_admin'?who.streamer_id:null},song_ids:b.songIds,requested_song:b.songId??null,page_number:b.page??0}));
 }
 if(['favoritesPage','favoriteSet','favoriteFlags','favoritesSetBatch'].includes(b.op)){
  if(b.token&&!who)throw Error('登入已到期，請重新登入');
  if(who?.role!=='player'||!who.playerId||!who.accountId)throw Error('請先登入玩家');
  const room=await catalogRoom(who,b.streamer||'papa');
  if((room.spaceId||'space-001')!=='space-001')throw Error('此 Space 的資料頁尚未開放');
  const context={role:'player',account_id:who.accountId,player_id:who.playerId,space_id:room.spaceId||'space-001',streamer_id:room.id};
  const common={requested_space:room.spaceId||'space-001',requested_room:room.id,actor_context:context};
  if(b.op==='favoritesSetBatch'){if(!Array.isArray(b.songIds)||!b.songIds.length||b.songIds.length>50||new Set(b.songIds).size!==b.songIds.length||b.songIds.some((id:any)=>typeof id!=='string'||!id||id.length>128)||typeof b.favorite!=='boolean')throw Error('收藏歌曲清單不正確');return respond(await api('/rest/v1/rpc/papa_song_favorites_set_batch',{...common,song_ids:b.songIds,requested_favorite:b.favorite}));}
  if(b.op==='favoriteSet'){
   if(typeof b.songId!=='string'||!b.songId||b.songId.length>128||typeof b.favorite!=='boolean')throw Error('收藏資料不正確');
   return respond(await api('/rest/v1/rpc/papa_song_favorite_set',{...common,requested_song:b.songId,requested_favorite:b.favorite}));
  }
  if(b.op==='favoriteFlags'){
   if(!Array.isArray(b.songIds)||b.songIds.length>50||new Set(b.songIds).size!==b.songIds.length||b.songIds.some((id:any)=>typeof id!=='string'||!id||id.length>128))throw Error('收藏歌曲清單不正確');
   return respond(await api('/rest/v1/rpc/papa_song_favorite_flags',{...common,song_ids:b.songIds}));
  }
  const page=b.page??0,limit=b.limit??20;
  if(!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(limit)||limit<1||limit>50||page*limit>10000000)throw Error('收藏分頁資料不正確');
  return respond(await api('/rest/v1/rpc/papa_song_favorites_page',{...common,page_limit:limit,page_offset:page*limit}));
 }
 if(b.op==='playerStreamerSummary'||b.op==='playerSongChoices'||b.op==='ownQueuePage'){
  if(who?.role!=='player'||!who.playerId||!who.accountId)throw Error('請先登入玩家');
  const room=await catalogRoom(who,b.streamer||'papa');if((room.spaceId||'space-001')!=='space-001')throw Error('此 Space 的資料頁尚未開放');
  const page=b.page??0,limit=b.limit??20;if(!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(limit)||limit<1||limit>50||page*limit>10000000)throw Error('分頁資料不正確');
  const context={role:'player',account_id:who.accountId,player_id:who.playerId,space_id:room.spaceId||'space-001',streamer_id:room.id};
  if(b.op==='playerStreamerSummary')return respond(await api('/rest/v1/rpc/papa_player_streamer_summary',{requested_space:room.spaceId||'space-001',actor_context:context,page_limit:limit,page_offset:page*limit}));
  if(b.op==='ownQueuePage'){if(limit>20||!['newest','oldest'].includes(b.sort??'newest'))throw Error('待播分頁資料不正確');return respond(await api('/rest/v1/rpc/papa_player_queue_page',{requested_space:room.spaceId||'space-001',actor_context:context,requested_sort:b.sort??'newest',page_limit:limit,page_offset:page*limit}));}
  const q=b.q??'',tags=b.tags??[];if(typeof q!=='string'||q.length>100||!Array.isArray(tags)||tags.length>20||tags.some((t:any)=>typeof t!=='string'||!t||t.length>50)||b.random!==undefined&&typeof b.random!=='boolean')throw Error('歌曲篩選不正確');
  return respond(await api('/rest/v1/rpc/papa_player_song_choices',{requested_space:room.spaceId||'space-001',requested_room:room.id,actor_context:context,query_text:q.trim(),tags,page_limit:b.random?1:Math.min(limit,20),page_offset:b.random?0:page*Math.min(limit,20),random_choice:b.random===true}));
 }
 if(b.op==='operationReceipt'){
  if(!who)throw Error('請先登入');
  if(!b.intent||!(['requestsBatch','ownQueueBatch'].includes(b.intent.op)&&Array.isArray(b.intent.rows)||b.intent.op==='mutate'&&scopedOperationalAction(b.intent.action)))throw Error('送出結果範圍不正確');
  if(who.role==='player'&&(b.intent.op==='mutate'&&!['request','wish','cancelOwn','replaceOwn'].includes(b.intent.action.type)))throw Error('請先登入管理');
  const room=await catalogRoom(who,b.streamer||'papa',true),proof=await operationProof(b,who,room,b.intent),result=await lookupOperation(proof,room);
  return respond({committed:result.committed,...(result.committed?{revision:result.revision}:{})});
 }
 if(b.op==='ownQueueQuote'){
  if(who?.role!=='player'||!who.playerId||!who.accountId)throw Error('請先登入玩家');
  validateOwnQueueBatch([{...b.choice,operation:'replace'}]);
  const room=await catalogRoom(who,b.streamer||'papa');if((room.spaceId||'space-001')!=='space-001')throw Error('此 Space 的資料頁尚未開放');
  const source=await load(true,room.id,room.spaceId||'space-001',null,who.playerId),selection=await catalogSelectionContext(source,room.id,[{type:'ownQueueQuote',data:b.choice}]),scoped=scopeState(selection.state,room.id),quote=ownQueueReplacementQuote(scoped,b.choice,coreActor(who),t);
  return respond({revision:source.revision,quote:{songId:quote.songId,title:quote.title,artist:quote.artist,kind:quote.kind,creditCost:quote.creditCost,price:quote.price,double:quote.double,items:quote.items}});
 }
 if(b.op==='ownQueueBatch'){
  if(who?.role!=='player'||!who.playerId||!who.accountId)throw Error('請先登入玩家');
  if(!Number.isSafeInteger(b.revision)||b.revision<0||!Array.isArray(b.jobs)||!b.jobs.length||b.jobs.length>10||new Set(b.jobs.map((j:any)=>j?.streamer)).size!==b.jobs.length||b.jobs.some((j:any)=>!j||typeof j.streamer!=='string'||!j.streamer||j.streamer.length>200)||b.jobs.reduce((n:number,j:any)=>n+(j.rows?.length||0),0)>50)throw Error('待播批次資料不正確');
  for(const job of b.jobs)validateOwnQueueBatch(job.rows);
  const results:any[]=[],resolvedRooms=new Set<string>();let checkedRevision=false;
  for(const job of b.jobs){let commitStarted=false;try{
   const room=await catalogRoom(who,job.streamer,true);if((room.spaceId||'space-001')!=='space-001'||(room.spaceId||'space-001')!==(who.spaceId||'space-001'))throw Error('主播不屬於目前空間');
   if(resolvedRooms.has(room.id))throw Error('同一批不能重複指定同一位主播');resolvedRooms.add(room.id);
   const receipt=b.operationId?await operationProof(b,who,room,{op:b.op,rows:job.rows}):null;
   if(receipt){receipt.attempt=operationAttempt;const existing=await lookupOperation(receipt,room);if(existing.committed){results.push({streamer:job.streamer,ok:true,count:job.rows.length,revision:existing.revision});continue;}}
   const source=await load(true,room.id,room.spaceId||'space-001',null,who.playerId);
   if(!checkedRevision){if(source.revision!==b.revision)throw revisionConflictError();checkedRevision=true;}
   const selection=await catalogSelectionContext(source,room.id,job.rows.filter((r:any)=>r.operation==='replace').map((data:any)=>({type:'replaceOwn',data})));
   const next=selection.finish(applyOwnQueueBatch(selection.state,job.rows,coreActor(who),t,room.id));
   commitStarted=true;const committed=await commit(source,next,{role:'player',account_id:who.accountId,player_id:who.playerId,space_id:room.spaceId||'space-001',actor_streamer_id:null,streamer_id:room.id,roomScoped:true,receipt,action:'ownQueueBatch'});
   results.push({streamer:job.streamer,ok:true,count:job.rows.length,revision:committed.revision});
  }catch(error){const unknown=commitStarted&&error.rpcRejected!==true;results.push({streamer:job.streamer,ok:false,...(unknown?{unknown:true}:{}),error:unknown?'結果待確認，請先查看待播，避免重複送出':error.message||'操作失敗'});}}
  return respond({results});
 }
 if(b.op==='requestsBatch'||b.op==='requestBatchQuote'){
  if(who?.role!=='player'||!who.playerId||!who.accountId)throw Error('請先登入玩家');
  if(!Number.isSafeInteger(b.revision)||b.revision<0||!Array.isArray(b.jobs)||!b.jobs.length||b.jobs.length>10||new Set(b.jobs.map((j:any)=>j?.streamer)).size!==b.jobs.length||b.jobs.some((j:any)=>!j||typeof j.streamer!=='string'||!j.streamer||j.streamer.length>200)||b.jobs.reduce((n:number,j:any)=>n+(j.rows?.length||0),0)>50)throw Error('批次點歌資料不正確');
  for(const job of b.jobs)validateRequestBatch(job.rows);
  const results:any[]=[],resolvedRooms=new Set<string>();let checkedRevision=false;
  for(const job of b.jobs){let commitStarted=false;try{
   const room=await catalogRoom(who,job.streamer);if((room.spaceId||'space-001')!==(who.spaceId||'space-001'))throw Error('主播不屬於目前空間');
   if(resolvedRooms.has(room.id))throw Error('同一批不能重複指定同一位主播');resolvedRooms.add(room.id);
   const receipt=b.op!=='requestBatchQuote'&&b.operationId?await operationProof(b,who,room,{op:b.op,rows:job.rows}):null;
   if(receipt){receipt.attempt=operationAttempt;const existing=await lookupOperation(receipt,room);if(existing.committed){results.push({streamer:job.streamer,ok:true,count:job.rows.length,revision:existing.revision});continue;}}
   const quoteOnly=b.op==='requestBatchQuote';
   // Existing scoped metadata contains all quote inputs without song lyrics or private notes.
   const source=await load(true,room.id,room.spaceId||'space-001',null,who.playerId);
   if(!checkedRevision){if(source.revision!==b.revision)throw revisionConflictError();checkedRevision=true;}
   const selection=await catalogSelectionContext(source,room.id,job.rows.map((data:any)=>({type:'request',data})));
   const next=selection.finish(applyPlayerRequestBatch(selection.state,job.rows,coreActor(who),t,room.id));
   const oldIds=new Set(source.queue.map((q:any)=>q.id)),quotes=next.queue.filter((q:any)=>!oldIds.has(q.id)).map((q:any)=>({songId:q.songId,title:q.title,kind:q.kind,creditCost:q.creditCost,price:q.price,double:q.double}));
   if(quoteOnly){results.push({streamer:job.streamer,ok:true,revision:source.revision,quotes});continue;}
   if(job.expectedQuotes!==undefined){if(!Array.isArray(job.expectedQuotes)||job.expectedQuotes.length!==quotes.length||quotes.some((q:any,i:number)=>!job.expectedQuotes[i]||['songId','kind','creditCost','price','double'].some(key=>job.expectedQuotes[i][key]!==q[key])))throw Error('歌曲首數或現點價格已變更，請重新確認後送出');}
   commitStarted=true;const committed=await commit(source,next,{role:'player',account_id:who.accountId,player_id:who.playerId,space_id:room.spaceId||'space-001',actor_streamer_id:null,streamer_id:room.id,roomScoped:true,receipt,action:'requestBatch'});
   results.push({streamer:job.streamer,ok:true,count:job.rows.length,revision:committed.revision});
  }catch(error){const unknown=commitStarted&&error.rpcRejected!==true;results.push({streamer:job.streamer,ok:false,...(unknown?{unknown:true}:{}),error:unknown?'結果待確認，請先查看待播，避免重複送出':error.message||'點歌失敗'});}}
  return respond({results});
 }
 if(b.op==='listeningHistoryPage'){
  if(b.token&&!who)throw Error('登入已到期，請重新登入');
  if(!who?.accountId||who.role!=='player'&&!isManager(who))throw Error('請先登入');
  const management=isManager(who),room=await catalogRoom(who,b.streamer||'papa',management);
  
  const playerId=management?b.playerId:who.playerId,page=b.page??0,limit=b.limit??20;
  if(typeof playerId!=='string'||!playerId||playerId.length>128||!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(limit)||limit<1||limit>50||page*limit>10000000)throw Error('常聽歌單分頁資料不正確');
  const context={role:who.role,account_id:who.accountId,player_id:who.playerId||null,actor_streamer_id:who.streamer_id||null,space_id:room.spaceId||'space-001',streamer_id:room.id};
  return respond(await api('/rest/v1/rpc/papa_listening_history_page',{requested_space:room.spaceId||'space-001',requested_room:room.id,requested_player:playerId,actor_context:context,page_limit:limit,page_offset:page*limit}));
 }
 if(b.op==='newPracticePage'){
  const management=b.management===true;
  if(b.management!==undefined&&typeof b.management!=='boolean'||management&&!isManager(who))throw Error('請先登入管理');
  const room=await catalogRoom(who,b.streamer||'papa',management);
  
  const page=b.page??0,limit=b.limit??20;
  if(!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(limit)||limit<1||limit>50||page*limit>10000000)throw Error('新練歌曲分頁資料不正確');
  return respond(await api('/rest/v1/rpc/papa_new_practice_page',{requested_space:room.spaceId||'space-001',requested_room:room.id,management,page_limit:limit,page_offset:page*limit}));
 }
 if(b.op==='nativePlayerEligibility'){
  if(!isSuper(who)||!who?.accountId)throw Error('僅限 PA Party總裁');
  const space=b.spaceId,page=b.page??0,limit=b.limit??20,query=b.query??'';
  if(typeof space!=='string'||!space||space==='space-001'||space.length>200||!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(limit)||limit<1||limit>50||page*limit>10000000||typeof query!=='string'||query.length>100)throw Error('新空間玩家搜尋資料不正確');
  return respond(await api('/rest/v1/rpc/papa_native_player_eligibility_page',{requested_space:space,actor_context:{role:who.role,account_id:who.accountId,space_id:space,streamer_id:null},query_text:query.trim(),page_limit:limit,page_offset:page*limit}));
 }
 if(b.op==='nativePlayerProvision'){
  if(!isSuper(who)||!who?.accountId)throw Error('僅限 PA Party總裁');
  if(typeof b.streamer!=='string'||!b.streamer||b.streamer.length>200||typeof b.spaceId!=='string'||!b.spaceId||b.spaceId==='space-001'||!Number.isSafeInteger(b.revision)||b.revision<0||!Array.isArray(b.rows)||!b.rows.length||b.rows.length>100)throw Error('新空間玩家資料不正確');
  const fields=['accountId','membershipId','name','ids','names','certification','note'];
  if(b.rows.some((row:any)=>!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(key=>!fields.includes(key))||typeof row.name!=='string'||!row.name.trim()||row.name.length>200||['ids','names','certification','note'].some(key=>row[key]!==undefined&&(typeof row[key]!=='string'||row[key].length>1000))))throw Error('新空間玩家欄位不正確');
  const snapshot=await api('/rest/v1/rpc/papa_streamer_registry_snapshot',{requested_room:b.streamer,subject:who.accountId});
  const source=snapshotState(snapshot),space=snapshot.canonicalSpace?.id,room=snapshot.canonicalRoom;
  if(!space||space==='space-001'||space!==b.spaceId||!room)throw Error('玩家資料不屬於所選空間');
  if(source.revision!==b.revision)throw revisionConflictError();
  let next=source;const selections:any[]=[];
  for(const row of b.rows){
   next=mutate(next,{type:'player',streamer:room,data:{name:row.name,ids:row.ids||'',names:row.names||'',certification:row.certification||'',note:row.note||''}},coreActor(who),t);
   selections.push({playerId:next.players[next.players.length-1].playerId,accountId:row.accountId,membershipId:row.membershipId});
  }
  const bindings=buildNativePlayerBindings({spaceId:space,source:scopeState(source,room),changes:stateChanges(source,next,{preserveOrder:true}).changes,eligible:b.rows.map((row:any)=>({accountId:row.accountId,membershipId:row.membershipId,spaceId:space})),selections});
  next=await commit(source,next,{role:who.role,account_id:who.accountId,space_id:space,streamer_id:room,roomWriteScoped:true,action:'playerProvision',player_bindings:bindings});
  return respond({revision:next.revision,created:selections.map(row=>({playerId:row.playerId,name:next.players.find((p:any)=>p.playerId===row.playerId)?.name||''}))});
 }
 // Players of a new (non-聲瑪) Space: each Space keeps its own player list with
 // its own login codes. Independent streamers and the president manage them.
 if(b.op==='spacePlayerLogin'){
  if(who?.playerId)throw Error('請先登出再登入');
  const code=typeof b.loginCode==='string'?b.loginCode.trim().toLowerCase():'';
  if(typeof b.streamer!=='string'||!b.streamer||b.streamer.length>200||!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(code)||typeof b.password!=='string'||!b.password||b.password.length>200)throw Error('玩家代碼或密碼不正確');
  const token='player:'+crypto.randomUUID()+crypto.randomUUID(),sessionHash=await hash(token);
  const identity=await api('/rest/v1/rpc/papa_space_player_login',{requested_room:b.streamer,login_code:code,password:b.password,session_hash:sessionHash});
  if(!identity?.accountId||!identity.playerId||!identity.spaceId)throw Error('玩家代碼或密碼不正確，或嘗試太多次，請稍後再試');
  return respond({token,role:'player',playerId:identity.playerId,spaceId:identity.spaceId,accountId:identity.accountId,loginId:identity.loginId});
 }
 if(b.op==='spacePlayerCreate'||b.op==='spacePlayerAccess'||b.op==='spacePlayerLogins'){
  if(!isManager(who)||!who?.accountId)throw Error('請先登入管理');
  if(typeof b.streamer!=='string'||!b.streamer||b.streamer.length>200)throw Error('找不到主播');
  const room=await managerRoom(who,b.streamer),space=room.spaceId||'space-001';
  if(space==='space-001')throw Error('聲瑪的玩家請使用原本的玩家管理');
  const context={role:who.role,account_id:who.accountId,space_id:space,streamer_id:room.id,actor_streamer_id:who.role==='streamer_admin'?who.streamer_id:null};
  if(b.op==='spacePlayerLogins'){
   // Hall streamers see their players but cannot manage their logins (yet).
   try{return respond({logins:await api('/rest/v1/rpc/papa_space_player_logins',{actor_context:context,requested_room:room.id}),canManage:true});}
   catch(error:any){if(error?.message===MANAGEMENT_PROVISION_MESSAGES.SPACE_PLAYER_ACTOR_INVALID)return respond({logins:[],canManage:false});throw error;}
  }
  const code=typeof b.loginCode==='string'?b.loginCode.trim().toLowerCase():undefined;
  if(code!==undefined&&!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(code))throw Error('玩家登入代碼請用 2～40 個小寫英文、數字、- 或 _');
  const password=b.password===undefined||b.password===null||b.password===''?null:b.password;
  if(password!==null&&(typeof password!=='string'||password.length<4||new TextEncoder().encode(password).length>72||/[\u0000-\u001f\u007f]/u.test(password)))throw Error('密碼需為 4～72 個字元，且不可包含控制字元');
  if(b.op==='spacePlayerCreate'){
   if(typeof b.name!=='string'||!b.name.trim()||b.name.length>200||b.ids!==undefined&&(typeof b.ids!=='string'||b.ids.length>1000)||b.note!==undefined&&(typeof b.note!=='string'||b.note.length>1000))throw Error('玩家資料格式不正確');
   if(!code||!password)throw Error('新增玩家需要登入代碼與密碼');
   if(!Number.isSafeInteger(b.revision)||b.revision<0)throw Error('玩家資料格式不正確');
   const source=await load(true,room.id,space);
   if(source.revision!==b.revision)throw revisionConflictError();
   const next=mutate(source,{type:'player',streamer:room.id,data:{name:b.name,ids:b.ids||'',names:'',certification:'',note:b.note||''}},coreActor(who),t);
   const created=next.players[next.players.length-1];
   // Like commit(): a native room keeps its own settings row, never the legacy alias.
   next.settings=next.streamerSettings?.[room.id]||source.settings;
   const patch=stateChanges(source,next,{preserveOrder:true});
   const changes=patch.changes.map((row:any)=>{if(row.kind!=='players')return row;const {password:_password,...data}=row.data;return {...row,data};});
   const result=await api('/rest/v1/rpc/papa_space_player_create',{expected:source.revision,changes,removed:patch.removed,actor_context:context,notices:[],requested_room:room.id,new_player:created.playerId,login_code:code,password});
   return respond({revision:result.revision,playerId:result.playerId,loginCode:result.loginCode,name:created.name});
  }
  if(typeof b.playerId!=='string'||!b.playerId||b.playerId.length>200||b.enabled!==undefined&&typeof b.enabled!=='boolean'||b.remove!==undefined&&typeof b.remove!=='boolean'||b.remove&&(!Number.isSafeInteger(b.revision)||b.revision<0))throw Error('玩家資料格式不正確');
  return respond(await api('/rest/v1/rpc/papa_space_player_access',{actor_context:context,requested_room:room.id,requested_player:b.playerId,login_code:code??null,password,login_enabled:b.enabled??null,remove:b.remove===true,expected:b.remove?b.revision:null}));
 }
 if(b.op==='playerArchive'||b.op==='playersArchive'){

  if(!isSuper(who)||!who?.accountId)throw Error('只有 PA Party總裁可以封存或恢復玩家');
  const room=await catalogRoom(who,b.streamer||'papa',true);
  
  if(b.op==='playersArchive'){if(!Array.isArray(b.playerIds)||!b.playerIds.length||b.playerIds.length>100||new Set(b.playerIds).size!==b.playerIds.length||b.playerIds.some((id:any)=>typeof id!=='string'||!id||id.length>128)||typeof b.archived!=='boolean'||!Number.isSafeInteger(b.revision)||b.revision<0)throw Error('批次封存資料不正確');return respond(await api('/rest/v1/rpc/papa_players_archive',{requested_space:room.spaceId||'space-001',requested_players:b.playerIds,expected_revision:b.revision,actor_context:{role:'super_admin',account_id:who.accountId,space_id:room.spaceId||'space-001',streamer_id:null,action:b.archived?'playersArchive':'playersRestore'},requested_archived:b.archived}));}
  if(typeof b.playerId!=='string'||!b.playerId||b.playerId.length>128||typeof b.archived!=='boolean'||!Number.isSafeInteger(b.revision)||b.revision<0)throw Error('玩家封存資料不正確');
  const context={role:'super_admin',account_id:who.accountId,space_id:room.spaceId||'space-001',streamer_id:null,action:b.archived?'playerArchive':'playerRestore'};
  return respond(await api('/rest/v1/rpc/papa_player_archive',{requested_space:room.spaceId||'space-001',requested_player:b.playerId,expected_revision:b.revision,actor_context:context,requested_archived:b.archived}));
 }
 if(b.op==='playerManagementPage'){
  if(b.archived!==undefined&&typeof b.archived!=='boolean'||b.archived===true&&!isSuper(who))throw Error('只有 PA Party總裁可以查看已封存玩家');
  if(!isManager(who))throw Error('請先登入管理');
  const room=await catalogRoom(who,b.streamer||'papa',true);
  
  const page=b.page??0,limit=b.limit??20,query=b.query??'';
  if(!Number.isSafeInteger(page)||page<0||!Number.isSafeInteger(limit)||limit<1||limit>50||page*limit>10000000||typeof query!=='string'||query.length>100||!['stored','all'].includes(b.mode))throw Error('玩家搜尋或分頁資料不正確');
  return respond(await api('/rest/v1/rpc/papa_player_management_page_v3',{requested_space:room.spaceId||'space-001',requested_room:room.id,list_mode:b.mode,query_text:query.trim(),page_limit:limit,page_offset:page*limit,archived_filter:b.archived===true,sort_order:checkedListSort(b.sort)}));
 }
 if(b.op==='events'){if(!isManager(who))throw new Error('請先登入管理');const room=await catalogRoom(who,b.streamer||'papa',true),total=await eventTotal(room,isSuper(who)),page=Math.max(0,Math.min(Math.max(0,Math.ceil(total/50)-1),100000,Math.floor(Number(b.page)||0))),result=await api('/rest/v1/rpc/papa_event_page_v2',{room_id:room.id,page_number:page,include_global:isSuper(who),module_filter:null,page_limit:50,page_offset:page*50});return respond({...result,total,page,hasMore:(page+1)*50<total});}
 if(b.op==='pushWorker'){const [config]=await api('/rest/v1/papa_notice_config?id=eq.worker');if(!b.secret||await hash(b.secret)!==await hash(config?.value?.secret||''))throw Error('驗證失敗');await deliverPush();return respond({ok:true});}
 if(CATALOG_OPS.has(b.op))return respond(await catalogOperation(b,who));
 if(typeof CAST_OPS!=='undefined'&&CAST_OPS.includes(b.op))return respond(await broadcastOperation(b,who,await loadCommunicationState(isSuper(who)?null:who?.spaceId||'space-001',b.streamer||'papa')));
 if(typeof ANN_OPS!=='undefined'&&ANN_OPS.includes(b.op))return respond(await announceOperation(b,who,await loadCommunicationState(isSuper(who)?null:who?.spaceId||'space-001',b.streamer||'papa')));
 if(['boardRooms','boardDirectory','boardBlocks','boardUnblock','boardBlock','boardList','boardCreate','boardChange'].includes(b.op))return respond(await boardOperation(b,who,await loadCommunicationState(isSuper(who)?null:who?.spaceId||'space-001',b.streamer||'papa')));
 if(['messageCenter','messageCenterCounts','messageCenterRead','messageCenterPreferences','noticeSound','notifications','noticeDelta','noticeTest','noticeRead','noticePreferences','noticeTarget','pushKey','pushDiagnostic','pushSubscribe','pushUnsubscribe','chatInbox','chatMessages','chatSend','chatRead','chatBlockGet','chatBlockSet','chatMediaSign','chatPin'].includes(b.op)){
  const comm=await loadCommunicationState(isSuper(who)?null:who?.spaceId||'space-001',b.streamer||'papa');
  if(who?.role==='streamer_admin')requireRoom(who,scopeState(comm,b.streamer||'papa').currentStreamer.id);
  if(['chatInbox','chatMessages','chatSend','chatRead','chatBlockGet','chatBlockSet','chatMediaSign','chatPin'].includes(b.op))return respond(await chatOperation(b,who,comm));
  return respond(await notificationOperation(b,who,comm));
 }
 // Most 30-second reads are unchanged. Check the tiny revision row first and
 // retain a periodic forced read on the client for time-dependent displays.
 if(b.op==='read'&&b.token&&!who)throw Error('登入已到期，請重新登入');
 if(b.op==='read'&&(b.accountingDay===undefined||b.accountingDay===accountingDay(t,Number.isInteger(b.accountingRolloverHour)&&b.accountingRolloverHour>=0&&b.accountingRolloverHour<24?b.accountingRolloverHour:19))&&Number.isInteger(b.revision)&&b.revision>=0&&b.signatures&&typeof b.signatures==='object'&&!Array.isArray(b.signatures)&&Object.keys(b.signatures).length){
  const [row]=await api('/rest/v1/papa_v2_revision?id=eq.1&select=revision&limit=1');
  if(row&&Number(row.revision)===b.revision){
   const comm=await loadCommunicationState(isSuper(who)?null:who?.spaceId||spaceHint(b.spaceId)||'space-001',b.streamer||'papa',true).catch(()=>null);
   if(comm){const room=scopeState(comm,b.streamer||'papa').currentStreamer;requireRoom(who,room.id);if(!room.active&&!isManager(who))throw Error('主播頁暫未開放');return respond({state:{},now:t,ready:true});}
  }
 }
 if(b.op==='accountingSummary'){
  const room=await managerRoom(who,b.streamer||'papa');
  if(typeof b.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.day))throw Error('帳務日期不正確');
  return respond({summary:await accountingSummary(room,b.day)});
 }
 if(b.op==='mutate'&&!who)throw Error('請先登入');
 if(b.op==='mutate'&&who?.role==='player'&&!['request','wish','self','cancelOwn','replaceOwn'].includes(b.action?.type))throw Error('請先登入管理');
 if(b.op==='mutate'&&b.action?.type==='streamer')return respond(await mutateStreamerRegistry(b,who,t));
 if(b.op==='songSearch'){const room=await catalogRoom(who,b.streamer||'papa',true);const query=String(b.query||'').trim();if(query.length>100)throw Error('搜尋文字過長');return respond({songs:query?await api('/rest/v1/rpc/papa_song_search_in_space',{query_text:query,requested_space:room.spaceId||'space-001',page_limit:100}):[]});}
 const roomScoped=b.op==='mutate'&&scopedOperationalAction(b.action);
 if(b.op==='import'&&(!isManager(who)||!['players','songs','crowns'].includes(b.kind)))throw Error('匯入類型或權限不正確');
 if(b.op==='migrate'&&(!isSuper(who)||!who.accountId||(b.streamer||'papa')!=='papa'))throw Error('僅限總裁在原始主播空間移轉舊資料');
 const draftOperation=['draftStart','publish'].includes(b.op);
 let draftScope:any=null;
 if(draftOperation){
  if(!isSuper(who)||!who.accountId)throw Error('僅限 PA Party總裁');
  draftScope=await catalogRoom(who,b.streamer||'papa',true);
  if((draftScope.spaceId||'space-001')!=='space-001')throw Error('此 Space 的資料頁尚未開放');
  if(b.op==='publish')validateRoomDraft(b.journal,{spaceId:draftScope.spaceId||'space-001',streamerId:draftScope.id},b.baseRevision);
 }
 const roomImport=b.op==='import';
 const roomWriteScoped=roomImport||b.op==='publish'||b.op==='mutate'&&!roomScoped&&scopedRoomMutationAction(b.action);
 // The legacy whole-platform snapshot stays a 聲瑪 (space-001) path. Any other
 // open Space is served only through Space-scoped snapshots and native commits.
 let businessSpace=draftScope?.spaceId||who?.spaceId||spaceHint(b.spaceId);
 // A visitor (or the president) opening a room page without a Space hint: use
 // the room's own open Space; the client sends the hint on every later request.
 if(!businessSpace){
  businessSpace='space-001';
  if((!who||isSuper(who))&&b.op==='read'&&typeof b.streamer==='string'&&b.streamer&&b.streamer!=='papa'){
   const rooms=await api('/rest/v1/rpc/papa_streamer_directory',{}),room=Array.isArray(rooms)?rooms.find((r:any)=>r.slug===b.streamer||r.id===b.streamer):null;
   if(room?.spaceId)businessSpace=room.spaceId;
  }
 }
 if(businessSpace!=='space-001'&&!(['read','failedRequest'].includes(b.op)||roomScoped||roomWriteScoped))throw Error('此 Space 的資料頁尚未開放');
 const selectedWriteSongs=roomWriteScoped&&b.action?.type==='song'&&typeof b.action?.data?.songId==='string'&&!b.action.data.remove?[b.action.data.songId]:[];
 const actionPlayer=b.op==='mutate'&&(b.action?.data?.player_id??b.action?.data?.playerId);
 const quotaPlayer=who?.role==='player'?who.playerId:isManager(who)?typeof actionPlayer==='string'?actionPlayer:typeof b.profilePlayerId==='string'?b.profilePlayerId:null:null;
 const s=await load(['read','failedRequest','search','login'].includes(b.op)||roomScoped||draftOperation,draftScope?.id||b.streamer||'papa',businessSpace,roomWriteScoped&&!draftOperation?selectedWriteSongs:null,quotaPlayer);
 if(b.op==='draftStart')return respond({draft:{state:s,journal:createRoomDraft(s,draftScope.id),baseRevision:s.revision},now:t});
 if(b.op==='failedRequest'){if(who?.role!=='player')throw new Error('請先登入玩家');const room=scopeState(s,b.streamer||'papa'),p=room.players.find((p:any)=>p.playerId===who.playerId);if(!room.currentStreamer.active||!p)throw new Error('找不到玩家');if(p.archived)return respond({counted:false});const selection=await catalogSelectionContext(s,room.currentStreamer.id,[{type:'failedRequest',data:b}]);const quote=quoteSong(scopeState(selection.state,room.currentStreamer.id),b.songId,b,who.playerId,t),full=!canRequestSaved(room,t,quote.creditCost,who.playerId);if(!full)return respond({counted:false});try{venuePolicySavedSnapshot(room,who.playerId,quote.creditCost);}catch{return respond({counted:false});}const counted=await api('/rest/v1/rpc/papa_record_failed_request',{room_id:room.currentStreamer.id,player_id:who.playerId,song_id:b.songId,bucket:hourKey(t)});schedulePush(room.currentStreamer.id,['__admin__',who.playerId]);return respond({counted});}if(b.op==='login'){if(who?.playerId)throw new Error('請先登出再登入');const p=s.players.find((p:any)=>p.playerId===b.playerId);if(!p||String(p.password||'')!==String(b.password||''))throw new Error('玩家密碼不正確');const token='player:'+crypto.randomUUID()+crypto.randomUUID(),sessionHash=await hash(token);await api('/rest/v1/papa_v2_sessions',{token_hash:sessionHash,player_id:p.playerId,login_id:p.ids.includes(b.loginId)?b.loginId:'',expires_at:new Date(Date.now()+30*86400000).toISOString()});const identity=await api('/rest/v1/rpc/papa_bind_verified_legacy_session',{session_hash:sessionHash});if(identity?.role!=='player'||identity?.spaceId!=='space-001')throw new Error('玩家登入身分尚未完成設定');return respond({token});}
 if(b.op==='search'){return respond({players:b.query?.trim()?playerSearch(s,b.query,true).slice(0,20).map((p:any)=>({playerId:p.playerId,name:p.name,ids:p.ids,hasPassword:!!p.password})):[]});}
 const project=async(value:any)=>{try{const base=leanSongView(managementView(publicView(value,coreActor(who),t,b.streamer||'papa'),who)),[rows,summary]=await Promise.all([b.op==='read'?readCatalogMetadata(base.currentStreamer,!Number.isSafeInteger(b.revision)||b.revision<0):api('/rest/v1/rpc/papa_catalog_song_metadata_in_space',{room_id:base.currentStreamer.id}),accountingSummary(base.currentStreamer,null)]),view={...catalogMetadataView(base,rows,isManager(who)),summary},entries=Object.entries(view),hashes=await Promise.all(entries.map(([,v])=>hash(JSON.stringify(v)))),signatures:any={},delta:any={};entries.forEach(([key,v],i)=>{signatures[key]=hashes[i];if(b.signatures?.[key]!==signatures[key])delta[key]=v;});return {state:delta,signatures,now:t,ready:value.schemaVersion>=3,...(who?.accountId?{sessionIdentity:sessionIdentity(who)}:{})};}catch(error){throw unknownOperationOutcome(error);}};
 const receipt=roomScoped&&b.operationId?await operationProof(b,who,scopeState(s,b.streamer||'papa').currentStreamer,{op:'mutate',action:b.action}):null;
 if(receipt){receipt.attempt=operationAttempt;receipt.quota_player=quotaPlayer;if(b.revision!==s.revision){const existing=await lookupOperation(receipt,scopeState(s,b.streamer||'papa').currentStreamer);if(existing.committed)return respond(await project(s));}}
 if(b.op==='mutate'&&b.action?.type==='extraQuota'){
  if(!isManager(who))throw Error('請先登入管理');
  if(b.revision!==s.revision)throw revisionConflictError();
  const room=scopeState(s,b.streamer||'papa').currentStreamer;requireRoom(who,room.id);
  const next=mutate(s,{...b.action,streamer:room.id},coreActor(who),t),p=b.action.data;
  const quotaProof=who.accountId?{actor_context:{role:who.role,account_id:who.accountId,
   space_id:room.spaceId||who.spaceId||'space-001',streamer_id:room.id,actor_streamer_id:who.role==='streamer_admin'?who.streamer_id:null}}
   :(room.spaceId||'space-001')==='space-001'?{session_hash:await hash(b.token)}:null;
  if(!quotaProof)throw Error('請先登入管理');
  next.revision=await api('/rest/v1/rpc/papa_manage_player_extra_quota',{expected:s.revision,requested_room:room.id,target_player:p.player_id,
   requested_extra:Number(p.extra_quota),requested_enabled:p.enabled,...quotaProof});
  return respond(await project(next));
 }
 if(b.op==='read'){if(b.token&&!who)throw new Error('登入已到期，請重新登入');return respond(await project(s));}
 if(!isManager(who)&&(b.op!=='mutate'||!['request','wish','self','cancelOwn'].includes(b.action?.type)))throw new Error('請先登入管理');
 if(isManager(who))authorizeManagerOperation(who,b,scopeState(s,b.streamer||'papa').currentStreamer.id);
 if(b.op==='mutate'&&b.action?.type==='settings'&&isManager(who)){const room=scopeState(s,b.streamer||'papa');await themeApi.authorizeStreamerSettings(who,room.currentStreamer,room.settings,b.action.data);}
 if(b.op==='migrate'){
  if(TABLES.some(kind=>s[kind].length)||s.streamers.some((room:any)=>room.id!=='papa'||(room.spaceId||'space-001')!=='space-001'))throw Error('已有正式資料或其他主播，不能重複移轉');
  const rows=await api('/rest/v1/party_state?id=eq.1&select=data&limit=1'),old=rows[0]?.data;if(!old)throw Error('找不到 V1 資料');
  const sourceHash=await hash(JSON.stringify(old)),migrated=migrateLegacy(old);
  if(!b.confirm)return respond({issues:migrated.migrationIssues,counts:Object.fromEntries(TABLES.map(k=>[k,migrated[k].length])),backup:old,baseRevision:s.revision,sourceHash});
  if(b.revision!==s.revision||b.sourceHash!==sourceHash)throw Error('移轉來源已更新，請重新核對並保存備份');
  return respond({state:publicView(await commit(s,upgradePlatform(migrated),{role:who.role,account_id:who.accountId,space_id:'space-001',streamer_id:'papa',action:'migrate'}),coreActor(who),t,'papa'),now:t});
 }
 if(b.revision!==s.revision)throw revisionConflictError();
 let next;
 if(b.op==='import')next=applyRoomImport(s,b.kind,b.text,b.choices,coreActor(who),t,b.streamer||'papa');
 else if(b.op==='publish'){
  if(b.baseRevision!==s.revision)throw new Error('正式資料已有更新，請先下載草稿備份再重新建立');
  const rows=b.journal.actions.some((entry:any)=>entry.kind==='mutate'&&entry.action?.type==='song'&&entry.action.data?.songId&&!entry.action.data.remove)?await api('/rest/v1/rpc/papa_catalog_song_metadata_in_space',{room_id:draftScope.id}):[];
  next=replayRoomDraft(s,b.journal,coreActor(who),t,(action:any,current:any,room:string)=>catalogPreserveSource(prepareManagerAction(who,action,current),current,room,rows));
  next.extraQuotas=s.extraQuotas;next.extraQuotaRights=s.extraQuotaRights;
  if(!b.journal.actions.length)return respond(await project(s));
 }else {let action=prepareManagerAction(who,b.action,s);const actionSpace=scopeState(s,b.streamer||'papa').currentStreamer.spaceId||who?.spaceId||'space-001';if(actionSpace!=='space-001'&&['player','self'].includes(action?.type)&&['password','token','refreshToken','accessToken'].some(key=>Object.hasOwn(b.action?.data||{},key)))throw Error('登入資料由帳號管理，不能寫入玩家資料');if(isManager(who)&&action?.type==='song'&&action.data?.songId&&!action.data.remove){const room=scopeState(s,b.streamer||'papa').currentStreamer.id;action=catalogPreserveSource(action,s,room,await api('/rest/v1/rpc/papa_catalog_song_metadata_in_space',{room_id:room}));}const selection=await catalogSelectionContext(s,b.streamer||'papa',[action]);next=selection.finish(mutate(selection.state,{...action,streamer:b.streamer||'papa'},coreActor(who),t));}
 const targetSpace=scopeState(s,b.streamer||'papa').currentStreamer.spaceId||who?.spaceId||'space-001';
 if(b.playerBindings!==undefined&&(targetSpace==='space-001'||!Array.isArray(b.playerBindings)||!roomWriteScoped))throw Error('玩家帳號綁定格式不正確');
 return respond(await project(await proxyVisitAfter(b,who,targetSpace,await commit(s,next,{role:who?.role||'unknown',player_id:who?.playerId||null,
  account_id:who?.accountId||null,space_id:targetSpace,player_bindings:b.playerBindings||[],
  actor_streamer_id:who?.role==='streamer_admin'?who.streamer_id:null,
  streamer_id:scopeState(s,b.streamer||'papa').currentStreamer.id,
  roomScoped,roomWriteScoped,receipt,action:b.op==='mutate'?b.action?.type+(b.action?.data?.operation?':'+b.action.data.operation:''):b.op}))));
 }catch(e){if(receiptedRequest&&!operationAttempt.started)e=Object.assign(e,{notCommitted:true,outcome:undefined});return respond(operationErrorResponse(e),400);}});

function checkedListSort(value:any){if(value===undefined)return 'default';if(!['default','newest','oldest'].includes(value))throw Error('排序不正確');return value;}

// Only the tiny existing room directory is cached, never business snapshots.
const publicLobbyDirectory:{at:number,rows:any[]|null,pending:Promise<any[]>|null}={at:0,rows:null,pending:null};
const publicLobbyImages=createLobbyImageReader({api:(path:string)=>api(path)});
async function publicLobbyRooms(body:any){
 const page=body.page??0,q=body.q??'',limit=body.limit??20;
 if(typeof q!=='string'||q.length>100||!Number.isSafeInteger(page)||page<0||page>500||!Number.isSafeInteger(limit)||limit<1||limit>20)throw Error('主播搜尋或頁碼不正確');
 const now=Date.now();let rooms=publicLobbyDirectory.rows;
 if(!rooms||now-publicLobbyDirectory.at>=60000){
  if(!publicLobbyDirectory.pending)publicLobbyDirectory.pending=(async()=>{
   const source=await api('/rest/v1/rpc/papa_streamer_directory_in_space',{chosen_space:'space-001'});
   if(!Array.isArray(source))throw Error('公開主播名單尚未確認');
   const rows=source.filter((r:any)=>r&&r.active===true&&(r.spaceId??'space-001')==='space-001'
    &&typeof r.id==='string'&&r.id&&typeof r.slug==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(r.slug)&&typeof r.display_name==='string')
    .map((r:any)=>({id:r.id,slug:r.slug,display_name:r.display_name,banner_url:r.banner_url}));
   publicLobbyDirectory.rows=rows;publicLobbyDirectory.at=Date.now();return rows;
  })().finally(()=>{publicLobbyDirectory.pending=null;});
  rooms=await publicLobbyDirectory.pending;
 }
 const query=q.trim().toLocaleLowerCase(),matched=rooms.filter((r:any)=>!query||(r.display_name+' '+r.slug).toLocaleLowerCase().includes(query));
 return {version:1,rows:await publicLobbyImages(matched.slice(page*limit,page*limit+limit)),total:matched.length,page,pageSize:limit};
}

// 12.05-VISIT.1 主播代點／分配現點成功後，順便替該玩家記「來聽」一天（失敗不影響代點本身）。
async function proxyVisitAfter(b:any,who:any,space:string,result:any){
 try{
  const p=b.action?.data?.playerId;
  if(b.op==='mutate'&&isManager(who)&&['onBehalf','allocate'].includes(b.action?.type)&&typeof p==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(p))
   await api('/rest/v1/rpc/papa_visit_touch',{p_space:space,p_player:p});
 }catch{}
 return result;
}
