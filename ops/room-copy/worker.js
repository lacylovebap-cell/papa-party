// 1.02-ROOMCOPY.1 每位主播一份「大家共用的最新資料」，放在 Cloudflare（Durable Object，免費方案可用）。
// 看的人都問這裡；有變化時只跟資料庫要「變了的那幾小塊」。點歌、存歌、私訊、登入都不在這裡，照舊走 party-api。
// 畫面規則用的就是 party-api 同一份程式（build.mjs 打包進來），所以誰看得到什麼跟原本一模一樣。
// 這裡有任何不對勁（資料庫不給、版本對不上、算不出來）都直接回錯誤，網頁會自動改走原本的路。
/*PARTY*/
const json=(d,s=200,h={})=>new Response(typeof d==='string'?d:JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...h}});
const no=(why,s=404)=>json({copy:why},s);
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=async t=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)));
const order=['meta','settings','players','songs','ledger','queue','crowns','cards','wishes'];
const AUTH_MS=300000,CHECK_MS=60000,ACTIVE_MS=150000,SEEN_MS=120000,LIST_MS=300000,RULES_MS=600000,KEEP_CLASS_MS=3*864e5,FULL_MS=300000,ALARM_MS=120000;
const same=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;};

// 小倉庫：睡著再醒來不用重抓
function store(state){const q=state.storage.sql;q.exec('create table if not exists kv(k text primary key,v text) without rowid;create table if not exists chunk(c text,k text,v text,primary key(c,k)) without rowid');
 return {q,get(k){const r=[...q.exec('select v from kv where k=?',k)];return r.length?JSON.parse(r[0].v):null;},put(k,v){q.exec('insert or replace into kv(k,v) values(?,?)',k,JSON.stringify(v));}};}
async function ask(env,pass,what,args){
 const r=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/papa_room_copy',{method:'POST',headers:{'content-type':'application/json',apikey:env.PUBLISHABLE_KEY},body:JSON.stringify({pass,ask:what,args:args||{}}),signal:AbortSignal.timeout(12000)});
 const text=await r.text();if(r.status!==200)throw Error('DB '+r.status);return text;}

// 管門的：只有一個。拿著跟資料庫對的通關碼、哪幾間有開、規則是不是同一版。
export class CopyGate{
 constructor(state,env){this.env=env;this.db=store(state);this.list=null;this.rules=null;}
 async fetch(req){const u=new URL(req.url),b=await req.json().catch(()=>({}));
  if(u.pathname==='/setup'){if(typeof b.pass!=='string'||!/^[a-f0-9]{64}$/.test(b.pass))return no('setup',403);
   try{await ask(this.env,b.pass,'rooms');}catch{return no('setup',403);}// 資料庫認得才收
   this.db.put('pass',b.pass);this.list=null;return json({ok:true});}
  const pass=this.db.get('pass');if(!pass)return no('not ready',503);
  if(!this.list||Date.now()-this.list.at>LIST_MS||b.fresh)try{this.list={at:Date.now(),rooms:JSON.parse(await ask(this.env,pass,'rooms')).rooms};}catch{this.list=null;return no('closed',503);}
  if(!this.rules||Date.now()-this.rules.at>RULES_MS)this.rules={at:Date.now(),ok:await this.sameRules()};
  return json({pass,hash:await sha(pass),rooms:this.list.rooms,rules:this.rules.ok});}
 // party-api 換新版、這裡還沒跟上：先不給看，等這裡也換好
 async sameRules(){if(this.env.RULES_CHECK==='off')return true;
  try{const r=await fetch(this.env.SUPABASE_URL+'/functions/v1/party-api',{method:'POST',headers:{'content-type':'application/json',apikey:this.env.PUBLISHABLE_KEY},body:'{"op":"releaseInfo"}',signal:AbortSignal.timeout(8000)});return (await r.json()).rules===PARTY_RULES;}catch{return this.rules?.ok??false;}}
}

