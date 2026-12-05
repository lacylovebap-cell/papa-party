// 12.05-ZODIAC.1 每日星座運勢（Edge Function 端）。
// 只有「有人點開」才生成：玩家只算自己的星座，主播點哪個才算哪個；算過的當天直接讀快取。
// Gemini 金鑰只放在後端 Secrets（GEMINI_API_KEY）；只送「日期＋星座名＋現有標籤名稱」，不送任何玩家資料。
import {SIGN_NAMES,signByName,signFromBirthday,taipeiDay,buildPrompt,normalizeSign} from '../../../src/zodiac-core.js';

const enc=encodeURIComponent;
const MODEL_OK=/^[a-z0-9][a-z0-9.\-]{0,60}$/i;

export function createZodiacApi({api,env=()=>undefined,fetchImpl=globalThis.fetch,now=()=>Date.now()}){
 async function playerSign(who){
  const rows=await api('/rest/v1/papa_v2_entities?kind=eq.players&space_id=eq.'+enc(who.spaceId||'space-001')+'&data-%3E%3EplayerId=eq.'+enc(who.playerId)+'&select=birthday:data-%3E%3Ebirthday&limit=1');
  return signFromBirthday(Array.isArray(rows)?rows[0]?.birthday:null);
 }
 async function callGemini(day,sign,vocabulary){
  const key=env('GEMINI_API_KEY'),model=env('GEMINI_MODEL')||'gemini-2.5-flash';
  if(env('ZODIAC_AI_DISABLED')==='true'||!key||!MODEL_OK.test(model))throw Error('AI_UNAVAILABLE');
  const generationConfig={responseMimeType:'application/json',temperature:1,maxOutputTokens:4096};
  if(/flash/i.test(model))generationConfig.thinkingConfig={thinkingBudget:0};
  const response=await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{role:'user',parts:[{text:buildPrompt(day,sign,vocabulary)}]}],generationConfig})});
  // 免費額度用完（429）或任何錯誤就停止，不重試、不改用付費方案。
  if(!response.ok)throw Error('AI_HTTP_'+response.status);
  const body=await response.json(),text=body?.candidates?.[0]?.content?.parts?.map(p=>p?.text||'').join('')||'';
  if(!text)throw Error('AI_EMPTY');
  return text;
 }
 async function ensure(day,sign){
  const claim=await api('/rest/v1/rpc/papa_zodiac_claim',{p_day:day,p_sign:sign});
  if(claim?.action==='ready')return {status:'ready',day,sign,fortune:claim.fortune};
  if(claim?.action==='wait')return {status:'generating',day,sign};
  if(claim?.action!=='generate')return {status:'unavailable',day,sign};
  try{
   const vocabulary=await api('/rest/v1/rpc/papa_zodiac_tag_vocabulary',{p_limit:60});
   const fortune=normalizeSign(await callGemini(day,sign,Array.isArray(vocabulary)?vocabulary:[]),sign,Array.isArray(vocabulary)?vocabulary:[]);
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
