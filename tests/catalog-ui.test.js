import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createWebSyncRecovery} from '../src/web-sync-recovery.js';
import {catalogGroupKey,canonicalLanguage,eventDescription} from '../src/catalog-tools.js';
import {drawSong} from '../src/fate.js';

import {appDeps,appContext} from './support/app-deps.js';
const source=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const segment=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end));
test('抽一首：跟首頁骰子同一套標籤規則，只抽這位主播現在能唱的；抽到先交出去看，不會自己排進清單',()=>{
 const base={artist:'甲',streamer_id:'papa',active:true},songs=[{songId:'sweet',title:'甜一',tags:['甜歌'],...base},{songId:'sweet2',title:'甜二',tags:['甜歌'],...base},{songId:'sad',title:'傷感',tags:['傷感'],...base},{songId:'hide',title:'藏起來',tags:['甜歌'],...base,hidden:true},{songId:'off',title:'停用',tags:['甜歌'],...base,active:false},{songId:'other',title:'其他主播',tags:['甜歌'],...base,streamer_id:'b'}];
 const recorded=[],context=appContext({drawSong,drawnStreamerSong:null,__drawRecord:id=>recorded.push(id),state:{currentStreamer:{id:'papa'},songs,queue:[]}});
 vm.runInContext(segment('function drawForStreamer({','document.addEventListener(\'toggle\''),context);const draw=options=>vm.runInContext('drawForStreamer('+JSON.stringify(options||{})+')',context);
 for(let n=0;n<40;n++){const got=draw({tags:['tag:甜歌']});assert.ok(['sweet','sweet2'].includes(got.songId));assert.equal(got.names.length,14);assert.ok(got.names.every(name=>['甜一','甜二','傷感'].includes(name)),'滾動時閃過的也只有能唱的歌');}
 assert.equal(recorded.length,40,'每次骰都要記，三天內少抽到');
 for(let n=0;n<20;n++)assert.equal(draw({tags:['tag:甜歌'],skip:['sweet']}).songId,'sweet2','已經排在下面的不再抽到');
 assert.equal(draw({tags:['tag:甜歌'],skip:['sweet','sweet2']}),null);assert.equal(draw({tags:['tag:沒有這個']}),null);
});
function contextWithCatalog(values){
 for(const view of [values.catalogView,values.sharedBrowse].filter(Boolean)){view.membership??='missing';view.membershipViews??=new Map();view.sort??='default';view.versionLabel??='';view.versionKind??='';view.filterOptions??={};view.selectedRows??=new Map();}
 if(values.catalogView)values.catalogView.selectedVariants??=new Map();
 if(values.sharedBrowse){values.sharedBrowse.language??='';values.sharedBrowse.performerType??='';values.sharedBrowse.searchMode??='metadata';}
 const context=appContext({session:null,listSorts:{songs:'default',book:'default',home:'default',catalog:'default',shared:'default'},songCatalogStatusFilter:'all',songVisibilityFilter:'visible',state:{currentStreamer:{id:'papa'},streamers:[]},playerName:()=>'玩家',song:()=>null,admin:true,isSuperAdmin:()=>true,invalidateCatalogTabs:()=>{},...values,catalogGroupKey,canonicalLanguage,eventDescription});
 vm.runInContext(['function sortControl(','function membershipTabs(','function versionOptions(','function setVersionFilter('].map(prefix=>source.split(/\r?\n/).find(line=>line.startsWith(prefix))).join('\n'),context);
 vm.runInContext(segment('function catalogPager(','function selectCatalogRows('),context);
 return context;
}
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

test('group selection follows actual returned row count and preserves one selection state',async()=>{
 const calls=[],rows=Array.from({length:230},(_,i)=>({id:'c'+i,groupId:'g',sourceHash:'h'+i}));
 const catalogView={selected:new Set(),selectedRows:new Map(),selectedSources:new Map(),selectedVariants:new Map()};
 const context=contextWithCatalog({catalogView,api:async b=>{calls.push(b);return {items:rows.slice(b.offset,b.offset+100),hasMore:b.offset+100<rows.length};}});
 vm.runInContext(segment('function selectCatalogRows(','async function confirmSameCatalog('),context);
 context.group={id:'g',total:230,rows:rows.slice(0,100)};
 await vm.runInContext('fetchCatalogGroupRows(group).then(selectCatalogRows)',context);
 assert.deepEqual(calls.map(r=>r.offset),[100,200]);assert.equal(catalogView.selected.size,230);
 assert.equal(catalogView.selectedSources.get('c229'),'h229');assert.equal(catalogView.selectedRows.get('c229').groupId,'g');
});

test('ordinary streamer can inspect version relations without master-write controls',()=>{
 const catalogView={section:'approved',page:0,selected:new Set(),items:[{title:'共同歌',variants:[{id:'v',variantId:'v',artist:'歌手',versionLabel:'Live',streamerCount:3,hasSharedLyrics:true}]}]};
 const context=contextWithCatalog({catalogView,state:{streamers:[]},isSuperAdmin:()=>false,h:escape,button:(label,act)=>'<button data-act="'+act+'">'+label+'</button>',blank:()=>'',time:x=>x});
 vm.runInContext(segment('function catalogReviewHtml()','async function scanCatalogCandidates()'),context);
 const html=vm.runInContext('catalogReviewHtml()',context);assert.match(html,/3 位主播/);assert.match(html,/data-act="relationAddOne"/);
 for(const act of ['relationEdit','relationSplit','relationUnlink','relationDelete','catalogSharedLyrics'])assert.ok(!html.includes('data-act="'+act+'"'));
 assert.ok(!html.includes('單筆待審'));assert.match(html,/我的問題回報/);
 assert.doesNotMatch(html,/有可採用歌詞/);assert.match(html,/語言篩選/);assert.match(html,/版本篩選/);assert.match(html,/data-act="catalogReport"/);assert.match(html,/data-relation-select/);assert.match(html,/data-act="relationSelectPage"/);
});

