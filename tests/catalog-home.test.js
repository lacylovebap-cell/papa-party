// 共同曲庫頁（12.26-CAT.1）：畫面文字、按鈕送出的內容、主播看不到總裁的東西、慢回來的資料不會蓋掉新的。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createCatalogHome,rowFacts,recentText,fixResult,versionName,isPlain,songName,whose,shortTime} from '../src/catalog-home.js';

const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain=v=>JSON.parse(JSON.stringify(v));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
// 只有這一頁會用到的一點點畫面：記得現在開著的視窗、表單的選項、綁了哪些事件。
function setup({president=true,reply={},offline=false,confirm=true}={}){
 const calls=[],toasts=[],modals=[],added=[],reported=[];let templates=null,identity='a',refreshed=0;
 const node=()=>({innerHTML:'',textContent:'',dataset:{},hidden:false,isConnected:true,open:false,handlers:{},closed:0,close(){this.open=false;this.closed++;},addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);},querySelector:()=>null,querySelectorAll:()=>[],focus(){}});
 const dialog=node(),find=node(),input=Object.assign(node(),{value:''}),people=node(),result=node();let form=null;
 const doc={activeElement:null,head:{append(){}},createElement:()=>node(),addEventListener(){},querySelector(sel){
  if(sel==='#dialog')return dialog;if(sel==='#modal-form')return form;if(sel==='#dialog [data-ch-find]')return find;if(sel==='#dialog [name=find]')return input;if(sel==='#dialog [data-ch-people]')return people;if(sel==='#dialog .chd-result')return result;if(sel==='#dialog [data-id=fixFind]')return dialog.fixFind??=node();return null;}};
 const home=createCatalogHome({document:doc,h,toast:m=>toasts.push(m),confirm:()=>confirm,isSuper:()=>president,offline:()=>offline,identity:()=>identity,refresh:()=>refreshed++,
  api:async body=>{calls.push(body);const r=typeof reply==='function'?reply(body,calls):reply[body.op];const v=await(typeof r==='function'?r(body):r);if(v instanceof Error)throw v;return v===undefined?{}:v;},
  modal:(title,body,submit,label)=>{dialog.open=true;form=submit?Object.assign(node(),{elements:{pick:{},how:{value:/value="same" checked/.test(body)?'same':'versions'},artist:{value:(body.match(/name="artist"[^>]*value="([^"]*)"/)||[])[1]??''},versionLabel:{value:(body.match(/name="versionLabel"[^>]*value="([^"]*)"/)||[])[1]??''},performerType:{value:''}}}):null;modals.push({title,body,submit,label});},
  field:(name,label,value='')=>'<input name="'+name+'" value="'+h(value)+'">',area:(name,label,value='')=>'<textarea name="'+name+'">'+h(value)+'</textarea>',check:(name,label,on)=>'<input type="checkbox" name="'+name+'" '+(on?'checked':'')+'>',
  nativeSelect:(name,label,options,value)=>'<select name="'+name+'">'+options.map(([id,text])=>'<option value="'+h(id)+'" '+(id===value?'selected':'')+'>'+h(text)+'</option>').join('')+'</select>',
  songLabel:s=>s.title+'－'+s.artist,streamerName:id=>({papa:'怕怕',tree:'樹兒'})[id]||'',templates:()=>templates,setTemplates:t=>{templates=t;},addRows:(rows,done)=>{added.push(rows);return done(rows.map(r=>r.variantId));},practice:async()=>true,report:row=>reported.push(row),eventText:row=>'<'+row.action+'>'});
 return {home,calls,toasts,modals,added,reported,dialog,find,people,result,get form(){return form;},get modal(){return modals.at(-1);},get refreshed(){return refreshed;},setIdentity:v=>{identity=v;},
  pick:value=>{for(const fn of form.handlers.change||[])fn({target:{name:'pick',value}});},open:async()=>{home.html();await tick();await tick();return home.html();}};
}
const families=(...list)=>({items:list.map(([id,title,...variants])=>({id,title,variants:variants.map(v=>({variantId:v.id,familyId:id,title,versionKind:'original',versionLabel:'',language:'華語',performerType:'男歌手',streamerCount:1,updatedAt:'t-'+v.id,...v}))})),total:list.length,filters:{languages:['華語','台語']}});
const xmas=families(['f1','聖誕結',{id:'v1',artist:'陳奕迅'},{id:'v2',artist:'張碧晨',versionLabel:'翻唱',performerType:'女歌手'}],['f2','稻香',{id:'v3',artist:'周杰倫',alreadyAdded:true}]);

