import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createWebSyncRecovery} from '../src/web-sync-recovery.js';
import {canonicalLanguage,eventDescription} from '../src/catalog-tools.js';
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
 const view=values.sharedBrowse;if(view){view.membership??='missing';view.membershipViews??=new Map();view.sort??='default';view.versionLabel??='';view.versionKind??='';view.filterOptions??={};view.selectedRows??=new Map();view.language??='';view.performerType??='';view.searchMode??='metadata';}
 const context=appContext({session:null,listSorts:{songs:'default',book:'default',home:'default',shared:'default'},songCatalogStatusFilter:'all',songVisibilityFilter:'visible',state:{currentStreamer:{id:'papa'},streamers:[]},playerName:()=>'玩家',song:()=>null,admin:true,isSuperAdmin:()=>true,invalidateCatalogTabs:()=>{},...values,canonicalLanguage,eventDescription});
 vm.runInContext(['function sortControl(','function membershipTabs(','function versionOptions(','function setVersionFilter('].map(prefix=>source.split(/\r?\n/).find(line=>line.startsWith(prefix))).join('\n'),context);
 vm.runInContext(segment('function catalogPager(','// 幫玩家抽歌'),context);
 return context;
}
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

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
 const calls=[],holder={innerHTML:''},sharedBrowse={q:'愛',page:0,items:[],total:0,hasMore:false,loading:false,error:'',selected:new Set(),generation:0,linkSongId:null};
 const context=contextWithCatalog({JSON,Set,sharedBrowse,demo:false,draft:null,h:escape,blank:()=>'<i>empty</i>',button:(label)=>`<button>${label}</button>`,$:()=>holder,isSuperAdmin:()=>false,
  api:async body=>{calls.push(body);return {items:[{variantId:'v1',title:'愛你',artist:'歌手',lyrics:'HIDDEN_LYRICS'}],total:31,hasMore:true};}});
 vm.runInContext(segment('function sharedBrowseHtml()','async function linkFromSharedBrowse('),context);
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

test('batch-add feedback uses the confirmed count when existing songs are skipped',async()=>{
 let submit;const messages=[],calls=[];
 const context=contextWithCatalog({sharedBrowse:{selected:new Set(['a','b']),items:[]},demo:false,draft:null,isAdmin:()=>true,nativeSelect:()=>'',catalogAddDialog:(rows,opts,done)=>{submit=f=>done({tagsById:new Map(),lyricsMode:f.get('lyricsMode')});},applyCatalogAddTags:async()=>{},renderSharedBrowse:()=>{},render:()=>{},$:()=>({open:true}),api:async body=>{calls.push(body);return {added:1,songIds:['new']};},refresh:async()=>{},toast:message=>messages.push(message)});
 vm.runInContext(segment('async function runCatalogBatchAdd(','async function editStreamerLyrics('),context);
 await vm.runInContext('addSharedSongs()',context);await submit(new Map([['lyricsMode','shared']]));
 assert.match(messages[0],/已加入 1 首/);assert.equal(calls[0].variantIds.length,2);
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
 const calls=[];
 const context=contextWithCatalog({Set,catalogTemplates:null,demo:false,draft:null,api:async body=>{calls.push(body);return {languages:[{name:'日語',active:true},{name:'歷史語言',active:false}],performerTypes:[{name:'樂團',active:true}]};}});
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


test('batch tag writes use the fewest requests: shared tags once, then one request per extra tag',()=>{
 const context=vm.createContext({});
 vm.runInContext(segment('function catalogTagPlan(','async function quickAddVariant('),context);
 const plan=m=>vm.runInContext('catalogTagPlan',context)(new Map(m));
 const apply=steps=>{const out=new Map();for(const step of steps)for(const id of step.ids)out.set(id,step.mode==='replace'?[...step.tags]:step.mode==='clear'?[]:[...(out.get(id)||[]),...step.tags]);return out;};
 assert.deepEqual(JSON.parse(JSON.stringify(plan([['s1',['情歌']],['s2',['情歌']]]))),[{mode:'replace',tags:['情歌'],ids:['s1','s2']}]);
 const many=Array.from({length:40},(_,i)=>['s'+i,['經典','情緒'+i%4,'歌手'+i%5]]),steps=plan(many);
 assert.equal(steps.length,1+4+5);assert.deepEqual([...steps[0].tags],['經典']);
 const final=apply(steps);for(const [id,tags] of many)assert.deepEqual(final.get(id).sort(),[...tags].sort());
 const none=plan([['a',['甲']],['b',['乙']],['c',['甲','乙']]]),final2=apply(none);
 assert.deepEqual(final2.get('a'),['甲']);assert.deepEqual(final2.get('b'),['乙']);assert.deepEqual(final2.get('c').sort(),['乙','甲'].sort());
});

test('a failed chunk keeps the dialog, then a second press sends only the songs that were not added',async()=>{
 const ids=Array.from({length:120},(_,i)=>'v'+i),calls=[],tagged=[],finished=[];let n=0,submit;
 const context=vm.createContext({isAdmin:()=>true,toast:()=>{},invalidateCatalogTabs:()=>{},applyCatalogAddTags:async songIds=>tagged.push(...songIds),
  catalogAddDialog:(rows,opts,done)=>{submit=()=>done({tagsById:new Map(),lyricsMode:'shared',ids:rows.map(r=>r.variantId).filter(id=>id!=='v119')});},
  api:async body=>{calls.push(body.variantIds.length);if(++n===2)throw Error('網路中斷');return {added:body.variantIds.length,songIds:body.variantIds.map(x=>'song-'+x)};}});
 vm.runInContext(segment('async function runCatalogBatchAdd(','function addSharedSongs('),context);
 vm.runInContext('addCatalogRows',context)(ids.map(id=>({variantId:id,title:id})),async sent=>finished.push(...sent));
 await assert.rejects(submit(),/已加入 50 首；還有 69 首沒加入（網路中斷）/);
 assert.deepEqual(calls,[50,50]);assert.equal(tagged.length,50);assert.equal(finished.length,0);
 await submit();
 assert.deepEqual(calls,[50,50,50,19]);assert.equal(finished.length,119);assert.ok(!finished.includes('v119'));assert.equal(tagged.length,119);
});