test('relation selection survives paging, skips existing songs and reuses the existing batch-add flow',async()=>{
 const catalogView={versionSelected:new Set(),versionRows:new Map()},sharedBrowse={};let invoked=0;
 const context=appContext({catalogView,sharedBrowse,addSharedSongs:async()=>invoked++});
 vm.runInContext(segment('function selectRelationRows(','async function addSharedSongs()'),context);
 vm.runInContext("selectRelationRows([{id:'v1'},{id:'existing',alreadyAdded:true}]);selectRelationRows([{id:'v2'}]);addRelationSongs()",context);
 assert.deepEqual([...catalogView.versionSelected],['v1','v2']);assert.deepEqual([...sharedBrowse.selected],['v1','v2']);assert.equal(invoked,1);
});

test('relation member modal renders canonical streamer names instead of raw identifiers',()=>{
 const context=appContext({state:{streamers:[]},h:escape,isSuperAdmin:()=>false,button:()=>'',blank:()=>''});
 vm.runInContext(segment('function relationRoomRows(','async function relationRoomsPage('),context);
 const html=vm.runInContext("relationRoomRows({items:[{streamerId:'uuid-secret',streamerName:'咪醬',songs:[{title:'Honey',artist:'歌手'}]},{streamerId:'papa',streamerName:'怕怕',songs:[]}]},'v')",context);
 assert.match(html,/咪醬/);assert.match(html,/怕怕/);assert.doesNotMatch(html,/uuid-secret|>papa</);
});

test('different-version group asks for one source instead of combining different singers into one version',()=>{
 const items=[{id:'a',title:'作品',artist:'歌手甲',streamerId:'papa'},{id:'b',title:'作品',artist:'歌手乙',streamerId:'michelle'},{id:'c',title:'別首',artist:'第三人'}];let shown;
 const context=contextWithCatalog({catalogView:{items},state:{streamers:[]},h:escape,modal:(title,body)=>shown={title,body},button:(label,act,id)=>`<button data-act="${act}" data-id="${id}">${label}</button>`});
 vm.runInContext(segment('function chooseDifferentVersion(','function catalogReviewHtml()'),context);
 vm.runInContext("chooseDifferentVersion('a')",context);
 assert.match(shown.body,/歌手甲/);assert.match(shown.body,/歌手乙/);assert.doesNotMatch(shown.body,/第三人/);
 assert.equal((shown.body.match(/data-act="catalogVersionSource"/g)||[]).length,2);
 assert.match(shown.body,/其餘來源保留待審/);
});

test('an older review response cannot replace a newer search or page-size filter',async()=>{
 let finish;const calls=[],catalogView={section:'pending',page:0,pageSize:20,search:'',loaded:false,loading:false,items:[]};
 const context=contextWithCatalog({catalogView,tab:'catalog',demo:false,draft:null,isSuperAdmin:()=>true,render:()=>{},api:b=>{calls.push(b);return new Promise(resolve=>finish=resolve);}});
 vm.runInContext(segment('async function loadCatalogReview()','async function catalogReviewAction('),context);
 let pending=vm.runInContext('loadCatalogReview()',context);catalogView.search='野心家';finish({items:[{title:'old'}],total:1699});await pending;
 assert.equal(catalogView.loaded,false);assert.equal(catalogView.items.length,0);
 pending=vm.runInContext('loadCatalogReview()',context);assert.equal(calls[1].q,'野心家');catalogView.pageSize=50;finish({items:[{title:'old-size'}],total:3});await pending;
 assert.equal(catalogView.loaded,false);assert.equal(catalogView.items.length,0);
 pending=vm.runInContext('loadCatalogReview()',context);assert.equal(calls[2].limit,50);finish({items:[{title:'野心家'}],total:1});await pending;
 assert.equal(catalogView.loaded,true);assert.equal(catalogView.items[0].title,'野心家');assert.equal(catalogView.total,1);
});

test('review groups use safe room labels without lyrics and history uses readable operation metadata',()=>{
 const catalogView={section:'duplicates',page:0,selected:new Set(),items:[],groups:[{id:'group',total:1,rows:[{id:'c1',title:'<另一首>',artist:'歌手',streamerId:'michelle',lyrics:'PRIVATE_BODY'}]}]};
 const context=contextWithCatalog({catalogView,state:{streamers:[{id:'papa',display_name:'怕怕'},{id:'michelle',display_name:'米雪'}]},h:escape,button:()=>'',blank:()=>'',time:x=>'DATE:'+x});
 vm.runInContext(segment('function catalogReviewHtml()','async function scanCatalogCandidates()'),context);
 const html=vm.runInContext('catalogReviewHtml()',context);
 assert.match(html,/catalog-candidate-group/);assert.match(html,/米雪/);assert.match(html,/&lt;另一首&gt;/);assert.doesNotMatch(html,/PRIVATE_BODY/);
 catalogView.section='history';catalogView.items=[{id:1,action:'update_variant',actorId:'president',createdAt:'2026-10-04'}];
 const history=vm.runInContext('catalogReviewHtml()',context);
 assert.match(history,/更新共同主資料/);assert.match(history,/PA Party總裁/);assert.match(history,/DATE:2026-10-04/);
});

