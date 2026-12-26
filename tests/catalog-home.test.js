// 共同曲庫頁（12.26-CAT.5）：畫面文字、按鈕送出的內容、主播看不到總裁的東西、慢回來的資料不會蓋掉新的。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createCatalogHome,rowFacts,recentText,fixResult,versionName,isPlain,songName,whose,shortTime,lookCard,needsType,marks} from '../src/catalog-home.js';

const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain=v=>JSON.parse(JSON.stringify(v));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
// 只有這一頁會用到的一點點畫面：記得現在開著的視窗、表單的選項、綁了哪些事件。
function setup({president=true,reply={},offline=false,confirm=true}={}){
 const calls=[],toasts=[],modals=[],added=[],reported=[];let templates=null,identity='a',refreshed=0;
 const node=()=>({innerHTML:'',textContent:'',dataset:{},hidden:false,isConnected:true,open:false,handlers:{},closed:0,close(){this.open=false;this.closed++;},addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);},querySelector:()=>null,querySelectorAll:()=>[],focus(){}});
 const dialog=node(),find=node(),input=Object.assign(node(),{value:''}),people=Object.assign(node(),{dataset:{chPeople:'v1'}}),result=node(),listeners={};let form=null,dom=false;
 // 清單裡展開「誰在唱」要用到的那一塊；其他測試不需要真的畫面
 const page=Object.assign(node(),{dataset:{ch:'home'},querySelector:sel=>['[data-ch-body]','[data-ch-top]'].includes(sel)?Object.assign(node(),{contains:()=>false}):null,querySelectorAll:sel=>sel==='[data-ch-people]'?[people]:[]});
 const doc={activeElement:null,head:{append(){}},createElement:()=>node(),addEventListener(type,fn){(listeners[type]??=[]).push(fn);},querySelector(sel){if(sel==='[data-ch]')return dom?page:null;
  if(sel==='#dialog')return dialog;if(sel==='#modal-form')return form;if(sel==='#dialog [data-ch-find]')return find;if(sel==='#dialog [name=find]')return input;if(sel==='#dialog .chd-result')return result;if(sel==='#dialog [data-id=fixFind]')return dialog.fixFind??=node();return null;}};
 const home=createCatalogHome({document:doc,h,toast:m=>toasts.push(m),confirm:()=>confirm,isSuper:()=>president,offline:()=>offline,identity:()=>identity,refresh:()=>refreshed++,
  api:async body=>{calls.push(body);const r=typeof reply==='function'?reply(body,calls):reply[body.op];const v=await(typeof r==='function'?r(body):r);if(v instanceof Error)throw v;return v===undefined?{}:v;},
  modal:(title,body,submit,label)=>{dialog.open=true;form=submit?Object.assign(node(),{elements:{pick:{},how:{value:/value="same" checked/.test(body)?'same':'versions'},artist:{value:(body.match(/name="artist"[^>]*value="([^"]*)"/)||[])[1]??''},versionLabel:{value:(body.match(/name="versionLabel"[^>]*value="([^"]*)"/)||[])[1]??''},performerType:{value:''}}}):null;modals.push({title,body,submit,label});},
  field:(name,label,value='')=>'<input name="'+name+'" value="'+h(value)+'">',area:(name,label,value='')=>'<textarea name="'+name+'">'+h(value)+'</textarea>',check:(name,label,on)=>'<input type="checkbox" name="'+name+'" '+(on?'checked':'')+'>',
  nativeSelect:(name,label,options,value)=>'<select name="'+name+'">'+options.map(([id,text])=>'<option value="'+h(id)+'" '+(id===value?'selected':'')+'>'+h(text)+'</option>').join('')+'</select>',
  songLabel:s=>s.title+'－'+s.artist,streamerName:id=>({papa:'怕怕',tree:'樹兒'})[id]||'',templates:()=>templates,setTemplates:t=>{templates=t;},addRows:(rows,done)=>{added.push(rows);return done(rows.map(r=>r.variantId));},practice:async()=>true,report:row=>reported.push(row),eventText:row=>'<'+row.action+'>'});
 return {home,calls,toasts,modals,added,reported,dialog,find,people,result,get form(){return form;},get modal(){return modals.at(-1);},get refreshed(){return refreshed;},setIdentity:v=>{identity=v;},inPage:()=>{dom=true;},tick:id=>{for(const fn of listeners.change)fn({target:{closest:()=>true,dataset:{chPick:id}}});},
  pick:value=>{for(const fn of form.handlers.change||[])fn({target:{name:'pick',value}});},open:async()=>{home.html();await tick();await tick();return home.html();}};
}
const families=(...list)=>({items:list.map(([id,title,...variants])=>({id,title,variants:variants.map(v=>({variantId:v.id,familyId:id,title,versionKind:'original',versionLabel:'',language:'華語',performerType:'男歌手',streamerCount:1,updatedAt:'t-'+v.id,...v}))})),total:list.length,filters:{languages:['華語','台語']}});
const xmas=families(['f1','聖誕結',{id:'v1',artist:'陳奕迅'},{id:'v2',artist:'張碧晨',versionLabel:'翻唱',performerType:'女歌手'}],['f2','稻香',{id:'v3',artist:'周杰倫',alreadyAdded:true}]);