export class RoomCopy{
 constructor(state,env){this.state=state;this.env=env;this.db=store(state);this.auth=new Map();this.pulling=null;this.n={reads:0,pulls:0,computed:0,checks:0,who:0};
  Object.assign(this,{rev:0,hour:0,at:0,full:0,dirty:true},this.db.get('room')||{});
  this.cls=new Map();const old=Date.now()-KEEP_CLASS_MS;
  for(const x of [...this.db.q.exec("select k,v from kv where k like 'c:%'")]){const c=x.k.slice(2),m=JSON.parse(x.v);if(m.w.base&&(m.seen||0)<old){this.db.q.exec('delete from kv where k=?',x.k);this.db.q.exec('delete from chunk where c=?',c);}else this.cls.set(c,m);}
  state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p','q'));
  const self=this;
  this.party=(()=>{let h;makeParty({fetch:(u,i)=>self.fake(u,i),globalThis,console:{log(){},warn(){},error(){}},EdgeRuntime:{waitUntil:p=>self.state.waitUntil(Promise.resolve(p).catch(()=>{}))},Deno:{env:{get:n=>n==='SUPABASE_URL'?'https://db.local':n==='DENO_DEPLOYMENT_ID'?'copy-'+PARTY_RULES:'k'},serve:f=>{h=f;}}});return h;})();}
 save(){this.db.put('room',{rev:this.rev,hour:this.hour,at:this.at,full:this.full,dirty:this.dirty});}
 ask(what,args){return ask(this.env,this.pass,what,{room:this.room,...args});}
 rows(c){const m=this.cls.get(c);if(!m.rows){m.rows=new Map();for(const x of this.db.q.exec('select k,v from chunk where c=?',c))m.rows.set(x.k,x.v);}return m.rows;}
 head(c){const {rows,...m}=this.cls.get(c);this.db.put('c:'+c,m);}
 // party-api 以為自己在問資料庫：共用那份答得出來就不問；沒列在這裡的一律不做（＝走原本的路）
 async fake(url,init={}){const p=new URL(url).pathname,b=init.body?JSON.parse(init.body):{};
  if(p.endsWith('/rpc/papa_room_read'))return json(await this.roomRead(b));
  if(p==='/rest/v1/papa_v2_revision')return json([{revision:this.rev}]);
  if(p.endsWith('/rpc/papa_streamer_directory')||p.endsWith('/rpc/papa_streamer_directory_in_space'))return json(JSON.parse(this.rows('V').get('meta:0')).data.streamers);
  if(p==='/rest/v1/papa_space_policies')return json([{value:JSON.parse(this.rows('V').get('pricing')),revision:0}]);
  if(p.endsWith('/rpc/papa_verified_session_actor'))return json(await this.remember('who',b));
  if(p.endsWith('/rpc/papa_management_room_permission'))return json(await this.remember('perm',b));
  if(p.endsWith('/rpc/papa_activity_record')){const k='s:'+b.requested_actor_key,c=this.db.get(k),now=Date.now(),mark=b.page_name+'|'+b.is_visible;if(c&&c.mark===mark&&now-c.at<SEEN_MS)return json({ok:true});this.db.put(k,{at:now,mark});return json(await this.ask('seen',b));}
  throw Error('not here');}
 // 登入是誰：記 5 分鐘；登出、停權、改密碼時資料庫會喊，馬上忘掉
 async remember(what,b){const k='a:'+await sha(what+JSON.stringify(b));let c=this.auth.get(k);if(!c){c=this.db.get(k);if(c)this.auth.set(k,c);}
  if(c&&Date.now()-c.at<AUTH_MS)return c.t;this.n.who++;const t=await this.ask(what,b);if(t!=='null'&&t!=='false'){const v={at:Date.now(),t};this.auth.set(k,v);this.db.put(k,v);}return t;}
 forget(){this.auth.clear();this.db.q.exec("delete from kv where k like 'a:%'");}
 want(b){const q=b.quota_player||null,v=b.viewer_player||null;return b.trim_history?(v||q?{c:'P|'+v+'|'+q,base:'V',trim:true,viewer:v,quota:q}:{c:'V',trim:true}):(q?{c:'M|'+q,base:'M',trim:false,quota:q}:{c:'M',trim:false});}
 // 有人喊「有變」就要變了的；沒人喊也每分鐘自己對一次號碼，漏接也最多晚一分鐘
 async pull(list){while(this.pulling)await this.pulling.catch(()=>{});const now=Date.now(),hour=Math.floor(now/36e5);
  for(const w of list)for(const c of [w.base,w.c])if(c){const m=this.cls.get(c);if(m&&now-(m.seen||0)>100000){m.seen=now;this.head(c);}}
  if(!this.dirty&&this.hour===hour&&now-this.full<FULL_MS&&now-this.at>CHECK_MS){this.n.checks++;if(JSON.parse(await this.ask('rev')).revision===this.rev){this.at=now;this.save();}else this.dirty=true;}
  // 歌曲分類、加開額度這類不會動到號碼的，跟現在一樣最多五分鐘補上
  const fresh=!this.dirty&&this.hour===hour&&now-this.full<FULL_MS,missing=c=>!this.cls.has(c)||this.cls.get(c).rev!==this.rev;
  if(fresh&&!list.some(w=>missing(w.c)||w.base&&missing(w.base)))return;
  if(this.pulling)return this.pull(list);
  const need=new Map(),add=w=>{if(w.base&&!need.has(w.base))need.set(w.base,{c:w.base,trim:w.trim});if(!need.has(w.c))need.set(w.c,w);};
  list.forEach(add);if(!fresh)for(const m of this.cls.values())if(now-(m.seen||0)<ACTIVE_MS&&need.size<60)add(m.w);
  this.pulling=(async()=>{this.n.pulls++;this.dirty=false;
   const want=[...need.values()].sort((a,b)=>(a.base?1:0)-(b.base?1:0)).map(w=>({...w,known:this.cls.get(w.c)?.h||{}}));
   let d;try{d=JSON.parse(await this.ask('pull',{want}));if(d?.version!==1||!Number.isSafeInteger(d.revision)||d.parts?.length!==want.length)throw Error('shape');}catch(e){this.dirty=true;this.save();throw e;}
   if(d.revision<this.rev){this.dirty=true;return;}
   for(const part of d.parts){if(!this.cls.has(part.c))this.cls.set(part.c,{w:need.get(part.c),h:{},seen:now});const m=this.cls.get(part.c),rows=this.rows(part.c);
    for(const k of part.gone){delete m.h[k];rows.delete(k);this.db.q.exec('delete from chunk where c=? and k=?',part.c,k);}
    for(const [k,x] of Object.entries(part.set)){const v=x.v.map(y=>JSON.stringify(y)).join(',');m.h[k]=x.h;rows.set(k,v);this.db.q.exec('insert or replace into chunk(c,k,v) values(?,?,?)',part.c,k,v);}
    m.rev=d.revision;}
   this.rev=d.revision;this.hour=hour;this.at=now;if(!fresh)this.full=now;
   for(const part of d.parts){const m=this.cls.get(part.c),all=m.w.base?{...this.cls.get(m.w.base).h,...m.h}:m.h;m.src=await sha(Object.entries(all).map(([k,h])=>k+h).sort().join());this.head(part.c);}
   this.save();})();
  try{await this.pulling;}finally{this.pulling=null;}}
 build(w){const m=new Map(this.rows(w.base||w.c));if(w.base)for(const [k,x] of this.rows(w.c))m.set(k,x);const rows=[],cats=[];
  const keys=[...m.keys()].filter(k=>k.includes(':')).sort((a,b)=>{const x=a.split(':'),y=b.split(':');return order.indexOf(x[0])-order.indexOf(y[0])||x[1]-y[1];});
  for(const k of keys)(k.startsWith('cat:')?cats:rows).push(m.get(k));return {rows:rows.join(','),cats:cats.join(','),extra:m.get('extra'),summary:m.get('summary')};}
 async roomRead(b){const w=this.want(b);await this.pull([w]);const own=this.cls.get(w.c);
  if(b.known_source===own.src)return {version:1,revision:this.rev,source:own.src,unchanged:true};
  this.n.computed++;const t=this.build(w);
  return '{"version":1,"revision":'+this.rev+',"source":"'+own.src+'","unchanged":false,"snapshot":{"rows":['+t.rows+'],"extra":'+t.extra+'},"metadata":['+t.cats+'],"summary":'+t.summary.replace(/\}$/,',"revision":'+this.rev+'}')+'}';}
 shout(){for(const s of this.state.getWebSockets())try{s.send('1');}catch{}}// 只喊「有變」，不帶任何內容；大家再各自來拿自己看得到的
 // 有人在看的時候，每兩分鐘自己跟資料庫對一次號碼：資料庫那聲「有變」就算漏接也會補上；這一間被關掉就把線都收了
 async alarm(){if(!this.state.getWebSockets().length)return;this.pass=this.db.get('pass');this.room=this.db.get('id');
  try{if(this.dirty)this.shout();else if(Date.now()-this.at>CHECK_MS/2){this.n.checks++;if(JSON.parse(await this.ask('rev')).revision===this.rev){this.at=Date.now();this.save();}else{this.dirty=true;this.save();this.shout();}}}
  catch(e){if(/^DB 4/.test(e.message)){for(const s of this.state.getWebSockets())try{s.close(1000,'off');}catch{}return;}}
  await this.state.storage.setAlarm(Date.now()+ALARM_MS);}
 webSocketMessage(){}webSocketClose(s){try{s.close();}catch{}}webSocketError(s){try{s.close();}catch{}}
 async fetch(req){const u=new URL(req.url);
  if(u.pathname==='/live'){if(this.state.getWebSockets().length>=300)return no('full',503);this.db.put('id',u.searchParams.get('id'));this.db.put('pass',req.headers.get('x-pass'));if(await this.state.storage.getAlarm()===null)await this.state.storage.setAlarm(Date.now()+ALARM_MS);const pair=new WebSocketPair();this.state.acceptWebSocket(pair[1]);return new Response(null,{status:101,webSocket:pair[0]});}
  const {pass,room,body:b}=await req.json();this.pass=pass;this.room=room;
  if(u.pathname==='/changed'){if(!this.dirty){this.dirty=true;this.save();}if(b.signedOut)this.forget();
   this.shout();return json({ok:true});}
  if(u.pathname==='/stats')return json({...this.n,rev:this.rev,classes:this.cls.size,live:this.state.getWebSockets().length,size:this.db.q.databaseSize});
  this.n.reads++;
  // 看的人已經看過比較新的（自己剛點完歌）：先去拿新的，不會把畫面變回舊的
  if(Number.isSafeInteger(b.revision)&&b.revision>this.rev&&Date.now()-(this.forced||0)>1000){this.forced=Date.now();this.dirty=true;}
  await this.pull([{c:'V',trim:true}]);
  const r=await this.party(new Request('https://x/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)})),text=await r.text();
  if(r.status!==200||!text.startsWith('{"state":'))return no('ask the other way',409);// 登入過期之類的，交給原本的路去說
  if(Number.isSafeInteger(b.revision)&&b.revision>this.rev)return no('older',409);
  return json(text);}
}

let known=null;// 這台記住哪幾間有開，不用每次問管門的
async function gate(env,path='/',body={}){return env.GATE.get(env.GATE.idFromName('gate')).fetch('https://gate'+path,{method:'POST',body:JSON.stringify(body)});}
async function rooms(env,fresh){if(!fresh&&known&&Date.now()-known.at<60000)return known;const r=await gate(env,'/',{fresh});if(r.status!==200){known=null;return null;}return known={at:Date.now(),...await r.json()};}
// 試用網址：直接把 GitHub 上試用分支的網頁拿出來給瀏覽器，正式網站不動。推播的程式不給，試用頁不會多一台裝置收通知。上線後把 TRIAL_SITE 拿掉。
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp',ico:'image/x-icon',woff2:'font/woff2',mp3:'audio/mpeg',mp4:'video/mp4',webmanifest:'application/manifest+json'};
async function trial(env,u){const file=u.pathname==='/'?'/v2.html':u.pathname,type=TYPES[file.split('.').pop()];
 if(!type||file==='/sw.js'||!/^(\/[\w.-]+)+$/.test(decodeURIComponent(file))||/\.\.|^\/(supabase|ops|tests|docs)\//.test(file))return no('nothing');
 const r=await fetch(env.TRIAL_SITE+file,{cf:{cacheEverything:true,cacheTtl:60}});if(r.status!==200)return no('nothing');
 return new Response(r.body,{headers:{'content-type':type,'cache-control':'public, max-age=60','x-robots-tag':'noindex'}});}
const ORIGINS=['https://paparty.app'];
export default {async fetch(req,env){const u=new URL(req.url);
 if(!u.pathname.startsWith('/rc/'))return env.ASSETS?env.ASSETS.fetch(req):env.TRIAL_SITE?trial(env,u):no('nothing');
 const path=u.pathname.slice(3),origin=req.headers.get('origin'),cors=origin&&ORIGINS.includes(origin)?{'access-control-allow-origin':origin,vary:'origin'}:{};
 try{
  if(path==='/setup'&&req.method==='POST')return gate(env,'/setup',await req.json().catch(()=>({})));
  if(path==='/changed'&&req.method==='POST'){let list=await rooms(env,false);if(!list)return no('closed',503);const key=req.headers.get('x-key');
   if(!same(list.hash,key)){if(Date.now()-list.at<5000)return no('key',403);list=await rooms(env,true);if(!list||!same(list.hash,key))return no('key',403);}
   const b=await req.json();const ids=list.rooms.map(r=>r.id),hit=Array.isArray(b.rooms)?(b.rooms.includes('*')?ids:ids.filter(i=>b.rooms.includes(i))):[];
   await Promise.all(hit.map(id=>env.ROOM.get(env.ROOM.idFromName(id)).fetch('https://room/changed',{method:'POST',body:JSON.stringify({pass:list.pass,room:id,body:{signedOut:b.signedOut===true}})})));return json({ok:true,rooms:hit.length});}
  const list=await rooms(env,false);if(!list)return no('closed',503);if(!list.rules)return no('rules',503);
  const ask=u.searchParams.get('room')||'',room=list.rooms.find(r=>r.id===ask||r.slug===ask);if(!room)return json({copy:'room'},404,cors);
  const at=env.ROOM.get(env.ROOM.idFromName(room.id));
  if(path==='/live'){if(req.headers.get('upgrade')!=='websocket')return no('live',426);if(origin&&origin!==u.origin&&!ORIGINS.includes(origin))return no('origin',403);const h=new Headers(req.headers);h.set('x-pass',list.pass);return at.fetch(new Request('https://room/live?id='+encodeURIComponent(room.id),{headers:h}));}
  if(path==='/read'&&req.method==='POST'){if(Number(req.headers.get('content-length'))>20000)return no('big',413);const b=await req.json();
   if(b?.op!=='read'||b.streamer!==ask||b.spaceId&&b.spaceId!=='space-001')return no('only read',404);
   const r=await at.fetch('https://room/read',{method:'POST',body:JSON.stringify({pass:list.pass,room:room.id,body:b})});return new Response(r.body,{status:r.status,headers:{...Object.fromEntries(r.headers),...cors}});}
  return no('nothing');
 }catch{return json({copy:'error'},503,cors);}}};