test('打開只讀一次；總裁看得到自動整理了幾首，主播看不到',async()=>{
 const u=setup({reply:{catalogReviewList:{...xmas,auto:{total:48,unsure:1,waiting:2,issues:1}}}}),html=await u.open();
 assert.equal(u.calls.length,1,'打開一頁只有一次讀取');assert.deepEqual(plain(u.calls[0]),{op:'catalogReviewList',status:'families',withAuto:true,q:'',language:'',versionKind:'',versionLabel:'',membership:'all',sort:'newest',lyricsFilter:'all',limit:20,offset:0,management:true});
 assert.match(html,/還有 2 首新歌，AI 正在看/);assert.doesNotMatch(html,/整理好了/,'AI 還沒看完就不說都好了');assert.match(html,/最近新加 48 首/);assert.match(html,/主播回報 1 則/);assert.match(html,/data-id="menu"/);
 const calm=setup({reply:{catalogReviewList:{...xmas,auto:{total:48,unsure:0,waiting:0,issues:0}}}}),done=await calm.open();assert.match(done,/✓ 新歌都自動整理好了/);assert.doesNotMatch(done,/AI 正在看|主播回報/);
 u.home.html();u.home.html();await tick();assert.equal(u.calls.length,1,'畫面重畫不會再讀');
 calm.home.state().home.q='聖誕結';assert.doesNotMatch(calm.home.html(),/自動整理好了/,'找歌的時候只看結果');
 const s=setup({president:false,reply:{catalogReviewList:xmas}}),mine=await s.open();
 assert.doesNotMatch(mine,/自動整理|data-id="menu"|主播回報/);assert.match(mine,/我回報過的問題/);
 for(const go of ['recent','off','templates','history'])s.home.go(go);assert.equal(s.home.state().section,'home','主播不能切到總裁的畫面');
 for(const verb of ['fix','edit','lyrics','merge','off','adopt','tplAdd'])await s.home.act(verb,'v1');assert.equal(s.calls.length,1,'主播按不到總裁的動作');
});

test('一首的小字只寫有用的；一首只有原版就不標「原版」，有好幾個版本才標',async()=>{
 assert.deepEqual(rowFacts({performerType:'女歌手',language:'華語',streamerCount:3}),['女歌手','3 位主播在唱']);
 assert.deepEqual(rowFacts({performerType:'其他',language:'台語',streamerCount:0}),['台語','還沒有主播在唱']);
 assert.equal(versionName({versionLabel:'',versionKind:'cover'}),'翻唱');assert.equal(versionName({versionLabel:'可愛版'}),'可愛版');assert.ok(isPlain({versionLabel:'原唱'}));assert.equal(songName({title:'知足',artist:'梁靜茹',versionLabel:'翻唱'}),'《知足》梁靜茹（翻唱）');assert.equal(whose({title:'知足',artist:'梁靜茹',versionLabel:'翻唱'}),'梁靜茹的《知足》（翻唱）');assert.equal(whose({title:'知足'}),'《知足》');
 const u=setup({reply:{catalogReviewList:xmas}}),html=await u.open(),[multi,one]=html.split('<section').slice(1);
 assert.match(multi,/原版/);assert.match(multi,/翻唱/);assert.doesNotMatch(one,/原版/);assert.match(one,/✓ 我有了/);assert.doesNotMatch(one,/data-id="add"/);
 await u.home.act('song','v1');assert.match(u.modal.body,/陳奕迅<\/b> <span class="ch-ver">原版/);await u.home.act('song','v3');assert.doesNotMatch(u.modal.body,/原版/,'單獨一首的可能是翻唱，不替它說是原版');
 const two=setup({reply:{catalogReviewList:families(['f','原來你什麼都不要',{id:'a',artist:'張惠妹'},{id:'b',artist:'迪克牛仔'}])}});assert.doesNotMatch(await two.open(),/原版/,'兩個都沒寫版本，就不說誰是原版');await two.home.act('song','b');assert.doesNotMatch(two.modal.body,/原版/);
});

