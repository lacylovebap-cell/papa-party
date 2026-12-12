// 練歌標記的資料邏輯（不碰畫面），前端與測試共用。
// 標記 {t 類型, a 起點, b 終點(不含), x 文字, c 前後文, k 自訂標記, s 顏色}；位置以「字」為單位（emoji 也算一字）。
export const POINT=[['br','✓','換氣'],['cut','/','斷開'],['hold','～','延音'],['rest','・','空拍']];
export const CHAR=[['acc','▲','重音'],['soft','▽','輕聲'],['hi','⤴','高音'],['lo','⤵','低音'],['fal','ꜰ','假音'],['air','氣','氣音'],['riff','〰','轉音'],['tie','⌒','連音']];
export const DYN=[['cre','＜','漸強'],['dim','＞','漸弱']];
export const HL=[['y','黃'],['o','橘'],['g','綠'],['b','藍']];
export const STATUS=[['new','新挑戰'],['practicing','練唱中'],['learned','已會'],['signature','拿手'],['paused','暫停']];
export const SECTIONS=['前奏','主歌','導歌','副歌','橋段','間奏','尾奏','Rap'];
export const WAYS=['輕輕唱','氣聲','放開唱','咬字清楚','帶哭腔','笑著唱','慢一點','跟著鼓','不要搶拍','留力氣'];
export const MAX_MARKS=3000;
const KIND=new Map([...POINT.map(m=>[m[0],'point']),...CHAR.map(m=>[m[0],'char']),...DYN.map(m=>[m[0],'range']),['hl','range'],['way','range'],['sec','line'],['py','char'],['u','char']]);
export const kindOf=t=>KIND.get(t)||'';
export const chars=body=>Array.from(String(body||'').replace(/\r\n?/g,'\n'));
export function lyricHash(body){let h=0x811c9dc5;for(const ch of chars(body).join('')){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193)>>>0;}return h.toString(16).padStart(8,'0')+chars(body).length.toString(16);}
const ctx=(list,a)=>list.slice(a,a+6).join('');
export const withContext=(list,m)=>({...m,c:ctx(list,m.a)});
// 歌詞改過時把標記移到同一段文字最近的位置；找不到就丟掉並回報數量。
export function reanchor(marks,body){
 const list=chars(body),text=list.join(''),kept=[];let lost=0;
 const indexOf=s=>{const out=[];if(!s)return out;let i=text.indexOf(s);while(i>=0&&out.length<200){out.push(Array.from(text.slice(0,i)).length);i=text.indexOf(s,i+1);}return out;};
 for(const m of marks||[]){
  if(!m||typeof m.a!=='number')continue;
  if(!m.c||ctx(list,m.a)===m.c){if(m.a<list.length){kept.push(m);}else lost++;continue;}
  const spots=indexOf(m.c);if(!spots.length){lost++;continue;}
  const a=spots.reduce((best,i)=>Math.abs(i-m.a)<Math.abs(best-m.a)?i:best,spots[0]),d=a-m.a;
  kept.push({...m,a,...(m.b!==undefined?{b:m.b+d}:{})});
 }
 return {marks:kept,lost};
}
const same=(m,t,k)=>m.t===t&&(t!=='u'||m.k===k);
// 按工具：逐字類型＝整段都有就拿掉，否則補齊；游標類型＝在選取最後一字後面切換。
export function applyTool(marks,list,sel,tool){
 const [s,e]=sel,{t,k,x,s:color}=tool,kind=kindOf(t);let next=[...marks];
 if(kind==='point'){const a=e-1,has=next.some(m=>m.t===t&&m.a===a);next=next.filter(m=>!(kindOf(m.t)==='point'&&m.a===a));if(!has)next.push(withContext(list,{t,a}));}
 else if(kind==='char'&&t!=='py'){
  const idx=[];for(let i=s;i<e;i++)if(list[i]&&list[i]!=='\n'&&list[i].trim())idx.push(i);
  const all=idx.length&&idx.every(i=>next.some(m=>same(m,t,k)&&m.a===i));
  next=next.filter(m=>!(same(m,t,k)&&m.a>=s&&m.a<e));
  if(!all)for(const i of idx)next.push(withContext(list,t==='u'?{t,a:i,k}:{t,a:i}));
 }
 else if(t==='py'){next=next.filter(m=>!(m.t==='py'&&m.a>=s&&m.a<e));for(const [i,r] of x||[])if(r&&i>=s&&i<e)next.push(withContext(list,{t:'py',a:i,x:String(r).slice(0,40)}));}
 else if(kind==='range'){
  const has=next.some(m=>m.t===t&&m.a===s&&m.b===e&&(t!=='hl'||m.s===color));
  next=next.filter(m=>!(m.t===t&&m.a<e&&m.b>s));
  if(!has&&!(t==='hl'&&!color)&&!(t==='way'&&!x))next.push(withContext(list,{t,a:s,b:e,...(t==='hl'?{s:color}:{}),...(t==='way'?{x:String(x).slice(0,40)}:{})}));
 }
 else if(t==='sec'){const a=lineStart(list,s);next=next.filter(m=>!(m.t==='sec'&&m.a===a));if(x)next.push(withContext(list,{t:'sec',a,x:String(x).slice(0,20)}));}
 return next.slice(0,MAX_MARKS);
}
export function clearRange(marks,[s,e]){return marks.filter(m=>{const end=m.b!==undefined?m.b:m.a+1;return m.t==='sec'||end<=s||m.a>=e;});}
export function lineStart(list,i){while(i>0&&list[i-1]!=='\n')i--;return i;}
export function lineEnd(list,i){while(i<list.length&&list[i]!=='\n')i++;return i;}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SYM=new Map([...POINT,...CHAR,...DYN].map(([t,i])=>[t,i]));
// 產生歌詞 HTML。opt：sel、show{marks,py,way,sec}、custom 自訂標記清單。
export function renderLyrics(body,marks,opt={}){
 const list=chars(body),show={marks:true,py:true,way:true,sec:true,...(opt.show||{})},custom=new Map((opt.custom||[]).map(c=>[c.id,c]));
 const up=new Map(),py=new Map(),after=new Map(),down=new Map(),cls=new Map(),secs=new Map(),ways=[];
 const push=(map,i,v)=>{if(!map.has(i))map.set(i,[]);map.get(i).push(v);};
 for(const m of marks||[]){
  if(m.a<0||m.a>=list.length&&m.t!=='sec')continue;
  if(m.t==='sec'){secs.set(m.a,m.x);continue;}
  if(m.t==='py'){py.set(m.a,m.x);continue;}
  if(m.t==='way'){ways.push(m);continue;}
  if(m.t==='hl'||m.t==='cre'||m.t==='dim'){for(let i=m.a;i<Math.min(m.b,list.length);i++)push(cls,i,m.t==='hl'?'hl-'+(m.s||'y'):m.t);if(m.t!=='hl')push(up,m.a,'<b class="m-'+m.t+'">'+SYM.get(m.t)+'</b>');continue;}
  if(m.t==='u'){const c=custom.get(m.k);if(!c)continue;const tag='<b class="m-u" style="--mc:'+esc(c.color)+'">'+esc(c.icon||c.label.slice(0,1))+'</b>';push(c.place==='inline'?after:c.place==='below'?down:up,m.a,tag);continue;}
  const kind=kindOf(m.t);if(kind==='point')push(after,m.a,'<b class="m-'+m.t+'">'+SYM.get(m.t)+'</b>');else if(kind==='char')push(up,m.a,'<b class="m-'+m.t+'">'+SYM.get(m.t)+'</b>');
 }
 const [s0,s1]=opt.sel||[-1,-1];let html='';
 const wayAt=i=>ways.find(w=>w.a<=i&&i<w.b);
 for(let start=0;start<=list.length;){
  const end=lineEnd(list,start);let line='',text=false,openWay=null;
  if(show.sec&&secs.has(start))html+='<h4>'+esc(secs.get(start))+'</h4>';
  for(let i=start;i<end;i++){
   const w=show.way?wayAt(i):null;
   if(openWay&&openWay!==w){line+='</span>';openWay=null;}
   if(w&&!openWay){line+='<span class="way" data-w="'+esc(w.x)+'">';openWay=w;}
   const ch=list[i];if(ch.trim())text=true;
   const c=['pc',...(cls.get(i)||[]),...(i>=s0&&i<s1?['sel']:[])].join(' ');
   const above=show.marks?(up.get(i)||[]).join(''):'',read=show.py&&py.has(i)?'<i class="m-py">'+esc(py.get(i))+'</i>':'';
   line+=(above||read?'<ruby class="'+c+'" data-i="'+i+'">'+esc(ch)+'<rt>'+above+read+'</rt></ruby>':'<span class="'+c+'" data-i="'+i+'">'+esc(ch)+'</span>')
    +(show.marks&&down.has(i)?'<sub class="m-down">'+down.get(i).join('')+'</sub>':'')+(show.marks&&after.has(i)?after.get(i).join(''):'');
  }
  if(openWay)line+='</span>';
  html+='<p'+(text?'':' class="pt-blank"')+' data-l="'+start+'">'+(line||'&nbsp;')+'</p>';
  start=end+1;
 }
 return '<div class="pt-k">'+html+'</div>';
}
// 唱歌時看的圖例：只列這首歌有用到的標記。
export function legend(marks,custom=[]){
 const used=new Set((marks||[]).map(m=>m.t==='u'?'u:'+m.k:m.t)),out=[];
 for(const [t,i,n] of [...POINT,...CHAR,...DYN])if(used.has(t))out.push([i,n,'m-'+t]);
 for(const c of custom)if(used.has('u:'+c.id))out.push([c.icon||c.label.slice(0,1),c.label,'m-u',c.color]);
 return out;
}
