// 12.11-ABI.1 AI 小阿碧（Edge Function 端）。
// 簡單的話用規則查（不叫 AI）；比較難懂的才用 Gemini，每人每天與全站每天都有上限，用完自動改回規則。
// 只把「這句話＋最近幾句對話」送給 Gemini，不送帳號、玩家編號、存歌等資料；資料庫不留對話；只有「聽不懂的問題」與「找不到的歌」會記下是誰問的，只給總裁看要不要教（畫面上有告知）。
import {askedInfo,askedLocal,askedTitle,sameTitle,sameArtist,singerOf,fuzzyArtist,fuzzyNames,fuzzyTitle,parseWish,normalizeWant,emptyWant,buildAbiPrompt,normalizeAbi,helpFor,wantLabel,cleanText,sayOne,lessonKey,ownerCommand,noteworthy,CARE_REPLY} from '../../../src/abi-core.js';
import {taipeiDay} from '../../../src/zodiac-core.js';
import {venuePolicyAvailableCredits} from '../../../src/venue-policy.js';

export const AI_PER_PERSON=10,AI_PER_DAY=300,ROWS=5;
export function createAbiApi({api,ask,env=()=>undefined,now=()=>Date.now(),random=Math.random,sound=c=>globalThis.__papaPinyin?.(c)}){
 const pick=a=>a[Math.floor(random()*a.length)%a.length];
 const one=(room,want,{exclude=[],shuffle=false}={})=>api('/rest/v1/rpc/papa_song_mood_match',{requested_space:room.spaceId||'space-001',requested_room:room.id,want,page_limit:ROWS,exclude_ids:exclude,random_choice:shuffle});
 // 價格、標籤、搭配等資料不回傳，只給歌名與「為什麼推薦」，省流量。
 const slim=r=>({songId:r.songId,title:r.title,artist:r.artist,theme:r.theme||'',moods:(r.moods||[]).slice(0,2),hit:r.hit||'',hitWord:r.hitWord||''});
 const full=res=>({rows:Array.isArray(res?.rows)?res.rows:[],total:Number(res?.total)||0});
 const songs=res=>{const f=full(res);return {rows:f.rows.map(slim),total:f.total};};
 // 跨主播：一次資料庫呼叫問完所有主播的歌本；每首歌都帶著是哪位主播的。
 async function search(scope,want,{exclude=[],shuffle=false,per}={}){
  const each=per||(scope.length===1?ROWS:scope.length<=3?3:2);
  const all=await api('/rest/v1/rpc/papa_abi_match_rooms',{requested_space:scope[0].spaceId||'space-001',rooms:scope.map(r=>r.id),want,page_limit:each,exclude_ids:exclude,random_choice:shuffle})||{};
  const rows=[],rooms=[];let total=0;
  for(const r of scope){const f=songs(all[r.id]);if(!f.rows.length)continue;total+=f.total;rooms.push({slug:r.slug,name:r.name,total:f.total});rows.push(...f.rows.map(x=>({...x,room:r.slug})));}
  return {rows,total,rooms};
 }
 const idList=v=>(Array.isArray(v)?v:[]).filter(x=>typeof x==='string'&&x&&x.length<=128).slice(-60);

 async function today(scope){
  const day=taipeiDay(now()),key='today|'+scope.map(r=>r.id).sort().join(',').slice(0,190),hit=await api('/rest/v1/rpc/papa_abi_cache_get',{p_key:key,p_day:day});
  let value=Array.isArray(hit?.rows)&&hit.rows.length?hit:null;
  if(!value){
   const found=await search(scope,{},{shuffle:true,per:scope.length===1?ROWS:scope.length<=3?2:1});if(!found.rows.length)return found;
   // 兩個人同時問也只會留下先寫入的那一份，大家看到的今日推薦一樣。
   const kept=await api('/rest/v1/rpc/papa_abi_cache_put',{p_key:key,p_day:day,p_value:found});value=Array.isArray(kept?.rows)&&kept.rows.length?kept:found;
  }
  // 目前這頁的主播排前面。
  const order=new Map(scope.map((r,i)=>[r.slug,i])),rows=[...value.rows].sort((x,y)=>(order.get(x.room)??99)-(order.get(y.room)??99));
  return {rows,total:rows.length,rooms:value.rooms||[]};
 }
 const foundReply=(label,many)=>many?pick(['喵～'+(label?'「'+label+'」的歌，':'')+'我把每位主播的歌本都翻了，想聽誰唱就點誰：','哼，跑了好幾本歌本才找齊喵，想聽誰的？','每位主播都幫你問過了喵，挑一個：']):label?pick(['喵～「'+label+'」的歌，我挑了這幾首給你：','哼，「'+label+'」還難不倒我喵：','找到了喵！「'+label+'」先聽聽看這幾首：','我去歌本翻了一下，「'+label+'」有這些：']):pick(['喵～我挑了這幾首給你：','才不是特地幫你挑的喵，拿去：','這幾首給你參考喵：']);
 const noneReply=(label,manager)=>(label?'翻遍歌本也找不到「'+label+'」的歌喵……':'歌本裡找不到剛好符合的歌喵……')+(manager?'換個說法試試看？':'換個說法試試，或是到許願池許願，請主播學這首。');

 const me=who=>String(who.accountId||who.playerId||who.streamer_id||'?').slice(0,80);
 const note=async(who,kind,body)=>{if(body)try{await api('/rest/v1/rpc/papa_abi_note',{p_day:taipeiDay(now()),p_kind:kind,p_body:body,p_who:String(who.role==='player'?who.playerId||'':'主播後台 '+(who.streamer_id||'')).trim().slice(0,80)});}catch{}};
 // 總裁專用：看報告、教答案、忘記。
 async function owner(c){
  if(c.kind==='report'){const r=await api('/rest/v1/rpc/papa_abi_report',{}),list=(a,none)=>a?.length?a.map(x=>'・'+x.body+'｜'+(x.names||[]).join('、')+(x.people>3?' 等 '+x.people+' 人':'')+(x.times>1?'（'+x.times+' 次）':'')).join('\n'):'・'+none;
   return '報告喵！最近 7 天用了 '+(Number(r?.ai)||0)+' 次 AI，你教過我 '+(Number(r?.lessons)||0)+' 題。\n\n聽不懂的問題：\n'+list(r?.unknown,'目前沒有，我很聰明喵')+'\n\n大家想聽但找不到的：\n'+list(r?.missing,'目前沒有')+'\n\n想教我就說：教你 問題＝答案（多種說法用／隔開）';}
  if(c.kind==='teach'){await api('/rest/v1/rpc/papa_abi_teach',{p_key:c.key,p_question:c.question,p_answers:c.answers});return '學會了喵！以後有人問「'+c.question+'」，我就這樣回：'+c.answers[0]+(c.answers.length>1?'（共 '+c.answers.length+' 種說法）':'');}
  if(c.kind==='forget'){await api('/rest/v1/rpc/papa_abi_teach',{p_key:c.key,p_question:c.question,p_answers:null});return '好，「'+c.question+'」我忘光光了喵。';}
  return '要這樣教我喵：教你 問題＝答案。例如：教你 你最怕什麼＝吸塵器！／才沒有怕的東西喵。';
 }
 // 句子裡點名了哪位主播（「怕怕的失戀歌」）就只找那一位；「這位主播」＝目前這頁。
 function named(text,rooms,room){
  const hit=rooms.filter(r=>r.name.length>=2&&text.includes(r.name));
  if(hit.length)return {scope:hit,text:hit.reduce((t,r)=>t.split(r.name).join(''),text).trim()};
  // 打成同音字或錯一個字也認得（素兒→速兒）。
  const near=fuzzyNames(text,rooms,sound);
  if(near.length)return {scope:near.map(x=>x.room),text:near.reduce((t,x)=>t.split(x.part).join(''),text).trim()};
  const here=/(這|这)(一)?(位|個|个)?(主播|邊|裡|頁)|這裡的/;return here.test(text)?{scope:[room],text:text.replace(here,'').trim()}:null;
 }
 // 練歌：只看「正在問的這位主播」自己的待練區（練唱中 → 聽熟中 → 想學）。
 const PRACTICE_ASK=/(該|要|可以)練(什麼|哪)|待練|練唱中|還沒學會|練歌清單/;
 const STAGE_NAME={sing:'練唱中',listen:'聽熟中',want:'想學'};
 async function practice(room){
  const list=await api('/rest/v1/rpc/papa_practice_list',{room_id:room.id,page_limit:8}).catch(()=>null);
  const rows=Array.isArray(list?.rows)?list.rows:[];
  if(!rows.length)return {reply:'待練區現在是空的喵。想學的歌先丟進「待練區」，我就能幫你排練習順序。',rows:[],total:0,by:'practice'};
  return {reply:'先練這幾首喵：\n'+rows.map(r=>'・《'+r.title+'》'+(r.artist?' '+r.artist:'')+'（'+(STAGE_NAME[r.stage]||'想學')+(r.due?'，預計 '+r.due+' 上架':'')+'）').join('\n'),rows:[],total:0,by:'practice'};
 }
 async function chat(who,room,b,directory=[]){
  if(!who)throw Error('請先登入');
  const manager=who.role==='streamer_admin'||who.role==='super_admin';
  if(!manager&&who.role!=='player')throw Error('請先登入');
  if(b.text!==undefined&&typeof b.text!=='string'||b.more!==undefined&&(b.more===null||typeof b.more!=='object'))throw Error('內容不正確');
  room={...room,slug:room.slug||room.id,name:room.display_name||room.name||'主播'};
  // 吉祥物同名的測試房不列入；目前這頁的主播排第一。
  const rooms=[room,...directory.filter(r=>r.id!==room.id).map(r=>({...r,name:r.display_name||r.name||''}))].filter(r=>r.name!=='阿碧'||r.id===room.id);
  // 玩家預設問所有主播；主播預設只找自己的歌本（要加進自己的待播）。
  let scope=manager?[room]:rooms;
  if(b.more){
   if(b.more.room!==undefined){scope=rooms.filter(r=>r.slug===b.more.room);if(!scope.length)throw Error('找不到主播');}
   const want=normalizeWant(b.more.want),found=await search(scope,want,{exclude:idList(b.more.exclude),shuffle:emptyWant(want)});
   return {reply:found.rows.length?pick(['再來幾首喵：','還要？真拿你沒辦法喵：','還有這些喵：']):'符合的歌都給你看過了喵，換個心情試試？',...found,want,scope:scope.length===1?scope[0].slug:'',by:'rule'};
  }
  const raw=String(b.text||'').slice(0,500),boss=who.role==='super_admin'?ownerCommand(raw):null;if(boss)return {reply:await owner(boss),rows:[],total:0,by:'owner'};
  let text=cleanText(b.text);if(!text)throw Error('跟阿碧說點什麼吧');
  let p=parseWish(text);
  const who1=['care','hello','who','about'].includes(p.kind)?null:named(text,rooms,room);
  if(who1){scope=who1.scope;text=who1.text;p=/^(我|想|要|聽|唱|的|歌|來|點|首|幾|找|幫|給|有|什麼|[\s，。!！?？])*$/.test(text)?{kind:'random'}:parseWish(text);if(p.kind==='about'||p.kind==='hello')p={kind:'random'};}
  if(p.kind==='care')return {reply:CARE_REPLY,rows:[],total:0,by:'care'};
  if(manager&&!who1&&PRACTICE_ASK.test(text))return practice(room);
  return answer(who,room,b,{rooms,scope,text,p,manager});
 }
 async function answer(who,room,b,{rooms,scope,text,p,manager}){
  const many=()=>scope.length>1,only=()=>scope.length===1?scope[0].slug:'';
  if(p.kind==='hello')return {reply:manager?'喵～我是阿碧！想找什麼歌來唱？跟我說心情或主題就可以。':'喵～我是阿碧！今天想聽什麼歌？跟我說心情，或是歌裡要有什麼都可以。',rows:[],total:0,by:'rule'};
  if(p.kind==='who')return {reply:'我是阿碧，PA Party 的 AI 小貓喵。你可以說「想聽失戀的歌」「歌詞裡有太陽的歌」「今天推什麼」，也可以問我平台怎麼用。我是 AI，偶爾會聽錯，請多包涵。',rows:[],total:0,by:'rule'};
  if(p.kind==='about')return {reply:sayOne(p.reply,random),rows:[],total:0,by:'rule'};
  // 「今天唱什麼」是要推歌，先於簡單問答；被名字截短成「有幾首歌」這種則先回答問題再隨機推。
  if(p.kind==='today'){const t=await today(scope);return {reply:t.rows.length?'喵～今天阿碧推這幾首：':'歌本裡還沒有歌可以推喵。',...t,scope:only(),by:'rule'};}
  // 這小時還能點幾首：網頁會直接用畫面上的數字回答；舊版網頁問到這裡就告訴他去哪裡看。
  if(askedLocal(text))return {reply:'每小時能提幾首、還剩幾首，主播頁面上的「🕒 本小時提歌額度」卡片隨時看得到喵～',rows:[],total:0,by:'info'};
  // 簡單問答：空閒嗎、排到我了嗎、我還有幾首存歌、最近唱了什麼、歌本幾首、新學、最常被點、我的許願。
  {const kind=askedInfo(text);if(kind){
   const target=scope.length===1?scope[0]:room,name=target.name,space=encodeURIComponent(target.spaceId||'space-001'),sid=encodeURIComponent(target.id);
   const rows=async q=>{const r=await api('/rest/v1/papa_v2_entities?select=data&kind='+q+'&space_id=eq.'+space+'&data->>streamer_id=eq.'+sid).catch(()=>null);return Array.isArray(r)?r.map(x=>x.data).filter(Boolean):[];};
   const label=q=>(q.items?.map(i=>i.title).filter(Boolean).join(' ＋ ')||q.title||'一首歌');
   if((kind==='turn'||kind==='balance')&&who.role!=='player')return {reply:kind==='turn'?'這個要用玩家帳號問才知道是誰的歌喵。':'存歌要用玩家帳號問，我才知道是誰的喵。',rows:[],total:0,by:'info'};
   if(kind==='idle'||kind==='turn'){
    const active=(await rows('eq.queue&data->>status=in.(waiting,pending)')).sort((a,b)=>(Number(a._order)||0)-(Number(b._order)||0)||String(a.at||'').localeCompare(String(b.at||'')));
    if(kind==='idle')return {reply:active.length?name+'現在待播有 '+active.length+' 首喵'+(active.length<=2?'，很快就輪得到～':'，要等一下下喔。'):name+'現在空閒中喵，待播是空的，快來點歌～',rows:[],total:0,by:'info'};
    const mine=active.map((q,i)=>({q,i})).filter(x=>x.q.playerId===who.playerId);
    return {reply:mine.length?mine.map(x=>'《'+label(x.q)+'》排第 '+(x.i+1)+' 首').join('、')+(mine[0].i===0?'，就是現在這首喵！':'，前面還有 '+mine[0].i+' 首喵。'):'你在'+name+'這裡目前沒有在排的歌喵。',rows:[],total:0,by:'info'};
   }
   if(kind==='balance'){
    const pid=encodeURIComponent(who.playerId),mineQ='&data->>playerId=eq.'+pid,ledger=await rows('eq.ledger'+mineQ),queue=await rows('eq.queue'+mineQ+'&data->>status=in.(waiting,pending)');
    const mini={ledger,queue},left=pool=>{try{return venuePolicyAvailableCredits(mini,who.playerId,pool);}catch{return null;}},a=left('shengma'),r=left('radio');
    if(a===null)return {reply:'存歌我一時算不出來喵，請到「我的」看看。',rows:[],total:0,by:'info'};
    return {reply:'你在'+name+'這裡還有 '+a+' 首存歌喵'+(r?'，電台還有 '+r+' 首':'')+'。',rows:[],total:0,by:'info'};
   }
   // 12.24-ABI.6 歌本幾首、最近新學、最常被點：一次查完（只拿歌名、歌手、次數）。
   if(kind==='count'||kind==='fresh'||kind==='top'){
    const f=await api('/rest/v1/rpc/papa_abi_room_facts',{requested_space:target.spaceId||'space-001',room:target.id}).catch(()=>null);
    if(!f||typeof f!=='object')return {reply:'我一時查不到喵，等一下再問我一次好嗎？',rows:[],total:0,by:'info'};
    const away=target.slug&&target.slug!==room.slug,card=(r,theme='')=>({songId:String(r.songId||''),title:String(r.title||''),artist:String(r.artist||''),theme,moods:[],hit:'',hitWord:'',...(away?{room:target.slug}:{})});
    const pack=list=>({rows:list,total:list.length,rooms:away&&list.length?[{slug:target.slug,name,total:list.length}]:[]});
    if(kind==='count'){const n=Number(f.songs)||0;return {reply:n?name+'的歌本有 '+n+' 首歌喵～想聽什麼心情的歌，跟我說就幫你找！':name+'的歌本裡還沒有歌喵。',rows:[],total:0,by:'info'};}
    if(kind==='fresh'){const list=(Array.isArray(f.fresh)?f.fresh:[]).map(r=>card(r,'最近新學'));return {reply:list.length?name+'最近新學了這幾首喵：':name+'最近沒有標成新學的歌喵。',...pack(list),by:'info'};}
    const list=(Array.isArray(f.top)?f.top:[]).map(r=>card(r,'最近 30 天被點 '+(Number(r.n)||0)+' 次'));
    return {reply:list.length?'最近 30 天'+name+'最常被點的是《'+list[0].title+'》喵！前幾名在這裡：':'最近 30 天'+name+'還沒有唱完的點歌紀錄喵。',...pack(list),by:'info'};
   }
   if(kind==='wishes'){
    if(who.role!=='player')return {reply:'許願要用玩家帳號問，我才知道是誰許的喵。',rows:[],total:0,by:'info'};
    const list=(await rows('eq.wishes&data->>playerId=eq.'+encodeURIComponent(who.playerId))).sort((a,b)=>String(b.at||b.created_at||'').localeCompare(String(a.at||a.created_at||''))).slice(0,6);
    if(!list.length)return {reply:'你在'+name+'這裡還沒有許過願喵。想聽的歌歌本裡沒有，可以去許願池許願～',rows:[],total:0,act:'wish',by:'info'};
    const md=at=>{const d=new Date(at);return Number.isFinite(d.getTime())?d.toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric'}):'';};
    const learned=w=>{const e=[...(Array.isArray(w.events)?w.events:[])].reverse().find(x=>x?.to==='已學會');const d=e?md(e.at):'';return '已經學會了'+(d?'（'+d+'）':'')+'！';};
    const say=w=>w.status==='已學會'?learned(w):({'收到':'收到了','考慮中':'考慮中','學習中':'正在學','暫不學':'先不學'})[w.status]||'收到了';
    return {reply:'你在'+name+'這裡的許願：\n'+list.map(w=>'・《'+String(w.title||'一首歌').slice(0,40)+'》'+say(w)+(w.gold?' 🥇':'')).join('\n'),rows:[],total:0,by:'info'};
   }
   const done=(await rows('eq.queue&data->>status=eq.completed&order=data->>completedAt.desc.nullslast&limit=20')).sort((a,b)=>String(b.completedAt||b.effective_at||b.at||'').localeCompare(String(a.completedAt||a.effective_at||a.at||''))).slice(0,5);
   return {reply:done.length?name+'最近唱了：\n'+done.map(q=>'・《'+label(q)+'》').join('\n'):name+'最近還沒有唱完的歌喵。',rows:[],total:0,by:'info'};
  }}
  if(p.kind==='random'){const f=await search(scope,normalizeWant({}),{shuffle:true});return {reply:f.rows.length?'那就交給我喵！這幾首怎麼樣：':'歌本裡還沒有歌喵。',...f,want:normalizeWant({}),scope:only(),by:'rule'};}
  // 「X 會唱 Y 嗎」：只回答有沒有這一首，有就只出這首的卡片。
  {const q=askedTitle(text);if(q){
   const look=async rs=>{const f=await search(rs,normalizeWant({words:[q.title]}),{per:20});const rows=f.rows.filter(r=>sameTitle(r,q.title));const names=[...new Set(rows.map(r=>rs.find(x=>x.slug===r.room)?.name).filter(Boolean))];return {rows,names};};
   let hit=await look(scope),guess='';
   // 12.24-ABI.6「誰會唱周杰倫」：問的是歌手不是歌名 → 哪幾位主播會唱、各幾首，下面放幾首可以直接點。
   const singerIn=async(rs,name)=>{if(!name||[...name].length<2)return null;const want={...normalizeWant({}),said:name},f=await search(rs,want,{per:rs.length===1?ROWS:2});const rows=f.rows.filter(r=>sameArtist(r,name));if(!rows.length)return null;const keep=new Set(rows.map(r=>r.room));return {rows,rooms:f.rooms.filter(r=>keep.has(r.slug)),want};};
   const singerReply=(h,name,lead='')=>{const head=h.rooms.length>1?'有 '+h.rooms.length+' 位主播會唱'+name+'的歌：'+h.rooms.map(r=>r.name+'（'+r.total+' 首）').join('、'):(h.rooms[0]?.name||scope[0].name)+'會唱 '+(h.rooms[0]?.total||h.rows.length)+' 首'+name+'的歌';return {reply:lead+head+' 🎤 點下面的卡片就能點歌喵～',rows:h.rows,total:h.rows.length,rooms:h.rooms,want:h.want,scope:only(),by:'title'};};
   if(!hit.rows.length){const name=singerOf(q.title),h=await singerIn(scope,name);if(h)return singerReply(h,name);}
   // 歌名打成同音字（愛妹→曖昧）：用讀音比對歌本裡的歌名，找到就當成那首。
   if(!hit.rows.length&&[...q.title].length>=2){const list=await api('/rest/v1/rpc/papa_abi_room_titles',{requested_space:scope[0].spaceId||'space-001',rooms:scope.map(r=>r.id).slice(0,20)}).catch(()=>null),t=fuzzyTitle(q.title,Array.isArray(list)?list:[],sound);
    if(!t){const a=fuzzyArtist(q.title,Array.isArray(list)?list:[],sound),name=singerOf(q.title);if(a&&a!==name){const h=await singerIn(scope,a);if(h)return singerReply(h,a,'你是說'+a+'嗎？');}}
    if(t&&t.title!==q.title){const again=await search(scope,normalizeWant({words:[t.title]}),{per:20}),rows=again.rows.filter(r=>sameTitle(r,t.title));if(rows.length){hit={rows,names:[...new Set(rows.map(r=>scope.find(x=>x.slug===r.room)?.name).filter(Boolean))]};guess=t.title;}}}
   const song=hit.rows[0]?.title||q.title;
   if(hit.rows.length){const who=many()?(hit.names.length>1?'有 '+hit.names.length+' 位主播會唱《'+song+'》：'+hit.names.join('、'):hit.names[0]+'會唱《'+song+'》'):scope[0].name+'會唱《'+song+'》';
    return {reply:(guess?'你是說《'+guess+'》嗎？':'')+'會哦！'+who+' 🎤 點下面的卡片就能點歌喵～',rows:hit.rows,total:hit.rows.length,rooms:[],scope:only(),by:'title'};}
   // 沒有叫這個名字的歌，而這兩個字其實是心情或主題（例如「曖昧」）：改推這種感覺的歌。
   {const mood=parseWish(q.title);if(mood.kind==='find'&&mood.found&&mood.sure){const want={...mood.want,said:q.title},f=await search(scope,want);if(f.rows.length)return {reply:'沒有歌名叫《'+q.title+'》的歌喵，不過這幾首是「'+wantLabel(want)+'」感覺的，要不要聽聽看：',...f,want,scope:only(),by:'rule'};}}
   if(!q.generic){
    if(!many()&&!manager){const others=rooms.filter(r=>r.id!==scope[0].id);const alt=others.length?await look(others.slice(0,20)):{rows:[],names:[]};
     {const name=singerOf(q.title),h=others.length&&!alt.rows.length?await singerIn(others.slice(0,20),name):null;if(h)return {...singerReply(h,name,scope[0].name+'的歌本裡還沒有'+name+'的歌喵，不過'),scope:''};}
     await note(who,'missing',q.title);
     return {reply:scope[0].name+'的歌本裡還沒有《'+q.title+'》喵。'+(alt.rows.length?'不過 '+alt.names.join('、')+' 會唱喔！':'可以去許願池許願，讓'+scope[0].name+'知道你想聽～'),rows:alt.rows,total:alt.rows.length,rooms:[],act:'wish',by:'title'};}
    await note(who,'missing',q.title);
    return {reply:(many()?'目前還沒有主播的歌本裡有《'+q.title+'》喵。':scope[0].name+'的歌本裡還沒有《'+q.title+'》喵。')+(manager?'':'可以去許願池許願～'),rows:[],total:0,act:manager?'':'wish',by:'title'};}
  }}
  const help=helpFor(text,manager);if(help&&!p.sure)return {reply:help.a,rows:[],total:0,act:help.act||'',by:'help'};
  const byRule=async()=>{const want={...p.want,said:text},f=await search(scope,want);return {f,want,scope:only()};};
  // 整句都看懂了，或是直接講了歌手、歌名：不用叫 AI。
  if(p.sure){const {f,want}=await byRule();if(!f.rows.length)await note(who,'missing',wantLabel(want).slice(0,60));return {reply:f.rows.length?foundReply(wantLabel(want),many()&&f.rooms.length>1):noneReply(wantLabel(want),manager),...f,want,scope:only(),by:'rule'};}
  {const asked=normalizeWant(p.found?{...p.want,said:text}:{said:text}),byName=await search(scope,asked);
   const exact=byName.rows.filter(r=>{const s=text.toLowerCase().replace(/\s+/g,'');return String(r.title||'').length>=2&&s.includes(String(r.title).toLowerCase().replace(/\s+/g,''))||String(r.artist||'').split(/[／/,，、&＆]/).some(a=>a.trim().length>=2&&s.includes(a.trim().toLowerCase().replace(/\s+/g,'')));});
   if(exact.length)return {reply:pick(['有喵！','有有有，在這裡喵：']),...byName,want:asked,scope:only(),by:'rule'};
  }
  {const key=lessonKey(text),known=key.length>=2?await api('/rest/v1/rpc/papa_abi_learned',{p_key:key}).catch(()=>null):null;if(Array.isArray(known)&&known.length)return {reply:sayOne(known,random),rows:[],total:0,by:'learned'};}
  const fallback=async()=>{if(p.found){const {f,want}=await byRule();return {reply:f.rows.length?foundReply(wantLabel(want),many()&&f.rooms.length>1):noneReply(wantLabel(want),manager),...f,want,scope:only(),by:'rule'};}
   await note(who,'unknown',noteworthy(text));
   return {reply:'這句我還聽不太懂喵……可以說「想聽開心的歌」「歌詞裡有海的歌」或「今天推什麼」。',rows:[],total:0,by:'rule'};};
  if(env('ABI_AI_DISABLED')==='true')return fallback();
  // 只有真的要叫 AI 的句子才算次數：每人每天 10 次，總裁不限個人次數（仍受全站上限）。
  let left=-1;try{left=Number(await api('/rest/v1/rpc/papa_abi_take',{p_day:taipeiDay(now()),p_pool:'ai',p_who:me(who),p_mine:who.role==='super_admin'?AI_PER_DAY:AI_PER_PERSON,p_all:AI_PER_DAY}));}catch{}
  if(!(left>=0)){const f=await fallback();return f.rows.length?f:{...f,reply:'今天動腦的額度用完了喵，明天再陪你聊。簡單的還是可以問，像「想聽開心的歌」「今天推什麼」。',by:'limit',left:0};}
  const tell=who.role==='super_admin'?{}:{left};
  let ai;
  try{
   const history=(Array.isArray(b.history)?b.history:[]).filter(t=>t&&typeof t.text==='string').slice(-4).map(t=>({me:t.me===true,text:cleanText(t.text)}));
   ai=normalizeAbi(await ask(buildAbiPrompt({text,history,manager,host:room.name})),text);
  }catch(error){
   const why=String(error?.message||error).slice(0,80);console.warn('abi ai failed',why);
   // 12.28-ABI.7 是 Google 沒回，不是聽不懂：照字面找得到歌就先給歌；找不到就老實說，不記到「聽不懂的問題」，也不算次數。
   if(!/^AI_(TIMEOUT|HTTP_5)|fetch|network|connect/i.test(why))return fallback();
   try{await api('/rest/v1/rpc/papa_abi_give_back',{p_day:taipeiDay(now()),p_pool:'ai',p_who:me(who)});}catch{}
   if(!p.found)return {reply:'想到一半卡住了喵，這次沒想出來，再問我一次好嗎？',rows:[],total:0,by:'late',retry:true};
   return fallback();
  }
  if(ai.care)return {reply:CARE_REPLY,rows:[],total:0,by:'care'};
  if(!ai.find||emptyWant({...ai.want,said:''})&&!p.found){await note(who,'unknown',noteworthy(text));return {reply:ai.reply,rows:[],total:0,by:'ai',...tell};}
  let want=ai.want,f=await search(scope,want);
  // 條件太細找不到時，先放掉「一定要出現的字」，只留心情。
  if(!f.rows.length&&want.words.length&&want.moods.length){want={...want,words:[]};f=await search(scope,want);}
  return {reply:f.rows.length?ai.reply:noneReply(wantLabel(want),manager),...f,want,scope:only(),by:'ai',...tell};
 }
 // 星座抽歌等：直接用條件從單一主播歌本抽一首。
 async function draw(room,b){const want=normalizeWant(b.want);if(!want.moods.length)throw Error('抽歌條件不正確');const f=full(await one(room,want,{exclude:idList(b.exclude),shuffle:true}));return {rows:f.rows.slice(0,1),total:f.total};}
 return {chat,draw};
}
