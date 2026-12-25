import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import {appDeps,appContext,takeApp} from './support/app-deps.js';
const prefixes=['function favoritesIdentity(','function favoriteButton(','function syncFavoriteButtons(','function loadVisibleFavoriteFlags(','function favoritesPanelHtml(','function loadFavorites(','async function setSongFavorite(','function songRows(','function loveSongHtml(','const oftenSongs=','function lovedTabHtml(','function listeningPanelHtml(','function listeningRowsHtml(','function listeningKey(','function listeningScope(','function elsewhereHtml(','const elsewhereKey=','const medalCountKey=','function playerCenterHtml(','function playerTabs('];
const functions="let favoritePicking=false,loveTab='fav',mineTab='often';const elsewhere={key:'',data:null};const listeningView={cache:new Map(),page:0};\n"+takeApp(...prefixes);
function ui(){
 const calls=[],view={page:0,rows:[{songId:'S1',title:'Not previously requested',artist:'Singer',tags:[]}],total:1,loading:false,error:null,flags:{S1:true},pendingSongIds:[]};
 const state={settings:{},players:[{playerId:'P1',name:'Owner',ids:[],names:[]},{playerId:'P2',name:'Other',ids:[],names:[]}],songs:[{songId:'S1',plays:7}],queue:[],crowns:[],cards:[],wishes:[],ledger:[]};
 const nodes=Array.from({length:70},(_,i)=>({dataset:{id:'S'+i},setAttribute(key,value){this[key]=value;}}));
 const context=appContext({inNativeSpace:()=>false,state,session:{accountId:'A1',playerId:'P1'},selectedFavorites:new Set(),selectedFavoriteRows:new Map(),favoriteSelectionIdentity:'',route:'center',subtab:'favorites',demo:false,
  songFavorites:{state:()=>view,loadFlags:async ids=>calls.push({flags:ids}),load:async options=>calls.push({load:options}),setFavorite:async(songId,favorite)=>{calls.push({songId,favorite});return {songId,favorite,changed:true};}},
  document:{querySelectorAll:()=>nodes},h:x=>String(x??''),blank:x=>'<p>'+x+'</p>',centerWaitingHtml:()=>'',crossRoomsOpen:()=>true,say:()=>'',clock:()=>'',hostName:()=>'怕怕',creditText:String,balance:()=>5,storedBalanceHtml:()=>'5 首',venuePolicySettings:()=>({}),venueName:x=>x,isSuperAdmin:()=>false,playerArchiveView:{pending:new Set()},streamerSlug:'papa',admin:null,plays:s=>s.plays||0,crownFor:()=>null,song:id=>state.songs.find(s=>s.songId===id),
  button:(label,action,id='',cls='',extra='')=>'<button data-act="'+action+'" data-id="'+id+'" '+extra+'>'+label+'</button>',toast:x=>calls.push({toast:x}),loginDialog:async()=>calls.push({login:true})});
 vm.runInContext(functions,context);return {calls,view,context,nodes,run:code=>vm.runInContext(code,context)};
}

test('favorites are private to the signed-in owner and distinct from listened history',()=>{
 const h=ui();const own=h.run('playerTabs("P1")');assert.match(own,/♥ 最愛/);assert.match(own,/Not previously requested/);assert.match(own,/最常聽/);assert.match(own,/data-kind="saved"/);assert.match(own,/data-kind="live"/);
 assert.doesNotMatch(h.run('playerTabs("P2")'),/♥ 最愛|Not previously requested/);assert.doesNotMatch(h.run('playerTabs("P1",true)'),/♥ 最愛|Not previously requested/);
 h.run("loveTab='often'");const often=h.run('playerTabs("P1")');assert.doesNotMatch(often,/Not previously requested/,'最常聽和最愛是兩份');assert.match(often,/listening-panel/);
});

test('visible favorite flags use one bounded batch and are never loaded for manager or guest views',async()=>{
 const h=ui();h.run('loadVisibleFavoriteFlags()');assert.equal(h.calls.length,1);assert.equal(h.calls[0].flags.length,50);assert.equal(new Set(h.calls[0].flags).size,50);
 h.context.route='admin';h.run('loadVisibleFavoriteFlags()');assert.equal(h.calls.length,1);assert.equal(h.run('favoriteButton("S1")'),'');h.context.route='book';h.context.session=null;h.run('loadVisibleFavoriteFlags()');assert.equal(h.calls.length,1);
});

test('explicit favorite actions preserve desired state and refresh only the open bounded favorites page',async()=>{
 const h=ui();await h.run('setSongFavorite("S1",false)');assert.deepEqual(h.calls[0],{songId:'S1',favorite:false});assert.equal(h.calls.filter(x=>x.load).length,1);
 h.context.route='book';await h.run('setSongFavorite("S2",true)');assert.equal(h.calls.filter(x=>x.load).length,1);
 h.context.session=null;await h.run('setSongFavorite("S3",true)');assert.equal(h.calls.filter(x=>x.songId).length,2);assert.equal(h.calls.at(-1).login,true);
});

test('loading/errors do not show stale rows or initiate reads; retry remains explicit',()=>{
 const h=ui();h.view.loading=true;assert.doesNotMatch(h.run('favoritesPanelHtml()'),/Not previously requested/);h.view.loading=false;h.view.error='Offline';const html=h.run('favoritesPanelHtml()');assert.match(html,/Offline/);assert.match(html,/favoritesRetry/);assert.doesNotMatch(html,/Not previously requested/);assert.equal(h.calls.length,0);
});

test('最愛平常只看歌，按「選多首」才出現勾選與批次按鈕',()=>{
 const h=ui();assert.doesNotMatch(h.run('favoritesPanelHtml()'),/data-favorite-select|favoritesRemove/);h.run('favoritePicking=true');const html=h.run('favoritesPanelHtml()');assert.match(html,/data-favorite-select="S1"/);assert.match(html,/favoritesRequest/);assert.match(html,/favoritesRemove/);
});

test('favorite buttons show acknowledged state and disable only the pending song',()=>{
 const h=ui();h.view.pendingSongIds=['S1'];assert.match(h.run('favoriteButton("S1")'),/aria-label="取消收藏"/);assert.match(h.run('favoriteButton("S1")'),/>♥<\/button>/);assert.match(h.run('favoriteButton("S1")'),/disabled/);h.run('syncFavoriteButtons()');assert.equal(h.nodes[1].disabled,true);assert.equal(h.nodes[2].disabled,false);assert.equal(h.nodes[1].dataset.favorite,'false');
});
