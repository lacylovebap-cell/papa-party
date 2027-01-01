// 1.01-SHARE.107 主持看板：現點自己打數字要改得動
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8'),sql=read('supabase/migrations/202701010002_host_live_set.sql'),page=read('src/host-page.js');
test('打數字送的是「改成幾」，不是「加減幾」',()=>{
 assert.match(page,/\{act:'live', subject:id, value:v\}/);assert.match(page,/return quick\('live', id, 0, v\);/);
 assert.doesNotMatch(page,/手殘誤按，取消/);assert.match(page,/isAuto\(el\.dataset\.id\) \? undefined : numModal\('live'/);
<<<<<<< HEAD
 for(const f of ['host.html','sm/host/index.html'])assert.match(read(f),/host-page\.js\?v=1\.2-SHOW\.1/);
=======
 for(const f of ['host.html','sm/host/index.html'])assert.match(read(f),/host-page\.js\?v=1\.2-FAST\.2/);
>>>>>>> origin/main
});
test('復原現點的按鈕，不會跟記事本的上一步撞名',()=>{
 assert.equal(page.match(/data-undo title="上一步"/g).length,1);assert.equal(page.match(/<button type="button" data-live-undo>/g).length,1);
});
let PGlite=null;try{({PGlite}=await import('@electric-sql/pglite'));}catch{}
test('資料庫：打數字直接改成那個數字；加減 1、金牌照舊',{skip:!PGlite&&'沒有 pglite'},async()=>{
 const db=new PGlite(),H='2027-01-01T12:00:00Z';
 await db.exec(`create role anon;create role authenticated;create role service_role;create table papa_host_hourly(space_id text,hour timestamptz,subject text,pulls int not null default 0,live int not null default 0,gold int not null default 0,busy boolean not null default false,note text not null default '',gold_asked int not null default 0,updated_at timestamptz default now(),primary key(space_id,hour,subject));`);
 await db.exec(sql);
 const act=async(s,a,v=null,d=0,l=0,y=false)=>{const r=(await db.query('select * from papa_host_hourly_act($1,$2,$3,$4,$5,$6,$7,$8)',['sp',H,s,a,v,d,l,y])).rows[0];return [r.live,r.gold,r.gold_asked];};
 for(let i=0;i<13;i++)await act('ext:a','live',null,1);
 assert.deepEqual(await act('ext:a','goldAnswer',null,0,1,false),[13,0,1]);
 assert.deepEqual(await act('ext:a','live','3'),[3,0,0]);
 assert.deepEqual(await act('ext:a','live',null,1),[4,0,0]);assert.deepEqual(await act('ext:a','live',null,-1),[3,0,0]);
 assert.deepEqual(await act('ext:a','live',null,-10),[2,0,0]);assert.deepEqual(await act('ext:a','live','0'),[0,0,0]);
 assert.deepEqual(await act('ext:a','live',null,-1),[0,0,0]);assert.deepEqual(await act('ext:a','gold',null,1),[10,1,1]);
 assert.deepEqual(await act('ext:a','live','4'),[4,1,1]);assert.deepEqual(await act('ext:a','live','abc'),[4,1,1]);assert.deepEqual(await act('ext:a','live','-5'),[4,1,1]);
 assert.deepEqual(await act('papa','live','9'),[0,0,0]);assert.deepEqual(await act('host:樹兒','live','9'),[9,0,0]);
});