test('room lyric search is debounced by caller, bounded, room-scoped and cached without downloading lyrics',async()=>{
 const calls=[],roomSearch={book:null,home:null,unsupported:false,generation:0,timer:null,cache:new Map()},songs=[{songId:'a',title:'夜',artist:'歌手',lyrics:'MUST_NOT_TRAVEL'}];
 const context=contextWithCatalog({JSON,Date,Set,Map,streamerSlug:'papa',roomSearch,filters:{q:'夜',tags:[]},state:{songs},route:'book',demo:false,draft:null,
  isAdmin:()=>false,api:async body=>{calls.push(body);return {songIds:['a'],total:21,hasMore:body.offset===0};},song:id=>songs.find(s=>s.songId===id),renderSongResults:()=>{},button:()=>'',songRows:()=>'',matchesSong:()=>false,$:()=>null});
 vm.runInContext(segment('function roomSearchKey(','function songToolbar('),context);
 await vm.runInContext("loadRoomSongSearch('book','夜',[],0)",context);
 assert.deepEqual(JSON.parse(JSON.stringify(calls[0])),{op:'songSearchRoom',q:'夜',tags:[],tagMatch:'all',sort:'default',limit:20,offset:0});
 assert.deepEqual([...roomSearch.book.songIds],['a']);
 await vm.runInContext("loadRoomSongSearch('book','夜',[],0)",context);
 assert.equal(calls.length,1,'short-term repeat should reuse metadata-only IDs');
 await vm.runInContext("loadRoomSongSearch('book','夜',[],1)",context);
 assert.equal(calls[1].offset,20);
 assert.equal(JSON.stringify(calls).includes('MUST_NOT_TRAVEL'),false);
});

test('shared catalog browse loads only one page and never renders lyric text from search metadata',async()=>{
 const calls=[],holder={innerHTML:''},sharedBrowse={q:'愛',page:0,items:[],total:0,hasMore:false,loading:false,error:'',selected:new Set(),generation:0,reviewIds:null};
 const context=contextWithCatalog({JSON,Set,sharedBrowse,demo:false,draft:null,h:escape,blank:()=>'<i>empty</i>',button:(label)=>`<button>${label}</button>`,$:()=>holder,isSuperAdmin:()=>false,
  api:async body=>{calls.push(body);return {items:[{variantId:'v1',title:'愛你',artist:'歌手',lyrics:'HIDDEN_LYRICS'}],total:31,hasMore:true};}});
 vm.runInContext(segment('function sharedBrowseHtml()','async function chooseCatalogTarget('),context);
 await vm.runInContext('loadSharedBrowse(0)',context);
 assert.deepEqual(JSON.parse(JSON.stringify(calls[0])),{op:'catalogSearch',q:'愛',language:'',performerType:'',searchMode:'metadata',membership:'missing',sort:'default',versionKind:'',versionLabel:'',limit:20,offset:0,management:true});
 assert.match(holder.innerHTML,/愛你/);assert.doesNotMatch(holder.innerHTML,/HIDDEN_LYRICS/);
 await vm.runInContext('loadSharedBrowse(1)',context);
 assert.equal(calls[1].offset,20);
});

test('unchanged reads coalesce and a full refresh is forced at most five minutes apart',async()=>{
 let now=1000000,resolvePending,reads=0;const requests=[],app={innerHTML:''};
 const context=contextWithCatalog({Date:{now:()=>now},demo:false,draft:null,session:null,busy:false,entryPending:false,lastFullRefreshAt:0,state:{revision:7},createWebSyncRecovery,syncReadIdentity:()=> 'room-scope',syncCanRender:()=>true,updateLiveSyncStatus:()=>{},queueMicrotask,navigator:{onLine:true},document:{hidden:false},
  api:async body=>{requests.push(body);reads++;if(reads===2)return new Promise(resolve=>{resolvePending=resolve;});return {state:{revision:7},ready:true};},render:()=>{},isAdmin:()=>false,$:()=>app,button:()=>''});
 vm.runInContext(segment('async function readLatestState(','async function dispatch('),context);
 await vm.runInContext('refresh(true)',context);
 assert.equal(requests[0].revision,-1);
 now+=30000;
 const first=vm.runInContext('refresh()',context),second=vm.runInContext('refresh()',context);
 await Promise.resolve();
 assert.equal(requests.length,2,'overlapping timer and notification reads should share one request');
 resolvePending({ready:true});await Promise.all([first,second]);
 assert.equal(requests[1].revision,7);
 now+=300000;
 await vm.runInContext('refresh()',context);
 assert.equal(requests[2].revision,-1,'periodic full read catches clock-dependent changes');
});

