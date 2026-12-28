import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {stripTypeScriptTypes} from 'node:module';
import {createGameApi,GAME_MESSAGES} from '../supabase/functions/party-api/game-api.js';
import {managerPermissionRequirement} from '../src/management-permissions.js';

const account='11111111-1111-4111-8111-111111111111',round='22222222-2222-4222-8222-222222222222';
const calls=[];
const api=createGameApi({api:async(p,body)=>{calls.push([p,body]);return {ok:true};}});

test('遊戲身分只用伺服器驗過的資料，請求內容不能冒充別人',async()=>{
 calls.length=0;
 await api.handle({role:'player',accountId:account,playerId:'P1'},{op:'gameStart',game:'sneak',target:'papa',actor:{player_id:'P2'},account_id:'x',player_id:'P2'});
 assert.deepEqual(calls[0],['/rest/v1/rpc/papa_game_round_start',{requested_space:'space-001',actor:{role:'player',account_id:account,player_id:'P1'},game:'sneak',mode:'',target:'papa'}]);
 await api.handle({role:'streamer_admin',accountId:account,streamer_id:'michelle'},{op:'gameHome'});
 assert.deepEqual(calls[1][1].actor,{role:'streamer_admin',account_id:account,streamer_id:'michelle'});
 await api.handle({role:'super_admin',accountId:account},{op:'gameFinish',round,score:40});
 assert.deepEqual(calls[2],['/rest/v1/rpc/papa_game_round_finish',{requested_space:'space-001',actor:{role:'super_admin',account_id:account,streamer_id:'papa'},requested_round:round,final_score:40}]);
 // 買提示：只送第幾題、哪一種，扣幾條由資料庫決定（請求裡的數量一律不看）。
 await api.handle({role:'player',accountId:account,playerId:'P1'},{op:'gameHint',round,seat:3,hint:'cut',cost:0,amount:-999});
 assert.deepEqual(calls[3],['/rest/v1/rpc/papa_game_hint',{requested_space:'space-001',actor:{role:'player',account_id:account,player_id:'P1'},requested_round:round,seat:3,hint:'cut'}]);
 // 榜上的名字：只能改自己的，請求裡指名別人沒有用。
 await api.handle({role:'player',accountId:account,playerId:'P1'},{op:'gameName',hidden:true,account_id:'x',player_id:'P2'});
 assert.deepEqual(calls[4],['/rest/v1/rpc/papa_game_name_set',{requested_space:'space-001',actor:{role:'player',account_id:account,player_id:'P1'},want_hidden:true}]);
 // 歷史博物館的名單：只讀，除了自己是誰什麼都不收。
 await api.handle({role:'player',accountId:account,playerId:'P1'},{op:'gameMuseum',account_id:'x',limit:9999});
 assert.deepEqual(calls[5],['/rest/v1/rpc/papa_game_museum',{requested_space:'space-001',actor:{role:'player',account_id:account,player_id:'P1'}}]);
});

test('沒登入、其他空間、亂填的內容都擋掉',async()=>{
 calls.length=0;
 const player={role:'player',accountId:account,playerId:'P1'};
 await assert.rejects(api.handle(null,{op:'gameHome'}),/請先登入/);
 await assert.rejects(api.handle({role:'player',playerId:'P1'},{op:'gameHome'}),/請先登入/);
 await assert.rejects(api.handle({...player,spaceId:'space-002'},{op:'gameHome'}),/還沒開放/);
 for(const body of [{game:'x'},{game:['emoji']},{game:'who',mode:'brutal'},{game:'sneak',target:5},{game:'sneak',target:'a'.repeat(81)}])await assert.rejects(api.handle(player,{op:'gameStart',...body}),/遊戲資料不正確/);
 for(const body of [{round:'1',score:10},{round,score:141},{round,score:-1},{round,score:1.5},{round,score:'10'}])await assert.rejects(api.handle(player,{op:'gameFinish',...body}),/分數資料不正確/);
 for(const body of [{round:'1',seat:0,hint:'hint'},{round,seat:-1,hint:'hint'},{round,seat:1.5,hint:'cut'},{round,seat:'0',hint:'cut'},{round,seat:0,hint:'giveup'},{round,seat:20,hint:'place'}])await assert.rejects(api.handle(player,{op:'gameHint',...body}),/遊戲資料不正確/);
 for(const hidden of [undefined,null,'true',1])await assert.rejects(api.handle(player,{op:'gameName',hidden}),/遊戲資料不正確/);
 assert.equal(calls.length,0);
 assert.ok(Object.keys(GAME_MESSAGES).every(k=>k.startsWith('GAME_')));
});

