// 12.05-ZODIAC.1 每日星座運勢（Edge Function 端）。
// 只有「有人點開」才生成：玩家只算自己的星座，主播點哪個才算哪個；算過的當天直接讀快取。
// Gemini 金鑰只放在後端 Secrets（GEMINI_API_KEY）；只送「日期＋星座名＋現有標籤名稱」，不送任何玩家資料。
import {SIGN_NAMES,signByName,signFromBirthday,taipeiDay,buildPrompt,normalizeSign,usableTags} from '../../../src/zodiac-core.js';

const enc=encodeURIComponent;
const MODEL_OK=/^[a-z0-9][a-z0-9.\-]{0,60}$/i;

export function createZodiacApi({api,env=()=>undefined,fetchImpl=globalThis.fetch,now=()=>Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 // 生日只讀玩家自己的資料（與歡迎視窗、玩家中心填的是同一個欄位）。
 // 舊空間（space-001）的玩家資料 space_id 是空的，所以不能用 space_id=space-001 篩；查不到時再用帳號綁定的舊玩家資料補找。
 const birthdayOf=rows=>{for(const r of Array.isArray(rows)?rows:[]){const sign=signFromBirthday(r?.birthday);if(sign)return sign;}return null;};
 async function playerSign(who){
  const space=who.spaceId||'space-001',legacy=space==='space-001',pid=enc(who.playerId||'');
  const scope=legacy?'&or=(space_id.is.null,space_id.eq.space-001)':'&space_id=eq.'+enc(space);
  const pick='&select=birthday:data-%3E%3Ebirthday&limit=5';
  let sign=birthdayOf(await api('/rest/v1/papa_v2_entities?kind=eq.players'+scope+'&data-%3E%3EplayerId=eq.'+pid+pick));
  if(sign)return sign;
  if(!legacy){
   sign=birthdayOf(await api('/rest/v1/papa_space_player_profiles?space_id=eq.'+enc(space)+'&player_id=eq.'+pid+'&select=birthday:data-%3E%3Ebirthday&limit=5'));
   if(sign)return sign;
  }
  if(who.accountId){
   const links=await api('/rest/v1/papa_account_legacy_players?account_id=eq.'+enc(who.accountId)+'&select=legacy_player_id&limit=20');
   const ids=(Array.isArray(links)?links:[]).map(l=>l?.legacy_player_id).filter(x=>typeof x==='string'&&x);
   if(ids.length)sign=birthdayOf(await api('/rest/v1/papa_v2_entities?kind=eq.players&data-%3E%3EplayerId=in.('+ids.map(enc).join(',')+')'+pick));
  }
  return sign;
 }
 // 型號會隨 Google 汰換：依序嘗試，只有「找不到型號」（404）才換下一個；429 額度用完或其他錯誤就停止。
 const MODELS=['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-2.5-flash'];
 let workingModel='';
 const callGemini=(day,sign,vocabulary)=>{if(env('ZODIAC_AI_DISABLED')==='true')throw Error('AI_UNAVAILABLE');return ask(buildPrompt(day,sign,vocabulary));};
 // 同一套 Gemini 呼叫（型號輪替、忙線重試）也給小阿碧用；兩個功能的開關分開。
 // timeoutMs：給排程用（例如歌曲自動分析），Google 一直不回就放棄這次，不要卡到 Edge 被強制關掉。星座不傳，照舊。
 // deadlineMs：給有人在等的對話用（小阿碧）。一次最多等 timeoutMs，沒回就馬上再問一次；全部加起來不超過 deadlineMs。
 async function ask(prompt,{temperature=1,maxOutputTokens=8192,timeoutMs=0,deadlineMs=0}={}){
  const key=env('GEMINI_API_KEY'),custom=env('GEMINI_MODEL')||'';
  if(!key)throw Error('AI_UNAVAILABLE');
  const list=[...new Set([workingModel,custom,...MODELS].filter(m=>m&&MODEL_OK.test(m)))],busyRetried=new Set(),until=deadlineMs>0?now()+deadlineMs:0;let lastBusy=0,askedTwice=false;
  for(let i=0;i<list.length;i++){const model=list[i],rest=until?until-now():0;
   if(until&&rest<1000)throw Error('AI_TIMEOUT');
   const limit=until?Math.min(timeoutMs||rest,rest):timeoutMs;
   const generationConfig={responseMimeType:'application/json',temperature,maxOutputTokens};
   if(/^gemini-2\.5-flash/.test(model))generationConfig.thinkingConfig={thinkingBudget:0};
   let response,body;
   try{response=await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig}),...(limit>0?{signal:AbortSignal.timeout(limit)}:{})});if(response.ok)body=await response.json();}
   catch(error){
    if(!(limit>0&&/abort|timeout/i.test(String(error?.name||'')+String(error?.message||''))))throw error;
    if(until&&!askedTwice){askedTwice=true;list.splice(i+1,0,model);continue;}
    throw Error('AI_TIMEOUT');
   }
   if(response.status===404){if(workingModel===model)workingModel='';continue;}
   // 503／500 等是 Google 那邊暫時忙線：等一下再試同一個型號，還不行就換下一個型號。
   if(response.status>=500||response.status===408){lastBusy=response.status;if(!busyRetried.has(model)){busyRetried.add(model);await sleep(1500);list.splice(list.indexOf(model)+1,0,model);}continue;}
   if(!response.ok)throw Error('AI_HTTP_'+response.status);
   workingModel=model;
   const text=body?.candidates?.[0]?.content?.parts?.filter(p=>!p?.thought).map(p=>p?.text||'').join('')||'';
   if(!text)throw Error('AI_EMPTY');
   return text;
  }
  throw Error(lastBusy?'AI_HTTP_'+lastBusy:'AI_NO_MODEL');
 }
 async function ensure(day,sign){
  const claim=await api('/rest/v1/rpc/papa_zodiac_claim',{p_day:day,p_sign:sign});
  if(claim?.action==='ready')return {status:'ready',day,sign,fortune:claim.fortune};
  if(claim?.action==='wait')return {status:'generating',day,sign};
  if(claim?.action!=='generate')return {status:'unavailable',day,sign};
  try{
   const vocabulary=usableTags(await api('/rest/v1/rpc/papa_zodiac_tag_vocabulary',{p_limit:80}));
   let fortune;for(let attempt=0;;attempt++){try{fortune=normalizeSign(await callGemini(day,sign,vocabulary),sign,vocabulary);break;}catch(e){const m=String(e?.message||e);if(attempt>=2||/^AI_|未知的星座/.test(m))throw e;console.warn('zodiac retry',sign,attempt+1,m.slice(0,60));}}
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
 return {get,ask};
}