test('打開只讀一次；總裁看得到核對的狀況，主播看不到',async()=>{
 const u=setup({reply:{catalogReviewList:{...xmas,auto:{total:48,look:0,queued:2,issues:1},checks:[]}}}),html=await u.open();
 assert.equal(u.calls.length,1,'打開一頁只有一次讀取');assert.deepEqual(plain(u.calls[0]),{op:'catalogReviewList',status:'families',withAuto:true,q:'',language:'',versionKind:'',versionLabel:'',membership:'all',sort:'newest',lyricsFilter:'all',limit:20,offset:0,management:true});
 assert.match(html,/正在核對 2 首新歌/);assert.doesNotMatch(html,/都核對好了/,'還在查就不說都好了');assert.match(html,/>最近加的 48</);assert.match(html,/>主播回報 1</);
 const calm=setup({reply:{catalogReviewList:{...xmas,auto:{total:48,look:0,queued:0,issues:0},checks:[]}}}),done=await calm.open();assert.match(done,/新歌都核對好了/);assert.doesNotMatch(done,/正在核對|要妳看一下|舊歌要確認/);assert.match(done,/>主播回報</,'沒有新的就不寫數字');
 u.home.html();u.home.html();await tick();assert.equal(u.calls.length,1,'畫面重畫不會再讀');
 calm.home.state().home.q='聖誕結';assert.doesNotMatch(calm.home.html(),/都核對好了/,'找歌的時候只看結果');
 const s=setup({president:false,reply:{catalogReviewList:xmas}}),mine=await s.open();
 assert.doesNotMatch(mine,/核對|主播回報|拿掉|改資料|合併|歌詞/);assert.match(mine,/我回報過的問題/);
 for(const go of ['look','recent','off','templates','history'])s.home.go(go);assert.equal(s.home.state().section,'home','主播不能切到總裁的畫面');
 for(const verb of ['fix','edit','lyrics','merge','off','adopt','tplAdd','look','lookType','lookEdit','lookLeave'])await s.home.act(verb,'v1:0');assert.equal(s.calls.length,1,'主播按不到總裁的動作');
});