test('home and book search caches are separated by result limit and song revision',async()=>{
 const calls=[],roomSearch={book:null,home:null,unsupported:false,generation:0,cache:new Map()},state={revision:1,songs:[]};
 const context=contextWithCatalog({JSON,Date,Set,Map,streamerSlug:'michelle',roomSearch,filters:{q:'愛',tags:[]},state,route:'home',demo:false,draft:null,
  isAdmin:()=>false,api:async body=>{calls.push(body);return {songIds:[],total:0};},song:()=>null,renderSongResults:()=>{},button:()=>'',songRows:()=>'',matchesSong:()=>false,$:selector=>selector==='#home-search'?{value:'愛'}:{innerHTML:''}});
 vm.runInContext(segment('function roomSearchKey(','function songToolbar('),context);
 await vm.runInContext("loadRoomSongSearch('home','愛',[],0)",context);
 context.route='book';await vm.runInContext("loadRoomSongSearch('book','愛',[],0)",context);
 assert.deepEqual(calls.map(call=>call.limit),[5,20]);
 state.revision=2;await vm.runInContext("loadRoomSongSearch('book','愛',[],0)",context);
 assert.equal(calls.length,3,'a changed song revision must not reuse stale search IDs');
});

test('president can create lyrics for a metadata-only catalog result',()=>{
 const context=contextWithCatalog({sharedBrowse:{items:[{id:'v',title:'新歌',artist:'歌手'}],selected:new Set(),page:0},h:escape,blank:()=>'',button:(label,action)=>`<button data-act="${action}">${label}</button>`,isSuperAdmin:()=>true});
 vm.runInContext(segment('function sharedBrowseHtml()','function renderSharedBrowse()'),context);
 assert.match(vm.runInContext('sharedBrowseHtml()',context),/data-act="catalogSharedLyrics"/);
 context.isSuperAdmin=()=>false;
 assert.doesNotMatch(vm.runInContext('sharedBrowseHtml()',context),/catalogSharedLyrics/);
});

test('candidate scan is explicit, one bounded batch, and does not overlap or auto-continue',async()=>{
 const calls=[],catalogView={scanCursor:'',scanTotal:0,scanning:false,scanComplete:false};let finish;
 const context=contextWithCatalog({catalogView,tab:'catalog',demo:false,draft:null,isSuperAdmin:()=>true,render:()=>{},toast:()=>{},loadCatalogReview:async()=>{},api:body=>{calls.push(body);return new Promise(resolve=>{finish=resolve;});}});
 vm.runInContext(segment('async function scanCatalogCandidates()','function catalogTemplateHtml()'),context);
 const first=vm.runInContext('scanCatalogCandidates()',context);await vm.runInContext('scanCatalogCandidates()',context);
 assert.equal(calls.length,1);
 assert.deepEqual(JSON.parse(JSON.stringify(calls[0])),{op:'catalogScan',afterSongId:'',limit:100,management:true});
 finish({processed:100,nextCursor:'last-song'});await first;
 assert.equal(catalogView.scanCursor,'last-song');assert.equal(catalogView.scanTotal,100);assert.equal(calls.length,1);
 const next=vm.runInContext('scanCatalogCandidates()',context);assert.equal(calls[1].afterSongId,'last-song');finish({processed:4,nextCursor:null});await next;
 assert.equal(catalogView.scanComplete,true);assert.equal(catalogView.scanTotal,104);
});

test('changing review section while loading cannot display the old section response',async()=>{
 const catalogView={section:'pending',page:0,loading:false,loaded:false,items:[]};let finish;
 const context=contextWithCatalog({catalogView,tab:'catalog',demo:false,draft:null,isSuperAdmin:()=>true,render:()=>{},api:()=>new Promise(resolve=>{finish=resolve;})});
 vm.runInContext(segment('async function loadCatalogReview()','async function catalogReviewAction('),context);
 const loading=vm.runInContext('loadCatalogReview()',context);catalogView.section='approved';
 finish({items:[{id:'old-pending'}],total:1});await loading;
 assert.deepEqual(catalogView.items,[]);assert.equal(catalogView.loaded,false);assert.equal(catalogView.loading,false);
});

test('batch-add feedback uses the confirmed count when existing songs are skipped',async()=>{
 let submit;const messages=[],calls=[];
 const context=contextWithCatalog({sharedBrowse:{selected:new Set(['a','b'])},demo:false,draft:null,isAdmin:()=>true,nativeSelect:()=>'',catalogView:{items:[]},catalogAddDialog:(rows,opts,done)=>{submit=f=>done({tagsById:new Map(),lyricsMode:f.get('lyricsMode')});},applyCatalogAddTags:async()=>{},renderSharedBrowse:()=>{},render:()=>{},$:()=>({open:true}),setTimeout:()=>{},api:async body=>{calls.push(body);return {added:1,songIds:['new']};},refresh:async()=>{},toast:message=>messages.push(message)});
 vm.runInContext(segment('async function runCatalogBatchAdd(','async function editStreamerLyrics('),context);
 await vm.runInContext('addSharedSongs()',context);await submit(new Map([['lyricsMode','shared']]));
 assert.match(messages[0],/已加入 1 首/);assert.equal(calls[0].variantIds.length,2);
});

test('review sends the hashes seen at selection time even after paging or a newer list response',async()=>{
 const calls=[],catalogView={selected:new Set(['a','b']),selectedSources:new Map([['a','selected-a'],['b','selected-b']]),items:[{id:'b',sourceHash:'new-b'}],loaded:true};
 const context=contextWithCatalog({Object,catalogView,demo:false,draft:null,isSuperAdmin:()=>true,toast:()=>{},confirm:()=>true,api:async body=>{calls.push(body);},invalidateCatalogTabs:()=>{catalogView.loaded=false;},loadCatalogReview:async()=>{}});
 vm.runInContext(segment('async function catalogReviewAction(','async function openSharedBrowse('),context);
 await vm.runInContext("catalogReviewAction('approve_new')",context);
 assert.deepEqual(JSON.parse(JSON.stringify(calls[0].expectedSources)),{a:'selected-a',b:'selected-b'});
 assert.equal(catalogView.selected.size,0);assert.equal(catalogView.selectedSources.size,0);
 catalogView.selected.add('missing');
 await assert.rejects(vm.runInContext("catalogReviewAction('unlink')",context),/重新選取/);
 assert.equal(calls.length,1,'missing source hash cannot cause an unchecked review');
});

