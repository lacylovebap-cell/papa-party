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
const AUTH_MS=300000,CHECK_MS=60000,ACTIVE_MS=150000,SEEN_MS=120000,LIST_MS=300000,RULES_MS=600000,KEEP_CLASS_MS=3*864e5,FULL_MS=300000,ALARM_MS=120000,STALE_MS=18e5,SOFT_MS=1400,ASK_MS=6500,HOLD_MS=90000,CALM_MS=1500;
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const same=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;};

// 資料庫說「看到哪一次存檔為止」（最小:下一個:還沒存完的），那次存檔在不在裡面；看不懂就當沒有
const covers=(snap,tx)=>{if(typeof snap!=='string'||!/^\d+$/.test(tx||''))return false;const [,max,open]=snap.split(':');return Number(tx)<Number(max)&&!(open||'').split(',').includes(tx);};

// 小倉庫：睡著再醒來不用重抓
function store(state){const q=state.storage.sql;q.exec('create table if not exists kv(k text primary key,v text) without rowid;create table if not exists chunk(c text,k text,v text,primary key(c,k)) without rowid');
 return {q,get(k){const r=[...q.exec('select v from kv where k=?',k)];return r.length?JSON.parse(r[0].v):null;},put(k,v){q.exec('insert or replace into kv(k,v) values(?,?)',k,JSON.stringify(v));}};}
async function ask(env,pass,what,args){
 const r=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/papa_room_copy',{method:'POST',headers:{'content-type':'application/json',apikey:env.PUBLISHABLE_KEY},body:JSON.stringify({pass,ask:what,args:args||{}}),signal:AbortSignal.timeout(ASK_MS)});
 const text=await r.text();if(r.status!==200)throw Error('DB '+r.status);return text;}

// 管門的：只有一個。拿著跟資料庫對的通關碼、哪幾間有開、規則是不是同一版。
export class CopyGate{
 constructor(state,env){this.env=env;this.db=store(state);this.list=this.db.get('list');this.rules=this.db.get('rules');}
 // 名單一次只問一份；問不到就停手，越停越久
 renew(pass){return this.renewing??=(async()=>{if(Date.now()<(this.rest||0))throw Error('rest');
  try{const list={at:Date.now(),rooms:JSON.parse(await ask(this.env,pass,'rooms')).rooms};this.list=list;this.db.put('list',list);this.fails=0;}
  catch(e){this.fails=(this.fails||0)+1;this.rest=Date.now()+Math.min(600000,15000*2**(this.fails-1));if(/^DB 4/.test(e.message))this.shut();throw e;}})().finally(()=>{this.renewing=null;});}
 shut(){this.list=null;this.db.put('list',null);return no('closed',503);}
 async fetch(req){const u=new URL(req.url),b=await req.json().catch(()=>({}));
  if(u.pathname==='/setup'){if(typeof b.pass!=='string'||!/^[a-f0-9]{64}$/.test(b.pass))return no('setup',403);
   try{await ask(this.env,b.pass,'rooms');}catch{return no('setup',403);}// 資料庫認得才收
   this.db.put('pass',b.pass);this.list=null;this.db.put('list',null);return json({ok:true});}
  const pass=this.db.get('pass');if(!pass)return no('not ready',503);
  const age=this.list?Date.now()-this.list.at:Infinity;
  if(b.fresh||age>STALE_MS)try{await this.renew(pass);}catch{return no('closed',503);}
  else if(age>LIST_MS)this.renew(pass).catch(()=>{});// 先用手上的名單，背後再問，資料庫忙的時候不讓人乾等
  if(!this.rules||Date.now()-this.rules.at>RULES_MS){this.rules={at:Date.now(),ok:await this.sameRules()};this.db.put('rules',this.rules);}
  return json({pass,hash:await sha(pass),rooms:this.list.rooms,rules:this.rules.ok});}
 // party-api 換新版、這裡還沒跟上：先不給看，等這裡也換好
 async sameRules(){if(this.env.RULES_CHECK==='off')return true;
  try{const r=await fetch(this.env.SUPABASE_URL+'/functions/v1/party-api',{method:'POST',headers:{'content-type':'application/json',apikey:this.env.PUBLISHABLE_KEY},body:'{"op":"releaseInfo"}',signal:AbortSignal.timeout(8000)});return (await r.json()).rules===PARTY_RULES;}catch{return this.rules?.ok??false;}}
}