// ── 要妳看一下 ──
const look=(found,extra={})=>({id:'k1',kind:'song',updatedAt:'t1',at:'2026-12-25T20:00:00Z',title:'魔鏡裡的童話',artist:'張紹涵',versionLabel:'',language:'華語',performerType:'女歌手',streamerId:'tree',found,...extra});
const withLook=(rows,reply={})=>setup({reply:{catalogReviewList:{...xmas,auto:{total:3,look:rows.length,queued:0,issues:0},checks:rows.slice(0,3)},catalogCheckDecide:{ok:true,synced:true},catalogTemplates:{performerTypes:[{id:'male',name:'男歌手'},{id:'female',name:'女歌手'},{id:'other',name:'其他'}],languages:[{id:'m',name:'華語'},{id:'t',name:'台語'}]},...reply}});
test('打錯字：不一樣的字標出來，按一下就改好；不多讀資料',async()=>{
 assert.deepEqual(marks('張紹涵','張韶涵'),[[['張',false],['紹',true],['涵',false]],[['張',false],['韶',true],['涵',false]]]);assert.deepEqual(marks('一樣','一樣').flat().filter(x=>x[1]),[]);
 const row=look({kind:'singer',options:[{title:'魔鏡裡的童話',artist:'張韶涵',type:'女歌手'}]}),u=withLook([row]),html=await u.open();
 assert.match(html,/要妳看一下<b>1<\/b>/);assert.match(html,/歌手可能打錯了/);assert.match(html,/主播寫<\/small><span>張<mark>紹<\/mark>涵/);assert.match(html,/查到是<\/small><span>張<mark>韶<\/mark>涵/);assert.match(html,/樹兒加的/);assert.match(html,/改成張韶涵/);assert.match(html,/>沒打錯</);
 await u.home.act('look','k1:0');assert.deepEqual(plain(u.calls.at(-1)),{op:'catalogCheckDecide',checkId:'k1',expectedUpdated:'t1',decision:'save',fields:{artist:'張韶涵',performerType:'女歌手'},management:true});assert.match(u.toasts.at(-1),/樹兒的歌本也改好了/);
 assert.equal(u.home.state().look.items.length,0);assert.equal(u.home.state().auto.look,0);await new Promise(r=>setTimeout(r,20));assert.equal(u.calls.length,2,'看完最後一首，不用再讀一次');
 const two=withLook([row]);await two.open();await two.home.act('look','k1:keep');assert.deepEqual(plain(two.calls.at(-1).fields),{},'沒打錯就照主播寫的');
});
test('查到的是別人唱的：列出來給她點；換成不認識的歌手才問男女',async()=>{
 const row=look({kind:'others',options:[{title:'大叔不要跑',artist:'胡艾彤'},{title:'大叔不要跑',artist:'PF Music',type:'團體／樂團'}]},{title:'大叔不要跑',artist:'蕭全',performerType:'男歌手'}),u=withLook([row]),html=await u.open();
 assert.match(html,/查到的是別人唱的/);assert.match(html,/沒打錯，就是蕭全/);await u.home.act('look','k1:0');assert.equal(u.calls.length,1,'還不知道類型，先問，不送');assert.match(u.home.html(),/胡艾彤是哪一種？/);assert.match(u.home.html(),/回上一步/);
 await u.home.act('lookType','k1:女歌手');assert.deepEqual(plain(u.calls.at(-1).fields),{artist:'胡艾彤',performerType:'女歌手'});
 const v=withLook([row]);await v.open();await v.home.act('look','k1:1');assert.deepEqual(plain(v.calls.at(-1).fields),{artist:'PF Music',performerType:'團體／樂團'},'查得到類型就不問');
 assert.equal(needsType(row,{sameA:true,type:''}),false,'主播選過類型就不再問');assert.equal(needsType({...row,performerType:'其他'},{sameA:true,type:''}),true);
});
test('每一種問題都用白話問；歌名都對、只差類型或版本也看得懂',()=>{
 const why=(found,extra)=>lookCard(look(found,extra)).why;
 assert.equal(why({kind:'title',options:[{title:'曾經太年輕',artist:'張紹涵'}]}),'歌名可能打錯了');assert.equal(why({kind:'none'}),'查不到這首，看一下有沒有打錯');assert.equal(why({kind:'offline'}),'現在查不到，這首還沒核對');assert.equal(why({kind:'twin',options:[{title:'魔鏡的童話',artist:'張紹涵',id:'v'}]}),'曲庫有一首很像的，是同一首嗎？');
 assert.equal(why({kind:'ok',type:{typed:'女歌手',found:'男歌手'}}),'歌名、歌手都對。張紹涵是哪一種？');assert.equal(why({kind:'ok',version:true},{versionLabel:'我朋友最愛的'}),'版本寫「我朋友最愛的」，這樣對嗎？');
 const v=lookCard(look({kind:'ok',version:true},{versionLabel:'某人'}));assert.deepEqual(v.choices.map(c=>[c.label,c.fields]),[['對，就這樣寫',{}],['不用寫版本',{versionLabel:''}]]);
 assert.equal(lookCard(look({kind:'none'},{kind:'library'})).keep.label,'沒打錯');
 const c=lookCard(look({kind:'others',cover:{singer:'張碧晨',original:'陳奕迅'},options:[{title:'聖誕結',artist:'陳奕迅'}]},{title:'聖誕結',artist:'陳奕迅',versionLabel:'張碧晨'}));assert.equal(c.why,'版本寫「張碧晨」，是張碧晨翻唱的嗎？');assert.deepEqual(c.choices.map(x=>[x.label,x.fields]),[['對，張碧晨翻唱',{}],['不是，就是陳奕迅唱的',{versionLabel:''}]]);
});
test('自己改：只送有改的欄位；不想放進曲庫就不放；一次按兩下只送一次',async()=>{
 const row=look({kind:'none'},{performerType:'其他'}),u=withLook([row]);await u.open();await u.home.act('lookEdit','k1');assert.match(u.modal.body,/這首不要放進曲庫/);
 await assert.rejects(u.modal.submit(new Map(Object.entries({title:'魔鏡裡的童話',artist:'張紹涵',versionLabel:'',performerType:'',language:'華語'}))),/請選歌手類型/);
 await u.modal.submit(new Map(Object.entries({title:'魔鏡裡的童話',artist:'張韶涵',versionLabel:'',performerType:'女歌手',language:'華語'})));assert.deepEqual(plain(u.calls.at(-1).fields),{artist:'張韶涵',performerType:'女歌手'});
 const v=withLook([row]);await v.open();await v.home.act('lookLeave','k1');assert.deepEqual([v.calls.at(-1).decision,plain(v.calls.at(-1).fields)],['leave',{}]);assert.match(v.toasts.at(-1),/歌本照樣能用/);
});
test('伺服器被擋住的時候：總裁打開頁面，手機代查一次，交回伺服器判斷；平常不會連出去',async()=>{
 const real=globalThis.fetch,urls=[];globalThis.fetch=async url=>{urls.push(new URL(url));return {ok:true,json:async()=>({results:[{trackName:'山海',artistName:'草東沒有派對',artworkUrl100:'x'}]})};};
 try{
  const reply=stuck=>({catalogReviewList:{...xmas,auto:{total:3,look:0,queued:stuck.length,issues:0},checks:[],stuck}}),calm=setup({reply:reply([])});await calm.open();assert.equal(urls.length,0);
  let left=[{id:'k9',title:'山海（現場）',artist:'草東沒有派對'}];const u=setup({reply:body=>body.op==='catalogCheckDevice'?(left=[],{ok:true,state:'passed'}):reply(left).catalogReviewList});await u.open();for(let i=0;i<8;i++)await tick();
  assert.deepEqual(urls.map(x=>[x.host,x.searchParams.get('term')]),[['itunes.apple.com','山海 草東沒有派對'],['itunes.apple.com','山海']]);assert.deepEqual(plain(u.calls.find(c=>c.op==='catalogCheckDevice')),{op:'catalogCheckDevice',checkId:'k9',rows:[['山海','草東沒有派對'],['山海','草東沒有派對']],management:true});
  const s=setup({president:false,reply:{catalogReviewList:{...xmas,auto:{},stuck:[{id:'k',title:'a',artist:'b'}]}}});await s.open();await tick();assert.equal(urls.length,2,'主播的手機不會代查');
 }finally{globalThis.fetch=real;}
});
test('歌名、歌手裡的特殊字元在卡片裡也只當文字；超過 3 首另外開一頁看',async()=>{
 const bad=look({kind:'others',options:[{title:'<img src=x>',artist:'<b>壞</b>'}]},{title:'<img src=x>',artist:'"><script>'}),rows=[bad,look({kind:'none'},{id:'k2'}),look({kind:'none'},{id:'k3'}),look({kind:'none'},{id:'k4'})],u=withLook(rows,{catalogChecks:{items:rows,total:4,hasMore:false,summary:{look:4}}}),html=await u.open();
 assert.doesNotMatch(html,/<img src=x>|<b>壞|<script>/);assert.equal((html.match(/data-ch-card=/g)||[]).length,3);assert.match(html,/全部 4 首一起看/);u.home.go('look');await tick();await tick();assert.deepEqual(plain(u.calls.at(-1)),{op:'catalogChecks',kind:'',limit:10,offset:0,management:true});assert.equal((u.home.html().match(/data-ch-card=/g)||[]).length,4);
});
test('總裁的功能全部排出來，不藏在「⋯」裡',async()=>{
 const items=html=>[...html.matchAll(/data-id="go" data-v="([a-z]+)"/g)].map(m=>m[1]),u=setup({reply:{catalogReviewList:{...xmas,auto:{total:3,look:0,old:5,queued:0,issues:1},checks:[]}}}),html=await u.open();assert.deepEqual(items(html),['recent','old','issues','off','templates','history']);assert.match(html,/>舊歌要確認 5</);assert.doesNotMatch(html,/⋯|data-id="menu"/);
 const calm=setup({reply:{catalogReviewList:{...xmas,auto:{total:0,look:0,old:0,queued:0,issues:0},checks:[]}}});assert.deepEqual(items(await calm.open()),['recent','issues','off','templates','history'],'沒有要看的就不列');
 const busy=setup({reply:{catalogReviewList:{...xmas,auto:{total:3,look:1,old:0,queued:0,issues:0},checks:[look({kind:'none'})]}}});assert.deepEqual(items(await busy.open()),['recent','issues','off','templates','history'],'有要看的卡片時，功能也都還在');
});
test('每首歌的功能直接排在那一首上，不用再點開；前面沒有佔位置的字塊',async()=>{
 const acts=html=>html.split('<section').slice(1).map(x=>[...x.split('</section>')[0].matchAll(/<button[^>]*data-id="([a-zA-Z]+)"[^>]*>(.*?)<\/button>/g)].map(m=>m[1]+' '+m[2].replace(/<[^>]*>/g,'')));
 const list=families(['f1','稻香',{id:'v1',artist:'周杰倫',alreadyAdded:false,hasSharedLyrics:false,lyricProposalCount:2}],['f2','晴天',{id:'v2',artist:'周杰倫',alreadyAdded:true,hasSharedLyrics:true,streamerCount:0}]),u=setup({reply:{catalogReviewList:list}}),html=await u.open();
 assert.deepEqual(acts(html),[['people 1 位主播在唱','add ＋ 加入','practice 待練','lyrics 加歌詞2','edit 改資料','merge 合併','off 拿掉'],['lyrics 歌詞','edit 改資料','merge 合併','off 拿掉']]);
 assert.match(html,/✓ 我有了/);assert.match(html,/還沒有主播在唱/);assert.match(html,/aria-label="加歌詞：稻香，有 2 位主播的歌詞可以採用"/);assert.doesNotMatch(html,/ch-art|data-id="song"/);
 const s=setup({president:false,reply:{catalogReviewList:list}}),mine=await s.open();assert.deepEqual(acts(mine),[['people 1 位主播在唱','add ＋ 加入','practice 待練','report 回報有錯'],['report 回報有錯']]);await s.home.act('report','v1');assert.equal(s.reported[0].title,'稻香');
 await u.home.act('picking');assert.deepEqual(acts(u.home.html()),[[],[]],'一次選好幾首的時候只勾選，不放按鈕');assert.equal(u.modals.length,0);
});
test('曲庫原本的歌分開看，不跟新歌混在一起',async()=>{
 const old=look({kind:'ok',type:{typed:'',found:'男歌手'}},{id:'o1',kind:'library',title:'All For You',artist:'周興哲',performerType:'其他',streamerId:undefined,streamerCount:2}),u=setup({reply:{catalogReviewList:{...xmas,auto:{total:3,look:0,old:1,queued:0,issues:0},checks:[]},catalogChecks:{items:[old],total:1,summary:{look:0,old:1}},catalogCheckDecide:{ok:true}}}),html=await u.open();
 assert.match(html,/>舊歌要確認 1</);assert.doesNotMatch(html,/data-ch-card/);u.home.go('old');await tick();await tick();assert.equal(u.calls.at(-1).kind,'library');const page=u.home.html();assert.match(page,/曲庫裡的歌 · 2 位主播在唱/);assert.match(page,/男歌手<small>查到的<\/small>/);
 await u.home.act('lookType','o1:男歌手');assert.deepEqual(plain(u.calls.at(-1).fields),{performerType:'男歌手'});assert.equal(u.home.state().auto.old,0);
});
test('舊歌像打錯字：只問打錯的地方，不列換成別的歌手；新歌照樣都列',async()=>{
 const options=[{title:'不作你的朋友',artist:'S.H.E'},{title:'不做你的朋友',artist:'高旭'},{title:'不做你的朋友',artist:'Eddie Chen'}],base={title:'不做你的朋友',artist:'S.H.E',performerType:'團體／樂團',found:{kind:'title',options}};
 assert.deepEqual(plain(lookCard({...base,kind:'library'}).choices.map(c=>[c.label,c.fields])),[['《不作你的朋友》',{title:'不作你的朋友'}]]);assert.equal(lookCard({...base,kind:'song'}).choices.length,3);
 assert.deepEqual(plain(lookCard({kind:'library',title:'鹿港小鎮',artist:'或大佑',found:{kind:'singer',options:[{title:'鹿港小鎮',artist:'羅大佑'},{title:'鹿港小城',artist:'或大佑'}]}}).choices.map(c=>c.fields)),[{artist:'羅大佑'}]);
 assert.equal(lookCard({kind:'library',title:'紅豆',artist:'王非',found:{kind:'title',options:[{title:'紅荳',artist:'王菲'}]}}).choices.length,1,'只有別的寫法也要給她看');
});
test('舊歌整批核對的時候：說還在查，不會寫成有很多新歌；分類寫的是曲庫寫的，不是主播選的',async()=>{
 const old=look({kind:'ok',type:{typed:'女歌手',found:'男歌手'}},{id:'o2',kind:'library',title:'流星',artist:'鄭鈞',performerType:'女歌手',streamerId:undefined,streamerCount:1}),auto={total:3,look:0,old:1,queued:0,oldQueued:1786,issues:0},u=setup({reply:{catalogReviewList:{...xmas,auto,checks:[]},catalogChecks:{items:[old],total:1,summary:auto}}}),html=await u.open();
 assert.match(html,/新歌都核對好了/);assert.doesNotMatch(html,/正在核對|1786/);u.home.go('old');await tick();await tick();const page=u.home.html();assert.match(page,/女歌手<small>曲庫寫的<\/small>/);assert.doesNotMatch(page,/主播選的/);assert.match(page,/其他舊歌還在慢慢核對，剩 1786 首/);
 const calm=setup({reply:{catalogReviewList:{...xmas,auto:{...auto,oldQueued:0},checks:[]},catalogChecks:{items:[old],total:1,summary:{...auto,oldQueued:0}}}});await calm.open();calm.home.go('old');await tick();await tick();assert.doesNotMatch(calm.home.html(),/還在慢慢核對/);
});

