// 12.11-ABI.1 AI 小阿碧：首頁、歌本、主播待播等頁面隨時都在的浮動小貓。
// 問歌 → 伺服器回歌曲編號 → 這裡只顯示目前歌本真的有的歌；點歌／提歌／加入待播全部沿用原本流程。
// 對話只留在這個分頁，關掉分頁、換帳號就清掉；不輪詢、不存資料庫。
import {hitLabel,askedLocal} from './abi-core.js?v=12.25-GAME.1';
import {catHtml,animate} from './abi-cat.js?v=12.11-ABI.1';

const KEY='pa-abi-pos',SOUND='pa-abi-sound',LOG='pa-abi-log',SIZE=58;
// 等 5 秒還沒回就先說一聲；最多等 25 秒，不會一直轉（伺服器那邊 15 秒左右就會放棄）。
const SLOW=5000,WAIT=25000;
// 有沒有把小阿碧關靜音（沒動過不算）：首頁骰子的喵聲跟著這個開關。
export const abiMuted=(window,manager)=>{try{return window.localStorage.getItem(SOUND+(manager?'-m':''))==='0';}catch{return false;}};
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createAbi({document,window=globalThis,api,toast=()=>{},context,song,addToQueue=()=>{},local=()=>null,goTo=()=>null}){
 const mini=catHtml({part:'head',cls:'still'});
 let tipTimer=0,fab,panel,log=[],busy=false,who='',drag=null,moved=false,turn=0,cat=null,left=null,moodTimer=0,lastMeow=0,slow=false,lastAsk=null;const voices={};
 const ctx=()=>context()||{};
 const isOpen=()=>!!panel&&!panel.hidden;
 const ACT={wish:'＋ 許願這首歌',prices:'看價格表',crownHelp:'如何冠歌？'};

 function mount(){
  if(fab)return;
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./abi.css?v=12.28-ABI.7',import.meta.url).href;document.head.append(css);
  fab=document.createElement('button');fab.type='button';fab.className='abi-fab';fab.setAttribute('aria-label','和 AI 小阿碧聊天、找歌');fab.innerHTML='<span class="abi-orb" aria-hidden="true">'+catHtml({part:'head'})+'<i></i><i></i><i></i></span><span class="abi-tag" aria-hidden="true">AI</span>';document.body.append(fab);
  panel=document.createElement('section');panel.className='abi-panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','AI 小阿碧');document.body.append(panel);
  try{const p=JSON.parse(window.localStorage.getItem(KEY)||'null');if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))place(p.x,p.y);}catch{}
  fab.addEventListener('pointerdown',e=>{const r=fab.getBoundingClientRect();drag={dx:e.clientX-r.left,dy:e.clientY-r.top,x:e.clientX,y:e.clientY};moved=false;try{fab.setPointerCapture(e.pointerId);}catch{}});
  fab.addEventListener('pointermove',e=>{if(!drag)return;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)moved=true;if(moved)place(e.clientX-drag.dx,e.clientY-drag.dy);});
  fab.addEventListener('pointerup',()=>{if(!drag)return;drag=null;if(moved)snap();});
  fab.addEventListener('pointercancel',()=>{drag=null;});
  fab.addEventListener('click',()=>{if(moved){moved=false;return;}open();});
  panel.addEventListener('click',onClick);
  panel.addEventListener('submit',e=>{e.preventDefault();const i=panel.querySelector('[data-abi-input]'),t=i?.value.trim();if(t)say(t);});
  // 對方在打字時，阿碧豎起耳朵聽。
  panel.addEventListener('input',e=>{if(!busy&&e.target.matches?.('[data-abi-input]')&&e.target.value.trim())feel('listen',2500);});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  document.addEventListener?.('pointerdown',e=>{if(!panel||panel.hidden)return;const path=e.composedPath?.()||[e.target];if(path.includes(panel)||path.includes(fab))return;close();},true);
  window.addEventListener?.('resize',()=>{if(fab.style.left)snap();fit();});
  window.visualViewport?.addEventListener?.('resize',fit);window.visualViewport?.addEventListener?.('scroll',fit);
 }
 function place(x,y){const w=window.innerWidth,H=window.innerHeight;fab.style.left=Math.max(8,Math.min(w-SIZE-8,x))+'px';fab.style.top=Math.max(70,Math.min(H-SIZE-8,y))+'px';fab.style.right='auto';fab.style.bottom='auto';}
 function snap(){const r=fab.getBoundingClientRect(),w=window.innerWidth;place(r.left+r.width/2<w/2?12:w-SIZE-12,r.top);try{window.localStorage.setItem(KEY,JSON.stringify({x:parseFloat(fab.style.left),y:parseFloat(fab.style.top)}));}catch{}}
 // 手機鍵盤跳出來時，把視窗縮到看得到的範圍，輸入框才不會被蓋住。
 function fit(){const v=window.visualViewport;if(!isOpen()||!v)return;panel.style.setProperty('--abi-vh',Math.round(v.height)+'px');panel.style.setProperty('--abi-lift',Math.max(0,Math.round(window.innerHeight-v.height-v.offsetTop))+'px');}

 function sync(){
  const c=ctx(),show=!c.hidden;
  if(!show){if(fab){fab.hidden=true;close();}return;}
  mount();fab.hidden=false;
  if(who!==String(c.identity||'')){who=String(c.identity||'');log=saved();left=null;turn++;busy=false;lastAsk=null;if(isOpen())paint();}
 }
 // 表情：think 想事情、talk 說話、happy 找到歌、care 關心；說完話回到平常的樣子。
 function feel(next,back=0){clearTimeout(moodTimer);cat?.play(next);if(back)moodTimer=setTimeout(()=>feel('idle'),back);}
 // 真的阿碧的喵聲：檔案本身就很小聲，只在打開、摸牠時叫，5 秒內不重複。主播預設關（避免直播收音收到），玩家預設開，各自可切換。
 const soundKey=()=>SOUND+(ctx().manager?'-m':'');
 const soundOn=()=>{let v=null;try{v=window.localStorage.getItem(soundKey());}catch{}return v===null?!ctx().manager:v==='1';};
 function meow(name,force=false){if(!soundOn()||!window.Audio||!force&&Date.now()-lastMeow<5000)return;lastMeow=Date.now();try{const a=voices[name]||=new window.Audio(new URL('../assets/abi/'+name+'.m4a?v=1',import.meta.url).href);a.currentTime=0;a.play()?.catch?.(()=>{});}catch{}}
 // 換主播頁面時對話接著聊：只放在這個分頁（sessionStorage），關掉分頁或換帳號就沒了。
 function keep(){try{window.sessionStorage.setItem(LOG,JSON.stringify({who,log:log.slice(-20)}));}catch{}}
 function saved(){try{const v=JSON.parse(window.sessionStorage.getItem(LOG)||'null');if(v?.who===who&&Array.isArray(v.log))return v.log.filter(m=>m&&typeof m.text==='string');window.sessionStorage.removeItem(LOG);}catch{}return [];}
 const chips=c=>c.manager?[...(c.owner?['報告']:[]),'今天推什麼','適合開場的熱血歌','想唱搞笑的歌','療癒一點的慢歌','歌詞裡有太陽的歌']:['今天推什麼','想聽失戀的歌','想聽開心的快歌','歌詞裡有太陽的歌','怎麼提歌？'];
 // 目前這頁的歌看得到即時狀態；別位主播的歌用伺服器給的歌名，按下去會帶到那位主播的頁面確認。
 const here=r=>!r.room||r.room===ctx().slug;
 const info=r=>here(r)?song(r.songId):r.title?{title:r.title,artist:r.artist}:null;
 function songCard(r,c){
  const s=info(r);if(!s)return '';const jump=here(r)?'data-act="request"':'data-act="commonRequest" data-slug="'+h(r.room)+'"';
  const tag=hitLabel(r),crown=r.theme?'<p>'+h(String(r.theme).replace('（推測）',''))+'</p>':'';
  const act=c.manager&&!here(r)?'':c.manager?'<button type="button" class="abi-do" data-abi="add" data-id="'+h(r.songId)+'">加入待播</button>':
   '<button type="button" class="abi-do" '+jump+' data-id="'+h(r.songId)+'" data-kind="saved">提歌</button><button type="button" class="abi-do" '+jump+' data-id="'+h(r.songId)+'" data-kind="live">現點</button>';
  return '<li><div class="abi-song"><b>'+h(s.title)+'</b><small>'+h(s.artist||'')+'</small>'+crown+(tag?'<em>'+h(tag)+'</em>':'')+'</div><div class="abi-acts">'+act+'</div></li>';
 }
 function bubble(m,c,last){
  if(m.me)return '<div class="abi-msg me"><p>'+h(m.text)+'</p></div>';
  const names=new Map((m.rooms||[]).map(r=>[r.slug,r])),many=names.size>1||!!(m.rows||[]).some(r=>!here(r));let seat='';
  const rows=(m.rows||[]).map(r=>{const card=songCard(r,c);if(!card||!many||r.room===seat)return card;seat=r.room;return '<li class="abi-who"><b>🎤 '+h(names.get(r.room)?.name||'')+'</b>'+(here(r)?'<small>這一頁</small>':'')+'</li>'+card;}).filter(Boolean).join('');
  const pick=last&&names.size>1&&m.want?[...names.values()].filter(r=>r.total>0).map(r=>'<button type="button" class="abi-chip" data-abi="only" data-room="'+h(r.slug)+'" data-name="'+h(r.name)+'">只看'+h(r.name)+'</button>').join(''):'';
  const more=last&&rows&&m.want&&m.total>(m.shown||0)?'<button type="button" class="abi-chip" data-abi="more">再來幾首</button>':'';
  const again=last&&m.again&&lastAsk&&!busy?'<button type="button" class="abi-chip" data-abi="again">再問一次</button>':'';
  const act=m.act&&!c.manager&&ACT[m.act]?'<button type="button" class="abi-chip" data-act="'+m.act+'">'+ACT[m.act]+'</button>':'';
  return '<div class="abi-msg">'+mini+'<div><p>'+h(m.text)+'</p>'+(rows?'<ul>'+rows+'</ul>':'')+(again||more||act||pick?'<div class="abi-more">'+again+more+pick+act+'</div>':'')+'</div></div>';
 }
 function paint(){
  if(!panel)return;const c=ctx(),draft=panel.querySelector('[data-abi-input]')?.value||'';
  const intro='<div class="abi-hello"><p>'+(c.loggedIn||c.manager?'喵～我是阿碧！<br>'+(c.manager?'想唱什麼？跟我說心情或主題，我從你的歌本找。':'想聽什麼歌？每位主播的歌本我都能翻。說「想聽失戀的歌」全部列給你，說「怕怕的快歌」就只找怕怕。'):'喵～登入之後就可以跟我聊天、請我找歌喔！')+'</p></div>';
  if(!panel.querySelector('.abi-top'))panel.innerHTML='<button type="button" class="abi-top" data-abi="pet" aria-label="摸摸阿碧">'+catHtml()+'</button><div class="abi-box"></div>';
  cat||=animate(panel,window,isOpen);
  (panel.querySelector('.abi-box')||panel).innerHTML='<header>'+mini+'<div><b>小阿碧</b><small>AI 小貓・'+(c.manager?h(c.hostName||'主播')+'的歌本':'每位主播的歌都能問')+'</small></div><button type="button" data-abi="sound" aria-pressed="'+soundOn()+'" aria-label="'+(soundOn()?'關掉阿碧的聲音':'打開會有阿碧的聲音哦')+'" class="abi-sound"><span aria-hidden="true">'+(soundOn()?'🔈':'🔇')+'</span><em aria-hidden="true">'+(soundOn()?'阿碧聲音開著':'打開會有阿碧的聲音哦')+'</em></button><button type="button" data-abi="close" aria-label="關閉">✕</button></header>'+
   '<div class="abi-log" role="log" aria-live="polite">'+intro+log.map((m,i)=>bubble(m,c,i===log.length-1)).join('')+(busy?'<div class="abi-msg">'+mini+'<div><p class="abi-wait" aria-label="阿碧正在想"><i></i><i></i><i></i></p>'+(slow?SLOWLY:'')+'</div></div>':'')+'</div>'+
   (c.loggedIn||c.manager?'<div class="abi-chips">'+chips(c).map(t=>'<button type="button" class="abi-chip" data-abi="ask" data-text="'+h(t)+'" '+(busy?'disabled':'')+'>'+h(t)+'</button>').join('')+'</div>'+
    '<form><input data-abi-input type="text" maxlength="'+(c.manager?400:120)+'" enterkeyhint="send" autocomplete="off" placeholder="跟阿碧說…" aria-label="跟阿碧說"><button type="submit" '+(busy?'disabled':'')+'>送出</button></form><small class="abi-note">'+(left===null?'':'今天還能動腦 '+left+' 次・')+'阿碧是 AI，會聽錯；聽不懂的問題會連同名字給總裁看，用來教牠。請不要輸入個人資料。</small>'
    :'<div class="abi-login"><button type="button" data-abi="login">玩家登入</button></div>');
  const i=panel.querySelector('[data-abi-input]');if(i)i.value=draft;
  const l=panel.querySelector('.abi-log');if(!l)return;
  // 有歌單時停在「這次問的那句」，從第一首開始看；其他時候捲到最下面。
  const all=l.querySelectorAll?.('.abi-msg')||[],asked=all[all.length-2];
  l.scrollTop=!log.length&&!busy?0:!busy&&log.at(-1)?.rows?.length&&asked?asked.offsetTop-l.offsetTop-8:l.scrollHeight;
 }
 function open(){const c=ctx();if(c.hidden)return;if(c.demo)return toast('預覽模式不能跟阿碧聊天');mount();panel.hidden=false;document.documentElement.classList.add('abi-open');paint();cat?.start();feel('idle');meow('meow-soft');fit();if(window.matchMedia?.('(hover:hover)').matches)panel.querySelector('[data-abi-input]')?.focus();}
 function close(){if(!panel||panel.hidden)return;panel.hidden=true;document.documentElement.classList.remove('abi-open');fab?.focus?.({preventScroll:true});}
 const SLOWLY='<small class="abi-slow">這題要想久一點，再等我一下喵…</small>';
 async function send(payload,after){
  const c=ctx(),mine=++turn;busy=true;slow=false;lastAsk={payload,after};paint();feel('think');let late=0;
  // 只補一行字、不整塊重畫，正在打的下一句才不會被打斷。
  const hint=setTimeout(()=>{if(mine!==turn)return;slow=true;panel?.querySelector('.abi-wait')?.insertAdjacentHTML?.('afterend',SLOWLY);const l=panel?.querySelector('.abi-log');if(l)l.scrollTop=l.scrollHeight;},SLOW);
  try{
   const res=await Promise.race([api({op:'abiChat',...payload,...(c.manager?{management:true}:{})}),new Promise((_,no)=>{late=setTimeout(()=>no(Object.assign(Error('late'),{late:true})),WAIT);})]);
   if(mine!==turn)return;
   if(Number.isInteger(res.left))left=res.left;
   const rows=(Array.isArray(res.rows)?res.rows:[]).filter(r=>r&&info(r));
   log.push({text:rows.length||!res.rows?.length?String(res.reply||'喵？'):'剛剛找到的歌現在都不能點了喵，換個條件試試？',rows,want:res.want||null,rooms:Array.isArray(res.rooms)?res.rooms:[],scope:res.scope||'',total:Number(res.total)||0,act:res.act||(!rows.length&&res.want?'wish':''),shown:(after?.shown||0)+rows.length,seen:[...(after?.seen||[]),...rows.map(r=>r.songId)],...(res.retry===true?{again:true}:{})});
   feel(res.by==='care'?'care':rows.length?'happy':res.want?'care':'talk',res.by==='care'?0:rows.length?3600:2600);
  }catch(error){if(mine!==turn)return;feel('talk',2000);log.push({text:error?.late?'等太久了喵，這題我先放下，再問我一次好嗎？':'阿碧剛剛恍神了喵，請再說一次。'+(/[\u4e00-\u9fff]/.test(error?.message||'')?'（'+error.message+'）':''),...(/登入/.test(error?.message||'')?{}:{again:true})});}
  finally{clearTimeout(hint);clearTimeout(late);if(mine===turn){busy=false;slow=false;log=log.slice(-40);keep();paint();}}
 }
 function say(text){
  if(busy)return;const history=log.slice(-4).map(m=>({me:!!m.me,text:m.text}));
  const i=panel.querySelector('[data-abi-input]');if(i)i.value='';
  log.push({me:true,text});
  // 12.31-HUB.2 跟阿碧說要去哪（小遊戲、玩雪、星座、通知…）：用字詞判斷直接帶過去，不叫 AI、不扣次數
  let g=null;try{g=goTo(text);}catch{}
  if(g&&g.reply){turn++;log.push({text:g.reply});feel('happy',1800);log=log.slice(-40);keep();paint();setTimeout(()=>{try{g.run();}catch{}},650);return;}
  // 12.24-ABI.6「這小時還能點幾首」：用這一頁上的數字馬上回答（跟額度卡片一樣），不用等伺服器。
  const kind=askedLocal(text);let quick=null;if(kind){try{quick=local(kind,text);}catch{}}
  if(typeof quick==='string'&&quick){turn++;log.push({text:quick});feel('talk',2600);log=log.slice(-40);keep();paint();return;}
  return send({text,history});
 }
 function onClick(e){
  const b=e.target.closest?.('[data-abi]');if(!b)return;const a=b.dataset.abi;
  if(a==='close')return close();
  if(a==='pet'){meow('meow');return busy?undefined:feel('smile',2200);}
  if(a==='sound'){const on=!soundOn();try{window.localStorage.setItem(soundKey(),on?'1':'0');}catch{}paint();const t=panel.querySelector('.abi-sound');if(t){t.classList.add('tip');clearTimeout(tipTimer);tipTimer=setTimeout(()=>panel.querySelector('.abi-sound')?.classList.remove('tip'),2500);}if(on)meow('meow-soft',true);return;}
  if(a==='login'){close();return ctx().login?.();}
  if(a==='ask')return say(b.dataset.text);
  if(a==='add')return addToQueue(b.dataset.id);
  // 上一題沒回答到：把那句「沒想出來」拿掉，同一題重問，不用重打。
  if(a==='again'){if(busy||!log.at(-1)?.again||!lastAsk)return;log.pop();return send(lastAsk.payload,lastAsk.after);}
  if(a==='more'){const m=log.at(-1);if(busy||!m?.want)return;log.push({me:true,text:'再來幾首'});return send({more:{want:m.want,exclude:m.seen,...(m.scope?{room:m.scope}:{})}},m);}
  if(a==='only'){const m=log.at(-1);if(busy||!m?.want)return;log.push({me:true,text:'只看'+b.dataset.name});return send({more:{want:m.want,exclude:[],room:b.dataset.room}});}
 }
 return {sync,open,close,say,state:()=>({log,busy,open:isOpen()})};
}
