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