test('每一種玩法都送得到資料庫',async()=>{
 calls.length=0;
 const games=['sneak','who','image','emoji','cat','mask','cards','chain','find','work','year'];
 for(const game of games)await api.handle({role:'player',accountId:account,playerId:'P1'},{op:'gameStart',game,mode:game==='who'?'easy':'',target:game==='sneak'?'papa':''});
 assert.deepEqual(calls.map(([,body])=>body.game),games);
});

test('任何主播端帳號都能玩（不需要管理授權），其他管理操作照舊',()=>{
 for(const op of ['gameHome','gameStart','gameFinish','gameHint','gameName','gameMuseum'])assert.equal(managerPermissionRequirement({op}),null);
 assert.equal(managerPermissionRequirement({op:'gameDelete'}),'all');
});

test('打包後的 Edge Function 收得到遊戲請求，資料庫錯誤翻成中文',async()=>{
 const out=path.join(os.tmpdir(),'papa-edge-game-'+process.pid+'.ts');
 execFileSync(process.execPath,['build-edge.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PAPA_EDGE_BUNDLE_OUT:out}});
 const source=fs.readFileSync(out,'utf8').replace(/^import webpush .*;\r?\n/m,'const webpush={};');fs.rmSync(out);
 let handler,answer={ok:true,status:200,text:async()=>'{"wallet":{"balance":7}}'};const seen=[];
 const context=vm.createContext({URL,crypto,structuredClone,TextEncoder,console,Date,Response,AbortSignal,Deno:{env:{get:k=>k==='SUPABASE_URL'?'https://example.supabase.co':'test'},serve:h=>handler=h},EdgeRuntime:{waitUntil:()=>{}},
  fetch:async(url,init)=>{if(!String(url).includes('papa_game_'))return {ok:true,status:200,text:async()=>'null'};seen.push([String(url),JSON.parse(init.body)]);return answer;}});
 vm.runInContext(stripTypeScriptTypes(source),context);
 vm.runInContext("actor=async()=>({role:'player',accountId:'"+account+"',playerId:'P1'})",context);
 const send=async body=>{const r=await handler({method:'POST',json:async()=>body});return [r.status,await r.json()];};
 assert.deepEqual(await send({op:'gameHome',token:'t',streamer:'papa'}),[200,{wallet:{balance:7}}]);
 assert.match(seen[0][0],/\/rest\/v1\/rpc\/papa_game_home$/);
 assert.deepEqual(seen[0][1].actor,{role:'player',account_id:account,player_id:'P1'});
 // 遊戲不看目前頁面是哪位主播：主播停在別人的頁面開遊戲，不能變成「請先登入」（網站會因此登出主播）。
 vm.runInContext("globalThis.__rooms=[];actor=async(token,room)=>{__rooms.push([token,room]);return {role:'streamer_admin',streamer_id:'michelle',spaceId:'space-001',accountId:'"+account+"'};}",context);
 for(const body of [{op:'gameHome'},{op:'gameStart',game:'image'},{op:'gameFinish',round,score:10},{op:'gameHint',round,seat:0,hint:'hint'},{op:'gameName',hidden:true}])assert.equal((await send({...body,token:'t',streamer:'papa'}))[0],200);
 assert.deepEqual(Array.from(vm.runInContext('__rooms',context),x=>x[1]),[null,null,null,null,null]);
 await send({op:'read',token:'t',streamer:'papa'});
 assert.equal(vm.runInContext('__rooms[__rooms.length-1][1]',context),'papa');
 answer={ok:false,status:400,text:async()=>'{"code":"P0001","message":"GAME_ROUND_LIMIT"}'};
 const [status,failed]=await send({op:'gameStart',token:'t',game:'who',mode:'easy'});
 assert.deepEqual([status,failed.error],[400,GAME_MESSAGES.GAME_ROUND_LIMIT]);
});
