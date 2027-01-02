// Catalog endpoints use targeted service-role queries. Never call load() or add
// catalog/lyrics rows to the generic platform snapshot or ordinary read view.
const CATALOG_OPS=new Set(['catalogCandidateEdit','catalogLyricSources','catalogLyricAdopt','catalogRooms','catalogSearch','catalogSuggestions','catalogVariantInfo','catalogMergeSame','catalogScan','catalogReviewList','catalogReview','catalogGovernance','catalogLanguageFilter','catalogLanguageFilterSave','catalogTemplates','catalogTemplateChange','catalogLyrics','catalogLyricSave','catalogLyricChoice','catalogBatchAdd','songSearchRoom','catalogLinkSong','catalogLinkInfo','catalogFamilySingers','catalogImportMatches','catalogImportLink','catalogImportIndex','catalogImportAdd','catalogIssueReport','catalogIssues','catalogIssueStatus','catalogSongbook','publicLobbySongs','catalogRecent','catalogRedecideOptions','catalogRedecide','catalogChecks','catalogCheckDecide','catalogCheckDevice','songConfirmCount','songConfirmList','songConfirmAnswer']);
const catalogUuid=(v:any)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const catalogPage=(b:any)=>({limit:Math.max(1,Math.min(50,Math.floor(Number(b.limit)||20))),offset:Math.max(0,Math.min(10000,Math.floor(Number(b.offset)||0)))});
const catalogActor=(who:any)=>who?.accountId?'verified:'+JSON.stringify({account_id:who.accountId,role:who.role,space_id:who.spaceId||null,actor_streamer_id:who.streamer_id||null,player_id:who.playerId||null}):isSuper(who)?'president':who?.role==='streamer_admin'?'streamer:'+who.streamer_id:'player:'+String(who?.playerId||'anonymous');
const CATALOG_COMMON_FIELDS=['title','artist','cat','artistType','version','catalogVariantId'];
function catalogMetadataView(view:any,rows:any[],management=false){
 const byId=new Map(rows.map((r:any)=>[r.songId,r]));
 const track=(item:any)=>{
  const common=byId.get(item.songId);
  return common?{...item,...Object.fromEntries(['title','artist','version'].filter(k=>common[k]!=null).map(k=>[k,common[k]]))}:item;
 };
 return {...view,songs:view.songs.map((song:any)=>{const common=byId.get(song.songId);return common?{...song,...Object.fromEntries([...CATALOG_COMMON_FIELDS,'hasLyrics','lyricsMode',...(management?['catalogStatus','catalogFamilyId','otherStreamerCount']:[])].filter(k=>common[k]!=null).map(k=>[k,common[k]]))}:song;}),
  ...(view.queue?{queue:view.queue.map((q:any)=>({...(q.items?.length>1?q:track(q)),...(Array.isArray(q.items)?{items:q.items.map(track)}:{})}))}:{})};
}
// A local tag/note edit must not persist the displayed shared metadata into the
// original song. Explicitly changed common fields still become new candidates.
function catalogPreserveSource(action:any,state:any,room:string,rows:any[]){
 if(action?.type!=='song'||!action.data?.songId||action.data.remove)return action;
 const source=state.songs.find((s:any)=>s.songId===action.data.songId&&s.streamer_id===room),common=rows.find((s:any)=>s.songId===action.data.songId);
 if(!source||!common)return action;
 const data={...action.data};
 for(const field of CATALOG_COMMON_FIELDS)if(field!=='catalogVariantId'&&data[field]===common[field]){
  if(Object.hasOwn(source,field))data[field]=source[field];else delete data[field];
 }
 return {...action,data};
}

async function catalogRoom(who:any,requested:any,allowInactive=false){
 const rooms=await pickRooms(who,requested)||await api('/rest/v1/rpc/papa_streamer_directory',{});
 const room=rooms.find((r:any)=>r.id===requested||r.slug===requested);
 if(!room)throw Error('找不到主播');
 requireRoom(who,room.id);
 const spaceId=room.spaceId||'space-001';
 if(!isSuper(who)&&spaceId!==(who?.spaceId||'space-001'))throw Error('找不到主播');
 if(spaceId!=='space-001'&&!who)throw Error('請先登入');
 if(!room.active&&!allowInactive&&!isManager(who))throw Error('主播頁暫未開放');
 return room;
}

