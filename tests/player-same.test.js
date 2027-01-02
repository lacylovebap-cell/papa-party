// 1.3-SAME.1 新增玩家先問「是不是這位？」。名字都是編的。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {likePlayers,playerAddition,nameKey} from '../src/player-match.js';
import {sameReason} from '../src/player-same.js';
import {mutate,empty,list} from '../src/core.js';
import {prepareManagerAction} from '../src/access-policy.js';

const P=(playerId,name,names=[],ids=[],more={})=>({playerId,name,names:[...names,name],ids,...more});
const rows=[P('a','晨星',['陳桑','陳先生']),P('b','MOO'),P('c','大鴨買二送一',[],['20418']),P('d','鴨條'),P('e','小語'),P('f','Kevin',['Kevin/凱文']),P('g','收起來的',['阿藏'],['999'],{archived:true}),P('h','ฅ⁠Momo喵ฅ⁠'),P('i','明明')];
const find=(typed,list=rows)=>likePlayers(list,typed).map(r=>r.player.playerId+':'+r.by);

test('以前的名字一樣、多打幾個字、有一個少見的字一樣，都找得到原本那位',()=>{
 assert.deepEqual(find({name:'陳桑',names:['陳先生']}),['a:same']);
 assert.deepEqual(find({name:'Mooo'}),['b:near']);
 assert.deepEqual(find({name:'鴨餅'}).sort(),['c:char','d:char']);
});
test('大小寫、繁簡、表情符號、裝飾字、一格寫好幾個名字、念起來一樣',()=>{
 assert.deepEqual(find({name:'moo'}),['b:same']);assert.deepEqual(find({name:'凯文'}),['f:same']);assert.deepEqual(find({name:'晨星✨'}),['a:same']);
 assert.equal(find({name:'momo'})[0],'h:near');assert.deepEqual(find({name:'小雨'}),['e:sound']);assert.deepEqual(find({name:'Ming Ming'}),['i:sound']);
});
test('不像的不要跳出來；封存的、正在編輯的那位不算',()=>{
 assert.deepEqual(find({name:'綠豆湯'}),[]);assert.deepEqual(find({name:'小華'}),[]);assert.deepEqual(find({name:'阿藏',ids:['999']}),[]);assert.deepEqual(find({name:'MOO',except:'b'}),[]);assert.deepEqual(find({name:''}),[]);assert.deepEqual(find({name:'🌟'}),[]);
});
test('平台 ID 一樣排最前面；「未知」不算 ID',()=>{
 assert.deepEqual(find({name:'綠豆湯',ids:['20418']}),['c:id']);assert.deepEqual(find({name:'綠豆湯',ids:['未知']},[P('x','別人',[],['未知'])]),[]);
});
test('太多人都有的字不算少見',()=>{
 const many=['海風','海龜','海膽','海帶'].map((n,i)=>P('m'+i,n));assert.deepEqual(find({name:'海苔'},many),[]);assert.equal(find({name:'海苔'},many.slice(0,3)).length,3);
});
test('玩家資料缺欄位也不會壞',()=>{assert.deepEqual(find({name:'MOO'},[null,{playerId:'x',name:'MOO'},{playerId:'y'}]),['x:same']);assert.equal(nameKey(undefined),'');});
test('要補記的只有還沒記過的',()=>{
 assert.deepEqual(playerAddition(rows[0],{name:'陳桑',names:['陳先生'],ids:[]}),{names:[],ids:[],certification:''});
 assert.deepEqual(playerAddition(rows[2],{name:'鴨餅',names:['鴨餅'],ids:['20418','777'],certification:'金'}),{names:['鴨餅'],ids:['777'],certification:'金'});
 assert.equal(playerAddition({...rows[2],certification:'銀'},{name:'x',certification:'金'}).certification,'');
});
test('理由寫得出是哪個名字對到',()=>{
 const say=typed=>likePlayers(rows,typed).map(sameReason);
 assert.deepEqual(say({name:'陳桑'}),['也叫「陳桑」']);assert.deepEqual(say({name:'Mooo'}),['名字很像']);assert.ok(say({name:'鴨餅'}).every(x=>x==='都有「鴨」'));assert.deepEqual(say({name:'小雨'}),['名字念起來一樣']);assert.deepEqual(say({name:'綠豆湯',ids:['20418']}),['平台 ID 一樣']);
});