export class RoomCopy{
 constructor(state,env){this.state=state;this.env=env;this.db=store(state);this.auth=new Map();this.pulling=null;this.n={reads:0,pulls:0,computed:0,checks:0,who:0,trips:0};Object.assign(this,{rest:0,next:0,bad:0,off:false,fails:{pull:0,small:0},tail:Promise.resolve()});
  Object.assign(this,{rev:0,hour:0,at:0,full:0,dirty:true,snap:null,told:[]},this.db.get('room')||{});
  this.cls=new Map();const old=Date.now()-KEEP_CLASS_MS;
  for(const x of [...this.db.q.exec("select k,v from kv where k like 'c:%'")]){const c=x.k.slice(2),m=JSON.parse(x.v);if(m.w.base&&(m.seen||0)<old){this.db.q.exec('delete from kv where k=?',x.k);this.db.q.exec('delete from chunk where c=?',c);}else this.cls.set(c,m);}
  state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p','q'));
  const self=this;
  this.party=(()=>{let h;makeParty({fetch:(u,i)=>self.fake(u,i),globalThis,console:{log(){},warn(){},error(){}},EdgeRuntime:{waitUntil:p=>self.state.waitUntil(Promise.resolve(p).catch(()=>{}))},Deno:{env:{get:n=>n==='SUPABASE_URL'?'https://db.local':n==='DENO_DEPLOYMENT_ID'?'copy-'+PARTY_RULES:'k'},serve:f=>{h=f;}}});return h;})();}
 save(dirty=this.dirty){this.db.put('room',{rev:this.rev,hour:this.hour,at:this.at,full:this.full,dirty,snap:this.snap});}
 // 不占住大家用的資料庫：整頁同時只抓一份（資料庫那邊也會擋），小問題排隊一次問一個；
 // 問不到、太慢、資料庫說它在忙，就先停手，越停越久；停手的時候手上那份照給，超過一分半就把線收掉，全部回原本的路
 async ask(what,args){const kind=what==='pull'?'pull':'small',go=async()=>{if(Date.now()<this.rest)throw Error('rest');
   try{let t;for(let i=0;;i++)try{t=await ask(this.env,this.pass,what,{room:this.room,...args});break;}catch(e){if(e.message!=='DB 529'||i>=5)throw e;await nap(200+Math.random()*400);}// 別間正在抓，馬上就輪到
    this.fails[kind]=0;if(!this.fails.pull&&!this.fails.small)this.bad=0;if(kind==='pull')this.off=false;return t;}catch(e){if(!/^DB 4/.test(e.message)||/^(pull|rev)$/.test(what))this.trip(e,kind);throw e;}};
  if(kind==='pull')return go();const turn=this.tail.then(go);this.tail=turn.catch(()=>{});return turn;}
 trip(e,kind){const now=Date.now(),busy=/^DB 5(03|29)$/.test(e.message),n=++this.fails[kind];this.n.trips++;
  if(/^DB 4/.test(e.message)){this.off=true;this.at=0;this.dirty=true;this.save();this.rest=now+20000;return;}
  this.bad||=now;this.rest=Math.max(this.rest,now+(busy?Math.min(30000,2000*2**(n-1)):Math.min(600000,15000*2**(n-1)))*(1+Math.random()*.3));
  if(this.state.getWebSockets().length)this.state.waitUntil((async()=>{const a=await this.state.storage.getAlarm();const at=this.when();if(a===null||a>at)await this.state.storage.setAlarm(at);})());}
 gone(){return !!this.bad&&Date.now()-this.bad>=HOLD_MS;}
 when(){return Math.max(Date.now()+1000,this.bad&&!this.gone()?Math.min(this.rest,this.bad+HOLD_MS):this.rest);}
 rows(c){const m=this.cls.get(c);if(!m.rows){m.rows=new Map();for(const x of this.db.q.exec('select k,v from chunk where c=?',c))m.rows.set(x.k,x.v);}return m.rows;}
 head(c){const {rows,...m}=this.cls.get(c);this.db.put('c:'+c,m);}
 // party-api 以為自己在問資料庫：共用那份答得出來就不問；沒列在這裡的一律不做（＝走原本的路）
 async fake(url,init={}){const p=new URL(url).pathname,b=init.body?JSON.parse(init.body):{};
  if(p.endsWith('/rpc/papa_room_read'))return json(await this.roomRead(b));
  if(p==='/rest/v1/papa_v2_revision')return json([{revision:this.rev}]);
  if(p.endsWith('/rpc/papa_front_door'))return json({v:1,off:true});// 1.3-ONCE.1 那是給後台省一趟用的；這裡本來就不問資料庫，照原本一句一句答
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
 // 有人喊「有變」就等變了的拿回來再給；沒人喊的話，手上那份先給（開頁面才快），背後再跟資料庫對一次號碼，真的有變就喊大家
 async pull(list,force){const now=Date.now(),hour=Math.floor(now/36e5);
  for(const w of list)for(const c of [w.base,w.c])if(c){const m=this.cls.get(c);if(m&&now-(m.seen||0)>100000){m.seen=now;this.head(c);}}
  const missing=c=>c&&(!this.cls.has(c)||this.cls.get(c).rev!==this.rev),ready=()=>!force&&!this.dirty&&!this.behind&&this.hour===hour&&now-this.at<STALE_MS&&!list.some(w=>missing(w.c)||missing(w.base));
  // 歌曲分類、加開額度這類不會動到號碼的，跟現在一樣最多五分鐘補上
  if(ready()){if(now-this.at>CHECK_MS||now-this.full>FULL_MS)this.refresh().catch(()=>{});return;}
  while(this.pulling){await this.pulling.catch(()=>{});if(ready())return;}
  if(Date.now()<this.rest)throw Error(this.off?'DB 4 off':'rest');
  const behind=this.dirty||this.hour!==hour||now-this.at>=STALE_MS,renew=force||behind;
  const need=new Map(),add=w=>{if(w.base&&!need.has(w.base))need.set(w.base,{c:w.base,trim:w.trim});if(!need.has(w.c))need.set(w.c,w);};
  list.forEach(add);if(renew)for(const m of this.cls.values())if((now-(m.seen||0)<ACTIVE_MS||m.w.full&&this.dirty)&&need.size<60)add(m.w);// 1.3-WRITE.2 這間真的有變：點歌、存歌要用的那份順便一起補（只帶變了的那幾塊），下一個人按的時候就不用等
  this.behind=behind;this.began=Date.now();this.pulling=(async()=>{this.n.pulls++;this.dirty=false;this.told=[];
   const want=[...need.values()].sort((a,b)=>(a.base?1:0)-(b.base?1:0)).map(w=>({...w,known:this.cls.get(w.c)?.h||{}}));
   let d;try{d=JSON.parse(await this.ask('pull',{want}));if(d?.version!==1||!Number.isSafeInteger(d.revision)||d.parts?.length!==want.length)throw Error('shape');}catch(e){if(behind||this.told.length){this.dirty=true;this.save();}throw e;}finally{this.next=Date.now()+Math.min(10000,Math.max(CALM_MS,4*(Date.now()-this.began)));}
   if(d.revision<this.rev){this.dirty=true;return;}
   // 抓的這段時間有人喊「有變」：這份已經看到那次存檔就不用再抓；還沒看到就記著要再補
   this.snap=typeof d.seen==='string'?d.seen:null;if(this.told.some(tx=>!covers(this.snap,tx)))this.dirty=true;
   for(const part of d.parts){if(!this.cls.has(part.c))this.cls.set(part.c,{w:need.get(part.c),h:{},seen:now});const m=this.cls.get(part.c),rows=this.rows(part.c);
    for(const k of part.gone){delete m.h[k];rows.delete(k);this.db.q.exec('delete from chunk where c=? and k=?',part.c,k);}
    for(const [k,x] of Object.entries(part.set)){const v=x.v.map(y=>JSON.stringify(y)).join(',');m.h[k]=x.h;rows.set(k,v);this.db.q.exec('insert or replace into chunk(c,k,v) values(?,?,?)',part.c,k,v);}
    m.rev=d.revision;m.mark=d.mark;}
   this.rev=d.revision;this.hour=hour;this.at=now;if(renew)this.full=now;
   for(const part of d.parts){const m=this.cls.get(part.c),all=m.w.base?{...this.cls.get(m.w.base).h,...m.h}:m.h;m.src=await sha(Object.entries(all).map(([k,h])=>k+h).sort().join());this.head(part.c);}
   this.save();})();
  try{await this.pulling;}finally{this.pulling=null;this.behind=false;}}
 // 背後對一次：號碼一樣就沒事；不一樣（多半是別的主播有動）才把自己這間拿回來比，內容真的不同才喊
 refresh(){return this.refreshing??=(async()=>{
  if(Date.now()-this.full<FULL_MS){this.n.checks++;if(JSON.parse(await this.ask('rev')).revision===this.rev){this.at=Date.now();this.save();return;}}
  const was=new Map([...this.cls].map(([c,m])=>[c,m.src]));await this.pull([{c:'V',trim:true}],true);
  for(const [c,src] of was)if(this.cls.get(c)?.src!==src&&this.cls.get(c)?.rev===this.rev)return this.shout();
 })().finally(()=>{this.refreshing=null;});}
 // 號碼不一樣就先標成要補；很多人同時問只問一次
 exact(){return this.exacting??=(async()=>{const at=Date.now();if(JSON.parse(await this.ask('rev')).revision===this.rev){if(!this.dirty)this.at=at;}else if(!this.dirty){this.dirty=true;this.save();}return true;})().finally(()=>{this.exacting=null;});}
 build(w){const m=new Map(this.rows(w.base||w.c));if(w.base)for(const [k,x] of this.rows(w.c))m.set(k,x);const rows=[],cats=[];
  const keys=[...m.keys()].filter(k=>k.includes(':')).sort((a,b)=>{const x=a.split(':'),y=b.split(':');return order.indexOf(x[0])-order.indexOf(y[0])||x[1]-y[1];});
  for(const k of keys)(k.startsWith('cat:')?cats:rows).push(m.get(k));return {rows:rows.join(','),cats:cats.join(','),extra:m.get('extra'),summary:m.get('summary')};}
 // 資料庫正忙、補新的要等很久的時候：手上那份先給，補好了再喊一聲，大家自己來拿
 async soon(w,eager){const now=Date.now(),have=c=>!c||this.cls.has(c)&&this.cls.get(c).rev===this.rev,hold=!this.off&&now-this.at<STALE_MS&&have(w.c)&&have(w.base)&&!this.gone();
  if(!hold)return this.pull([w]);
  if(this.dirty&&!this.pulling){if(now<this.rest){this.n.soon=(this.n.soon||0)+1;return;}// 停手中：時間到了自己會去補，補好再喊
   if(now<this.next&&!eager){this.later??=nap(this.next-now).then(()=>this.pull([{c:'V',trim:true}])).then(()=>this.shout(),()=>{}).finally(()=>{this.later=null;});return;}}// 剛抓完：隔一下再抓，抓的時間最多占兩成
  const work=this.pull([w]);let slow=true;await Promise.race([work.then(()=>{slow=false;},()=>{slow=false;if(this.off)throw Error('DB 4 off');}),nap(Math.max(0,SOFT_MS-(Date.now()-(this.began||0))))]);
  if(slow){this.n.soon=(this.n.soon||0)+1;this.later??=work.then(()=>this.shout(),()=>{}).finally(()=>{this.later=null;});}}
 async roomRead(b){const w=this.want(b);await this.soon(w);const own=this.cls.get(w.c);
  if(b.known_source===own.src)return {version:1,revision:this.rev,source:own.src,unchanged:true};
  this.n.computed++;const t=this.build(w);
  return '{"version":1,"revision":'+this.rev+',"source":"'+own.src+'","unchanged":false,"snapshot":{"rows":['+t.rows+'],"extra":'+t.extra+'},"metadata":['+t.cats+'],"summary":'+t.summary.replace(/\}$/,',"revision":'+this.rev+'}')+'}';}
 // 1.3-WRITE.1 點歌、存歌要用的整間，只給 party-api（要鑰匙）：這一間的指紋跟資料庫剛說的一樣才給；不一樣就先去補，補了還是不一樣就說沒有，讓它走原本的路
 async source(b){const w={c:'S',base:'M',trim:false,full:true},fit=()=>typeof b.mark==='string'&&b.mark.length>10&&['M','S'].every(c=>this.cls.get(c)?.mark===b.mark);
  for(let i=0;i<2&&!fit();i++){const told=this.dirty;this.dirty=true;await this.pull([w]);if(!told)this.shout();}// 沒聽到喊聲就發現有變：順便叫大家也來看
  if(!fit())return no('moved',409);
  const now=Date.now();for(const c of ['M','S']){const m=this.cls.get(c);if(now-(m.seen||0)>100000){m.seen=now;this.head(c);}}
  this.n.sources=(this.n.sources||0)+1;const t=this.build(w);return json('{"version":1,"mark":'+JSON.stringify(b.mark)+',"rows":['+t.rows+'],"metadata":['+t.cats+']}');}
 shout(){for(const s of this.state.getWebSockets())try{s.send('1');}catch{}}// 只喊「有變」，不帶任何內容；大家再各自來拿自己看得到的
 // 有人在看的時候，每兩分鐘自己跟資料庫對一次號碼：資料庫那聲「有變」就算漏接也會補上；這一間被關掉就把線都收了
 async alarm(){if(!this.state.getWebSockets().length)return;this.pass=this.db.get('pass');this.room=this.db.get('id');
  if(Date.now()>=this.rest)try{if(this.dirty){await this.pull([{c:'V',trim:true}]);this.shout();}else if(Date.now()-this.at>CHECK_MS/2)await this.refresh();}catch{}
  if(this.off||this.gone()){for(const s of this.state.getWebSockets())try{s.close(1000,'off');}catch{}return;}
  await this.state.storage.setAlarm(this.dirty?this.when():Date.now()+ALARM_MS);}
 webSocketMessage(){}webSocketClose(s){try{s.close();}catch{}}webSocketError(s){try{s.close();}catch{}}
 async fetch(req){const u=new URL(req.url);
  if(u.pathname==='/live'){if(this.state.getWebSockets().length>=300||this.gone())return no('full',503);this.db.put('id',u.searchParams.get('id'));this.db.put('pass',req.headers.get('x-pass'));if(await this.state.storage.getAlarm()===null)await this.state.storage.setAlarm(Date.now()+ALARM_MS);const pair=new WebSocketPair();this.state.acceptWebSocket(pair[1]);return new Response(null,{status:101,webSocket:pair[0]});}
  const {pass,room,body:b}=await req.json();this.pass=pass;this.room=room;
  if(u.pathname==='/changed'){if(b.signedOut)this.forget();// 手上這份（或正在抓的那份）已經有那次存檔了，就不再抓一次，只喊
   if(!this.dirty&&!covers(this.snap,b.tx)){if(this.pulling){this.told.push(b.tx);this.save(true);}else{this.dirty=true;this.save();}}
   if(Date.now()>=this.rest)this.shout();return json({ok:true});}// 停手中不喊，免得大家一起擠去原本的路；補好了再喊
  if(u.pathname==='/stats')return json({...this.n,rev:this.rev,classes:this.cls.size,live:this.state.getWebSockets().length,size:this.db.q.databaseSize});
  if(u.pathname==='/source')return this.source(b);
  this.n.reads++;
  // 看的人已經看過比較新的（自己剛點完歌）：先去拿新的，不會把畫面變回舊的
  // 要送東西之前、或剛被說「資料剛更新」：先跟資料庫對一次號碼（很小一句），確定手上這份是最新的才給
  // 資料庫正忙、對不到就照樣先給手上那份，不要把大家趕去原本的路；真的舊了，送出時 party-api 會再把關
  const exact=b.fresh===true&&await Promise.race([this.exact().catch(()=>false),nap(800).then(()=>false)]);delete b.fresh;
  // 剛存好的人帶著新號碼來（after）：一定要給到那一號以後的
  const least=Math.max(Number.isSafeInteger(b.after)?b.after:-1,Number.isSafeInteger(b.revision)?b.revision:-1);delete b.after;
  // 一秒內很多人剛存好：先等正在抓的那份，還不夠新才再抓一次，不會一人抓一次
  if(least>this.rev&&this.pulling)await this.pulling.catch(()=>{});
  if(least>this.rev){const wait=1000-(Date.now()-(this.forced||0));if(wait>0)await nap(wait);}
  const ahead=least>this.rev;if(ahead&&Date.now()-(this.forced||0)>=1000){this.forced=Date.now();this.dirty=true;}
  await (ahead?this.pull([{c:'V',trim:true}]):this.soon({c:'V',trim:true},exact));
  const r=await this.party(new Request('https://x/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)})),text=await r.text();
  if(r.status!==200||!text.startsWith('{"state":'))return no('ask the other way',409);// 登入過期之類的，交給原本的路去說
  if(least>this.rev)return no('older',409);
  return json(text);}
}

let known=null;// 這台記住哪幾間有開，不用每次問管門的
async function gate(env,path='/',body={}){return env.GATE.get(env.GATE.idFromName('gate')).fetch('https://gate'+path,{method:'POST',body:JSON.stringify(body)});}
async function rooms(env,fresh,ctx){const age=known?Date.now()-known.at:Infinity;if(!fresh&&age<60000)return known;if(!fresh&&ctx&&age<LIST_MS){ctx.waitUntil(rooms(env,false).catch(()=>{}));return known;}
 const r=await gate(env,'/',{fresh});if(r.status!==200){known=null;return null;}return known={at:Date.now(),...await r.json()};}
// 試用網址：直接把 GitHub 上試用分支的網頁拿出來給瀏覽器，正式網站不動。推播的程式不給，試用頁不會多一台裝置收通知。上線後把 TRIAL_SITE 拿掉。
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp',ico:'image/x-icon',woff2:'font/woff2',mp3:'audio/mpeg',m4a:'audio/mp4',wasm:'application/wasm',txt:'text/plain; charset=utf-8',mp4:'video/mp4',webmanifest:'application/manifest+json'};
async function trial(env,u){const at=u.pathname,get=f=>fetch(env.TRIAL_SITE+f,{cf:{cacheEverything:true,cacheTtl:60}}),give=(r,type,status=200)=>new Response(r.body,{status,headers:{'content-type':type,'cache-control':'public, max-age=60','x-robots-tag':'noindex'}});
 if(!/^(\/[\w.-]+)*\/?$/.test(at)||/\.\.|^\/(supabase|ops|tests|docs)(\/|$)|\/sw\.js$/i.test(at))return no('nothing');
 // 跟正式網站一樣：資料夾（主持看板、活動頁）給裡面那一頁，少一個斜線就補上；找不到的網址交給 404.html 去認
 if(at!=='/'&&/\/[\w-]+$/.test(at)&&(await get(at+'/index.html')).status===200)return Response.redirect(u.origin+at+'/'+u.search,302);
 const file=at==='/'?'/v2.html':at.endsWith('/')?at+'index.html':at,type=TYPES[file.split('.').pop()];
 if(type){const r=await get(file);if(r.status===200)return give(r,type);if(!type.startsWith('text/html'))return no('nothing');}
 else if(/\.\w+$/.test(at))return no('nothing');
 return give(await get('/404.html'),TYPES.html,404);}
const ORIGINS=['https://paparty.app'];
export default {async fetch(req,env,ctx){const u=new URL(req.url);
 if(!u.pathname.startsWith('/rc/'))return env.ASSETS?env.ASSETS.fetch(req):env.TRIAL_SITE?trial(env,u):/\.workers\.dev$/.test(u.hostname)?Response.redirect('https://paparty.app'+u.pathname+u.search,302):no('nothing');// 試用結束：舊的試用網址直接帶到正式網站
 const path=u.pathname.slice(3),origin=req.headers.get('origin'),cors=origin&&ORIGINS.includes(origin)?{'access-control-allow-origin':origin,vary:'origin'}:{};
 try{
  if(path==='/setup'&&req.method==='POST')return gate(env,'/setup',await req.json().catch(()=>({})));
  if(path==='/changed'&&req.method==='POST'){const b=await req.json(),job=(async()=>{let list=await rooms(env,false);if(!list)return no('closed',503);const key=req.headers.get('x-key');
   if(!same(list.hash,key)){if(Date.now()-list.at<5000)return no('key',403);list=await rooms(env,true);if(!list||!same(list.hash,key))return no('key',403);}
   const ids=list.rooms.map(r=>r.id),hit=Array.isArray(b.rooms)?(b.rooms.includes('*')?ids:ids.filter(i=>b.rooms.includes(i))):[];
   await Promise.all(hit.map(id=>env.ROOM.get(env.ROOM.idFromName(id)).fetch('https://room/changed',{method:'POST',body:JSON.stringify({pass:list.pass,room:id,body:{signedOut:b.signedOut===true,tx:b.tx}})})));return json({ok:true,rooms:hit.length});})();
   ctx.waitUntil(job.catch(()=>{}));return Promise.race([job,nap(1500).then(()=>json({ok:true,later:true},202))]);}
  if(path==='/source'&&req.method==='POST'){let list=await rooms(env,false,ctx);if(!list)return no('closed',503);const key=req.headers.get('x-key'),good=async()=>same(await sha(list.hash+':source'),key);
   if(!await good()){if(Date.now()-list.at<5000)return no('key',403);list=await rooms(env,true);if(!list||!await good())return no('key',403);}
   const ask=u.searchParams.get('room')||'',room=list.rooms.find(r=>r.id===ask);if(!room)return no('room');
   return env.ROOM.get(env.ROOM.idFromName(room.id)).fetch('https://room/source',{method:'POST',body:JSON.stringify({pass:list.pass,room:room.id,body:await req.json()})});}
  const list=await rooms(env,false,ctx);if(!list)return no('closed',503);if(!list.rules)return no('rules',503);
  const ask=u.searchParams.get('room')||'',room=list.rooms.find(r=>r.id===ask||r.slug===ask);if(!room)return json({copy:'room'},404,cors);
  const at=env.ROOM.get(env.ROOM.idFromName(room.id));
  if(path==='/live'){if(req.headers.get('upgrade')!=='websocket')return no('live',426);if(origin&&origin!==u.origin&&!ORIGINS.includes(origin))return no('origin',403);const h=new Headers(req.headers);h.set('x-pass',list.pass);return at.fetch(new Request('https://room/live?id='+encodeURIComponent(room.id),{headers:h}));}
  if(path==='/read'&&req.method==='POST'){if(Number(req.headers.get('content-length'))>20000)return no('big',413);const b=await req.json();
   if(b?.op!=='read'||b.streamer!==ask||b.spaceId&&b.spaceId!=='space-001')return no('only read',404);
   const r=await at.fetch('https://room/read',{method:'POST',body:JSON.stringify({pass:list.pass,room:room.id,body:b})});return new Response(r.body,{status:r.status,headers:{...Object.fromEntries(r.headers),...cors}});}
  return no('nothing');
 }catch{return json({copy:'error'},503,cors);}}};