test('一首的小字只寫有用的；一首只有原版就不標「原版」，有好幾個版本才標',async()=>{
 assert.deepEqual(rowFacts({performerType:'女歌手',language:'華語',streamerCount:3}),['女歌手','3 位主播在唱']);
 assert.deepEqual(rowFacts({performerType:'其他',language:'台語',streamerCount:0}),['台語','還沒有主播在唱']);
 assert.equal(versionName({versionLabel:'',versionKind:'cover'}),'翻唱');assert.equal(versionName({versionLabel:'可愛版'}),'可愛版');assert.ok(isPlain({versionLabel:'原唱'}));assert.equal(songName({title:'知足',artist:'梁靜茹',versionLabel:'翻唱'}),'《知足》梁靜茹（翻唱）');assert.equal(whose({title:'知足',artist:'梁靜茹',versionLabel:'翻唱'}),'梁靜茹的《知足》（翻唱）');assert.equal(whose({title:'知足'}),'《知足》');
 const u=setup({reply:{catalogReviewList:xmas}}),html=await u.open(),[multi,one]=html.split('<section').slice(1);
 assert.match(multi,/原版/);assert.match(multi,/翻唱/);assert.doesNotMatch(one,/原版/);assert.match(one,/✓ 我有了/);assert.doesNotMatch(one,/data-id="add"/);
 const two=setup({reply:{catalogReviewList:families(['f','原來你什麼都不要',{id:'a',artist:'張惠妹'},{id:'b',artist:'迪克牛仔'}])}});assert.doesNotMatch(await two.open(),/原版/,'兩個都沒寫版本，就不說誰是原版');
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
 await u.home.act('picking');u.tick('v1');u.tick('v3');assert.deepEqual([...u.home.state().home.picked.keys()],['v1'],'主播選不到已經有的');
 await u.home.act('page','1');u.tick('v4');assert.match(u.home.html(),/選了 2 首/);await u.home.act('pickAdd');
 assert.deepEqual(u.added[0].map(r=>[r.variantId,r.title]),[['v1','聖誕結'],['v4','愛很簡單']]);assert.equal(u.home.state().home.picked.size,0);assert.equal(u.home.state().home.picking,false);
});

