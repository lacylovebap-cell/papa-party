import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';

// 玩雪的資料庫函式：真的跑遷移檔，看存檔、讚、砸雪球、排行榜、看全部、拿掉對不對。
const migration=name=>fs.readFileSync('supabase/migrations/'+name,'utf8');
const SPACE='space-001',id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const work=(n=1)=>({v:3,p:[['b',-1,0,-41,46+n],['b',0,2,-105,34]]});
async function fixture(t){
 const db=new PGlite({extensions:{pg_trgm}});t.after(()=>db.close());
 const q=async(sql,args=[])=>(await db.query(sql,args)).rows,rpc=async(name,...args)=>(await q('select papa_snow_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') r',args))[0].r;
 await db.exec('create role anon;create role authenticated;create role service_role;create table party_state(id int primary key,data jsonb);');
 const base=migration('202609170001_party_v2.sql');await db.exec(base.slice(0,base.indexOf('insert into storage.buckets')));
 for(const name of ['202609240001_release_a.sql','202609240003_notifications.sql','202609250001_roles_and_notification_scope.sql','202609280001_manager_passwords.sql','202609250002_private_chat.sql','202609260001_board.sql','202609260002_board_integrity.sql'])await db.exec(migration(name));
 await q("insert into papa_v2_entities(kind,id,data) values('meta','1',$1)",[{schemaVersion:3,streamers:[{id:'papa',slug:'papa',display_name:'怕怕',active:true},{id:'michelle',slug:'michelle',display_name:'米雪',active:true},{id:'gone',slug:'gone',display_name:'停用',active:false}],streamerSettings:{papa:{},michelle:{},gone:{}}}]);
 const names=[['P1','小魚',{}],['P2','阿明',{}],['P3','測試號',{test:true}],...Array.from({length:24},(_,i)=>['Q'+i,'玩家'+i,{}])];
 for(const [key,name,extra] of names)await q("insert into papa_v2_entities(kind,id,data) values('players',$1,$2)",[key,{playerId:key,name,ids:[key+'-login'],names:[name],password:'x',...extra}]);
 const files=(...re)=>fs.readdirSync('supabase/migrations').filter(f=>re.some(r=>r.test(f))).sort();
 for(const f of files(/^2026100100\d\d_/,/^20261005000[123]_/,/^2026100800(?:0[1-9]|10)_/))await db.exec(migration(f));
 for(const f of files(/^2026100700\d\d_/,/^20261008001[1-4]_/,/^20261009000[1-9]_/))await db.exec(migration(f));
 await db.exec(migration('202612110001_catalog_moods.sql'));await db.exec("alter table papa_catalog_moods add column if not exists status text not null default 'ok'");
 await db.exec(migration('202612250003_song_game.sql'));await db.exec(migration('202612280004_snow.sql'));await db.exec(migration('202612280005_snow_bigger.sql'));await db.exec(migration('202612280006_snow_500.sql'));await db.exec(migration('202612280007_snow_one_ball.sql'));await db.exec(migration('202612280008_snow_no_restore.sql'));await db.exec(migration('202612280009_snow_help.sql'));await db.exec(migration('202612280015_snow_autosave.sql'));
 const people={};for(const [key] of names){const a=(await q('insert into papa_accounts default values returning id'))[0].id;await q('insert into papa_account_legacy_players(account_id,legacy_player_id) values($1,$2)',[a,key]);await q("insert into papa_space_memberships(account_id,space_id,role) values($1,'space-001','player')",[a]);people[key]={role:'player',account_id:a,player_id:key};}
 const boss=(await q('insert into papa_accounts default values returning id'))[0].id,other=(await q('insert into papa_accounts default values returning id'))[0].id;
 let n=0;const save=(who,o={})=>rpc('save',SPACE,who,o.save||id(++n),o.w||work(n),o.words??'',o.made??1,o.kg??100);
 return {db,q,rpc,save,people,papa:{role:'super_admin',account_id:boss,streamer_id:'papa'},michelle:{role:'streamer_admin',account_id:other,streamer_id:'michelle'}};
}

test('存檔、同一次重送不重複加、一天上限、換作品',async t=>{
 const {rpc,save,people,q}=await fixture(t),{P1}=people;
 assert.deepEqual(await rpc('home',SPACE,P1,'papa'),{host:null,me:null});
 assert.equal((await q('select count(*)::int n from papa_snow_people'))[0].n,0,'只是看看不會開一筆');
 let me=await save(P1,{save:id(900),w:work(1),words:'晚安喵',made:2,kg:300});
 assert.equal(me.words,'晚安喵');assert.equal(me.made,2);assert.equal(me.kg,300);assert.equal(me.name,'小魚');assert.equal(me.me,true);assert.deepEqual(me.w,work(1));
 me=await save(P1,{save:id(900),w:work(5),words:'換',made:2,kg:300});assert.equal(me.made,2,'同一次存檔重送不會再加');assert.equal(me.words,'晚安喵');
 me=await save(P1,{w:work(1),made:0,kg:50});assert.equal(me.made,2);assert.equal(me.kg,350);assert.equal(me.words,'');
 assert.equal((await q('select work_no from papa_snow_people'))[0].work_no,1,'作品一樣就不算換新的');
 await q('update papa_snow_people set day_made=195');me=await save(P1,{made:12,kg:1200});assert.equal(me.made,7,'一天最多算 200 個');
 me=await save(P1,{made:3,kg:900});assert.equal(me.made,7);assert.equal((await rpc('home',SPACE,P1,'')).me.made,7);
 for(const bad of [{words:'一二三四五六七八九十甲'},{words:'換\n行'},{made:13},{kg:-1},{w:{v:2,p:[]}},{w:{v:3,p:[]}},{w:{v:3,p:Array(301).fill(['b',-1,0,0,9])}},{w:{v:3,p:[['s',-1,0,0,0,100,[['p',0,0,0,0,'A'.repeat(41000)]]]]}},{kg:60001}])await assert.rejects(save(P1,bad),/SNOW_INPUT_INVALID/);
 me=await save(P1,{w:{v:3,p:Array(300).fill(['b',-1,0,-40,40])},made:0,kg:0});assert.equal(me.w.p.length,300,'一個雪人可以到 300 塊');
 me=await save(P1,{w:{v:3,p:[['s',-1,0,0,0,100,[['p',0,0,0,0,'A'.repeat(20000)]]]]},made:0,kg:0});assert.equal(me.w.p.length,1,'20 KB 的作品存得進去');
 const fake={role:'player',account_id:P1.account_id,player_id:'P2'};await assert.rejects(save(fake),/SNOW_ACTOR_INVALID/,'不能冒充別的玩家');assert.equal((await rpc('home',SPACE,fake,'')).me,null,'帳號不對也能看');
});

test('讚：一人一個、可以收回、換新作品可以再按、自己的不能按',async t=>{
 const {rpc,save,people,michelle}=await fixture(t),{P1,P2}=people,host=await save(michelle);
 const like=(who,want=true,target=host.id)=>rpc('like',SPACE,who,target,want);
 assert.deepEqual(await like(P1),{id:host.id,likes:1,liked:true});assert.equal((await like(P1)).likes,1,'連按只算一個');assert.equal((await like(P2)).likes,2);
 assert.equal((await rpc('home',SPACE,P1,'michelle')).host.liked,true);assert.equal((await rpc('home',SPACE,null,'michelle')).host.liked,false);
 assert.equal((await like(P2,false)).likes,1);assert.equal((await like(P2,false)).likes,1);
 await save(michelle,{w:work(9)});assert.equal((await rpc('home',SPACE,P1,'michelle')).host.liked,false);assert.equal((await like(P1)).likes,2,'換新作品可以再按，讚一直累積');
 await assert.rejects(like(michelle),/SNOW_OWN/);await assert.rejects(like(P1,true,999),/SNOW_PERSON_MISSING/);
});

test('砸雪球：累積次數、明細、不能砸自己',async t=>{
 const {rpc,save,people,michelle,papa}=await fixture(t),{P1,P2,P3}=people,host=await save(michelle),hit=(who,n,target=host.id)=>rpc('hit',SPACE,who,target,n);
 await save(P1);assert.deepEqual(await hit(P1,5),{id:host.id,hits:5,mine:5});assert.equal((await hit(P1,3)).mine,8);await hit(P2,20);await hit(papa,1);await hit(P3,2);
 const r=await rpc('hitters',SPACE,P1,host.id,1);assert.equal(r.hits,31);assert.deepEqual(r.rows.map(x=>[x.name,x.n,x.me,x.show]),[['阿明',20,false,false],['小魚',8,true,true],['玩家',2,false,false],['怕怕',1,false,false]]);
 for(const n of [0,61,-3])await assert.rejects(hit(P1,n),/SNOW_INPUT_INVALID/);await assert.rejects(hit(michelle,1),/SNOW_OWN/);
});

test('看全部和排行榜：我排第一、主播在前、分頁、測試玩家和停用主播不出現',async t=>{
 const {rpc,save,people,michelle,papa}=await fixture(t),{P1,P3}=people;
 await save(michelle,{made:4,kg:600});await save(papa,{made:1,kg:100});await save(P3,{made:9,kg:900});for(let i=0;i<24;i++)await save(people['Q'+i],{made:1,kg:200+i});const mine=await save(P1,{made:2,kg:50});
 const all=await rpc('all',SPACE,P1,1,null);assert.equal(all.total,27);assert.equal(all.pages,2);assert.equal(all.rows.length,20);assert.deepEqual(all.rows.slice(0,4).map(r=>r.name),['小魚','怕怕','米雪','玩家23']);assert.equal(all.rows[2].slug,'michelle');
 const last=await rpc('all',SPACE,null,9,null);assert.equal(last.page,2);assert.equal(last.rows.length,7);assert.equal(last.rows.some(r=>r.name==='測試號'),false);
 const old=(await rpc('all',SPACE,P1,2,null)).rows.at(-1);assert.equal((await rpc('all',SPACE,P1,1,old.id)).page,2,'直接翻到那個人那一頁');
 const rank=await rpc('rank',SPACE,P1,'made',1);assert.deepEqual(rank.rows.slice(0,2).map(r=>[r.place,r.name,r.score]),[[1,'米雪',1000],[2,'玩家23',323]]);assert.equal(rank.total,27);assert.equal(rank.pages,3);
 assert.equal(rank.mine.score,250);assert.equal(rank.mine.above.score>=250,true);assert.equal((await rpc('rank',SPACE,null,'made',1)).mine,null);
 await rpc('like',SPACE,michelle,mine.id,true);const likes=await rpc('rank',SPACE,P1,'likes',1);assert.equal(likes.total,1);assert.equal(likes.mine.place,1);assert.equal(likes.mine.above,null);assert.equal(likes.rows[0].me,true);
 assert.equal((await rpc('home',SPACE,P3,'')).me.name,'測試號','自己還是看得到自己');await assert.rejects(rpc('rank',SPACE,P1,'x',1),/SNOW_INPUT_INVALID/);
});

test('拿掉作品只有總裁帳號能用；權限和回滾',async t=>{
 const {rpc,save,people,michelle,papa,q,db}=await fixture(t),bad=await save(people.P1,{words:'不好的話',made:3,kg:400});
 await assert.rejects(rpc('take_down',SPACE,michelle,bad.id),/SNOW_FORBIDDEN/);await assert.rejects(rpc('take_down',SPACE,people.P2,bad.id),/SNOW_FORBIDDEN/);
 await rpc('take_down',SPACE,papa,bad.id);const me=(await rpc('home',SPACE,people.P1,'')).me;assert.equal(me.w,null);assert.equal(me.words,'');assert.equal(me.made,3,'個數不動');assert.equal((await rpc('all',SPACE,people.P1,1,null)).total,0);
 const open=await q("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'papa_snow_%' and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute') or not has_function_privilege('service_role',p.oid,'execute'))");assert.deepEqual(open,[]);
 const tables=await q("select relname from pg_class where relname in ('papa_snow_people','papa_snow_likes','papa_snow_hits') and relrowsecurity and not has_table_privilege('anon',oid,'select') and not has_table_privilege('authenticated',oid,'select')");assert.equal(tables.length,3);
 await db.exec(fs.readFileSync('ops/snow-rollback-20261228.sql','utf8'));assert.equal((await q("select count(*)::int n from pg_proc where proname like 'papa_snow_%'"))[0].n,0);assert.equal((await q("select count(*)::int n from pg_class where relname like 'papa_snow_%'"))[0].n,0);
});
