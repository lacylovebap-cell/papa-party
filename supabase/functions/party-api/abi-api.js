// 12.11-ABI.1 AI 小阿碧（Edge Function 端）。
// 簡單的話用規則查（不叫 AI）；比較難懂的才用 Gemini，每人每天與全站每天都有上限，用完自動改回規則。
// 只把「這句話＋最近幾句對話」送給 Gemini，不送帳號、玩家編號、存歌等資料；資料庫也不留對話內容。
import {parseWish,normalizeWant,emptyWant,buildAbiPrompt,normalizeAbi,helpFor,wantLabel,cleanText,sayOne,CARE_REPLY} from '../../../src/abi-core.js';
import {taipeiDay} from '../../../src/zodiac-core.js';

export const AI_PER_PERSON=25,AI_PER_DAY=300,ROWS=5;
export function createAbiApi({api,ask,env=()=>undefined,now=()=>Date.now(),random=Math.random}){
 const pick=a=>a[Math.floor(random()*a.length)%a.length];
 const match=(room,want,{exclude=[],shuffle=false}={})=>api('/rest/v1/rpc/papa_song_mood_match',{requested_space:room.spaceId||'space-001',requested_room:room.id,want,page_limit:ROWS,exclude_ids:exclude,random_choice:shuffle});
 // 歌名、價格、搭配等資料前端歌本本來就有，只回傳編號與「為什麼推薦」，省流量。
 const slim=r=>({songId:r.songId,title:r.title,artist:r.artist,theme:r.theme||'',moods:(r.moods||[]).slice(0,2),hit:r.hit||'',hitWord:r.hitWord||''});
 const full=res=>({rows:Array.isArray(res?.rows)?res.rows:[],total:Number(res?.total)||0});
 const songs=res=>{const f=full(res);return {rows:f.rows.map(slim),total:f.total};};
 const send=out=>({...out,rows:(out.rows||[]).map(({title,artist,...r})=>r)});
 const idList=v=>(Array.isArray(v)?v:[]).filter(x=>typeof x==='string'&&x&&x.length<=128).slice(-60);

 async function today(room){
  const day=taipeiDay(now()),key='today|'+room.id;
  const hit=await api('/rest/v1/rpc/papa_abi_cache_get',{p_key:key,p_day:day});
  if(Array.isArray(hit?.rows)&&hit.rows.length)return {rows:hit.rows,total:hit.rows.length};
  const found=songs(await match(room,{},{shuffle:true}));
  if(!found.rows.length)return found;
  // 兩個人同時問也只會留下先寫入的那一份，大家看到的今日推薦一樣。
  const kept=await api('/rest/v1/rpc/papa_abi_cache_put',{p_key:key,p_day:day,p_value:{rows:found.rows}});
  const rows=Array.isArray(kept?.rows)&&kept.rows.length?kept.rows:found.rows;return {rows,total:rows.length};
 }
 const foundReply=(label,n)=>label?pick(['喵～「'+label+'」的歌，我挑了這幾首給你：','哼，「'+label+'」還難不倒我喵：','找到了喵！「'+label+'」先聽聽看這幾首：','我去歌本翻了一下，「'+label+'」有這些：']):pick(['喵～我挑了這幾首給你：','才不是特地幫你挑的喵，拿去：','這幾首給你參考喵：']);
 const noneReply=(label,manager)=>(label?'歌本裡找不到「'+label+'」的歌喵……':'歌本裡找不到剛好符合的歌喵……')+(manager?'換個說法試試看？':'換個說法試試，或是到許願池許願，請主播學這首。');

 async function chat(who,room,b){
  if(!who)throw Error('請先登入');
  const manager=who.role==='streamer_admin'||who.role==='super_admin';
  if(!manager&&who.role!=='player')throw Error('請先登入');
  if(b.text!==undefined&&typeof b.text!=='string'||b.more!==undefined&&(b.more===null||typeof b.more!=='object'))throw Error('內容不正確');
  if(b.more){
   const want=normalizeWant(b.more.want),found=songs(await match(room,want,{exclude:idList(b.more.exclude),shuffle:emptyWant(want)}));
   return {reply:found.rows.length?pick(['再來幾首喵：','還要？真拿你沒辦法喵：','還有這些喵：']):'符合的歌都給你看過了喵，換個心情試試？',...found,want,by:'rule'};
  }
  const text=cleanText(b.text);if(!text)throw Error('跟阿碧說點什麼吧');
  const p=parseWish(text);
  if(p.kind==='care')return {reply:CARE_REPLY,rows:[],total:0,by:'care'};
  if(p.kind==='hello')return {reply:manager?'喵～我是阿碧！想找什麼歌來唱？跟我說心情或主題就可以。':'喵～我是阿碧！今天想聽什麼歌？跟我說心情，或是歌裡要有什麼都可以。',rows:[],total:0,by:'rule'};
  if(p.kind==='who')return {reply:'我是阿碧，PA Party 的 AI 小貓喵。你可以說「想聽失戀的歌」「歌詞裡有太陽的歌」「今天推什麼」，也可以問我平台怎麼用。我是 AI，偶爾會聽錯，請多包涵。',rows:[],total:0,by:'rule'};
  if(p.kind==='about')return {reply:sayOne(p.reply,random),rows:[],total:0,by:'rule'};
  if(p.kind==='today'){const t=await today(room);return {reply:t.rows.length?'喵～今天阿碧推這幾首：':'歌本裡還沒有歌可以推喵。',...t,by:'rule'};}
  if(p.kind==='random'){const f=songs(await match(room,normalizeWant({}),{shuffle:true}));return {reply:f.rows.length?'那就交給我喵！這幾首怎麼樣：':'歌本裡還沒有歌喵。',...f,want:normalizeWant({}),by:'rule'};}
  const help=helpFor(text,manager);if(help&&!p.sure)return {reply:help.a,rows:[],total:0,act:help.act||'',by:'help'};
  const byRule=async()=>{const want={...p.want,said:text},f=songs(await match(room,want));return {f,want};};
  // 整句都看懂了，或是直接講了歌手、歌名：不用叫 AI。
  if(p.sure){const {f,want}=await byRule();return {reply:f.rows.length?foundReply(wantLabel(want)):noneReply(wantLabel(want),manager),...f,want,by:'rule'};}
  {const asked=normalizeWant(p.found?{...p.want,said:text}:{said:text}),named=songs(await match(room,asked));
   const exact=named.rows.filter(r=>{const s=text.toLowerCase().replace(/\s+/g,'');return String(r.title||'').length>=2&&s.includes(String(r.title).toLowerCase().replace(/\s+/g,''))||String(r.artist||'').split(/[／/,，、&＆]/).some(a=>a.trim().length>=2&&s.includes(a.trim().toLowerCase().replace(/\s+/g,'')));});
   if(exact.length)return {reply:pick(['有喵！','有有有，在這裡喵：']),rows:named.rows,total:named.total,want:asked,by:'rule'};
  }
  const fallback=async()=>{if(p.found){const {f,want}=await byRule();return {reply:f.rows.length?foundReply(wantLabel(want)):noneReply(wantLabel(want),manager),...f,want,by:'rule'};}
   return {reply:'這句我還聽不太懂喵……可以說「想聽開心的歌」「歌詞裡有海的歌」或「今天推什麼」。',rows:[],total:0,by:'rule'};};
  if(env('ABI_AI_DISABLED')==='true')return fallback();
  let allowed=false;try{allowed=await api('/rest/v1/rpc/papa_abi_take',{p_day:taipeiDay(now()),p_who:String(who.accountId||who.playerId||who.streamer_id||'?').slice(0,80),p_mine:AI_PER_PERSON,p_all:AI_PER_DAY})===true;}catch{}
  if(!allowed)return fallback();
  let ai;
  try{
   const history=(Array.isArray(b.history)?b.history:[]).filter(t=>t&&typeof t.text==='string').slice(-4).map(t=>({me:t.me===true,text:cleanText(t.text)}));
   ai=normalizeAbi(await ask(buildAbiPrompt({text,history,manager,host:room.display_name||room.name||'主播'})),text);
  }catch(error){console.warn('abi ai failed',String(error?.message||error).slice(0,80));return fallback();}
  if(ai.care)return {reply:CARE_REPLY,rows:[],total:0,by:'care'};
  if(!ai.find||emptyWant({...ai.want,said:''})&&!p.found)return {reply:ai.reply,rows:[],total:0,by:'ai'};
  let want=ai.want,f=songs(await match(room,want));
  // 條件太細找不到時，先放掉「一定要出現的字」，只留心情。
  if(!f.rows.length&&want.words.length&&want.moods.length){want={...want,words:[]};f=songs(await match(room,want));}
  return {reply:f.rows.length?ai.reply:noneReply(wantLabel(want),manager),...f,want,by:'ai'};
 }
 // 星座抽歌等：直接用條件從單一主播歌本抽一首。
 async function draw(room,b){const want=normalizeWant(b.want);if(!want.moods.length)throw Error('抽歌條件不正確');const f=full(await match(room,want,{exclude:idList(b.exclude),shuffle:true}));return {rows:f.rows.slice(0,1),total:f.total};}
 return {chat:async(who,room,b)=>send(await chat(who,room,b)),draw};
}
