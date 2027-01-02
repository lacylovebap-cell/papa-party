// 1.3-SAME.1 新增玩家先問「是不是這位？」：名單裡有很像的，選了就直接用原本那位，不會多一個重複的。
// 怎麼算很像在 player-match.js。打開「新增玩家」才下載，比的是這台手上本來就有的名單，不多問後台。
// 主播一定可以說「都不是」照樣新增；只有平台 ID 一樣的不行（後台本來就不收，一個 ID 只能是一位）。
import {likePlayers,playerAddition} from './player-match.js?v=1.3-SAME.1';
export {likePlayers,playerAddition};
const CSS=`
html dialog#dialog .pm{display:grid;gap:10px;padding:14px 16px 12px;max-height:min(62dvh,520px);overflow:auto;color:var(--qp-text)}
html dialog#dialog#dialog#dialog form.pm-on>:is(.dialog-fields,.dialog-actions:not(.pm-foot)){display:none!important}
html dialog#dialog .pm p{margin:0;font-size:14.5px;line-height:1.5;color:var(--qp-text)}
html dialog#dialog .pm-list{display:grid;gap:8px}
html dialog#dialog#dialog .pm button.pm-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 12px;align-items:center;width:100%;min-height:62px!important;margin:0!important;padding:10px 12px 10px 14px!important;border:1px solid color-mix(in srgb,var(--qp-acc) 46%,transparent)!important;border-radius:16px!important;background:color-mix(in srgb,var(--qp-acc) 12%,transparent)!important;box-shadow:none!important;color:var(--qp-text)!important;font-weight:400;text-align:left;white-space:normal;cursor:pointer}
html dialog#dialog#dialog .pm button.pm-row:focus-visible{outline:2px solid var(--qp-acc);outline-offset:2px}
html dialog#dialog .pm-who{display:grid;gap:2px;min-width:0}
html dialog#dialog .pm-who b{font-size:17px;line-height:1.3;overflow-wrap:anywhere}
html dialog#dialog#dialog .pm-who small{display:block;margin:0;font-size:13px;line-height:1.45;opacity:1;color:var(--qp-text)!important;overflow-wrap:anywhere}
html dialog#dialog .pm-go{padding:7px 13px;border-radius:99px;background:var(--qp-main);color:#fff;font-size:14px;font-weight:700;line-height:1.3;white-space:nowrap}
html dialog#dialog#dialog .pm button.pm-row[aria-busy=true] .pm-go{opacity:.7}
html dialog#dialog#dialog .pm label.pm-keep{display:flex!important;align-items:center;gap:8px;min-height:40px;margin:0;padding:0;border:0;background:none;font-size:14px;line-height:1.45;color:var(--qp-text)!important;overflow-wrap:anywhere;cursor:pointer}
html dialog#dialog#dialog .pm label.pm-keep input{flex:none;width:20px;height:20px;min-height:0!important;margin:0}
html dialog#dialog#dialog .pm-foot{display:flex;flex-wrap:wrap;gap:8px}
html dialog#dialog#dialog#dialog .pm-foot.pm-foot>button{min-height:44px!important;border:1px solid color-mix(in srgb,var(--qp-text) 34%,transparent)!important;background:color-mix(in srgb,var(--qp-text) 6%,transparent)!important;box-shadow:none!important;color:var(--qp-text)!important;white-space:normal;overflow-wrap:anywhere}
html dialog#dialog#dialog .pm-foot>button:focus-visible{outline:2px solid var(--qp-acc);outline-offset:2px}
html dialog#dialog#dialog .pm-foot>button:disabled{opacity:.5}
html dialog#dialog#dialog .pm-foot>button.pm-new{flex:1 1 auto}
`;
const quote=list=>list.map(x=>'「'+x+'」').join('');
/** 為什麼覺得是這位，一句話 */
export function sameReason(row){
 const alias=row.hit&&row.hit!==row.player.name;
 if(row.by==='id')return '平台 ID 一樣';
 if(row.by==='same')return alias?'也叫「'+row.hit+'」':'名字一樣';
 if(row.by==='char')return '都有「'+row.chars+'」'+(alias?'（也叫「'+row.hit+'」）':'');
 const how=row.by==='sound'?'念起來一樣':'很像';
 return alias?'也叫「'+row.hit+'」，'+how:'名字'+how;
}
// 已經在第一行或理由裡寫過的名字不重複寫
const others=row=>(row.player.names||[]).filter(x=>x&&x!==row.player.name&&x!==row.hit).slice(0,3);
export function createPlayerSame({document,h,info=()=>''}){
 if(!document.getElementById('pm-css')){const style=document.createElement('style');style.id='pm-css';style.textContent=CSS;document.head.append(style);}
 const rowHtml=row=>{const p=row.player,ids=(p.ids||[]).filter(Boolean).slice(0,2),more=others(row),facts=[...(more.length?[(row.hit&&row.hit!==p.name?'還有 ':'也叫 ')+more.join('、')]:[]),...(ids.length?['ID '+ids.join('、')]:[]),info(p)].filter(Boolean);
  return '<button type="button" class="pm-row" data-pm="use" data-id="'+h(p.playerId)+'"><span class="pm-who"><b>'+h(p.name)+'</b><small>'+h(sameReason(row))+'</small>'+(facts.length?'<small>'+h(facts.join(' · '))+'</small>':'')+'</span><span class="pm-go">是這位</span></button>';};
 /**
  * 在「新增玩家」的視窗裡問一次。填的東西都還在，「回去改」就看得到。
  * use(player,加上什麼)：選了原本那位；add()：都不是，照樣新增。兩個都做完這裡才算結束；失敗就回到填的畫面，讓原本的視窗講原因。
  */
 function ask({form,rows,typed,dropped='',use,add}){
  const dialog=form.closest('dialog'),head=dialog.querySelector('.dialog-head h2'),title=head?.textContent,byId=rows.some(r=>r.by==='id'),weak=rows.every(r=>r.by==='char');
  const plus=new Map(rows.map(r=>[r.player.playerId,playerAddition(r.player,typed)])),names=[...new Set([...plus.values()].flatMap(x=>x.names))],ids=[...new Set([...plus.values()].flatMap(x=>x.ids))];
  const keep=[...(names.length?['也叫'+quote(names)]:[]),...(ids.length?['ID '+ids.join('、')]:[])].join('、');
  const box=document.createElement('div');box.className='pm';box.setAttribute('role','group');box.setAttribute('aria-label','是不是這位？');
  box.innerHTML='<p>'+(byId?'這個平台 ID 已經有人用了。':weak?'沒有一樣的，但有字一樣，看一下是不是。':'名單裡有很像的，是的話直接用原本的。')+'</p><div class="pm-list">'+rows.map(rowHtml).join('')+'</div>'
   +(keep?'<label class="pm-keep"><input type="checkbox" checked>順便記住'+h(keep)+'</label>':'')+(dropped?'<p>剛填的'+h(dropped)+'不會帶過去。</p>':'');
  const bar=document.createElement('div');bar.className='actions dialog-actions pm-foot';
  bar.innerHTML='<button type="button" data-pm="back">回去改</button>'+(byId?'':'<button type="button" class="pm-new" data-pm="new">都不是，新增「'+h(typed.name)+'」</button>');
  form.classList.add('pm-on');form.append(box,bar);if(head)head.textContent='是不是這位？';
  const shown=Date.now();let busy=false;box.querySelector('.pm-row')?.focus({preventScroll:true});
  return new Promise((resolve,reject)=>{
   const restore=()=>{dialog.removeEventListener('close',closed);form.removeEventListener('click',click);box.remove();bar.remove();form.classList.remove('pm-on');if(head)head.textContent=title;};
   const closed=()=>{if(busy)return;restore();reject(Error(''));};
   async function click(e){
    const b=e.target.closest('[data-pm]');if(!b||busy)return;e.preventDefault();e.stopPropagation();
    if(Date.now()-shown<350)return;// 剛換成這一頁：連按兩下「儲存」不會按到人
    if(b.dataset.pm==='back'){restore();reject(Error(''));form.querySelector('[name=name]')?.focus();return;}
    busy=true;for(const x of form.querySelectorAll('[data-pm],.pm-keep input'))x.disabled=true;b.setAttribute('aria-busy','true');
    const label=b.querySelector('.pm-go')||b;label.textContent='⏳ 處理中…';
    try{
     if(b.dataset.pm==='new')await add();
     else{const row=rows.find(r=>r.player.playerId===b.dataset.id),none={names:[],ids:[],certification:''};await use(row.player,box.querySelector('.pm-keep input')?.checked===false?none:plus.get(row.player.playerId));}
     dialog.removeEventListener('close',closed);form.removeEventListener('click',click);resolve();
    }catch(error){restore();reject(error);}
   }
   form.addEventListener('click',click);dialog.addEventListener('close',closed);
  });
 }
 return {find:likePlayers,reason:sameReason,ask};
}
