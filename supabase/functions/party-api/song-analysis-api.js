// 共同曲庫新歌自動分析（第三批）。排程每 20 分鐘叫一次，每次最多 3 首。
// 只送歌名、歌手、語言、版本；有總裁審核過的共同歌詞才一起送。結果只存分析，不存歌詞。
// 429（免費額度用完）就停，不會換付費方案；其他錯誤一首最多試 3 次。
const TEMPOS=['慢板','中慢','中板','中快','快板'];
const NO_SYNONYM=new Set(['信念','時光','懷舊時光','燈光','巨星','星座','青春','青春回憶','恆春','歲月','五月','月桂','月老','人海','海枯石爛','舞台','風景','雨林','寧夏','春泥','夢中重逢']);
const words=(v,max,len=12)=>[...new Set((Array.isArray(v)?v:[]).map(x=>String(x||'').trim()).filter(x=>x&&x.length<=len&&!/[<>{}]/.test(x)))].slice(0,max);
const clip=(v,n)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,n);
const int=(v,lo,hi,d)=>{const n=Math.round(Number(v));return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):d;};

export function buildAnalysisPrompt(song,vocab){
 const hasLyrics=!!String(song.lyrics||'').trim();
 return ['你是華語歌曲資料整理員，替直播點歌平台的「共同曲庫」寫一首歌的分析，給主播找歌、AI 推薦用。只輸出 JSON。',
  '歌名：'+clip(song.title,80),'歌手：'+clip(song.artist,60),song.language?'語言：'+clip(song.language,20):'',song.version?'版本：'+clip(song.version,40):'',
  hasLyrics?'以下是已授權的歌詞，只用來理解內容；輸出裡不要引用超過 6 個字的原句：\n'+String(song.lyrics).slice(0,4000):'沒有歌詞。只能依你對這首歌的了解判斷；不確定的地方要保守，story 開頭加「（推測）」。完全不認識這首歌就把 confidence 設為「低」。',
  '情緒詞請優先用：'+(vocab.moods||[]).join('、'),
  '氛圍詞請優先用：'+(vocab.vibes||[]).join('、'),
  '場景詞請優先用：'+(vocab.scenes||[]).join('、'),
  '曲風請優先用：'+(vocab.genres||[]).join('、'),
  'JSON 欄位：{"theme":"一句話主題（20字內）","story":"在唱什麼（60字內，用自己的話）","moods":{"情緒":1到5分，2到4個},"tempo":"慢板|中慢|中板|中快|快板","energy":1到5,"valence":-2到2（負面到正面）,"vibes":[氛圍 0到3個],"scenes":[適合場景 1到3個],"genres":[曲風 1到2個],"images":[歌裡的意象名詞 0到5個，例如月亮、海、雨],"synonyms":[找歌時可能搜尋的相關詞 0到8個，2到4字],"feel":{"lyric":"歌詞感覺（三個詞內）","melody":"旋律感覺（四個字內）","gap":"一致或反差"},"caution":"若有成人露骨、暴力等不適合一般推薦的內容就寫原因，否則空字串","confidence":"高|中|低"}'
 ].filter(Boolean).join('\n');
}

export function normalizeAnalysis(raw,song){
 let j;try{j=typeof raw==='string'?JSON.parse(raw.replace(/^```(?:json)?|```$/g,'').trim()):raw;}catch{throw Error('AI_BAD_JSON');}
 if(!j||typeof j!=='object')throw Error('AI_BAD_JSON');
 const moods={};for(const [k,v] of Object.entries(j.moods&&typeof j.moods==='object'?j.moods:{}).slice(0,5)){const key=clip(k,8);if(key)moods[key]=int(v,1,5,3);}
 if(!Object.keys(moods).length)throw Error('AI_NO_MOODS');
 const hasLyrics=!!String(song.lyrics||'').trim();
 let confidence=['高','中','低'].includes(j.confidence)?j.confidence:'中';
 if(!hasLyrics&&confidence==='高')confidence='中';
 let story=clip(j.story,120);if(!hasLyrics&&story&&!story.startsWith('（推測）'))story='（推測）'+story;
 const feel=j.feel&&typeof j.feel==='object'?{lyric:clip(j.feel.lyric,16),melody:clip(j.feel.melody,8),gap:clip(j.feel.gap,4)||'一致'}:{};
 return {theme:clip(j.theme,40),story,moods,tempo:TEMPOS.includes(j.tempo)?j.tempo:'中板',energy:int(j.energy,1,5,3),valence:int(j.valence,-2,2,0),
  vibes:words(j.vibes,3),scenes:words(j.scenes,3),genres:words(j.genres,2),images:words(j.images,5,6),synonyms:words(j.synonyms,8,4).filter(x=>x.length>=2&&!NO_SYNONYM.has(x)),
  feel,caution:clip(j.caution,80),confidence,reliable:hasLyrics&&confidence==='高',status:hasLyrics&&confidence!=='低'?'ok':'partial'};
}

export function createSongAnalysisApi({api,ask,env,now=()=>Date.now()}){
 const rpc=(f,b)=>api('/rest/v1/rpc/'+f,b);
 // 12.24-CAT.1 Edge 一次最多跑約 150 秒：每首 AI 最多等 40 秒，整批超過 100 秒就先停，剩下的 10 分鐘後下一輪再做。
 const BUDGET_MS=100000;
 async function run(){
  const started=now();
  if(env('SONG_ANALYSIS_DISABLED')==='true')return {ok:true,skipped:'disabled'};
  const items=await rpc('papa_song_analysis_claim',{p_limit:3});
  if(!Array.isArray(items)||!items.length)return {ok:true,done:0};
  const vocab=await rpc('papa_song_analysis_vocab',{}).catch(()=>({}));
  let done=0,failed=0;
  for(const song of items){
   if(now()-started>BUDGET_MS)break;
   try{
    const data=normalizeAnalysis(await ask(buildAnalysisPrompt(song,vocab||{})),song);
    await rpc('papa_song_analysis_finish',{p_variant:song.variantId,p:data});done++;
   }catch(error){
    const msg=String(error?.message||error).slice(0,200),quota=/AI_HTTP_429/.test(msg);
    await rpc('papa_song_analysis_fail',{p_variant:song.variantId,p_error:msg,p_quota:quota}).catch(()=>null);
    failed++;console.warn('song analysis failed',song.variantId,msg.slice(0,80));
    if(quota)return {ok:true,done,failed,paused:true};
   }
  }
  return {ok:true,done,failed};
 }
 // 總裁試跑一首：看 AI 會寫什麼，不存檔。
 async function preview(variantId){
  if(typeof variantId!=='string'||!/^[0-9a-f-]{36}$/i.test(variantId))throw Error('版本不正確');
  const song=await rpc('papa_song_analysis_item',{p_variant:variantId});if(!song)throw Error('找不到這個版本');
  const vocab=await rpc('papa_song_analysis_vocab',{}).catch(()=>({}));
  return {song:{title:song.title,artist:song.artist,hasLyrics:!!String(song.lyrics||'').trim()},analysis:normalizeAnalysis(await ask(buildAnalysisPrompt(song,vocab||{})),song)};
 }
 return {run,preview};
}
