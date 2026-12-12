// 數字聲調拼音（xing2）轉注音（ㄒㄧㄥˊ）。讀音只在主播按「自動注音」時才轉，不存字典。
const INI={b:'ㄅ',p:'ㄆ',m:'ㄇ',f:'ㄈ',d:'ㄉ',t:'ㄊ',n:'ㄋ',l:'ㄌ',g:'ㄍ',k:'ㄎ',h:'ㄏ',j:'ㄐ',q:'ㄑ',x:'ㄒ',zh:'ㄓ',ch:'ㄔ',sh:'ㄕ',r:'ㄖ',z:'ㄗ',c:'ㄘ',s:'ㄙ'};
const FIN={a:'ㄚ',o:'ㄛ',e:'ㄜ',ai:'ㄞ',ei:'ㄟ',ao:'ㄠ',ou:'ㄡ',an:'ㄢ',en:'ㄣ',ang:'ㄤ',eng:'ㄥ',er:'ㄦ',ong:'ㄨㄥ',
 i:'ㄧ',ia:'ㄧㄚ',ie:'ㄧㄝ',iao:'ㄧㄠ',iu:'ㄧㄡ',iou:'ㄧㄡ',ian:'ㄧㄢ',in:'ㄧㄣ',iang:'ㄧㄤ',ing:'ㄧㄥ',iong:'ㄩㄥ',
 u:'ㄨ',ua:'ㄨㄚ',uo:'ㄨㄛ',uai:'ㄨㄞ',ui:'ㄨㄟ',uei:'ㄨㄟ',uan:'ㄨㄢ',un:'ㄨㄣ',uen:'ㄨㄣ',uang:'ㄨㄤ',ueng:'ㄨㄥ',
 v:'ㄩ',ve:'ㄩㄝ',van:'ㄩㄢ',vn:'ㄩㄣ'};
const YW={yi:'ㄧ',ya:'ㄧㄚ',yo:'ㄧㄛ',ye:'ㄧㄝ',yai:'ㄧㄞ',yao:'ㄧㄠ',you:'ㄧㄡ',yan:'ㄧㄢ',yin:'ㄧㄣ',yang:'ㄧㄤ',ying:'ㄧㄥ',yong:'ㄩㄥ',yu:'ㄩ',yue:'ㄩㄝ',yuan:'ㄩㄢ',yun:'ㄩㄣ',
 wu:'ㄨ',wa:'ㄨㄚ',wo:'ㄨㄛ',wai:'ㄨㄞ',wei:'ㄨㄟ',wan:'ㄨㄢ',wen:'ㄨㄣ',wang:'ㄨㄤ',weng:'ㄨㄥ'};
const SOLO=new Set(['zh','ch','sh','r','z','c','s']);
const TONE={'1':'','2':'ˊ','3':'ˇ','4':'ˋ'};
export function zhuyin(syllable){
 const m=/^([a-zv]+)([0-5]?)$/.exec(String(syllable||'').toLowerCase().replace(/ü/g,'v').replace(/u:/g,'v'));
 if(!m)return String(syllable||'');
 const [,s,t]=m;let body='';
 if(YW[s])body=YW[s];
 else if(['er','e','a','o','ai','ei','ao','ou','an','en','ang','eng'].includes(s))body=FIN[s];
 else{
  const ini=['zh','ch','sh'].includes(s.slice(0,2))?s.slice(0,2):s[0];let rest=s.slice(ini.length);
  if(!INI[ini])return s+t;
  if(SOLO.has(ini)&&rest==='i')body=INI[ini];
  else{if('jqx'.includes(ini)&&rest[0]==='u')rest='v'+rest.slice(1);if(!(rest in FIN))return s+t;body=INI[ini]+FIN[rest];}
 }
 return t==='5'||t==='0'?'˙'+body:body+(TONE[t]??'');
}
