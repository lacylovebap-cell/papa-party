import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import {appDeps,appContext,takeApp} from './support/app-deps.js';
const source=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
function ui(subtab){
 const state={settings:{},players:[{playerId:'P1',name:'不不',ids:[],names:[]}],songs:[{songId:'S1',title:'小幸運',artist:'田馥甄'}],queue:[{id:'Q1',playerId:'P1',songId:'S1',title:'小幸運',status:'completed',at:'2026-10-28T12:00:00Z'}],crowns:[],cards:[],wishes:[],
  ledger:[{id:'L1',playerId:'P1',amount:3,note:'一般 3 首',at:'2026-10-27T12:00:00Z'},{id:'L2',playerId:'P1',amount:-1,note:'提歌',queueId:'Q1',at:'2026-10-28T12:00:00Z'},{id:'L3',playerId:'P1',amount:2,note:'誤登',voided_at:'2026-10-29T00:00:00Z',at:'2026-10-29T00:00:00Z'}]};
 const context=appContext({state,subtab,ledgerFilter:'all',historyView:'all',statusName:{completed:'🎤 已完成',cancelled:'已取消'},pages:{},session:{playerId:'P1'},demo:true,draft:null,noticeLanding:null,ledgerQuery:'',inNativeSpace:()=>false,
  h:x=>String(x??''),blank:x=>'<p>'+(x||'空')+'</p>',say:()=>'',time:x=>x,timeValue:x=>Date.parse(x),button:(label,action,id='',cls='',extra='')=>'<button data-act="'+action+'" data-id="'+id+'" class="'+cls+'" '+extra+'>'+label+'</button>',
  venuePolicySettings:()=>({current_space:'shengma',radio_enabled:false}),venuePolicyLedgerPool:()=>'shengma',balance:()=>4,storedBalanceHtml:()=>'4 首',playerName:()=>'不不',
  paginate:rows=>({rows,nav:'<div class="pagination"></div>'}),sortControl:()=>'',queueRows:rows=>rows.map(q=>'<article data-queue-id="'+q.id+'"></article>').join('')+'<div class="pagination"></div>',centerWaitingHtml:()=>'',queueRowHtml:(q,manager)=>'<article data-queue-id="'+q.id+'" class="manager-row">'+q.title+'<details class="queue-more"></details></article>',
  song:id=>state.songs.find(x=>x.songId===id),creditText:String,crownFor:()=>null,clock:()=>'2026-10-30T00:00:00Z',favoriteButton:()=>'',streakOf:()=>null,venueName:x=>x,isSuperAdmin:()=>false,venueSwitch:()=>'',playerArchiveView:{pending:new Set()},favoritesPanelHtml:()=>'',crownsHtml:()=>'冠歌內容',orderedCards:x=>x,photoHtml:()=>'',wishRows:()=>'許願內容'});
 vm.runInContext(takeApp('function playerTabs(','const medalCountKey=','function playerCenterHtml(','function queueRowOnly(','const shortTime=','function playerTimeline(','const RECORD_VIEWS=','const recordView=','function playerRecordsHtml(','function managerHistoryRow(','function playerHistoryHtml(','function ledgerRows(','const ledgerActions=','function ledgerItemHtml(','function playerLedgerItemHtml(','function ledgerSongName(','function loveSongHtml(','const oftenSongs='),context);
 return code=>vm.runInContext(code,context);
}
test('玩家中心四個分頁：總覽、愛聽、紀錄、收藏；勳章、冠歌、卡片、許願都在收藏裡',()=>{
 const html=ui('overview')('playerTabs("P1")'),nav=html.match(/<nav[\s\S]*<\/nav>/)[0];
 assert.deepEqual([...nav.matchAll(/data-act="subtab" data-id="(\w+)"/g)].map(m=>m[1]),['overview','favorites','queue','collection']);assert.match(nav,/data-id="overview" class="active" aria-current="page"/);
 assert.match(html,/pc-hero[\s\S]*不不[\s\S]*存歌/);assert.match(html,/愛聽的歌/);assert.match(html,/我的資料/);
 const shelf=ui('collection')('playerTabs("P1")');for(const k of ['achievements','crowns','cards','wishes'])assert.match(shelf,new RegExp('data-act="subtab" data-id="'+k+'"'));
 const crowns=ui('crowns')('playerTabs("P1")');assert.match(crowns,/data-id="collection" class="active"/);assert.match(crowns,/‹ 收藏/);assert.match(crowns,/冠歌內容/);assert.match(ui('wishes')('playerTabs("P1")'),/還沒有許願/);
});
test('主播看玩家：原本的分頁都在，多一頁「愛聽的歌」',()=>{
 const html=ui('overview')('playerTabs("P1",true)');assert.doesNotMatch(html,/pc-hero|pc-tabs/);assert.deepEqual([...html.match(/player-center-tabs">([\s\S]*?)<\/div>/)[1].matchAll(/data-id="(\w+)"/g)].map(m=>m[1]),['overview','loves','queue','achievements','crowns','cards','wishes','ledger']);
 assert.match(ui('loves')('playerTabs("P1",true)'),/id="loves-panel" data-player="P1"/);
});
test('紀錄：一排分類，點歌和存歌在同一條時間軸，歌可以直接再提一次',()=>{
 const run=ui('queue');run("historyView='all'");const all=run('playerTabs("P1")');
 assert.deepEqual([...all.matchAll(/data-act="recordView" data-id="(\w+)"/g)].map(m=>m[1]),['all','songs','ledger','in','out']);
 const timeline=all.slice(all.indexOf('player-history-all'));assert.deepEqual([...timeline.matchAll(/data-(queue|ledger)-id="(\w+)"/g)].map(m=>m[2]),['L3','Q1','L1']);
 assert.match(timeline,/data-queue-id="Q1"[^]*?小幸運<\/b>[^]*?· 現點<\/small>[^]*?player-record-amount negative">扣 1 首<\/span>[^]*?data-act="request" data-id="S1"[^]*?data-kind="saved"[^]*?data-kind="live"/);assert.doesNotMatch(timeline,/怕怕|已完成/);
 run("historyView='songs'");const songs=run('playerTabs("P1")');assert.match(songs,/data-queue-id="Q1"/);assert.doesNotMatch(songs,/data-ledger-id/);
 run("historyView='ledger'");const l=run('playerTabs("P1")');assert.equal((l.match(/data-ledger-id=/g)||[]).length,3);assert.doesNotMatch(l,/data-queue-id/);assert.doesNotMatch(l,/💾 存歌/);assert.match(l,/提歌 <small>· 🎵 小幸運<\/small>/);assert.match(l,/僅保留紀錄/);
 run("ledgerFilter='in'");assert.match(run('playerTabs("P1")'),/data-act="recordView" data-id="in" class="active"/);run("ledgerFilter='all'");
 assert.deepEqual([...run('ledgerRows("P1",false,"in")').matchAll(/data-ledger-id="(\w+)"/g)].map(m=>m[1]),['L3','L1']);
 assert.deepEqual([...run('ledgerRows("P1",false,"out")').matchAll(/data-ledger-id="(\w+)"/g)].map(m=>m[1]),['L2']);
 assert.doesNotMatch(run('ledgerRows("P1",true)'),/🎵/);
 // 11.01: the streamer's view of a player uses the same merged timeline, with manager rows.
 const managed=ui('queue');managed("historyView='all'");const m=managed('playerTabs("P1",true)');
 assert.match(m,/player-history/);assert.match(m,/目前剩餘存歌<b>4 首<\/b>/);
 const mt=m.slice(m.indexOf('player-history-all'));
 assert.deepEqual([...mt.matchAll(/data-(queue|ledger)-id="(\w+)"/g)].map(x=>x[2]),['L3','Q1','L1'],'same order as the player sees');
 assert.match(mt,/data-queue-id="Q1" class="manager-row"[^]*?queue-more[^]*?player-record-amount negative"[^>]*>-1 首<\/span><\/article>/,'manager row keeps 更多 and shows the song\'s own −1');
 managed("historyView='ledger'");assert.match(managed('playerTabs("P1",true)'),/新增存歌/,'存歌明細 keeps manager tools');
});
test('old player 存歌 links land on 點歌歷史 → 存歌紀錄 and filters restart at page 1',()=>{
 assert.match(source,/function renderCenter\(\)\{const p=me\(\);if\(subtab==='ledger'\)\{subtab='queue';historyView='ledger';ledgerFilter='all';scrollToPlayerLedger=true;/);
 assert.match(source,/case 'ledgerFilter':ledgerFilter=\['in','out'\]\.includes\(id\)\?id:'all';pages\.ledger=1;render\(\);break;/);
 assert.match(source,/case 'myLedger':subtab='ledger';await go\('center'\);/);
});
