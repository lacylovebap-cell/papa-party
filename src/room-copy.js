// 1.02-ROOMCOPY.1 看頁面先問「大家共用的那一份」（Cloudflare），有變化它會喊一聲；任何不對勁都走原本的路，畫面照開。
// 只管「看」：點歌、存歌、登入、私訊都不經過這裡。喊的那一聲不帶任何內容，只是叫這台手機再去拿自己看得到的。
export function createRoomCopy({room,rooms=[],base='',fetch=(...a)=>globalThis.fetch(...a),Socket=globalThis.WebSocket,location=globalThis.location,hidden=()=>!!globalThis.document?.hidden,onChange=()=>{},now=Date.now,random=Math.random,schedule=(f,ms)=>setTimeout(f,ms),cancel=id=>clearTimeout(id),
 limit=2200,rest=60000,calmFor=150000,gap=5000}={}){
 const on=rooms.includes(room)||rooms.includes('*');
 let skip=0,lastRead=0,lastTold=0,line=null,heard=0,tries=0,timer=null,beat=null,tell=null,wanted=false;
 const count={copy:0,old:0,told:0};
 async function read(payload){
  if(!on||payload?.op!=='read'||now()<skip){if(on)count.old++;return null;}
  const stop=new AbortController();
  // 畫面忙到卡住時，回來的資料會跟鬧鐘擠在一起；鬧鐘響了先讓它 0.3 秒，真的沒回才放棄
  let clock=schedule(()=>{clock=schedule(()=>stop.abort(),300);},limit);
  try{
   const r=await fetch(base+'/rc/read?room='+encodeURIComponent(room),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:stop.signal});
   if(r.status===404){skip=now()+5*rest;count.old++;return null;}// 這間沒開：五分鐘後再問
   if(r.status!==200)throw Error('copy '+r.status);
   const data=await r.json();
   // 只收完整的頁面資料；錯誤訊息（例如要重新登入）一律再問原本的路，不會因為這裡把人登出
   // 「跟上次一樣」的回覆只有號碼或空的、沒有 signatures，也算好的（1.2-COPY.2；原本當成壞掉，沒人動的時候會白白改走原本的路）
   if(!data||data.error||!data.state||typeof data.state!=='object'||Array.isArray(data.state)||!data.signatures&&!(data.ready===true&&Object.keys(data.state).every(k=>k==='revision')))throw Error('copy shape');
   count.copy++;lastRead=now();return data;
  }catch{skip=now()+rest;count.old++;return null;}finally{cancel(clock);}
 }
 const healthy=()=>on&&now()>=skip&&!!line&&line.readyState===1&&now()-heard<75000;
 // 線通著、共用那份也好好的：不用每 30 秒問一次，久久對一次就好
 const calm=()=>healthy()&&now()-lastRead<calmFor;
 // 第一聲馬上看；一連串的變化湊在一起，最多 5 秒看一次。正在走原本的路時不理這一聲，照原本每 30 秒看，免得大家同時擠過去
 function told(){if(tell!==null)return;tell=schedule(()=>{tell=null;lastTold=now();if(!hidden()&&now()>=skip)onChange();},Math.max(Math.round(random()*500),lastTold+gap-now()));}
 function drop(){if(beat!==null){cancel(beat);beat=null;}const old=line;line=null;if(old){old.onopen=old.onmessage=old.onclose=old.onerror=null;try{old.close();}catch{}}}
 function again(){drop();if(!wanted||timer!==null)return;const wait=Math.min(300000,4000*2**Math.min(tries++,6));timer=schedule(()=>{timer=null;open();},wait*(.7+random()*.6));}
 function beatOnce(){beat=schedule(()=>{beat=null;if(!line)return;if(now()-heard>75000)return again();try{line.send('p');}catch{return again();}beatOnce();},30000);}
 function open(){
  if(!on||!Socket||!wanted||line||timer!==null)return;
  const first=new URL(base||'/',location.href);let s;
  try{s=new Socket((first.protocol==='http:'?'ws://':'wss://')+first.host+'/rc/live?room='+encodeURIComponent(room));}catch{return again();}
  line=s;heard=now();
  s.onopen=()=>{if(line!==s)return;heard=now();const back=tries>0;tries=0;beatOnce();if(back)told();};// 斷過線再接上，先補看一次
  s.onmessage=e=>{if(line!==s)return;heard=now();if(e.data==='1'){count.told++;told();}};
  s.onclose=s.onerror=()=>{if(line===s)again();};
 }
 // 看得到畫面才連線；切走就收線，回來時網頁本來就會重新看一次
 function watch(active){wanted=on&&active;if(wanted)open();else{drop();if(timer!==null){cancel(timer);timer=null;}if(tell!==null){cancel(tell);tell=null;}tries=0;}}
 // 送出之後要跟共用那份拿新的畫面，所以那份正常的時候才用省的送法
 const ready=()=>on&&now()>=skip&&lastRead>0;
 return {on,read,calm,ready,watch,stats:()=>({...count,line:!!line&&line.readyState===1,resting:now()<skip})};
}
// 正式網址都先問共用那一份；實際開哪幾間由資料庫的 papa_room_copy_rooms 決定，沒開的會回「沒有這間」，照走原本的路。
// 要整個關掉：把那張表清空（約一分鐘），不用換網頁。
export const ROOM_COPY_LIVE=['*'];
export const roomCopyRooms=host=>/\.workers\.dev$/.test(host)?['papa']:host==='paparty.app'?ROOM_COPY_LIVE:[];