test('歌名、歌手裡的特殊字元只當文字；清單裡不會出現歌詞',async()=>{
 const u=setup({reply:{catalogReviewList:families(['f','<img src=x>',{id:'v"1',artist:'<b>壞</b>',lyrics:'PRIVATE_LYRICS'}])}}),html=await u.open();
 assert.doesNotMatch(html,/<img|<b>壞|PRIVATE_LYRICS/);assert.match(html,/&lt;img src=x&gt;/);assert.match(html,/data-v="v&quot;1"/);
});

test('慢回來的舊搜尋不會蓋掉新的',async()=>{
 const waits=[],u=setup({reply:{catalogReviewList:()=>new Promise(resolve=>waits.push(resolve))}});u.home.html();await tick();
 u.home.state().home.q='野心家';const second=u.home.act('again');await tick();
 waits[1](families(['new','野心家',{id:'n',artist:'張靚穎'}]));await second;waits[0](families(['old','舊的',{id:'o',artist:'甲'}]));await tick();await tick();
 const html=u.home.html();assert.match(html,/野心家/);assert.doesNotMatch(html,/舊的/);
});

test('換帳號或換主播就重新開始，不留上一位的搜尋和勾選',async()=>{
 const u=setup({reply:{catalogReviewList:xmas}});await u.open();Object.assign(u.home.state().home,{q:'聖誕',picking:true});await u.home.act('pickPage');assert.equal(u.home.state().home.picked.size,3,'總裁可以選已經有的（合併用）');
 u.setIdentity('b');u.home.html();assert.equal(u.home.state().home.q,'');assert.equal(u.home.state().home.picked.size,0);await tick();assert.equal(u.calls.length,2);
});

test('一次選好幾首：換頁還記得，已經有的不會重複加',async()=>{
 const pages=[xmas,families(['f3','愛很簡單',{id:'v4',artist:'陶喆'}])],u=setup({president:false,reply:{catalogReviewList:b=>({...pages[b.offset/20],total:21,hasMore:!b.offset})}});await u.open();
 await u.home.act('picking');await u.home.act('song','v1');await u.home.act('song','v3');assert.deepEqual([...u.home.state().home.picked.keys()],['v1'],'主播選不到已經有的');
 await u.home.act('page','1');await u.home.act('song','v4');assert.match(u.home.html(),/選了 2 首/);await u.home.act('pickAdd');
 assert.deepEqual(u.added[0].map(r=>[r.variantId,r.title]),[['v1','聖誕結'],['v4','愛很簡單']]);assert.equal(u.home.state().home.picked.size,0);assert.equal(u.home.state().home.picking,false);
});

test('頁碼：Enter／跳頁只收正整數，超過就到最後一頁，不會多讀',async()=>{
 const u=setup({reply:{catalogReviewList:{...xmas,total:41,hasMore:true}}}),html=await u.open();assert.match(html,/data-ch-page/);assert.match(html,/跳頁/);assert.match(html,/共 3 頁/);
 await u.home.act('page','1');assert.equal(u.calls.at(-1).offset,20);await u.home.act('page','99');assert.equal(u.calls.at(-1).offset,40);await u.home.act('page','-99');assert.equal(u.calls.at(-1).offset,0);
 await assert.rejects(u.home.act('jump'),/第幾頁/);assert.equal(u.calls.length,4);
});

