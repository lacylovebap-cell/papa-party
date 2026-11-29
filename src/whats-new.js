import {WHATS_NEW} from './whats-new-data.js?v=11.30-WELCOME.1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=d=>{const [,m,day]=d.split('-');return `${Number(m)}/${Number(day)}`;};
// 玩家端只回傳 aud==='player'；主播端：主播更新在前，玩家更新在後。
export function entriesFor(audience,list=WHATS_NEW){
 const player=list.filter(e=>e.aud==='player');
 if(audience!=='streamer')return {main:player,extra:[]};
 return {main:list.filter(e=>e.aud==='streamer'),extra:player};
}
// 彈窗只放「最新一則」；已看過（同一帳號）就不再跳。
export function latestFor(audience,seenId='',list=WHATS_NEW){
 const {main}=entriesFor(audience,list);
 const latest=[...main].sort((x,y)=>y.id.localeCompare(x.id))[0];
 return latest&&latest.id>(seenId||'')?latest:null;
}
// 靈感提供者：by={role:'主播'|'玩家'|'',name,id}；怕怕自己想的寫 {name:'怕怕'}
export function creditText(by){if(!by||!by.name)return '';const role=by.role?by.role+' ':'';return `${role}${by.name}${by.id?`（ID ${by.id}）`:''}`;}
export function createWhatsNew({document,getAudience,getAccount=()=>'guest',storage=globalThis.localStorage,style='a',list=WHATS_NEW}){
 let dialog,checked=new Set();
 const aud=()=>getAudience()==='streamer'?'streamer':'player';
 const key=()=>`pa-whatsnew-seen-${aud()}-${getAccount()||'guest'}`;
 const read=()=>{try{return storage.getItem(key())||'';}catch{return '';}};
 const write=v=>{try{storage.setItem(key(),v);}catch{}};
 const base=new URL('../assets/whatsnew/',import.meta.url);
 const imgs=e=>[].concat(e.img||[]).filter(Boolean);
 const figs=e=>imgs(e).map((f,i)=>`<figure class="wn-fig"><img loading="lazy" alt="${esc(e.title)} 圖${i+1}" src="${esc(new URL(f,base).href)}"></figure>`).join('');
 function mount(){if(dialog)return;const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./whats-new.css?v=11.30-WELCOME.1',import.meta.url).href;document.head.append(css);dialog=document.createElement('dialog');dialog.className='whats-new';dialog.dataset.wnStyle=style;dialog.setAttribute('aria-label','更新日誌');document.body.append(dialog);
  dialog.addEventListener('click',e=>{if(e.target.closest('[data-wn-close]')||e.target===dialog)return dialog.close();if(e.target.closest('[data-wn-more]'))openLog();if(e.target.closest('[data-wn-back]'))openLog();});}
 const credit=e=>{const t=creditText(e.by);return t?`<p class="wn-credit"><span>💡 靈感提供者</span>${esc(t)}</p>`:'';};
 // 一則可分多個 part，各自有說明、圖、靈感提供者
 const partsOf=e=>e.parts?.length?e.parts:[{text:e.text,img:e.img,by:e.by}];
 const partsHtml=(e,withCredit)=>{const ps=partsOf(e),multi=ps.length>1;return ps.map((pt,i)=>`<section class="wn-part">${multi&&pt.sub?`<h5>${'①②③④⑤⑥⑦'[i]||''} ${esc(pt.sub)}</h5>`:''}<p>${esc(pt.text)}</p>${figs(pt)}${withCredit||multi?credit(pt):''}</section>`).join('');};
 const head=(label,btn)=>`<header class="wn-head"><span class="wn-head-title">${label}</span><button type="button" class="wn-ok" data-wn-close>${btn}</button></header>`;
 function popup(e){
  mount();dialog.dataset.wnView='popup';
  dialog.innerHTML=`<header class="wn-head"><span class="wn-head-title"><span class="wn-spark">✦</span> 新功能上線</span></header><div class="wn-scroll"><div class="wn-hero"><span class="wn-pill">NEW</span><span class="wn-date">${esc(fmt(e.date))} 更新</span><h3>${esc(e.title)}</h3></div>${partsHtml(e,false)}</div><footer class="wn-foot">${partsOf(e).length===1?credit(partsOf(e)[0]):''}<div class="wn-btns"><button type="button" class="wn-got" data-wn-close>我知道了</button><button type="button" class="wn-more" data-wn-more>查看更多更新日誌<span aria-hidden="true">›</span></button></div></footer>`;
  if(!dialog.open)dialog.showModal();
 }
 const row=(e,open)=>`<details class="wn-row"${open?' open':''}><summary><span class="wn-date">${esc(fmt(e.date))}</span><b>${esc(e.title)}</b><i aria-hidden="true">⌄</i></summary><div class="wn-row-body">${partsHtml(e,true)}</div></details>`;
 function openLog(){
  mount();dialog.dataset.wnView='log';const a=aud(),{main,extra}=entriesFor(a,list);
  const rows=(arr,first)=>arr.map((e,i)=>row(e,first&&i===0)).join('');
  const html=a==='streamer'?`<h4 class="wn-sec">🎤 主播端更新</h4>${rows(main,true)||'<p class="wn-empty">目前沒有主播端更新</p>'}${extra.length?`<h4 class="wn-sec">🎧 玩家端也更新了</h4>${rows(extra,false)}`:''}`:(rows(main,true)||'<p class="wn-empty">目前沒有更新</p>');
  dialog.innerHTML=`${head('📣 更新日誌','關閉')}<div class="wn-scroll"><p class="wn-tip">點每一則可以展開看說明與圖片</p>${html}</div>`;
  if(!dialog.open)dialog.showModal();
  const newest=[...main].map(e=>e.id).sort().pop()||'';if(newest>read())write(newest);
 }
 // 進站自動彈窗：只彈最新一則；同一帳號在這台裝置只彈一次（彈出當下就記為看過）。
 function check(){
  const k=key();if(checked.has(k))return;
  if(document.querySelector('dialog[open]'))return;
  checked.add(k);
  const e=latestFor(aud(),read(),list);if(!e)return;
  write(e.id);popup(e);
 }
 return {open:openLog,check,popup,setStyle:v=>{style=v;if(dialog)dialog.dataset.wnStyle=v;}};
}