test('頁碼：Enter／跳頁只收正整數，超過就到最後一頁，不會多讀',async()=>{
 const u=setup({reply:{catalogReviewList:{...xmas,total:41,hasMore:true}}}),html=await u.open();assert.match(html,/data-ch-page/);assert.match(html,/跳頁/);assert.match(html,/共 3 頁/);
 await u.home.act('page','1');assert.equal(u.calls.at(-1).offset,20);await u.home.act('page','99');assert.equal(u.calls.at(-1).offset,40);await u.home.act('page','-99');assert.equal(u.calls.at(-1).offset,0);
 await assert.rejects(u.home.act('jump'),/第幾頁/);assert.equal(u.calls.length,4);
});

test('最近加的：平常不囉嗦，有特別的地方才講一句；放錯了、改資料直接按',async()=>{
 const v={variantId:'v9',title:'忘川',artist:'小曲兒',versionLabel:''};
 assert.equal(recentText({rule:'new',title:'忘川',artist:'小曲兒',variant:v}),'');assert.equal(recentText({rule:'new',variant:v,beside:{title:'忘川',artist:'辛曉琪'}}),'曲庫也有辛曉琪的《忘川》，歌手不同，分開放');
 assert.equal(recentText({rule:'cover',variant:{...v,versionLabel:'翻唱'},beside:{title:'聖誕結',artist:'陳奕迅'}}),'跟陳奕迅的《聖誕結》放在同一首底下');assert.equal(recentText({rule:'skip'}),'歌名或歌手沒寫清楚，沒有放進曲庫');assert.equal(recentText({rule:'off'}),'這首之前從曲庫拿掉過，沒有再放回去');assert.equal(recentText({rule:'new'}),'後來又改過，這筆已經不在曲庫');
 assert.equal(recentText({rule:'same',title:'你的揹包',artist:'陳奕迅',variant:{title:'你的背包',artist:'陳奕迅'}}),'主播寫的是《你的揹包》陳奕迅');
 const u=setup({reply:{catalogReviewList:xmas,catalogRecent:{items:[{id:'c1',rule:'new',checked:true,title:'忘川',artist:'小曲兒',streamerId:'tree',at:'2026-12-25T20:00:00Z',variant:v}],total:1,summary:{total:1,look:0,queued:0,issues:0}},catalogVariantInfo:{...v,active:true,updatedAt:'t'}}});await u.open();u.home.go('recent');await tick();await tick();
 const html=u.home.html();assert.match(html,/✓ 核對過/);assert.match(html,/樹兒加的/);assert.match(html,/data-id="fix" data-v="c1"[^>]*>放錯了</);assert.match(html,/data-id="edit" data-v="v9"/);assert.doesNotMatch(html,/主播在唱|＋ 加入|加歌詞/,'不知道的不亂講');await u.home.act('edit','v9');assert.equal(u.modal.title,'改資料');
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
 const u=setup({reply:{catalogReviewList:xmas,catalogRooms:rooms}});await u.open();u.inPage();await u.home.act('people','v1');assert.equal(u.modals.length,0,'在那一首下面展開，不開視窗');assert.match(u.people.innerHTML,/咪醬/);assert.match(u.people.innerHTML,/怕怕（藏起來了）/);assert.doesNotMatch(u.people.innerHTML,/uuid-secret|>papa/);assert.match(u.people.innerHTML,/data-id="fix" data-v="c9"/);
 const s=setup({president:false,reply:{catalogReviewList:xmas,catalogRooms:rooms}});await s.open();s.inPage();await s.home.act('people','v1');assert.match(s.people.innerHTML,/咪醬/);assert.doesNotMatch(s.people.innerHTML,/data-id="fix"/);
 await u.home.act('people','v1');assert.equal(u.people.innerHTML,'','再按一次就收起來');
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