test('最近整理：每一種都用一句白話講清楚',()=>{
 const v={title:'聖誕結',artist:'張碧晨',versionLabel:'翻唱'},beside={title:'聖誕結',artist:'陳奕迅'};
 assert.equal(recentText({rule:'new',title:'稻香',artist:'周杰倫',variant:{title:'稻香',artist:'周杰倫'}}),'新歌，曲庫原本沒有');
 assert.equal(recentText({rule:'new',title:'勇氣',artist:'棉子',variant:{title:'勇氣',artist:'棉子'},beside:{title:'勇氣',artist:'梁靜茹'}}),'曲庫也有梁靜茹的《勇氣》，歌手不同，分開放');
 assert.equal(recentText({rule:'cover',title:'聖誕結',artist:'陳奕迅',variant:v,beside}),'跟陳奕迅的《聖誕結》是同一首歌，放在一起了，標「翻唱」');
 assert.equal(recentText({rule:'same',title:'稻香',artist:'周杰倫',variant:{title:'稻香',artist:'周杰倫'}}),'曲庫本來就有這首');
 assert.equal(recentText({rule:'same',title:'告白氣求',artist:'周杰倫',variant:{title:'告白氣球',artist:'周杰倫'}}),'曲庫本來就有，就是周杰倫的《告白氣球》');
 assert.match(recentText({rule:'unsure',title:'秘密',artist:'甲',variant:{title:'秘密',artist:'甲'},beside:{title:'秘密',artist:'張震嶽'}}),/跟張震嶽的《秘密》很像，AI 不確定/);
 assert.match(recentText({rule:'fix',variant:v}),/改了錯字/);assert.match(recentText({rule:'skip'}),/沒有放進曲庫/);assert.match(recentText({rule:'off'}),/拿掉過/);assert.match(recentText({rule:'new'}),/不在曲庫/);
});

test('最近整理：沒有不確定的歌，就不放那顆按鈕',async()=>{
 const make=unsure=>setup({reply:{catalogReviewList:xmas,catalogRecent:{items:[],total:0,summary:{total:0,same:0,unsure,waiting:0,issues:0}}}}),none=make(0);await none.open();none.home.go('recent');await tick();assert.doesNotMatch(none.home.html(),/AI 不確定的/);assert.match(none.home.html(),/本來就有的/);
 const some=make(2);await some.open();some.home.go('recent');await tick();assert.match(some.home.html(),/AI 不確定的 2/);
});

test('時間寫短：今天、昨天、月/日；隔年才寫年份',()=>{
 const now=Date.parse('2026-12-26T02:00:00+08:00');
 assert.equal(shortTime('2026-12-26T01:35:00+08:00',now),'今天 01:35');assert.equal(shortTime('2026-12-25T17:40:06Z',now),'今天 01:40');assert.equal(shortTime('2026-12-25T00:05:00+08:00',now),'昨天 00:05');
 assert.equal(shortTime('2026-12-04T09:00:00+08:00',now),'12/4 09:00');assert.equal(shortTime('2025-12-04T09:00:00+08:00',now),'2025/12/4 09:00');assert.equal(shortTime('壞掉',now),'');
});

const fixReply={catalogReviewList:xmas,catalogRecent:{items:[],total:0,summary:{}},catalogTemplates:{performerTypes:[{id:'female',name:'女歌手',active:true},{id:'x',name:'不給選的',active:false}],languages:[]},
 catalogRedecideOptions:()=>({row:{id:'c1',streamerId:'tree',title:'聖誕結',artist:'陳奕迅',versionLabel:'張碧晨',updatedAt:'precise-token'},alone:false,items:[{variantId:'v2',familyId:'f1',title:'聖誕結',artist:'張碧晨',versionLabel:'翻唱',performerType:'女歌手',current:true},{variantId:'v1',familyId:'f1',title:'聖誕結',artist:'陳奕迅',versionLabel:''},{variantId:'z',familyId:'f9',title:'聖誕結',artist:'別人'}]})};
