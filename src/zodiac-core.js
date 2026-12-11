// 12.06-ZODIAC.2 每日星座運勢 × 音樂指南：純函式（前端與 Edge Function 共用，方便測試）。
// 運勢僅供娛樂；音樂指南只輸出「既有歌曲標籤」，不新增標籤系統。
export const SIGNS=[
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
export const SIGN_NAMES=SIGNS.map(s=>s.name);
export const signByName=name=>SIGNS.find(s=>s.name===name)||null;

// 玩家生日只存 MM-DD（welcome.js 的 birthdayValue）。換算不到就回 null，絕不猜測。
export function signFromBirthday(md){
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
export const taipeiDay=(t=Date.now())=>new Date(t+8*36e5).toISOString().slice(0,10);

// 與歌曲情緒資料共用的固定用語（papa_catalog_moods）。
export const SONG_MOODS=['失戀','悲傷','思念','開心','甜蜜','浪漫','懷舊','搞笑','孤單','宣洩','療癒','釋懷','勵志','熱血','平靜','曖昧'],SONG_TEMPOS=['慢板','中慢','中板','中快','快板'];
const clip=(v,max)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const stars=v=>{const n=Math.round(Number(v));return Number.isFinite(n)&&n>=1&&n<=5?n:null;};
const FACETS=[['overall','今日整體運勢'],['love','愛情運勢'],['work','工作／學業運勢'],['money','財運'],['social','人際關係']];
export const FACET_LABELS=Object.fromEntries(FACETS);

export function buildPrompt(day,signName,vocabulary=[]){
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
- songMoods 從這 16 個詞挑 1～3 個最適合今天的歌曲心情，依重要度排序，不可自創：${SONG_MOODS.join('、')}。songTempos 從「${SONG_TEMPOS.join('、')}」挑 1～3 個。
- why 用 30～80 字說明為什麼今天適合這些音樂。

只輸出 JSON，不要任何說明文字。格式：
{"sign":"${sign.name}","headline":"","overall":{"stars":3,"text":""},"love":{"stars":3,"text":""},"work":{"stars":3,"text":""},"money":{"stars":3,"text":""},"social":{"stars":3,"text":""},"mood":"","caution":"","advice":"","luckyColor":"","luckyNumber":7,"music":{"mood":"","atmosphere":"","genres":[""],"tempo":"","prefer":[""],"exclude":[""],"songMoods":[""],"songTempos":[""],"why":""}}`;
}

// 驗證並整理 AI 回傳的單一星座；不合格就拒絕（不快取壞資料）。
export function parseAiJson(raw){
 const t=String(raw??'').replace(/^\uFEFF/,'').replace(/```(?:json)?/gi,'').trim();
 const tries=[t];const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a>=0&&b>a)tries.push(t.slice(a,b+1));
 for(const c of [...tries])tries.push(c.replace(/,\s*([}\]])/g,'$1'));
 for(const c of tries){try{const v=JSON.parse(c);if(Array.isArray(v)&&v.length===1&&v[0]&&typeof v[0]==='object')return v[0];return v;}catch{}}
 throw Error('AI 回傳格式不正確');
}
export function normalizeSign(raw,signName,vocabulary=[]){
 let item=raw;if(typeof raw==='string')item=parseAiJson(raw);
 const sign=signByName(signName);if(!sign)throw Error('未知的星座');
 if(!item||typeof item!=='object'||clip(item.sign,10)!==sign.name)throw Error('AI 回傳的星座不符');
 const vocab=new Set(vocabulary);
 const out={headline:clip(item.headline,40),mood:clip(item.mood,200),caution:clip(item.caution,200),advice:clip(item.advice,200),luckyColor:clip(item.luckyColor,20),luckyNumber:Math.round(Number(item.luckyNumber))};
 for(const [key] of FACETS){const f=item[key],s=stars(f?.stars),text=clip(f?.text,220);if(s===null||text.length<12)throw Error('「'+FACET_LABELS[key]+'」內容不完整');out[key]={stars:s,text};}
 if(out.headline.length<4||out.mood.length<12||out.caution.length<8||out.advice.length<8||!out.luckyColor||!(out.luckyNumber>=1&&out.luckyNumber<=99))throw Error('運勢欄位不完整');
 const m=item.music||{},list=(v,max,n)=>(Array.isArray(v)?v:[]).map(x=>clip(x,max)).filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).slice(0,n);
 const prefer=list(m.prefer,50,8).filter(t=>vocab.has(t)).slice(0,5),exclude=list(m.exclude,50,8).filter(t=>vocab.has(t)&&!prefer.includes(t)).slice(0,3);
 const music={mood:clip(m.mood,20),atmosphere:clip(m.atmosphere,40),genres:list(m.genres,20,4),tempo:clip(m.tempo,20),prefer,exclude,songMoods:list(m.songMoods,4,6).filter(x=>SONG_MOODS.includes(x)).slice(0,3),songTempos:list(m.songTempos,4,5).filter(x=>SONG_TEMPOS.includes(x)).slice(0,3),why:clip(m.why,200)};
 if(!music.mood||!music.atmosphere||!music.tempo||music.why.length<12||!music.genres.length)throw Error('音樂指南不完整');
 if(vocab.size&&!prefer.length)throw Error('音樂指南沒有可用的標籤');
 return {sign:sign.name,symbol:sign.symbol,...out,music};
}

// 只把「情緒／曲風」類的現有標籤交給 AI：去掉表情符號、主播自用管理標籤與不適合當今日運勢方向的標籤。
const NOT_MUSIC_MOOD=new Set(['新練','不熟','終極系列','怕怕原創曲','性感','宗教','求財','驚悚','詭譎','AI','生死','選秀','節慶','家鄉']);
export const usableTags=list=>(Array.isArray(list)?list:[]).map(t=>String(t??'').trim()).filter((t,i,a)=>t&&a.indexOf(t)===i&&/^[\u4e00-\u9fffA-Za-z0-9&+ ]{1,20}$/.test(t)&&![...NOT_MUSIC_MOOD].some(x=>t.includes(x)));

// 標籤放寬：先要求前兩個都符合，再逐一單獨放寬；不會回傳「沒有任何標籤」的條件。
export function relaxedTagSets(prefer,max=6){
 const p=[...new Set((prefer||[]).filter(Boolean))],sets=[];
 if(p.length>=2)sets.push([p[0],p[1]]);
 for(const t of p)sets.push([t]);
 return sets.slice(0,max);
}

// 點歌／提歌可用狀態（前端第一層；真正送出時伺服器會再驗證）。
// 本系統的「在線」＝主播狀態不是「暫停點歌」；存歌＝該玩家在該主播的存歌餘額。
export function requestAbility({status,storedCredits,creditCost=1}){
 if(status==='paused')return {live:false,saved:false,reason:'主播暫停點歌中'};
 const cost=Number.isFinite(Number(creditCost))&&Number(creditCost)>0?Number(creditCost):1;
 const saved=Number(storedCredits)>=cost;
 return {live:true,saved,reason:saved?'':'沒有足夠的存歌可提'};
}

export function recommendReason(music,matched){
 const m=matched?.length?'符合「'+matched.join('、')+'」':'';
 return [music?.mood?'今天偏向「'+music.mood+'」':'',m,music?.tempo?'節奏'+music.tempo:''].filter(Boolean).join('，')+'。';
}