test('queue lyrics are fetched on demand once per distinct song and stale modal results are discarded',async()=>{
 const song={songId:'a',title:'歌名',artist:'歌手'},calls=[];let finish,holder={innerHTML:''};
 const context=contextWithCatalog({Map,demo:false,draft:null,h:escape,state:{queue:[{id:'q',items:[song,song]}]},song:()=>song,toast:()=>{},modal:()=>{},$:()=>holder,
  api:body=>{calls.push(body);return new Promise(resolve=>{finish=resolve;});}});
 vm.runInContext(segment('async function queueLyrics(','function editQueue('),context);
 const request=vm.runInContext("queueLyrics('q')",context);assert.equal(calls.length,1);assert.equal(calls[0].op,'catalogLyrics');
 const old=holder;holder={innerHTML:'new dialog'};finish({body:'<script>private lyrics</script>',privateNote:'solo'});await request;
 assert.equal(holder.innerHTML,'new dialog');assert.equal(old.innerHTML,'');
 const next=vm.runInContext("queueLyrics('q')",context);finish({body:'<script>private lyrics</script>',privateNote:'solo'});await next;
 assert.match(holder.innerHTML,/&lt;script&gt;/);assert.doesNotMatch(holder.innerHTML,/<script>/);assert.match(holder.innerHTML,/solo/);
});


test('manager song search uses server IDs after lyric bodies are omitted from ordinary reads',async()=>{
 const calls=[],roomSearch={songs:null,generation:0,cache:new Map()},songs=[{songId:'metadata-only',title:'Different title',artist:'歌手'}];
 const context=contextWithCatalog({JSON,Date,Set,Map,streamerSlug:'michelle',roomSearch,filters:{q:'共同歌詞內容',tags:[]},state:{revision:5,songs},route:'admin',tab:'songs',demo:false,draft:null,
  isAdmin:()=>true,api:async body=>{calls.push(body);return {songIds:['metadata-only'],total:1,hasMore:false};},song:id=>songs.find(s=>s.songId===id),renderSongResults:()=>{},button:()=>'',songRows:()=>'',matchesSong:()=>false,$:()=>null});
 vm.runInContext(segment('function roomSearchKey(','function songToolbar('),context);
 await vm.runInContext("loadRoomSongSearch('songs','共同歌詞內容',[],0)",context);
 const result=vm.runInContext('bookSearchResult()',context);
 assert.equal(calls[0].op,'songSearchRoom');assert.equal(calls[0].limit,20);
 assert.deepEqual(result.rows.map(row=>row.songId),['metadata-only']);assert.equal(result.loading,false);
});

test('outdated manager search response cannot replace a later query or a different admin page',async()=>{
 const roomSearch={songs:null,generation:0,cache:new Map()};let resolve;
 const context=contextWithCatalog({JSON,Date,Set,Map,streamerSlug:'papa',roomSearch,filters:{q:'old',tags:[]},state:{revision:1,songs:[]},route:'admin',tab:'songs',demo:false,draft:null,
  isAdmin:()=>true,api:()=>new Promise(done=>{resolve=done;}),song:()=>null,renderSongResults:()=>{throw Error('stale render');},button:()=>'',songRows:()=>'',matchesSong:()=>false,$:()=>null});
 vm.runInContext(segment('function roomSearchKey(','function songToolbar('),context);
 const first=vm.runInContext("loadRoomSongSearch('songs','old',[],0)",context);context.filters.q='new';resolve({songIds:['stale']});await first;
 assert.equal(roomSearch.songs,null);
 const second=vm.runInContext("loadRoomSongSearch('songs','new',[],0)",context);context.tab='players';resolve({songIds:['stale']});await second;
 assert.equal(roomSearch.songs,null);
});

test('catalog templates drive both single and bulk choices while preserving an existing inactive value',async()=>{
 const calls=[],catalogView={templates:null};
 const context=contextWithCatalog({Set,catalogView,demo:false,draft:null,api:async body=>{calls.push(body);return {languages:[{name:'日語',active:true},{name:'歷史語言',active:false}],performerTypes:[{name:'樂團',active:true}]};}});
 vm.runInContext(segment('async function catalogTemplateChoices(','async function editSong('),context);
 assert.deepEqual([...await vm.runInContext("catalogTemplateChoices('languages','歷史語言',['fallback'])",context)],['日語','歷史語言']);
 assert.deepEqual([...await vm.runInContext("catalogTemplateChoices('performerTypes','',['fallback'])",context)],['樂團']);
 assert.equal(calls.length,1,'small templates are reused across both dropdowns');
 const bulk=segment('async function bulkEditSongs()','function bulkSongData(');
 assert.ok(bulk.includes("catalogTemplateChoices('languages'"));assert.ok(bulk.includes("catalogTemplateChoices('performerTypes'"));
});