test('改這一首：先選才能送出，送出的內容跟選的一樣，帶著打開時的版本',async()=>{
 const u=setup({reply:fixReply});await u.open();await u.home.act('fix','c1');
 assert.match(u.modal.body,/樹兒的歌本寫的是/);assert.match(u.modal.body,/版本「張碧晨」/);assert.match(u.modal.body,/現在/);assert.match(u.modal.body,/就是陳奕迅的《聖誕結》/);assert.match(u.modal.body,/都不是，是另一首歌/);assert.doesNotMatch(u.modal.body,/不給選的/);
 await assert.rejects(u.modal.submit(new Map()),/先選/);u.pick('v2');await assert.rejects(u.modal.submit(new Map()),/先選/);assert.equal(u.calls.filter(c=>c.op==='catalogRedecide').length,0,'現在就是這樣的不用送');
 u.pick('v1');assert.match(u.modal.body,/曲庫會把樹兒的這首算成陳奕迅的《聖誕結》。/);await u.modal.submit(new Map());
 assert.deepEqual(plain(u.calls.find(c=>c.op==='catalogRedecide')),{op:'catalogRedecide',candidateId:'c1',expectedUpdated:'precise-token',decision:'link_variant',variantId:'v1',management:true});assert.equal(u.refreshed,1);
});
test('改這一首：同一首歌的別的版本要寫誰唱的和版本；另一首歌可以不寫版本',async()=>{
 const u=setup({reply:fixReply});await u.open();await u.home.act('fix','c1');u.pick('new:f1');assert.match(u.modal.body,/name="artist"/);
 await assert.rejects(u.modal.submit(new Map([['artist',''],['versionLabel','翻唱']])),/誰唱的/);await assert.rejects(u.modal.submit(new Map([['artist','張碧晨'],['versionLabel','']])),/什麼版本/);
 await u.modal.submit(new Map([['artist',' 張碧晨 '],['versionLabel','翻唱'],['performerType','女歌手']]));
 assert.deepEqual(plain(u.calls.find(c=>c.op==='catalogRedecide')),{op:'catalogRedecide',candidateId:'c1',expectedUpdated:'precise-token',decision:'create_variant',familyId:'f1',variantLabel:'翻唱',commonMetadata:{artist:'張碧晨',performerType:'女歌手'},management:true});
 const w=setup({reply:fixReply});await w.open();await w.home.act('fix','c1');w.pick('alone');await w.modal.submit(new Map([['artist','陳奕迅'],['versionLabel','原版'],['performerType','']]));
 assert.deepEqual(plain(w.calls.find(c=>c.op==='catalogRedecide')),{op:'catalogRedecide',candidateId:'c1',expectedUpdated:'precise-token',decision:'independent',variantLabel:'',commonMetadata:{artist:'陳奕迅'},management:true});
});
test('本來就單獨一首的新歌：不會再叫你選「是另一首歌」；結果用一句話講清楚',async()=>{
 const u=setup({reply:{...fixReply,catalogRedecideOptions:{row:{id:'c2',streamerId:'papa',title:'雞蛋搖滾',artist:'圈圈寶貝',versionLabel:'',updatedAt:'t'},alone:true,items:[{variantId:'e',familyId:'fe',title:'雞蛋搖滾',artist:'圈圈寶貝',current:true}]}}});await u.open();await u.home.act('fix','c2');
 assert.match(u.modal.body,/曲庫沒有的新歌，單獨放/);assert.doesNotMatch(u.modal.body,/是另一首歌|別的版本/);assert.match(u.modal.body,/曲庫裡有，我自己找/);
 const items=[{variantId:'a',familyId:'f',title:'知足',artist:'五月天',current:true},{variantId:'b',familyId:'g',title:'知足',artist:'甲'}],row={title:'知足'};
 assert.equal(fixResult({row,name:'樹兒',pick:'',items,draft:{}}),'');assert.match(fixResult({row,name:'樹兒',pick:'a',items,draft:{}}),/不用改/);assert.equal(fixResult({row,name:'樹兒',pick:'new:f',items,draft:{artist:'梁靜茹',versionLabel:'翻唱'}}),'曲庫的《知足》會多一個「梁靜茹 · 翻唱」，樹兒的這首就算這個。');
});

