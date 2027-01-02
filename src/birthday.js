// 生日功能 11.30-UI.1：生日當天撒花（玩家本人）＋主播端「最近要生日的玩家」提醒。
// 生日只存月-日（MM-DD）；全部用本機已有的資料計算，不額外查詢、不寫入玩家日誌。
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const taipei=(t=Date.now())=>{const d=new Date(t+8*36e5);return {y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate()};};
export const mdKey=(m,d)=>String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
export const todayKey=(t=Date.now())=>{const x=taipei(t);return mdKey(x.m,x.d);};
export function daysUntil(md,t=Date.now()){
 const m=/^(\d\d)-(\d\d)$/.exec(md||'');if(!m)return null;const x=taipei(t),base=Date.UTC(x.y,x.m-1,x.d);
 for(const yr of [x.y,x.y+1]){let mo=+m[1],da=+m[2];if(mo===2&&da===29&&!(yr%4===0&&(yr%100!==0||yr%400===0)))da=28;const diff=Math.round((Date.UTC(yr,mo-1,da)-base)/864e5);if(diff>=0)return diff;}
 return null;
}
// 最近要生日的玩家（含今天），不含測試／封存帳號；依天數排序。
export function upcomingBirthdays(players,t=Date.now(),within=7){
 return (players||[]).filter(p=>p&&p.birthday&&!p.test&&!p.archived).map(p=>({playerId:p.playerId,name:p.name,md:p.birthday,days:daysUntil(p.birthday,t)})).filter(x=>x.days!==null&&x.days<=within).sort((a,b)=>a.days-b.days||String(a.name).localeCompare(String(b.name),'zh-Hant')).slice(0,30);
}
const when=x=>x.days===0?'🎉 今天':x.days===1?'明天':x.days+' 天後';
export const birthdayListHtml=list=>list.length?list.map(x=>`<li><b>${esc(x.name)}</b> <small>${+x.md.slice(0,2)}/${+x.md.slice(3)}・${when(x)}</small></li>`).join(''):'';
export function adminBannerHtml(list){const today=list.filter(x=>x.days===0);if(!list.length)return '';
 return `<div class="bday-note" role="status"><b>🎂 ${today.length?'今天生日：'+today.map(x=>esc(x.name)).join('、'):'最近要生日'}</b>${list.length>today.length?`<small>${list.filter(x=>x.days>0).slice(0,5).map(x=>esc(x.name)+'（'+when(x)+'）').join('、')}</small>`:''}</div>`;}
// 撒花：一次性畫布動畫，約 4 秒，尊重「減少動態效果」。同一天同裝置同帳號只放一次。
export function celebrateBirthday({document,window=globalThis,storage=globalThis.localStorage,playerId,birthday,toast=()=>{},now=Date.now()}){
 if(!playerId||birthday!==todayKey(now))return false;
 const key='pa-bday-fx-'+playerId+'-'+new Date(now+8*36e5).toISOString().slice(0,10);
 try{if(storage.getItem(key))return false;storage.setItem(key,'1');}catch{}
 toast('🎂 生日快樂！今天的你最閃亮 ✨');
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return true;
 const cv=document.createElement('canvas');cv.className='bday-canvas';cv.setAttribute('aria-hidden','true');cv.width=window.innerWidth;cv.height=window.innerHeight;document.body.append(cv);
 const g=cv.getContext('2d');if(!g){cv.remove();return true;}
 const colors=['#ff7eb6','#ffd36e','#7be0ff','#b28dff','#7bf0a4'],pieces=Array.from({length:140},()=>({x:Math.random()*cv.width,y:-20-Math.random()*cv.height*.6,w:6+Math.random()*6,h:8+Math.random()*8,vx:-1.5+Math.random()*3,vy:2+Math.random()*3.5,r:Math.random()*6,vr:-.2+Math.random()*.4,c:colors[Math.floor(Math.random()*colors.length)]}));
 const start=performance.now();
 (function step(now2){const dt=now2-start;g.clearRect(0,0,cv.width,cv.height);for(const p of pieces){p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.globalAlpha=Math.max(0,1-dt/4200);g.fillRect(-p.w/2,-p.h/2,p.w,p.h);g.restore();}
  if(dt<4200)window.requestAnimationFrame(step);else cv.remove();})(start);
 return true;
}

// 1.3-BDAY 主播、總裁在「編輯玩家」幫玩家改生日。只有真的改了才送出，免得把玩家剛填的蓋掉。
const DIM=[31,29,31,30,31,30,31,31,30,31,30,31];
const isMd=md=>/^\d\d-\d\d$/.test(md||'');
export const mdText=md=>isMd(md)?+md.slice(0,2)+' 月 '+ +md.slice(3)+' 日':'';
const options=(name,count,unit,picked,blank)=>`<select name="${name}" aria-label="生日的${unit}">${blank?`<option value="">${unit}</option>`:''}${Array.from({length:count},(_,i)=>`<option value="${i+1}"${i+1===picked?' selected':''}>${i+1} ${unit}</option>`).join('')}</select>`;
/** 玩家自己填過的不能清空，所以沒有空白可選；還沒填、或主播先填的才有。 */
export function birthdayEditHtml(p={}){
 const has=isMd(p.birthday),m=has?+p.birthday.slice(0,2):0,d=has?+p.birthday.slice(3):0,blank=!has||!!p.birthdayAsk;
 return `<div class="pb-edit" role="group" aria-label="玩家生日"><span class="pb-name">🎂 生日</span><div class="pb-row">${options('pbM',12,'月',m,blank)}${options('pbD',has?DIM[m-1]:31,'日',d,blank)}</div><small>${has&&!p.birthdayAsk?'玩家自己填過了，改了就換成新的':'玩家第一次進來，還是會請他自己填一次'}</small></div>`;
}
/** 換月份時，日期只留那個月有的。 */
export function birthdayEditSync(box){
 const m=box?.querySelector?.('[name=pbM]'),d=box?.querySelector?.('[name=pbD]');if(!m||!d)return;
 const last=DIM[(Number(m.value)||1)-1]||31;
 for(const o of [...d.options])if(Number(o.value)>last)o.remove();
 for(let i=Math.max(0,...[...d.options].map(o=>Number(o.value)))+1;i<=last;i++){const o=d.ownerDocument.createElement('option');o.value=String(i);o.textContent=i+' 日';d.append(o);}
}
/** 沒改回 undefined；清掉回 ''；改了回 MM-DD。 */
export function birthdayEditValue(f,p={}){
 const m=Number(f.get('pbM')||0),d=Number(f.get('pbD')||0),was=isMd(p.birthday)?p.birthday:'';
 if(!m!==!d)throw Error('生日的月和日都要選');
 if(m&&d>DIM[m-1])throw Error(m+' 月沒有 '+d+' 日');
 const next=m?mdKey(m,d):'';return next===was?undefined:next;
}