test('a background revision change refreshes active search results once without duplicate requests',async()=>{
 const timers=[],calls=[],roomSearch={book:null,generation:0,cache:new Map()},state={revision:1,songs:[]};let finish;
 const context=contextWithCatalog({JSON,Date,Set,Map,streamerSlug:'papa',roomSearch,filters:{q:'song',tags:[]},state,route:'book',demo:false,draft:null,setTimeout:fn=>timers.push(fn),
  isAdmin:()=>false,api:body=>{calls.push(body);return new Promise(resolve=>{finish=resolve;});},song:()=>null,renderSongResults:()=>{},button:()=>'',songRows:()=>'',matchesSong:()=>false,$:()=>null});
 vm.runInContext(segment('function roomSearchKey(','function songToolbar('),context);
 vm.runInContext('bookSearchResult();bookSearchResult()',context);assert.equal(timers.length,1);
 timers.shift()();await vm.runInContext("loadRoomSongSearch('book','song',[],0)",context);assert.equal(calls.length,1);
 finish({songIds:[],total:0});await new Promise(resolve=>setImmediate(resolve));
 state.revision=2;vm.runInContext('bookSearchResult()',context);assert.equal(timers.length,1);timers.shift()();assert.equal(calls.length,2);
 finish({songIds:[],total:0});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(vm.runInContext('bookSearchResult().loading',context),false);
});


function governanceHarness({president=true}={}){
 const calls=[],view={section:'approved',selected:new Set(),selectedSources:new Map(),selectedVariants:new Map(),templates:{languages:[{id:'zh',name:'華語',active:true}],performerTypes:[]}},browse={items:[],selected:new Set(),selectedRows:new Map()};let captured;
 const context=contextWithCatalog({Object,Map,Set,Number,String,demo:false,draft:null,catalogView:view,sharedBrowse:browse,sharedLyricHistory:{variantId:null,rows:[]},
  isSuperAdmin:()=>president,api:async body=>{calls.push(body);return {};},refresh:async()=>{},loadCatalogReview:async()=>{},toast:()=>{},h:escape,
  field:(name,_label,value='')=>'<input name="'+name+'" value="'+escape(value)+'">',nativeSelect:(name,_label,options)=>'<select name="'+name+'">'+options.map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join('')+'</select>',check:()=>'',modal:(title,html,submit)=>{captured={title,html,submit};}});
 vm.runInContext(segment('function catalogVersions(','function editCatalogTemplate('),context);
 return {context,calls,view,browse,get modal(){return captured;},run:code=>vm.runInContext(code,context)};
}

test('shared metadata edit keeps exact concurrency token and leaves unchanged legacy classifications intact',async()=>{
 const u=governanceHarness(),updatedAt='2026-10-04T01:02:03.123456+00:00';
 u.browse.items=[{id:'v1',title:'Song',artist:'Singer',language:'舊分類',versionKind:'original',suggestedTags:[],updatedAt}];
 await u.run("editCatalogMetadata('v1')");
 await u.modal.submit(new Map([['title','New'],['artist','Singer'],['versionLabel','Live'],['languageId','__keep__'],['performerTypeId','__keep__']]));
 const call=u.calls[0];assert.equal(call.op,'catalogGovernance');assert.equal(call.action,'update_variant');assert.equal(call.expectedVersions.v1,updatedAt);
 assert.equal('languageId' in call.metadata,false);assert.equal('performerTypeId' in call.metadata,false);assert.equal(call.metadata.title,'New');
 const denied=governanceHarness({president:false});await denied.run("editCatalogMetadata('v1')");assert.equal(denied.modal,undefined);assert.equal(denied.calls.length,0);
});

test('editing an older search projection loads variant details once before displaying the form',async()=>{
 const u=governanceHarness();u.browse.items=[{id:'v1',title:'Song',updatedAt:'old'}];
 u.context.api=async body=>{u.calls.push(body);return {variantId:'v1',title:'Song',artist:'Singer',versionKind:'cover',performerDetail:'duet',versionNote:'preserve',updatedAt:'precise'};};
 await u.run("editCatalogMetadata('v1')");
 assert.equal(u.calls.length,1);assert.equal(u.calls[0].op,'catalogVariantInfo');
 assert.match(u.modal.html,/value="preserve"/);
 await u.modal.submit(new Map([['title','Song'],['artist','Singer'],['versionLabel',''],['versionKind','cover'],['performerDetail','duet'],['versionNote','preserve'],['languageId','__keep__'],['performerTypeId','__keep__']]));
 assert.equal(u.calls[1].expectedVersions.v1,'precise');assert.equal(u.calls[1].details.versionNote,'preserve');
});

test('version grouping uses selected metadata across pages and an existing family selector',async()=>{
 const u=governanceHarness();u.browse.selected=new Set(['v1','v2']);u.browse.selectedRows=new Map([['v1',{id:'v1',title:'Song',familyId:'f1',updatedAt:'t1'}],['v2',{id:'v2',title:'Other version',familyId:'f2',updatedAt:'t2'}]]);
 await u.run('mergeCatalogFamilies()');assert.match(u.modal.html,/<select name="targetFamilyId">/);assert.doesNotMatch(u.modal.html,/<input/);
 await u.modal.submit(new Map([['targetFamilyId','f1']]));
 assert.equal(u.calls[0].action,'merge_family');assert.deepEqual(JSON.parse(JSON.stringify(u.calls[0].variantIds)),['v1','v2']);assert.deepEqual(JSON.parse(JSON.stringify(u.calls[0].expectedVersions)),{v1:'t1',v2:'t2'});
 assert.equal(u.browse.selected.size,0);
});