// 每位主播待確認幾首，記住上次看到的；沒有變就不用再讀一次內容
const songConfirmSeen=new Map<string,any>();
async function catalogOperation(b:any,who:any){
 const page=catalogPage(b),op=b.op;
 if(op==='catalogSongbook'||op==='publicLobbySongs'){
  const q=String(b.q||'').trim();
  if(q.length>100)return {rows:[],total:0,hasMore:false};
  const language=String(b.language||''),performer=String(b.performerType||''),version=String(b.versionKind||'');
  if([language,performer,version].some(v=>v.length>100))return {rows:[],total:0,hasMore:false};
  // Discovery covers only the existing public legacy Space. Actor, URL hints
  // and the chosen streamer cannot turn the lobby into a private Space read.
  const room=op==='publicLobbySongs'?{spaceId:'space-001'}:await catalogRoom(who,b.streamer||who?.streamer_id||'papa');
  return await api('/rest/v1/rpc/papa_catalog_public_page_filtered_v2_in_space',{query_text:q,language_filter:language,performer_filter:performer,version_filter:version,page_limit:Math.min(page.limit,op==='publicLobbySongs'?12:20),page_offset:page.offset,requested_space:room.spaceId||'space-001',sort_order:checkedListSort(b.sort),version_label_filter:checkedVersionLabel(b.versionLabel)});
 }
 if(op==='catalogLinkInfo'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(typeof b.songId!=='string'||!b.songId||b.songId.length>200)throw Error('請選擇歌曲');
  return await api('/rest/v1/rpc/papa_catalog_link_info',{room_id:room.id,song_id:b.songId});
 }
 if(op==='catalogFamilySingers'){
  if(!isManager(who)||!catalogUuid(b.familyId))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id||'papa',true);
  return await api('/rest/v1/rpc/papa_catalog_family_singers_in_space',{chosen_family:b.familyId,requested_space:room.spaceId||'space-001'});
 }
 if(op==='catalogImportMatches'){
  if(!isManager(who)||!Array.isArray(b.rows)||b.rows.length>100)throw Error('匯入資料過多');
  const rows=b.rows.map((r:any)=>({line:Number(r.line),title:String(r.title||'').slice(0,300),artist:String(r.artist||'').slice(0,300),cat:String(r.cat||'').slice(0,100)}));
  if(rows.some((r:any)=>!Number.isInteger(r.line)||r.line<1||!r.title||!r.artist))throw Error('匯入歌曲不完整');
  return await api('/rest/v1/rpc/papa_catalog_import_matches',{import_rows:rows});
 }
 if(op==='catalogImportLink'){
  if(!isManager(who)||!Array.isArray(b.selections)||b.selections.length>100)throw Error('匯入關聯過多');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  const selections=b.selections.map((x:any)=>({songId:x.songId,variantId:x.variantId,title:x.title,artist:x.artist}));
  if(selections.some((x:any)=>!catalogUuid(x.variantId)||typeof x.songId!=='string'||x.songId.length>200||typeof x.title!=='string'||typeof x.artist!=='string'))throw Error('匯入關聯不正確');
  return await api('/rest/v1/rpc/papa_catalog_import_link_batch',{room_id:room.id,selections,actor_id:catalogActor(who)});
 }
 // 12.28-IMP.1 批量匯入歌本：答案本一次給瀏覽器自己比對，貼幾百首也只讀這一次。
 if(op==='catalogImportIndex'){
  if(!isManager(who))throw Error('請先登入主播管理');
  await catalogRoom(who,b.streamer||who.streamer_id,true);
  return await api('/rest/v1/rpc/papa_catalog_import_index',{});
 }
 if(op==='catalogImportAdd'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  return await api('/rest/v1/rpc/papa_catalog_import_add',{room_id:room.id,items:checkedImportItems(b.items),actor_id:catalogActor(who)});
 }
 if(op==='catalogLinkSong'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(!catalogUuid(b.variantId)||b.expectedVariant!=null&&!catalogUuid(b.expectedVariant)||
   typeof b.songId!=='string'||!b.songId||b.songId.length>200||
   typeof b.expectedSource!=='string'||!/^[a-f0-9]{32}$/.test(b.expectedSource))throw Error('共同歌曲關聯已更新，請重新選擇');
  return await api('/rest/v1/rpc/papa_catalog_link_room_song',{room_id:room.id,song_id:b.songId,
   target_variant:b.variantId,expected_source:b.expectedSource,expected_variant:b.expectedVariant||null,
   actor_id:catalogActor(who),require_same_family:b.sameFamilyOnly===true});
 }
 if(op==='catalogIssueReport'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(!catalogUuid(b.familyId)||b.variantId!=null&&!catalogUuid(b.variantId))throw Error('請先選擇共同歌曲');
  return await api('/rest/v1/rpc/papa_catalog_report_issue',{room_id:room.id,family_id:b.familyId,
   variant_id:b.variantId||null,issue_type:b.issueType,description:String(b.description||'').slice(0,3000),
   suggestion:String(b.suggestion||'').slice(0,3000)},undefined,{role:who.role,account_id:who.accountId,space_id:room.spaceId||'space-001',actor_streamer_id:who.streamer_id||null});
 }
 if(op==='catalogIssues'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const r=await api('/rest/v1/rpc/papa_catalog_issue_page',{room_id:who?.role==='streamer_admin'?who.streamer_id:null,
   report_status:['all','pending','processing','fixed','declined'].includes(b.status)?b.status:'pending',
   page_limit:page.limit,page_offset:page.offset});
  return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore};
 }
 if(op==='catalogIssueStatus'){
  if(!isSuper(who)||!catalogUuid(b.issueId))throw Error('僅限 PA Party總裁');
  return await api('/rest/v1/rpc/papa_catalog_issue_set_status',{issue_id:b.issueId,next_status:b.status,actor_id:catalogActor(who)});
 }
 if(op==='catalogCandidateEdit'||op==='catalogLyricSources'||op==='catalogLyricAdopt'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(op==='catalogCandidateEdit'){
   if(!catalogUuid(b.candidateId)||!/^[a-f0-9]{32}$/.test(b.expectedSource||''))throw Error('候選資料已更新');
   return await api('/rest/v1/rpc/papa_catalog_candidate_edit',{candidate_id:b.candidateId,expected_source:b.expectedSource,metadata:b.metadata||{},actor_id:catalogActor(who)});
  }
  if(!catalogUuid(b.variantId))throw Error('共同版本不正確');
  if(op==='catalogLyricSources')return await api('/rest/v1/rpc/papa_catalog_lyric_sources',{chosen_variant:b.variantId,page_limit:Math.min(page.limit,3),page_offset:page.offset});
  if(typeof b.streamerSongId!=='string'||typeof b.sourceStreamer!=='string'||!Number.isFinite(Date.parse(b.expectedUpdated)))throw Error('歌詞來源已更新');
  return await api('/rest/v1/rpc/papa_catalog_adopt_lyric',{chosen_variant:b.variantId,room_id:b.sourceStreamer,song_id:b.streamerSongId,actor_id:catalogActor(who),skip:b.skip===true,expected_updated:b.expectedUpdated});
 }
 if(op==='catalogRooms'){
  if(!isManager(who))throw Error('請先登入主播管理');if(!catalogUuid(b.variantId))throw Error('共同版本不正確');
  const room=isSuper(who)&&!b.streamer?null:await catalogRoom(who,b.streamer||who.streamer_id||'papa',true);
  return await api('/rest/v1/rpc/papa_catalog_variant_rooms_v3_in_space',{chosen_variant:b.variantId,page_limit:page.limit,page_offset:page.offset,requested_space:room?room.spaceId||'space-001':null});
 }
 // 01.01-CONFIRM.1 歌本待確認：系統核對不出來的歌，主播自己確認，確認完直接進共同曲庫。只讀、只動自己歌本的歌。
 if(op==='songConfirmCount'||op==='songConfirmList'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true),old=songConfirmSeen.get(room.id);
  const r=await api('/rest/v1/rpc/papa_song_confirm_rows',{room_id:room.id,known:op==='songConfirmCount'&&old?old.mark:''});
  let count=old;
  if(!r.n)count={mark:r.mark,asks:0,rest:0};else if(!r.same){const s=sortSongs(r.rows||[]);count={mark:r.mark,asks:s.asks,rest:s.rest.length};}
  songConfirmSeen.delete(room.id);songConfirmSeen.set(room.id,count);if(songConfirmSeen.size>200)songConfirmSeen.delete(songConfirmSeen.keys().next().value);
  // 還有歌正在查：先給數字，等查完再一次提醒（at 空白就不講）
  return {asks:count.asks,rest:count.rest,at:r.busy?'':r.at||'',...(op==='songConfirmList'?{items:r.rows||[]}:{})};
 }
 if(op==='songConfirmAnswer'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true),list=b.answers;
  if(!Array.isArray(list)||!list.length||list.length>500||list.some((a:any)=>!a||!catalogUuid(a.id)||!Number.isFinite(Date.parse(a.updatedAt))||!['keep','use','mine'].includes(a.how)
   ||a.fields!=null&&(typeof a.fields!=='object'||Array.isArray(a.fields)||Object.entries(a.fields).some(([k,v])=>!['title','artist','performerType'].includes(k)||typeof v!=='string'||v.length>300||k!=='performerType'&&!v.trim()))
   ||a.other!=null&&!catalogUuid(a.other)||a.how==='use'&&!a.fields?.title&&!a.fields?.artist))throw Error('這幾首剛剛有變動，請重新打開「待確認」');
  const songs:any[]=[];
  // 一次最多 40 首，分批存；每首各自存，有一首不行不會影響別首
  for(let i=0;i<list.length;i+=40)songs.push(...await api('/rest/v1/rpc/papa_song_confirm_answer',{room_id:room.id,actor_id:catalogActor(who),
   answers:list.slice(i,i+40).map((a:any)=>({id:a.id,updatedAt:a.updatedAt,how:a.how,...(a.other?{other:a.other}:{}),fields:Object.fromEntries(Object.entries(a.fields||{}).map(([k,v])=>[k,String(v).trim()]))}))}));
  return {ok:true,songs};
 }
 // 12.26-CAT.1 要總裁看一眼的歌：可能打錯、查不到的。查到、都對的系統自己加，不在這裡。
 if(op==='catalogChecks'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  const r=await api('/rest/v1/rpc/papa_catalog_check_page',{page_limit:page.limit,page_offset:page.offset,only_library:b.kind==='library',...(b.kind==='waiting'?{only_waiting:true}:{})});
  return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore,summary:r.summary||{}};
 }
 if(op==='catalogCheckDecide'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(!catalogUuid(b.checkId)||!Number.isFinite(Date.parse(b.expectedUpdated))||!['save','leave','theirs','mine','apart'].includes(b.decision))throw Error('這筆資料剛剛有變動，請重新整理');
  // 兩位主播寫的不一樣：用哪一個，或不是同一首
  if(['theirs','mine','apart'].includes(b.decision))return await api('/rest/v1/rpc/papa_song_clash_decide',{check_id:b.checkId,expected_updated:b.expectedUpdated,action:b.decision,actor_id:catalogActor(who)});
  const fields=b.fields||{};
  if(typeof fields!=='object'||Array.isArray(fields)||Object.entries(fields).some(([k,v])=>!['title','artist','language','performerType','versionLabel'].includes(k)||typeof v!=='string'||v.length>300||['title','artist'].includes(k)&&!v.trim()))throw Error('歌名和歌手都要寫');
  // 主播貼簡體字的：不管按哪個答案，放進曲庫的都是繁體（found.use 是核對時查到的正式寫法）；她自己改的字優先
  const use=b.decision==='save'?(await api('/rest/v1/papa_catalog_checks?id=eq.'+b.checkId+'&variant_id=is.null&select=found'))?.[0]?.found?.use:null,picked:any={...(use||{}),...fields};
  if(!picked.title&&!('versionLabel' in fields))delete picked.versionLabel;
  return await api('/rest/v1/rpc/papa_catalog_check_decide',{check_id:b.checkId,expected_updated:b.expectedUpdated,action:b.decision,fields:picked,actor_id:catalogActor(who)});
 }
 // 伺服器被公開資料庫擋住的時候，總裁打開頁面，用她的手機查一下再交回來；對不對還是伺服器判斷。
 if(op==='catalogCheckDevice'){
  if(!isSuper(who)||!catalogUuid(b.checkId))throw Error('僅限 PA Party總裁');
  if(!Array.isArray(b.rows)||b.rows.length>60||b.rows.some((r:any)=>!Array.isArray(r)||r.length!==2||r.some((x:any)=>typeof x!=='string'||x.length>300)))throw Error('核對資料不正確');
  return await songCheckApi().device(b.checkId,b.rows);
 }
 // 最近加進來的：系統自己核對、自己加的歌，總裁覺得不對可以改。
 if(op==='catalogRecent'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  const r=await api('/rest/v1/rpc/papa_catalog_recent',{page_limit:page.limit,page_offset:page.offset,only_kind:b.kind==='same'?'same':''});
  return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore,summary:r.summary||{}};
 }
 if(op==='catalogRedecideOptions'){
  if(!isSuper(who)||!catalogUuid(b.candidateId))throw Error('僅限 PA Party總裁');
  const r=await api('/rest/v1/rpc/papa_catalog_redecide_options',{chosen:b.candidateId});if(!r)throw Error('找不到這首歌，請重新整理');return r;
 }
 if(op==='catalogRedecide'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(!catalogUuid(b.candidateId)||!Number.isFinite(Date.parse(b.expectedUpdated)))throw Error('這筆資料剛剛有變動，請重新整理');
  if(!['link_variant','independent','create_variant'].includes(b.decision)||b.decision==='link_variant'&&!catalogUuid(b.variantId)||b.decision==='create_variant'&&!catalogUuid(b.familyId))throw Error('請先選是哪一首');
  const common=b.commonMetadata||{};
  if(typeof common!=='object'||Array.isArray(common)||Object.entries(common).some(([k,v])=>!['title','artist','language','performerType'].includes(k)||typeof v!=='string'||v.length>300)||String(b.variantLabel||'').length>120)throw Error('歌曲資料不正確');
  return await api('/rest/v1/rpc/papa_catalog_redecide',{chosen:b.candidateId,expected_updated:b.expectedUpdated,decision:b.decision,target_variant:b.decision==='link_variant'?b.variantId:null,
   options:{commonMetadata:common,...(b.decision==='create_variant'?{familyId:b.familyId}:{}),...(b.decision!=='link_variant'&&b.variantLabel!=null?{variantLabel:String(b.variantLabel).trim()}:{})},actor_id:catalogActor(who)});
 }
 if(op==='catalogScan'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  const cursor=String(b.afterSongId||'');if(cursor.length>200)throw Error('掃描位置不正確');
  return await api('/rest/v1/rpc/papa_catalog_reconcile_songs',{after_song_id:cursor,page_limit:Math.max(1,Math.min(100,Math.floor(Number(b.limit)||50)))});
 }
 if(op==='songSearchRoom'){
  const room=await catalogRoom(who,b.streamer||'papa');
  const q=String(b.q||'').trim().replaceAll('國語','華語');if(q.length>100)throw Error('搜尋文字過長');
  const tags=Array.isArray(b.tags)?b.tags.filter((x:any)=>typeof x==='string'&&x.length<=50).slice(0,20):[];
  const language=b.language==null?null:String(b.language).replaceAll('國語','華語');if(language&&language.length>100)throw Error('語言名稱過長');
  const management=isManager(who),visibility=management?(b.visibility||'all'):'visible',status=management?(b.catalogStatus||'all'):'all';
  if(!['all','visible','hidden'].includes(visibility)||!['all','linked','unlinked','pending'].includes(status))throw Error('歌曲篩選不正確');
  return await api('/rest/v1/rpc/papa_song_search_room_v4',{room_id:room.id,requested_space:room.spaceId||'space-001',query_text:q,tags,page_limit:page.limit,page_offset:page.offset,language_name:language||null,visibility,catalog_status:status,sort_order:checkedListSort(b.sort),tag_match:b.tagMatch===undefined?'any':checkedTagMatch(b.tagMatch)});
 }
 if(op==='catalogLanguageFilter'||op==='catalogLanguageFilterSave'){
  if(op==='catalogLanguageFilterSave'&&!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who?.streamer_id||'papa');
  if(op==='catalogLanguageFilter')return await api('/rest/v1/rpc/papa_catalog_language_filter',{room_id:room.id});
  if(!['auto','custom'].includes(b.mode)||!Array.isArray(b.languageIds)||b.languageIds.length>100||b.languageIds.some((id:any)=>typeof id!=='string'||!/^[a-z0-9_-]{1,100}$/.test(id))||new Set(b.languageIds).size!==b.languageIds.length)throw Error('請選擇有效語言');
  return await api('/rest/v1/rpc/papa_catalog_language_filter_save',{room_id:room.id,mode:b.mode,language_ids:b.languageIds,actor_id:catalogActor(who)});
 }
 if(op==='catalogMergeSame'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');const ids=b.variantIds,versions=b.expectedVersions;
  if(!Array.isArray(ids)||ids.length<2||ids.length>50||ids.some((id:any)=>!catalogUuid(id))||new Set(ids).size!==ids.length||!ids.includes(b.targetVariant)||!versions||ids.some((id:any)=>typeof versions[id]!=='string'||!Number.isFinite(Date.parse(versions[id]))))throw Error('請選擇有效共同版本');
  return await api('/rest/v1/rpc/papa_catalog_merge_same_versions',{variant_ids:ids,target_variant:b.targetVariant,expected_versions:Object.fromEntries(ids.map((id:any)=>[id,versions[id]])),actor_id:catalogActor(who)});
 }
 if(op==='catalogGovernance'){

  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(!['update_variant','merge_family','split_variant'].includes(b.action))throw Error('共同曲庫管理操作不正確');
  const ids=b.variantIds,candidates=b.candidateIds||[],versions=b.expectedVersions,sources=b.expectedSources||{};
  if(!Array.isArray(ids)||!ids.length||ids.length>50||ids.some((id:any)=>!catalogUuid(id))||new Set(ids).size!==ids.length||b.action!=='merge_family'&&ids.length!==1)throw Error('請選擇有效共同版本（最多 50 個）');
  if(!versions||typeof versions!=='object'||Array.isArray(versions)||ids.some((id:any)=>typeof versions[id]!=='string'||versions[id].length>50||!Number.isFinite(Date.parse(versions[id]))))throw Error('共同版本已更新，請重新選取');
  if(!Array.isArray(candidates)||candidates.length>50||candidates.some((id:any)=>!catalogUuid(id))||new Set(candidates).size!==candidates.length||b.action==='split_variant'&&!candidates.length)throw Error('請選擇有效來源歌曲');
  if(!sources||typeof sources!=='object'||Array.isArray(sources)||candidates.some((id:any)=>typeof sources[id]!=='string'||!/^[a-f0-9]{32}$/.test(sources[id])))throw Error('來源歌曲已更新，請重新選取');
  if(b.action==='merge_family'&&!catalogUuid(b.targetFamilyId))throw Error('請選擇有效歌曲家族');
  const metadata=b.metadata||{},allowed=['title','artist','languageId','performerTypeId','versionLabel','active'];
  if(typeof metadata!=='object'||Array.isArray(metadata)||Object.keys(metadata).some(k=>!allowed.includes(k)))throw Error('共同歌曲欄位不正確');
  for(const [key,value] of Object.entries(metadata)){
   if(key==='active'){if(typeof value!=='boolean')throw Error('歌曲狀態不正確');}
   else if(key==='languageId'||key==='performerTypeId'){if(value!=null&&(typeof value!=='string'||!/^[a-z0-9_-]{1,100}$/.test(value)))throw Error('歌曲模板不正確');}
   else if(typeof value!=='string'||value.length>(key==='versionLabel'?120:300)||key==='title'&&!value.trim())throw Error('共同歌曲內容不正確');
  }
  if(b.action==='update_variant'&&b.details){
   const details=b.details;
   if(typeof details!=='object'||Array.isArray(details)||Object.entries(details).some(([key,value])=>
    !['versionKind','performerDetail','versionNote','suggestedTags'].includes(key)||typeof value!=='string'||value.length>(key==='versionNote'?500:key==='versionKind'?80:300)))throw Error('版本說明內容不正確');
   return await api('/rest/v1/rpc/papa_catalog_update_variant_synced',{chosen_variant:ids[0],metadata,
    details,expected_version:versions[ids[0]],actor_id:catalogActor(who)});
  }
  if(b.action==='update_variant')return await api('/rest/v1/rpc/papa_catalog_update_variant_synced',{chosen_variant:ids[0],metadata,details:null,expected_version:versions[ids[0]],actor_id:catalogActor(who)});
  return await api('/rest/v1/rpc/papa_catalog_governance',{action:b.action,variant_ids:ids,candidate_ids:candidates,target_family:b.action==='merge_family'?b.targetFamilyId:null,metadata,expected_versions:Object.fromEntries(ids.map((id:any)=>[id,versions[id]])),expected_sources:Object.fromEntries(candidates.map((id:any)=>[id,sources[id]])),actor_id:catalogActor(who)});
 }
 if(op==='catalogSuggestions'){
  if(!isSuper(who)||!catalogUuid(b.candidateId))throw Error('僅限 PA Party總裁查看候選');
  return await api('/rest/v1/rpc/papa_catalog_suggest_variants',{chosen_candidate:b.candidateId,page_limit:8});
 }
 if(op==='catalogVariantInfo'){
  if(!isSuper(who)||!catalogUuid(b.variantId))throw Error('僅限 PA Party總裁');
  return await api('/rest/v1/rpc/papa_catalog_variant_info',{chosen_variant:b.variantId});
 }
 if(op==='catalogSearch'){
  if(!isManager(who))throw Error('請先登入管理');
  const room=who?.role==='streamer_admin'||b.streamer?await catalogRoom(who,b.streamer||who.streamer_id,true):null;
  const q=String(b.q||'').trim();if(q.length>100)throw Error('搜尋文字過長');
  if(b.inactive&&!isSuper(who))throw Error('僅限 PA Party總裁');
  if(!['metadata','lyrics'].includes(b.searchMode||'metadata')||String(b.language||'').length>100||String(b.performerType||'').length>100)throw Error('共同曲庫篩選不正確');
  const r=await api('/rest/v1/rpc/'+(b.inactive?'papa_catalog_inactive_search':'papa_catalog_search_filtered_v2'),{query_text:q,page_limit:page.limit,page_offset:page.offset,room_id:room?.id||null,...(b.inactive?{}:{language_filter:b.language||null,performer_filter:b.performerType||null,search_mode:b.searchMode||'metadata',requested_space:room?.spaceId||who?.spaceId||'space-001',membership_filter:checkedMembership(b.membership),sort_order:checkedListSort(b.sort),version_filter:String(b.versionKind||'').slice(0,100),version_label_filter:checkedVersionLabel(b.versionLabel)})});
  return {items:(r.rows||[]).map((x:any)=>({...x,variantId:x.id})),total:r.total||0,hasMore:!!r.hasMore,filters:r.filters};
 }
 if(op==='catalogReviewList'){
  if(b.status==='families'){
   if(!isManager(who))throw Error('請先登入主播管理');
   const room=isSuper(who)&&!b.streamer?null:await catalogRoom(who,b.streamer||who.streamer_id||'papa',true);
   if([b.q,b.language,b.versionKind].some(v=>String(v||'').length>100))throw Error('共同曲庫篩選不正確');
   const r=await api('/rest/v1/rpc/papa_catalog_families_page_v4_in_space',{query_text:String(b.q||''),
    lyrics_filter:(isSuper(who)?['all','with','without','proposals']:['all','with','without']).includes(b.lyricsFilter)?b.lyricsFilter:'all',
    language_filter:String(b.language||''),version_filter:String(b.versionKind||''),viewer_room:room?.id||null,requested_space:room?room.spaceId||'space-001':null,
    page_limit:page.limit,page_offset:page.offset,membership_filter:checkedMembership(b.membership),sort_order:checkedListSort(b.sort),version_label_filter:checkedVersionLabel(b.versionLabel)});
   // 總裁打開第一頁時順便帶回要她看的前 3 首和幾個數字，不用另外再查一次。
   const look=isSuper(who)&&b.withAuto===true&&!page.offset?await api('/rest/v1/rpc/papa_catalog_check_page',{page_limit:3,page_offset:0}).catch(()=>null):null;
   // 還有沒查完的（例如 Apple 剛好連不上）：她一打開這頁就叫伺服器接著查。定時器 5 天才看一次。
   if(look?.summary?.queued||look?.summary?.oldQueued)await api('/rest/v1/rpc/papa_catalog_check_kick',{}).catch(()=>null);
   return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore,filters:r.filters,...(look?{auto:look.summary||{},checks:look.rows||[],stuck:look.stuck||[]}:{})};
  }
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(['singles','duplicates','families'].includes(b.status)){
   const r=await api('/rest/v1/rpc/'+(b.status==='duplicates'?'papa_catalog_review_page_matches':'papa_catalog_review_page'),{section:b.status,query_text:String(b.q||'').slice(0,100),language_name:String(b.language||'').slice(0,100),page_limit:page.limit,page_offset:page.offset,chosen_group:b.groupId||null});
   return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore,counts:r.counts};
  }
  const status=['pending','approved','rejected','removed','history'].includes(b.status)?b.status:'pending';
  if(status==='history'){const r=await api('/rest/v1/rpc/papa_event_page_v2',{room_id:'__global__',page_number:Math.floor(page.offset/50),include_global:true,module_filter:'shared_catalog',page_limit:page.limit,page_offset:page.offset});return {items:r.rows.map((x:any)=>({...x,actorId:x.actor_role,createdAt:x.created_at,title:x.after_data?.titles?.join('、')||x.after_data?.details?.title,details:x.after_data})),total:r.total||0,hasMore:r.hasMore};}
  const r=await api('/rest/v1/rpc/papa_catalog_review_feed',{status,query_text:String(b.q||'').trim().slice(0,100),page_limit:page.limit,page_offset:page.offset});
  return {items:r.rows||[],total:r.total||0,hasMore:!!r.hasMore};
 }
 if(op==='catalogReview'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  const decisions=['confirm_same','different_versions','independent','approve_new','link_variant','create_variant','reject','remove','unlink'];
  if(!decisions.includes(b.decision))throw Error('此審核操作尚未開放');
  const ids=Array.isArray(b.candidateIds)?[...new Set(b.candidateIds)].filter(catalogUuid).slice(0,50):[];
  if(!ids.length||ids.length!==b.candidateIds?.length)throw Error('請選擇有效候選歌曲（最多 50 首）');
  const sources=b.expectedSources;
  if(!sources||typeof sources!=='object'||Array.isArray(sources)||ids.some((id:any)=>typeof sources[id]!=='string'||!/^[a-f0-9]{32}$/.test(sources[id])))throw Error('候選資料已更新，請重新選取後審核');
  const targetVariant=b.variantId==null?null:catalogUuid(b.variantId)?b.variantId:null;
  const targetFamily=b.familyId==null?null:catalogUuid(b.familyId)?b.familyId:null;
  if(b.variantId!=null&&!targetVariant||b.familyId!=null&&!targetFamily)throw Error('共同歌曲識別碼錯誤');
  if(b.lyricsSource!=null&&(!catalogUuid(b.lyricsSource)||!ids.includes(b.lyricsSource))||b.sharedBody!=null&&(typeof b.sharedBody!=='string'||b.sharedBody.length>100000))throw Error('歌詞來源不正確');
  if(b.pageReview===true){
   const updates=b.expectedUpdates;
   if(!['link_variant','independent','confirm_same','different_versions','create_variant'].includes(b.decision)||ids.some((id:any)=>typeof updates?.[id]!=='string'||!Number.isFinite(Date.parse(updates[id]))))throw Error('候選資料已更新，請重新預覽');
   return await api('/rest/v1/rpc/papa_catalog_review_page_submit',{decision:b.decision,candidate_ids:ids,expected_sources:sources,expected_updates:Object.fromEntries(ids.map((id:any)=>[id,updates[id]])),actor_id:catalogActor(who),target_variant:targetVariant,options:Object.fromEntries(Object.entries(b).filter(([k])=>['automatic','familyId','commonMetadata','variantMetadata','variantDetails','lyricsSource','sharedBody','variantLabel'].includes(k)))});
  }
  if(b.decision==='confirm_same'&&b.variantDetails){
   if(typeof b.variantDetails!=='object'||Array.isArray(b.variantDetails)||Object.entries(b.variantDetails).some(([key,value])=>
    !['versionKind','performerDetail','versionNote'].includes(key)||typeof value!=='string'||value.length>(key==='versionNote'?500:key==='versionKind'?80:300)))throw Error('版本資料不正確');
   return await api('/rest/v1/rpc/papa_catalog_review_same_full',{candidate_ids:ids,
    expected_sources:Object.fromEntries(ids.map((id:any)=>[id,sources[id]])),actor_id:catalogActor(who),
    common_metadata:b.commonMetadata||{},variant_details:b.variantDetails,lyrics_source:b.lyricsSource||null,shared_body:b.sharedBody??null});
  }
  if(b.decision==='different_versions'&&b.variantMetadata){
   if(!b.variantMetadata||typeof b.variantMetadata!=='object'||Array.isArray(b.variantMetadata)||
    Object.keys(b.variantMetadata).some(id=>!ids.includes(id)))throw Error('版本資料不正確');
   return await api('/rest/v1/rpc/papa_catalog_review_versions',{candidate_ids:ids,
    expected_sources:Object.fromEntries(ids.map((id:any)=>[id,sources[id]])),actor_id:catalogActor(who),
    common_metadata:b.commonMetadata||{},variant_metadata:b.variantMetadata,target_family:targetFamily});
  }
  if(!['reject','remove','unlink'].includes(b.decision))return await api('/rest/v1/rpc/papa_catalog_review_selected',{decision:b.decision,candidate_ids:ids,expected_sources:Object.fromEntries(ids.map((id:any)=>[id,sources[id]])),actor_id:catalogActor(who),target_family:targetFamily,target_variant:targetVariant,common_metadata:{...(b.commonMetadata||{}),...(b.variantLabel?{versionLabel:String(b.variantLabel).slice(0,100)}:{})},lyrics_source:b.lyricsSource||null,shared_body:b.sharedBody??null,version_labels:b.versionLabels||{}});
  return await api('/rest/v1/rpc/papa_catalog_review_v2',{decision:b.decision,candidate_ids:ids,target_variant:targetVariant,target_family:targetFamily,version_label:String(b.variantLabel||'').slice(0,100),actor_id:catalogActor(who),expected_sources:Object.fromEntries(ids.map((id:any)=>[id,sources[id]])),common_metadata:b.commonMetadata||{}});
 }
 if(op==='catalogTemplates'){
  if(!isManager(who))throw Error('請先登入管理');
  const [languages,performerTypes]=await Promise.all([
   api('/rest/v1/papa_catalog_languages?select=id,name,sort_order,active&order=sort_order.asc,id.asc&limit=100'),
   api('/rest/v1/papa_catalog_performer_types?select=id,name,sort_order,active&order=sort_order.asc,id.asc&limit=100')
  ]);
  return {languages:languages.filter((x:any)=>!x.name.startsWith('已合併至華語')),performerTypes};
 }
 if(op==='catalogTemplateChange'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  const actions:any={create:'create',update:'update',rename:'update',reorder:'update',enable:'activate',disable:'deactivate'};
  if(!['language','performerType'].includes(b.kind)||!actions[b.action])throw Error('模板操作不正確');
  const id=b.action==='create'?'custom_'+crypto.randomUUID().replaceAll('-',''):String(b.id||'');
  if(!/^[a-z0-9_-]{1,100}$/.test(id)||b.name!=null&&(typeof b.name!=='string'||b.name.length>100)||b.sortOrder!=null&&!Number.isInteger(b.sortOrder))throw Error('模板內容不正確');
  return await api('/rest/v1/rpc/papa_catalog_template_change',{kind:b.kind==='performerType'?'performer_type':'language',action:actions[b.action],template_id:id,template_name:b.name==='國語'?'華語':b.name||null,sort_order:b.sortOrder??null,active:b.active??null,actor_id:catalogActor(who)});
 }
 if(op==='catalogLyrics'){
  if(!isManager(who))throw Error('歌詞僅供主播與總裁查看');
  if(b.includeHistory&&!isSuper(who))throw Error('僅限 PA Party總裁查看共同歌詞歷史');
  const room=who?.role==='streamer_admin'?await catalogRoom(who,b.streamer||who.streamer_id,true):b.streamer?await catalogRoom(who,b.streamer,true):null;
  if(who?.role==='streamer_admin'&&!b.streamerSongId)throw Error('請先選擇自己的歌曲');
  // The RPC resolves a room song against its current source hash. Do not trust
  // a raw link (or caller-supplied variant) after a local metadata edit.
  const roomSong=room&&typeof b.streamerSongId==='string'&&b.streamerSongId.length>0&&b.streamerSongId.length<=200;
  const variantId=roomSong?null:b.variantId;
  if(variantId&&!catalogUuid(variantId)||!variantId&&!roomSong)throw Error('共同版本識別碼錯誤');
  const r=await api('/rest/v1/rpc/papa_catalog_get_lyrics',{variant_id:variantId||null,room_id:room?.id||null,song_id:b.streamerSongId||null});
  const resolvedVariant=r.variantId||null;
  if(b.sharedOnly){if(!roomSong||!resolvedVariant)throw Error('這首尚未連結共同歌詞');return {...await api('/rest/v1/rpc/papa_catalog_get_lyrics',{variant_id:resolvedVariant,room_id:null,song_id:null}),linked:true,variantId:resolvedVariant};}
  if(b.includeHistory){if(!resolvedVariant)throw Error('這首尚未連結共同歌詞');const history=await api('/rest/v1/rpc/papa_catalog_lyric_history',{variant_id:resolvedVariant,page_limit:page.limit,page_offset:page.offset});return {...r,linked:true,variantId:resolvedVariant,history:history.rows||[],historyTotal:history.total||0,historyHasMore:!!history.hasMore};}
  return {...r,linked:!!resolvedVariant,variantId:resolvedVariant};
 }
 if(op==='catalogLyricSave'){
  if(!isSuper(who))throw Error('僅限 PA Party總裁');
  if(!catalogUuid(b.variantId)||typeof b.body!=='string'||b.body.length>100000)throw Error('歌詞內容不正確');
  return await api('/rest/v1/rpc/papa_catalog_save_lyric',{variant_id:b.variantId,body:b.body,actor_id:catalogActor(who),active:b.active!==false});
 }
 if(op==='catalogLyricChoice'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  if(!['shared','copy','own'].includes(b.mode)||typeof b.streamerSongId!=='string'||!b.streamerSongId)throw Error('歌詞模式或歌曲錯誤');
  if(typeof b.body!=='string'&&b.body!=null||String(b.body||'').length>100000||String(b.privateNote||'').length>5000)throw Error('歌詞或註記過長');
  return await api('/rest/v1/rpc/papa_catalog_lyric_choice',{room_id:room.id,song_id:b.streamerSongId,mode:b.mode,body:b.body??null,private_note:b.privateNote??null,actor_id:catalogActor(who)});
 }
 if(op==='catalogBatchAdd'){
  if(!isManager(who))throw Error('請先登入主播管理');
  const room=await catalogRoom(who,b.streamer||who.streamer_id,true);
  const ids=Array.isArray(b.variantIds)?[...new Set(b.variantIds)].filter(catalogUuid).slice(0,50):[];
  if(!ids.length||ids.length!==b.variantIds?.length||!['shared','copy','own'].includes(b.lyricsMode))throw Error('請選擇有效歌曲與歌詞模式（最多 50 首）');
  return await api('/rest/v1/rpc/papa_catalog_batch_add',{room_id:room.id,variant_ids:ids,lyrics_mode:b.lyricsMode,actor_id:catalogActor(who)});
 }
 throw Error('未知共同曲庫操作');
}