const variant=(id,familyId,title,artist,extra={})=>({variantId:id,familyId,title,artist,versionLabel:'',versionKind:'original',active:true,updatedAt:'t-'+id,...extra});
test('合併：每一筆都帶版本時間；不同人唱的預設放在一起、整首一起搬',async()=>{
 const info={a:variant('a','fa','消息','張宇'),b:variant('b','fb','消息','張宇'),c:variant('c','fc','消息','別人')};
 const u=setup({reply:{catalogReviewList:b=>b.q==='消息'?families(['fc','消息',{id:'c',artist:'別人'},{id:'c2',artist:'別人',versionLabel:'DJ版'}],['fa','消息',{id:'a',artist:'張宇'}]):xmas,catalogVariantInfo:b=>info[b.variantId]}});await u.open();
 for(const id of ['a','b'])u.home.state().home.picked.set(id,info[id]);await u.home.act('pickMerge');assert.match(u.modal.body,/value="same" checked/);
 await u.modal.submit(new Map([['how','same'],['keep','b']]));assert.deepEqual(plain(u.calls.find(c=>c.op==='catalogMergeSame')),{op:'catalogMergeSame',variantIds:['a','b'],targetVariant:'b',expectedVersions:{a:'t-a',b:'t-b'},management:true});assert.equal(u.home.state().home.picked.size,0);
 for(const id of ['a','c'])u.home.state().home.picked.set(id,info[id]);await u.home.act('pickMerge');assert.match(u.modal.body,/value="versions" checked/);await u.modal.submit(new Map([['how','versions'],['keep','a']]));
 const moved=u.calls.find(c=>c.op==='catalogGovernance');assert.equal(moved.action,'merge_family');assert.equal(moved.targetFamilyId,'fa');assert.deepEqual(plain(moved.variantIds),['c','c2'],'這首原本的別的版本也一起過去');assert.deepEqual(plain(moved.expectedVersions),{c:'t-c',c2:'t-c2'});
});
test('改資料：沒動的語言和類型不送，版本時間一起送；改了版本名稱，原本的版本種類不會殘留',async()=>{
 const row=variant('v1','f1','Song','Singer',{language:'舊分類',versionLabel:'翻唱',versionKind:'cover',performerDetail:'duet',versionNote:'keep',suggestedTags:['抒情']}),u=setup({reply:{catalogReviewList:xmas,catalogVariantInfo:row,catalogTemplates:{languages:[{id:'zh',name:'華語',active:true}],performerTypes:[]},catalogGovernance:{sync:{synced:2,conflicts:1}}}});await u.open();await u.home.act('edit','v1');
 assert.match(u.modal.body,/舊分類/);const keep=[['languageId','__keep__'],['performerTypeId','__keep__'],['performerDetail','duet'],['versionNote','keep'],['suggestedTags','抒情']];
 await u.modal.submit(new Map([['title','New'],['artist','Singer'],['versionLabel','翻唱'],...keep]));let sent=u.calls.find(c=>c.op==='catalogGovernance');
 assert.deepEqual(plain(sent),{op:'catalogGovernance',action:'update_variant',variantIds:['v1'],metadata:{title:'New',artist:'Singer',versionLabel:'翻唱'},details:{versionKind:'cover',performerDetail:'duet',versionNote:'keep',suggestedTags:'抒情'},expectedVersions:{v1:'t-v1'},management:true});
 assert.match(u.toasts.at(-1),/2 位主播的歌本一起改了；1 位主播/);await u.home.act('edit','v1');await u.modal.submit(new Map([['title','Song'],['artist','Singer'],['versionLabel','DJ版'],...keep]));assert.equal(u.calls.filter(c=>c.op==='catalogGovernance').at(-1).details.versionKind,'original');
 const off=setup({offline:true,reply:{catalogVariantInfo:row,catalogTemplates:{}}});off.home.html();await off.home.act('edit','v1');await assert.rejects(off.modal.submit(new Map()),/預覽模式/);
});
test('從曲庫拿掉要先確認；按取消就什麼都不送',async()=>{
 const no=setup({confirm:false,reply:{catalogReviewList:xmas}});await no.open();await no.home.act('off','v1');assert.equal(no.calls.length,1);
 const u=setup({reply:{catalogReviewList:xmas}});await u.open();await u.home.act('off','v1');assert.deepEqual(plain(u.calls[1]),{op:'catalogGovernance',action:'update_variant',variantIds:['v1'],metadata:{active:false},expectedVersions:{v1:'t-v1'},management:true});
});
test('誰在唱：寫主播的名字，不會出現代號；主播沒有「不是這首」',async()=>{
 const rooms={items:[{streamerId:'uuid-secret',streamerName:'咪醬',songs:[{title:'Honey',artist:'歌手',candidateId:'c9'}]},{streamerId:'papa',songs:[{title:'Honey',artist:'歌手',hidden:true}]}],total:2};
 const u=setup({reply:{catalogReviewList:xmas,catalogRooms:rooms}});await u.open();await u.home.act('people','v1');assert.match(u.people.innerHTML,/咪醬/);assert.match(u.people.innerHTML,/怕怕（藏起來了）/);assert.doesNotMatch(u.people.innerHTML,/uuid-secret|>papa/);assert.match(u.people.innerHTML,/data-id="fix" data-v="c9"/);
 const s=setup({president:false,reply:{catalogReviewList:xmas,catalogRooms:rooms}});await s.open();await s.home.act('people','v1');assert.doesNotMatch(s.people.innerHTML,/data-id="fix"/);
});
test('主播回報、語言類型、變更紀錄都看得懂，也只當文字',async()=>{
 const u=setup({reply:{catalogReviewList:b=>b.status==='history'?{items:[{action:'update_variant',createdAt:'2026-12-04T01:00:00Z'}],total:1}:{...xmas,auto:{issues:1}},catalogIssues:{items:[{id:'i1',title:'循跡',issueType:'version_type',description:'<i>',status:'pending',streamerId:'tree',createdAt:'2026-12-04T01:00:00Z'}],total:1},catalogTemplates:{languages:[{id:'zh',name:'華語'},{id:'c',name:'貓語',active:false}],performerTypes:[]}}});await u.open();
 u.home.go('issues');await tick();await tick();let html=u.home.html();assert.match(html,/原唱／翻唱標錯/);assert.match(html,/樹兒/);assert.match(html,/&lt;i&gt;/);await u.home.act('issueDone','i1');assert.deepEqual(plain(u.calls.find(c=>c.op==='catalogIssueStatus')),{op:'catalogIssueStatus',issueId:'i1',status:'fixed',management:true});
 u.home.go('templates');await tick();await tick();assert.match(u.home.html(),/貓語（不給選）/);u.home.go('history');await tick();await tick();assert.match(u.home.html(),/&lt;update_variant&gt;/);
});

test('不在背景查詢：沒有定時器輪詢，也沒有待審紅點；玩家不會下載這一頁的程式',()=>{
 const page=fs.readFileSync(new URL('../src/catalog-home.js',import.meta.url),'utf8'),app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
 assert.doesNotMatch(page,/setInterval/);for(const old of ['probeCatalogPending','catalogReviewHtml','單筆待審','catalogScan','待審核'])assert.ok(!app.includes(old),old);
 assert.doesNotMatch(app,/^import .*catalog-home/m);assert.match(app,/import\('\.\/catalog-home\.js\?v=/);
});