test('splitting links rejects mixed variants and sends both candidate and version concurrency tokens',async()=>{
 const u=governanceHarness();u.view.selected=new Set(['c1','c2']);u.view.selectedSources=new Map([['c1','hash1'],['c2','hash2']]);
 u.view.selectedVariants=new Map([['c1',{variantId:'v1',updatedAt:'precise1'}],['c2',{variantId:'v2',updatedAt:'precise2'}]]);
 await assert.rejects(u.run('splitCatalogVariant()'),/同一共同版本/);assert.equal(u.calls.length,0);
 u.view.selectedVariants.set('c2',{variantId:'v1',updatedAt:'precise1'});await u.run('splitCatalogVariant()');await u.modal.submit(new Map([['versionLabel','翻唱版']]));
 assert.equal(u.calls[0].action,'split_variant');assert.deepEqual(JSON.parse(JSON.stringify(u.calls[0].expectedVersions)),{v1:'precise1'});assert.deepEqual(JSON.parse(JSON.stringify(u.calls[0].expectedSources)),{c1:'hash1',c2:'hash2'});
 assert.equal(u.calls[0].metadata.versionLabel,'翻唱版');
});

test('restoring lyrics creates a new revision with escaped preview and preserves historical rows',async()=>{
 const u=governanceHarness();u.context.sharedLyricHistory={variantId:'v1',rows:[{revision:2,body:'<old lyrics>'}]};
 u.run("restoreSharedLyric('v1',2)");assert.match(u.modal.html,/&lt;old lyrics&gt;/);assert.doesNotMatch(u.modal.html,/<old lyrics>/);
 await u.modal.submit(new Map([['active','on']]));
 assert.deepEqual(JSON.parse(JSON.stringify(u.calls[0])),{op:'catalogLyricSave',variantId:'v1',body:'<old lyrics>',active:true,management:true});
 assert.equal(u.calls.length,1);
});


test('language filters use existing room categories in auto mode and chosen templates in custom mode',()=>{
 const roomLanguages={data:{mode:'auto',languages:[{name:'華語',sortOrder:1},{name:'日語',sortOrder:2}]}};
 const context=contextWithCatalog({Set,String,roomLanguages,state:{songs:[{cat:'華語'},{cat:'華語'},{cat:'客語'}]},filters:{language:'客語'},h:escape});
 vm.runInContext(segment('function visibleLanguages()','function scheduleRoomLanguages()'),context);
 assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('visibleLanguages().map(row=>row.name)',context))),['華語','客語']);
 roomLanguages.data={mode:'custom',languages:[{name:'日語',sortOrder:2}]};assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('visibleLanguages().map(row=>row.name)',context))),['日語']);
 assert.match(vm.runInContext('languageOptionsHtml()',context),/全部語言/);
});

test('language is sent to server before pagination and participates in search cache identity',async()=>{
 const calls=[],roomSearch={book:null,generation:0,cache:new Map()},filters={q:'愛',tags:[],language:'日語'};
 const context=contextWithCatalog({JSON,Date,Set,Map,streamerSlug:'papa',roomSearch,filters,state:{revision:2,songs:[]},route:'book',demo:false,draft:null,
  isAdmin:()=>false,api:async body=>{calls.push(body);return {songIds:[],total:0};},song:()=>null,renderSongResults:()=>{},button:()=>'',songRows:()=>'',matchesSong:()=>false,$:()=>null});
 vm.runInContext(segment('function roomSearchKey(','function songToolbar('),context);
 await vm.runInContext("loadRoomSongSearch('book','愛',[],1)",context);filters.language='華語';await vm.runInContext("loadRoomSongSearch('book','愛',[],1)",context);
 assert.equal(calls.length,2);assert.equal(calls[0].language,'日語');assert.equal(calls[1].language,'華語');assert.equal(calls[0].offset,20);
});

test('saving room language choices uses the dedicated scoped endpoint without modifying songs',async()=>{
 const calls=[],roomLanguages={};let submit;
 const context=contextWithCatalog({Set,Promise,Date,roomLanguages,filters:{language:'華語'},roomSearch:{generation:0},demo:false,draft:null,isAdmin:()=>true,
  api:async body=>{calls.push(body);return body.op==='catalogTemplates'?{languages:[{id:'zh',name:'華語',active:true}]}:{mode:'custom',languageIds:['zh'],languages:[{id:'zh',name:'華語'}]};},nativeSelect:()=>'',h:escape,check:()=>'<input name="languageIds">',modal:(_title,_html,fn)=>{submit=fn;},render:()=>{},toast:()=>{}});
 vm.runInContext(segment('async function editLanguageFilters()','function songToolbar('),context);
 await vm.runInContext('editLanguageFilters()',context);await submit({get:name=>name==='mode'?'custom':null,getAll:()=>['zh']});
 assert.deepEqual(JSON.parse(JSON.stringify(calls[2])),{op:'catalogLanguageFilterSave',mode:'custom',languageIds:['zh'],management:true});
 assert.equal(context.filters.language,'');assert.equal(calls.some(row=>row.op==='mutate'),false);
});