// 一批最多 100 首。有曲庫編號的只收編號；沒有的收歌名、歌手和主播自己寫的欄位，其他一律不收。
function checkedImportItems(items:any){
 if(!Array.isArray(items)||!items.length||items.length>100)throw Error('一次最多匯入 100 首');
 const text=(value:any,max:number)=>typeof value==='string'?value.trim().slice(0,max):'',seen=new Set();
 return items.map((x:any)=>{
  if(!x||typeof x!=='object'||Array.isArray(x)||!Number.isSafeInteger(x.k)||x.k<0||seen.has(x.k)||x.v!=null&&!catalogUuid(x.v)||x.tags!=null&&(!Array.isArray(x.tags)||x.tags.length>20||x.tags.some((t:any)=>typeof t!=='string')))throw Error('匯入資料不正確');
  seen.add(x.k);const extra:any={...(x.tags?{tags:x.tags.map((t:any)=>text(t,50)).filter(Boolean)}:{}),...(x.isNew===true?{isNew:true}:{}),...(text(x.murmur,40)?{murmur:text(x.murmur,40)}:{})};
  if(x.v!=null)return {k:x.k,v:x.v,...extra};
  const title=text(x.title,200),artist=text(x.artist,200);if(!title||!artist)throw Error('有歌少了歌名或歌手，請補上再加');
  return {k:x.k,title,artist,lang:text(x.lang,20),type:text(x.type,20),version:text(x.version,120),...extra};
 });
}
function checkedMembership(value:any){if(value===undefined)return 'all';if(!['all','added','missing'].includes(value))throw Error('歌本篩選不正確');return value;}
function checkedVersionLabel(value:any){if(value===undefined)return '';if(typeof value!=='string'||value.length>120)throw Error('版本名稱不正確');return value;}
function checkedTagMatch(value:any){if(!['any','all'].includes(value))throw Error('標籤篩選不正確');return value;}
