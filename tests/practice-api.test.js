import test from 'node:test';
import assert from 'node:assert/strict';
import {createPracticeApi,practicePatch,practiceNote,validMarks,validProfile} from '../supabase/functions/party-api/practice-api.js';

const rooms=[{id:'papa',slug:'papa',active:true,spaceId:'space-001',display_name:'怕怕'},{id:'bb',slug:'bb',active:true,spaceId:'space-001',display_name:'BB'},
 {id:'far',slug:'far',active:true,spaceId:'space-002',display_name:'別的空間'},{id:'off',slug:'off',active:false,spaceId:'space-001',display_name:'停用'}];
function setup(){
 const calls=[];
 const api=async(path,body)=>{calls.push([path.split('/').pop(),body]);if(path.endsWith('papa_practice_get'))return {doc:{},notes:[],peers:[{streamerId:'bb',notes:[]}]};return {ok:true};};
 const isManager=w=>w?.role==='streamer_admin'||w?.role==='super_admin';
 const catalogRoom=async(who,s)=>{const r=rooms.find(x=>x.id===s);if(!r)throw Error('找不到主播');if(who.role==='streamer_admin'&&who.streamer_id!==r.id)throw Error('無權限');return r;};
 return {calls,p:createPracticeApi({api,isManager,catalogRoom,directory:async()=>rooms})};
}
const me={role:'streamer_admin',streamer_id:'papa'};

test('玩家與未登入不能讀練歌筆記',async()=>{
 const {p}=setup();
 await assert.rejects(p.handle({role:'player'},{op:'practiceGet',songId:'s1'}),/主播管理/);
 await assert.rejects(p.handle(null,{op:'practiceGet',songId:'s1'}),/主播管理/);
});
test('主播只能讀寫自己的房間',async()=>{
 const {p,calls}=setup();
 await assert.rejects(p.handle(me,{op:'practiceGet',streamer:'bb',songId:'s1'}),/無權限/);
 assert.equal(calls.length,0);
});
test('讀取時只把同空間、啟用中的其他主播當成可分享對象，且附上名字',async()=>{
 const {p,calls}=setup();
 const r=await p.handle(me,{op:'practiceGet',songId:'s1'});
 const [,body]=calls.find(c=>c[0]==='papa_practice_get');
 assert.deepEqual(body,{room_id:'papa',p_song:'s1',peer_rooms:['bb']});
 assert.equal(r.peers[0].name,'BB');
});
test('熟練度、狀態、標記檢查',()=>{
 assert.deepEqual(practicePatch({stars:3,status:'practicing',practiced:true}),{stars:3,status:'practicing',practiced:true});
 assert.throws(()=>practicePatch({stars:6}),/0～5/);
 assert.throws(()=>practicePatch({status:'x'}),/狀態/);
 assert.throws(()=>practicePatch({}),/沒有要儲存/);
 assert.throws(()=>practicePatch({practiced:false}));
 assert.ok(validMarks([{t:'br',a:3},{t:'hi',a:4,b:6,c:'我愛你'},{t:'py',a:2,x:'ㄒㄧㄥˊ'}]));
 assert.ok(!validMarks([{t:'br',a:-1}]));
 assert.ok(!validMarks([{t:'br',a:1,evil:1}]));
 assert.ok(!validMarks(Array.from({length:3001},()=>({t:'br',a:1}))));
});
test('筆記預設私人，長度有上限',()=>{
 assert.equal(practiceNote({kind:'text',body:'哈囉'}).shared,false);
 assert.throws(()=>practiceNote({kind:'text',body:'x'.repeat(5001)}));
 assert.throws(()=>practiceNote({kind:'text',body:'  '}),/空的/);
 assert.throws(()=>practiceNote({kind:'photo',body:'x'}));
 assert.throws(()=>practiceNote({kind:'text',body:'x',id:'1 or 1=1'}));
});
test('自訂標記最多 12 個、不可重複',()=>{
 const m=i=>({id:'m'+i,label:'哭腔',icon:'😢',color:'#e66',place:'above'});
 assert.ok(validProfile([m(1),m(2)]));
 assert.ok(!validProfile(Array.from({length:13},(_,i)=>m(i))));
 assert.ok(!validProfile([m(1),m(1)]));
 assert.ok(!validProfile([{...m(1),color:'red'}]));
 assert.ok(!validProfile([{...m(1),label:'一二三四五六七八九'}]));
});
test('歌詞分享開關只收 true/false',async()=>{
 const {p,calls}=setup();
 await assert.rejects(p.handle(me,{op:'practiceLyricShare',songId:'s1',share:'yes'}),/分享設定/);
 await p.handle(me,{op:'practiceLyricShare',songId:'s1',share:false});
 assert.deepEqual(calls.at(-1),['papa_catalog_lyric_share',{room_id:'papa',p_song:'s1',share:false}]);
});