test('select all duplicate search results keeps groups and source tokens across pages',async()=>{
 const calls=[],groups=Array.from({length:51},(_,i)=>({id:'g'+i,total:i===0?3:1,rows:[{id:'c'+i,groupId:'g'+i,sourceHash:'h'+i}]}));
 const catalogView={section:'duplicates',search:'Honey',language:'英語',page:2,total:51,selected:new Set(['old']),selectedRows:new Map([['old',{id:'old',groupId:'old'}]]),selectedSources:new Map(),selectedVariants:new Map()};
 const context=contextWithCatalog({catalogView,toast:()=>{},render:()=>{},api:async body=>{calls.push(body);return body.groupId?{items:[{id:'extra1',sourceHash:'x1'},{id:'extra2',sourceHash:'x2'}],hasMore:false}:{items:groups.slice(body.offset,body.offset+50),hasMore:body.offset+50<groups.length};}});
 vm.runInContext(segment('function selectCatalogRows(','async function confirmSameCatalog('),context);
 await vm.runInContext('selectAllCatalog()',context);
 assert.deepEqual(calls.filter(c=>!c.groupId).map(c=>c.offset),[0,50]);assert.equal(catalogView.selected.size,54);assert.equal(catalogView.selectedRows.get('extra2').groupId,'g0');assert.equal(catalogView.selectedSources.get('c50'),'h50');assert.equal(catalogView.page,2);assert.equal(catalogView.loading,false);assert.ok(calls.filter(c=>!c.groupId).every(c=>c.q==='Honey'&&c.language==='英語'));
});

test('batch tag writes use the fewest requests: shared tags once, then one request per extra tag',()=>{
 const context=vm.createContext({});
 vm.runInContext(segment('function catalogTagPlan(','async function runCatalogBatchAdd('),context);
 const plan=m=>vm.runInContext('catalogTagPlan',context)(new Map(m));
 assert.deepEqual(JSON.parse(JSON.stringify(plan([['s1',['情歌']],['s2',['情歌']]]))),[{mode:'replace',tags:['情歌'],ids:['s1','s2']}]);
 const many=Array.from({length:40},(_,i)=>['s'+i,['經典','情緒'+i%4,'歌手'+i%5]]);
 const steps=plan(many);assert.equal(steps[0].mode,'replace');assert.deepEqual([...steps[0].tags],['經典']);assert.equal(steps[0].ids.length,40);
 assert.equal(steps.length,1+4+5);
 const final=new Map(many.map(([id])=>[id,[]]));for(const step of steps)for(const id of step.ids)final.set(id,step.mode==='replace'?[...step.tags]:step.mode==='clear'?[]:[...final.get(id),...step.tags]);
 for(const [id,tags] of many)assert.deepEqual(final.get(id).sort(),[...tags].sort());
 const none=plan([['a',['甲']],['b',['乙']],['c',['甲','乙']]]);assert.ok(none.length<=3);
 const final2=new Map();for(const step of none)for(const id of step.ids)final2.set(id,step.mode==='replace'?[...step.tags]:step.mode==='clear'?[]:[...(final2.get(id)||[]),...step.tags]);
 assert.deepEqual(final2.get('c').sort(),['乙','甲'].sort());assert.deepEqual(final2.get('a'),['甲']);
});

test('a failed chunk keeps finished songs and leaves only the rest selected for a retry',async()=>{
 const ids=Array.from({length:120},(_,i)=>'v'+i),calls=[],tagged=[];let n=0;
 const sharedBrowse={selected:new Set(ids),selectedRows:new Map(),items:[]},catalogView={versionSelected:new Set(ids),versionRows:new Map(),items:[]};
 const context=vm.createContext({sharedBrowse,catalogView,toast:()=>{},invalidateCatalogTabs:()=>{},applyCatalogAddTags:async songIds=>tagged.push(...songIds),api:async body=>{calls.push(body.variantIds.length);if(++n===2)throw Error('網路中斷');return {added:body.variantIds.length,songIds:body.variantIds.map(x=>'song-'+x)};}});
 vm.runInContext(segment('async function runCatalogBatchAdd(','async function addRelationSongs('),context);
 const r=await vm.runInContext('runCatalogBatchAdd',context)(ids,'shared',new Map());
 assert.deepEqual(calls,[50,50]);assert.equal(r.added,50);assert.equal(r.remaining,70);assert.equal(r.failure.message,'網路中斷');
 assert.equal(tagged.length,50);assert.equal(sharedBrowse.selected.size,70);assert.ok(!sharedBrowse.selected.has('v0'));assert.ok(sharedBrowse.selected.has('v50'));assert.equal(catalogView.versionSelected.size,70);
});

test('relation list shows the selected count and a one-tap batch add above the list',()=>{
 const base={section:'approved',page:0,selected:new Set(),versionRows:new Map(),items:[{title:'共同歌',variants:[{id:'v1',artist:'甲'},{id:'v2',artist:'乙'},{id:'v3',artist:'丙',alreadyAdded:true}]}]};
 const make=selected=>{const catalogView={...base,versionSelected:new Set(selected)};const context=contextWithCatalog({catalogView,state:{streamers:[]},isSuperAdmin:()=>false,h:escape,button:(label,act,id,cls,extra)=>'<button data-act="'+act+'" '+(extra||'')+'>'+label+'</button>',blank:()=>'',time:x=>x});vm.runInContext(segment('function catalogReviewHtml()','async function scanCatalogCandidates()'),context);return vm.runInContext('catalogReviewHtml()',context);};
 const empty=make([]);assert.match(empty,/選取本頁（2 首）/);assert.match(empty,/換頁也會保留勾選/);assert.doesNotMatch(empty,/cf-batchbar/);
 const one=make(['v1']);assert.match(one,/已選 1 首/);assert.equal((one.match(/data-act="relationAdd"/g)||[]).length,2);assert.match(one,/一併加入歌本/);
 const all=make(['v1','v2']);assert.match(all,/data-act="relationUnselectPage"/);
});