const line=name=>fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8').split('\n').reduce((out,row)=>{if(out.on||row.startsWith(name)){out.on=true;out.text+=row+'\n';if(row==='}')out.on=false;}return out;},{on:false,text:''}).text;
function harness({found=[],pick='new',isSuper=false,plus=null,ready=true}={}){
 const calls=[],ctx=vm.createContext({state:{players:rows},list,Number,String,Promise,setTimeout:(done,ms,v)=>setTimeout(done,ready?ms:5,v),isSuperAdmin:()=>isSuper,selectedPlayer:null,subtab:'',syncPageLocation:()=>{},render:()=>{},toast:t=>calls.push(['toast',t]),dispatch:async(type,data)=>calls.push([type,JSON.parse(JSON.stringify(data))]),
  playerSame:()=>ready?Promise.resolve({find:()=>found,ask:async o=>{calls.push(['ask',o.dropped]);return pick==='new'?o.add():o.use(rows[2],plus);}}):new Promise(()=>{})});
 vm.runInContext(line('async function savePlayer('),ctx);return {calls,save:(p,d,form={})=>ctx.savePlayer(p,d,form),ctx};
}
test('沒有很像的直接新增；編輯原本的玩家不問；下載不到也照樣新增',async()=>{
 for(const [u,p] of [[harness(),{}],[harness({found:[{}]}),{playerId:'a'}],[harness({found:[{}],ready:false}),{}]]){await u.save(p,{name:'新的'});assert.deepEqual(u.calls,[['player',{name:'新的'}]]);}
});
test('說「都不是」就照原本填的新增',async()=>{const u=harness({found:[{}]});await u.save({},{name:'鴨餅',balance:'3',note:'x',password:''});assert.deepEqual(u.calls,[['ask','初始存歌、備註'],['player',{name:'鴨餅',balance:'3',note:'x',password:''}]]);});
test('選原本那位：只補名字和 ID，不會多一位；沒東西要補就不存',async()=>{
 const u=harness({found:[{}],pick:'use',plus:{names:['鴨餅'],ids:['777'],certification:''}});await u.save({},{name:'鴨餅'});
 assert.deepEqual(u.calls[1],['player',{playerId:'c',name:'大鴨買二送一',ids:'20418,777',names:'鴨餅',certification:''}]);assert.equal(u.ctx.selectedPlayer,'c');
 const v=harness({found:[{}],pick:'use',plus:{names:[],ids:[],certification:''}});await v.save({},{name:'x'});assert.deepEqual(v.calls.map(x=>x[0]),['ask','toast']);
});
test('走後台同一套規則存：主播補名字，生日、備註、密碼、封存、測試都不會掉，存歌也不動',()=>{
 const s=empty();s.players.push({playerId:'c',name:'大鴨買二送一',names:['大鴨買二送一'],ids:['20418'],note:'老客人',password:'pw',certification:'銀',test:false,birthday:'05-05',welcomeAt:'x'});
 const action=prepareManagerAction({role:'streamer_admin'},{type:'player',data:{playerId:'c',name:'大鴨買二送一',ids:'20418,777',names:'鴨餅',certification:'銀'}},s),next=mutate(s,action,{role:'admin'});
 assert.equal(next.players.length,1);const {created_at,effective_at,updated_at,...saved}=next.players[0];assert.deepEqual(saved,{playerId:'c',name:'大鴨買二送一',names:['大鴨買二送一','鴨餅'],ids:['20418','777'],note:'老客人',password:'pw',certification:'銀',test:false,birthday:'05-05',welcomeAt:'x'});assert.deepEqual(next.ledger,[]);
});
test('這一頁的樣式名字只有自己在用：撞到私訊或別的視窗，按鈕會跑掉',()=>{
 const src=new URL('../src/',import.meta.url),own=fs.readFileSync(new URL('player-same.js',src),'utf8'),names=new Set([...own.matchAll(/\bpsame(?:-[a-z]+)?\b/g)].map(m=>m[0]));
 const used=[...own.matchAll(/class(?:Name)?="([^"+]+)"/g)].flatMap(m=>m[1].split(' '));assert.ok(names.size>5);assert.ok(used.every(x=>names.has(x)),used.join(' '));
 for(const file of fs.readdirSync(src))if(/\.(css|js)$/.test(file)&&file!=='player-same.js')assert.doesNotMatch(fs.readFileSync(new URL(file,src),'utf8'),/\bpsame\b/,file);
});