// ---- 第二批：照片 ----
import {webpBytes} from '../supabase/functions/party-api/practice-api.js';
const webp=(n=40)=>{const b=new Uint8Array(n);b.set([...'RIFF'].map(c=>c.charCodeAt(0)),0);b.set([...'WEBP'].map(c=>c.charCodeAt(0)),8);return Buffer.from(b).toString('base64');};
function photoSetup({failUpload=false}={}){
 const calls=[],files=[];
 const api=async(p,body)=>{const fn=p.split('/').pop();calls.push([fn,body]);
  if(fn==='papa_practice_photo_add')return {id:'11111111-1111-1111-1111-111111111111',v:1};
  if(fn==='papa_practice_photos_get')return {usage:{used:1,quota:2},mine:[{id:'11111111-1111-1111-1111-111111111111',shown:2}],peers:[{id:'22222222-2222-2222-2222-222222222222',shown:1,streamerId:'bb'}]};
  if(fn==='papa_practice_photo_access')return body.room_id==='papa'?{owner:'bb',versions:[{v:1},{v:2}],shown:2}:null;
  if(fn==='papa_practice_photo_drop')return {removed:false,versions:[{v:3}]};
  return {ok:true};};
 const storage=async(path,init)=>{files.push([init.method,path,init.body&&typeof init.body==='string'?JSON.parse(init.body):init.body?.length]);
  if(path.includes('/object/sign/'))return {ok:true,json:async()=>JSON.parse(init.body).paths.map(p=>({path:p,signedURL:'/object/sign/practice-photos/'+p+'?token=t'}))};
  return {ok:!(failUpload&&init.method==='POST')};};
 const isManager=w=>w?.role==='streamer_admin';
 const catalogRoom=async(who,s)=>{const r=rooms.find(x=>x.id===s);if(who.streamer_id!==r.id)throw Error('無權限');return r;};
 return {calls,files,p:createPracticeApi({api,isManager,catalogRoom,directory:async()=>rooms,storage,storageBase:'https://sb'})};
}
test('照片只收 WebP、有大小上限',()=>{
 assert.equal(webpBytes(webp(),1000).length,40);
 assert.throws(()=>webpBytes(Buffer.from('not a webp image at all!!').toString('base64'),1000),/WebP/);
 assert.throws(()=>webpBytes(webp(2000),1000),/太大/);
 assert.throws(()=>webpBytes('<script>',1000),/太大或格式/);
});
test('上傳：先記額度再放檔，放檔失敗會收回紀錄',async()=>{
 const ok=photoSetup();await ok.p.handle(me,{op:'practicePhotoUpload',songId:'s1',image:webp(),thumb:webp(),title:'主歌'});
 assert.deepEqual(ok.files.map(f=>f[1]).sort(),['/storage/v1/object/practice-photos/papa/11111111-1111-1111-1111-111111111111/1-t.webp','/storage/v1/object/practice-photos/papa/11111111-1111-1111-1111-111111111111/1.webp']);
 assert.equal(ok.calls[0][1].add_bytes,80);
 const bad=photoSetup({failUpload:true});
 await assert.rejects(bad.p.handle(me,{op:'practicePhotoUpload',songId:'s1',image:webp(),thumb:webp()}),/上傳失敗/);
 assert.deepEqual(bad.calls.at(-1),['papa_practice_photo_drop',{room_id:'papa',p_photo:'11111111-1111-1111-1111-111111111111',p_v:1,p_force:true}]);
 assert.ok(bad.files.some(f=>f[0]==='DELETE'));
});
test('照片清單：縮圖用 10 分鐘的簽名網址，別人的只給同空間',async()=>{
 const {p,calls,files}=photoSetup();const r=await p.handle(me,{op:'practicePhotos',songId:'s1'});
 assert.deepEqual(calls[0][1].peer_rooms,['bb']);
 assert.equal(files[0][2].expiresIn,600);
 assert.match(r.mine[0].thumb,/^https:\/\/sb\/storage\/v1\/object\/sign\/practice-photos\/papa\/.*\/2-t\.webp/);
 assert.equal(r.peers[0].name,'BB');assert.match(r.peers[0].thumb,/bb\/2222/);
});
test('看別人分享的大圖只能看顯示中的版本',async()=>{
 const {p,files}=photoSetup();const r=await p.handle(me,{op:'practicePhotoUrl',photoId:'22222222-2222-2222-2222-222222222222',v:1});
 assert.equal(r.v,2);assert.equal(r.mine,false);assert.deepEqual(Object.keys(r.thumbs),['2']);
 assert.ok(files[0][2].paths.every(x=>x.startsWith('bb/')));
});
test('刪版本：原圖不能單獨刪，刪掉的版本檔案一起清掉',async()=>{
 const {p,files}=photoSetup();
 await assert.rejects(p.handle(me,{op:'practicePhotoDropVersion',photoId:'11111111-1111-1111-1111-111111111111',v:1}),/原圖/);
 await p.handle(me,{op:'practicePhotoDropVersion',photoId:'11111111-1111-1111-1111-111111111111',v:3});
 assert.deepEqual(files.at(-1)[2].prefixes,['papa/11111111-1111-1111-1111-111111111111/3.webp','papa/11111111-1111-1111-1111-111111111111/3-t.webp']);
 await assert.rejects(p.handle(me,{op:'practicePhotoDelete',photoId:'../../x'}),/照片不正確/);
});
