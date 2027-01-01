// 共同曲庫自動核對（12.26-CAT.1）：用完整的資料庫和真正的程式跑。公開音樂資料庫用假的，內容固定，不連網路。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {createPostgrestFetch} from './support/postgrest-fetch.js';
import {loadEdge} from './support/edge-harness.js';
import {readSingerTypes,singerQuery,createSongCheck,traditional} from '../supabase/functions/party-api/song-check.js';
import {judgeSong,bareTitle,sameSinger,nearSinger,tidySinger,singersOf} from '../src/song-match.js';
import {hasSimple,toTraditional} from '../src/han-simple.js';

// ── 比對文字 ──
const judge=(title,artist,rows)=>judgeSong({title,artist},rows),kind=(...a)=>judge(...a).kind,first=(...a)=>{const r=judge(...a);return [r.kind,r.options?.[0]?.title,r.options?.[0]?.artist];};
test('歌名歌手都對才算對：括號說明、英文名、繁簡、數字寫法不影響',()=>{
 for(const [t,a,row] of [['I Do','王心凌',['I Do (電視劇《微笑pasta》插曲)','王心凌']],['檸檬草的味道','蔡依林',['檸檬草的味道','JOLIN蔡依林']],['BOBEE(保庇)','王彩樺',['保庇 (Bobee)','王彩樺']],['愛情三十六計','蔡依林',['愛情36計','JOLIN蔡依林']],
  ['如果你是我的傳說','劉德華',['如果妳是我的傳說 (國)','劉德華']],['癡心絕對','李聖傑',['痴心絕對','李聖傑']],['學貓叫','小潘潘/小峰峰',['學貓叫','小潘潘 & 小峯峯(陳峯)']],['等你下課','周杰倫/楊瑞代',['等你下課 (with 楊瑞代)','周杰倫']],['他不懂','張傑',['他不懂','張杰']],['仗著','陳壹千',['仗着','陳壹千']],['My Heart Will Go On','Celine Dion',['My Heart Will Go On','Céline Dion']],['Spotlight','頑童',['SPOTLIGHT','頑童MJ116']],['熱愛105度的你','阿肆',['熱愛105°C的你','阿肆']],['36.5度','李佳思',['36.5℃','李佳思']],['從別後','AZA微唱團',['從別後 (《鬥破蒼穹》特別篇片尾曲) [女聲版]','AZA微唱團']]])assert.equal(kind(t,a,[row]),'ok',t);
});
test('打錯字：歌手錯一個字、歌名錯一兩個字都抓得到，還給得出正確的',()=>{
 assert.deepEqual(first('魔鏡裡的童話','張紹涵',[['魔鏡裡的童話','張韶涵']]),['singer','魔鏡裡的童話','張韶涵']);
 assert.deepEqual(first('鹿港小鎮','或大佑',[['鹿港小鎮','羅大佑']]),['singer','鹿港小鎮','羅大佑']);
 for(const [typed,right,artist] of [['你的揹包','你的背包','陳奕迅'],['他來聽為的演唱會','她來聽我的演唱會','張學友'],['曾經太年經','曾經太年輕','藍又時'],['七月七日情','七月七日晴','許慧欣'],['大手拉小手','小手拉大手','梁靜茹'],['五年幾天','五天幾年','林凡'],['想念是會呼吸的痛','會呼吸的痛','梁靜茹']])
  assert.deepEqual(first(typed,artist,[['別首歌',artist],[right,artist]]),['title',right,artist],typed);
});
test('同歌名但是別人唱的：不說打錯，只列出查到的是誰；什麼都查不到就說查不到',()=>{
 assert.deepEqual(first('裝傻','劉增瞳',[['裝傻','容祖兒']]),['others','裝傻','容祖兒']);assert.equal(kind('勇氣','棉子',[['勇氣','梁靜茹'],['勇氣','棉子']]),'ok','同名不同首，各自都對');
 assert.deepEqual(first('心願便利貼','元若藍/吳忠明',[['心願便利貼','元若藍 & 大Q秉洛']]),['singer','心願便利貼','元若藍 & 大Q秉洛'],'一起唱的有一位對不上');
 assert.equal(kind('愛X無限大','元若藍',[['心願便利貼','元若藍 & 大Q秉洛']]),'none');assert.equal(kind('隨便','某人',[]),'none');
 assert.equal(kind('第一天','孫燕姿',[['第一天 (伴奏)','別人']]),'others');
 assert.equal(judgeSong({title:'查某囡仔',artist:'李千那',aka:{李千那:['李千娜']}},[['查某囡仔','李千娜']]).kind,'ok','改過名字、用別名的是同一位');
 assert.deepEqual(first('雞拔毛<1:30>','阿忠布袋戲',[['雞拔毛','阿忠布袋戲']]),['title','雞拔毛','阿忠布袋戲'],'歌名後面多打的東西要看一下');
 assert.deepEqual(first('你的眼睛背叛了你的心','鄭中基',[['你的眼睛背叛你的心','鄭中基','lib'],['你的眼睛背叛了你的心','鄭中基']]),['twin','你的眼睛背叛你的心','鄭中基'],'查得到，但曲庫有一首幾乎一樣的：問一下');
});
test('名字的比法：胡66 跟胡6 不一樣、陳奕 不等於 陳奕迅；查到的名字整理成曲庫的寫法',()=>{
 assert.equal(sameSinger('胡66','胡6'),false);assert.equal(sameSinger('青春有你2','青春有你3'),false);assert.equal(sameSinger('陳奕','陳奕迅'),false);assert.equal(nearSinger('陳奕','陳奕迅'),true);assert.equal(sameSinger('A-Lin','A-Lin 黃麗玲'),true);assert.equal(nearSinger('張傑','張震'),false,'兩個字的名字差一個字就是別人');
 assert.deepEqual(['JOLIN蔡依林','yihuik苡慧','新樂塵符 & 李思雨','DJ小魚兒','胡66','S.H.E'].map(tidySinger),['蔡依林','苡慧','新樂塵符/李思雨','DJ小魚兒','胡66','S.H.E']);
 assert.equal(bareTitle('《道別》'),'《道別》');assert.deepEqual(singersOf('伍佰 & China Blue'),['伍佰','China Blue']);assert.deepEqual(singersOf('蔡恩雨（cover菲道爾/DIOR大穎）'),['蔡恩雨']);
});
test('歌手類型：同名有男有女就當不知道；太短的英文名不查',()=>{
 const row=(n,i,g,t,o='Q177220')=>({n:{value:n},i:{value:'http://x/'+i},...(g?{g:{value:'http://x/'+g}}:{}),ts:{value:t.split(' ').map(x=>'http://x/'+x).join(' ')},os:{value:'http://x/'+o}});
 assert.deepEqual(readSingerTypes(['光良','順子','理想混蛋','張杰','路人'],[row('光良','Q1','Q6581097','Q5'),row('順子','Q2','Q6581072','Q5'),row('順子','Q3','Q6581097','Q5'),row('理想混蛋','Q4','','Q215380',''),row('張杰','Q5a','Q6581097','Q5'),row('張杰','Q6','Q6581072','Q5','Q82594')]),{光良:'男歌手',理想混蛋:'團體／樂團',張杰:'男歌手'});
 assert.equal(singerQuery(['JS','G']),'');assert.match(singerQuery(['張傑']),/"張傑"@zh-tw .*"张杰"@zh-hans/);assert.doesNotMatch(singerQuery(['a"} DROP {"b']),/[^\\]"\} DROP/,'名字裡有引號也不會變成指令');
});

test('主播貼簡體字：換成查到的正式繁體寫法；台灣平常用的字、日文歌、曲庫認識的歌手都不動',()=>{
 for(const x of ['周杰倫','林隆璇','嘻哈庄腳情','皇后','小峰峰','台北','陶喆','A-Lin'])assert.equal(hasSimple(x),false,x);for(const x of ['周杰伦','告白气球','听海','张韶涵'])assert.equal(hasSimple(x),true,x);
 assert.deepEqual(['当你','分钟','历史','邓紫棋','周杰伦'].map(toTraditional),['當你','分鐘','歷史','鄧紫棋','周杰倫']);
 const t=(title,artist,rows,known)=>{const r=traditional({title,artist,known},rows);return r&&[r.title,r.artist,r.guess];};
 assert.deepEqual(t('告白气球','周杰伦',[['別首歌','別人'],['告白氣球','周杰倫']]),['告白氣球','周杰倫',false]);
 assert.deepEqual(t('以后的以后','庄心妍',[['以後的以後 (Live)','莊心妍']]),['以後的以後','莊心妍',false],'后、庄平常也會用，但正式寫法不是這個');
 assert.deepEqual(t('黑发','某某',[['黑髮','某某']]),['黑髮','某某',false],'发有兩個，照查到的');assert.deepEqual(t('心里的话','邓紫棋',[['心裏的話','G.E.M. 鄧紫棋']]),['心裡的話','鄧紫棋',false],'用台灣平常的寫法');
 assert.deepEqual(t('刀剑如梦','周华健、李度',[['刀劍如夢','周華健 & 李度']]),['刀劍如夢','周華健/李度',false]);assert.deepEqual(t('Love 爱','Someone',[['LOVE愛','Someone']]),['Love 愛','Someone',false],'英文照主播打的');
 assert.deepEqual(t('没有人听过','某某',[]),['沒有人聽過','某某',true],'查不到：照字換，但要給總裁看');assert.deepEqual(t('新歌','吉克隽逸',[['新歌','吉克雋逸']],{吉克隽逸:'女歌手'}),null,'曲庫認識的歌手照曲庫的寫法');
 for(const [a,b,row] of [['你那麼愛她','林隆璇',['你那麼愛她','林隆璇']],['學貓叫','小潘潘/小峰峰',['學貓叫','小潘潘 & 小峯峯(陳峯)']],['癡心絕對','李聖傑',['痴心絕對','李聖傑']],['台灣的心跳聲','蔡依林',['臺灣的心跳聲','JOLIN蔡依林']],['残酷な夜に輝け','LiSA',['残酷な夜に輝け','LiSA']],['Super Star','S.H.E',['SUPER STAR','S.H.E']]])assert.equal(t(a,b,[row]),null,a);
});

// ── 整條路 ──
const ROOMS=[['papa','怕怕'],['tree','樹兒'],['michelle','米雪']],META={streamers:ROOMS.map(([id,display_name])=>({id,slug:id,display_name,active:true})),streamerSettings:{}};
// 假的公開資料庫：[歌名, 歌手]；WIKI 是歌手性別
const SONGS=[['隱形的翅膀','張韶涵'],['魔鏡裡的童話','張韶涵'],['口袋的天空','張韶涵'],['你的背包','陳奕迅'],['聖誕結','陳奕迅'],['聖誕結','張碧晨'],['毒藥','蕭秉治'],['查某囡仔','李千娜'],['痴心絕對','李聖傑'],['愛情36計','JOLIN蔡依林'],['大叔不要跑','胡艾彤'],['大叔不要跑','PF Music'],['勇氣','梁靜茹'],['勇氣','棉子'],['Super Star','S.H.E'],['風錯過雨','小藍背心'],['新歌','理想混蛋'],['山海','草東沒有派對'],['晚風','周林楓'],['稻香','周杰倫'],['告白氣球','周杰倫']];
const WIKI={棉子:'女',胡艾彤:'女',理想混蛋:'團',草東沒有派對:'團',小藍背心:'女',周林楓:'男'};
function outside({down=false}={}){
 const calls=[],state={down};
 const fetchImpl=async(url,init={})=>{
  calls.push(url.startsWith('https://itunes')?decodeURIComponent(new URL(url).searchParams.get('term')):'wiki');
  if(state.down)return {ok:false,status:403,json:async()=>({})};
  if(url.startsWith('https://query.wikidata')){const query=new URLSearchParams(init.body).get('query'),rows=Object.entries(WIKI).filter(([n])=>query.includes('"'+n+'"@zh-tw')).map(([n,g],i)=>({n:{value:n},i:{value:'http://x/Q'+(i+900)},...(g==='團'?{}:{g:{value:'http://x/'+(g==='男'?'Q6581097':'Q6581072')}}),ts:{value:'http://x/'+(g==='團'?'Q215380':'Q5')},os:{value:g==='團'?'':'http://x/Q177220'}}));return {ok:true,json:async()=>({results:{bindings:rows}})};}
  const words=calls.at(-1).split(/\s+/).filter(Boolean),hit=SONGS.map(([t,a])=>({t,a,n:words.filter(w=>t.includes(w)||a.includes(w)||w.length>2&&[...w].filter(c=>t.includes(c)).length>=w.length-1).length})).filter(x=>x.n).sort((x,y)=>y.n-x.n).slice(0,Number(new URL(url).searchParams.get('limit')));
  return {ok:true,json:async()=>({results:hit.map(x=>({trackName:x.t,artistName:x.a}))})};
 };
 return {calls,state,fetchImpl};
}
async function world(t){
 const f=await createFullSchemaDb(t),{q,rpc,db}=f,net=outside();
 await q("insert into papa_v2_entities(kind,id,data) values('meta','1',$1) on conflict(kind,id) do update set data=excluded.data",[META]);
 for(const [id] of ROOMS)await q("insert into papa_space_streamers(space_id,streamer_id) values('space-001',$1) on conflict do nothing",[id]);
 const base='https://example.supabase.co',rest=createPostgrestFetch(db,{baseUrl:base}),api=async(path,body)=>{const r=await rest(base+path,{method:body===undefined?'GET':'POST',headers:{},body:body===undefined?undefined:JSON.stringify(body)}),j=await r.json();if(!r.ok)throw Error(j?.message||'HTTP_'+r.status);return j;};
 let clock=0;const check=createSongCheck({api,fetchImpl:net.fetchImpl,now:()=>clock,sleep:async ms=>{clock+=ms;}}),run=async()=>{clock+=1e6;return await check.run();};
 const state=async id=>(await q(`select c.id cid,c.status,c.reviewed_by "by",c.title typed,c.artist "typedArtist",v.id vid,v.family_id family,v.title,v.artist,v.version_label ver,v.performer_type_text type,v.language_text lang,v.origin,k.id "checkId",k.state "check",k.found,k.updated_at::text "at",k.outcome
  from papa_catalog_candidates c left join papa_catalog_checks k on k.candidate_id=c.id left join papa_catalog_song_links l on l.streamer_id=c.streamer_id and l.song_id=c.song_id and l.source_hash=c.source_hash left join papa_catalog_variants v on v.id=l.variant_id and v.active where c.song_id=$1`,[id]))[0]||{};
 const save=async(id,streamer_id,title,artist,extra={})=>{await q("insert into papa_v2_entities(kind,id,data,space_id) values('songs',$1,$2,'space-001') on conflict(kind,id) do update set data=excluded.data",[id,{songId:id,streamer_id,title,artist,cat:'華語',artistType:'其他',version:'',tags:['抒情'],murmur:'我的筆記',lyrics:'',...extra}]);return await state(id);};
 const old=async(title,artist,{ver='',type='男歌手',lang='華語',family=null}={})=>{const fam=family||(await q('insert into papa_catalog_families(title) values($1) returning id',[title]))[0].id;
  return (await q('insert into papa_catalog_variants(family_id,title,artist,version_label,performer_type_text,performer_type_id,language_text,language_id) values($1,$2,$3,$4,$5,(select id from papa_catalog_performer_types where name=$5),$6,(select id from papa_catalog_languages where name=$6)) returning id,family_id family',[fam,title,artist,ver,type,lang]))[0];};
 const decide=(row,decision,fields={})=>rpc('papa_catalog_check_decide',[row.checkId,row.at,decision,fields,'president']),active=async()=>(await q('select count(*)::int n from papa_catalog_variants where active'))[0].n,rev=async()=>(await q('select revision::int r from papa_v2_revision where id=1'))[0].r;
 return {...f,api,net,run,check,state,save,old,decide,active,rev};
}

test('曲庫有的直接接上；沒有的先去查，都對才自己加',async t=>{
 const w=await world(t),{q,rpc,save,old,state,run,net,active,rev}=w,r0=await rev();let r;
 const xmas=await old('聖誕結','陳奕迅');await old('年輪','張碧晨',{type:'女歌手'});const poison=await old('毒藥','蕭秉治');await old('隱形的翅膀','張韶涵',{type:'女歌手'});const enough=await old('知足','五月天',{type:'團體／樂團'});
 await t.test('歌名歌手版本都一樣：當場接上，不連網路、不用等',async()=>{
  r=await save('a1','papa','聖誕結','陳奕迅');assert.deepEqual([r.by,r.vid,r.check],['auto:same',xmas.id,null]);assert.equal(await rpc('papa_catalog_check_due'),false);assert.deepEqual((await run()).passed,0);assert.equal(net.calls.length,0);
  r=await save('a3','michelle','聖誕結','陳奕迅（cover 某某/某人）');assert.deepEqual([r.vid,r.by],[xmas.id,'auto:same']);
  r=await save('a2','tree','知足（五月天）','五月天');assert.equal(r.vid,enough.id,'括號裡只是歌手名');
 });
 await t.test('曲庫有這首、只是 DJ 版：放在同一首底下，不用查',async()=>{
  r=await save('b1','papa','毒藥DJ版','蕭秉治');assert.deepEqual([r.by,r.title,r.ver,r.family,r.type],['auto:version','毒藥','DJ版',poison.family,'男歌手']);const dj=r.vid;
  assert.equal((await save('b2','tree','毒藥（DJ版）','蕭秉治')).vid,dj);assert.equal((await save('b3','michelle','毒藥','蕭秉治',{version:'dj'})).vid,dj);
  r=await save('b4','tree','知足','五月天',{version:'現場版',cat:'台語'});assert.deepEqual([r.by,r.ver,r.lang],['auto:version','現場版','華語'],'語言跟著同一首歌');assert.equal(net.calls.length,0);
 });
 await t.test('新歌：存檔的時候只排隊；查到都對才進曲庫，歌手類型曲庫認識就照曲庫的',async()=>{
  const n=await active();r=await save('c1','papa','口袋的天空','張韶涵');assert.deepEqual([r.status,r.vid,r.check],['pending',null,'queued']);assert.equal(await active(),n,'還沒查過，曲庫不會多東西');assert.equal(await rpc('papa_catalog_check_due'),true);
  assert.deepEqual(await run(),{ok:true,passed:1,asked:0,later:0});r=await state('c1');assert.deepEqual([r.by,r.title,r.artist,r.type,r.origin,r.check,r.outcome],['auto:new','口袋的天空','張韶涵','女歌手','auto','done','passed']);
  assert.equal(net.calls.length,1,'一次就查到，不多查');assert.equal((await save('c2','tree','口袋的天空','張韶涵')).vid,r.vid,'下一位主播直接接上');assert.equal(await rpc('papa_catalog_check_due'),false);
 });
 await t.test('同歌名、歌手不同就是兩首：分開放，不猜翻唱',async()=>{
  const brave=await old('勇氣','梁靜茹',{type:'女歌手'});r=await save('d1','papa','勇氣','棉子');assert.equal(r.check,'queued');await run();r=await state('d1');assert.deepEqual([r.by,r.artist,r.type],['auto:new','棉子','女歌手'],'曲庫不認識的歌手，類型查維基資料');assert.notEqual(r.family,brave.family);
  r=await save('d2','tree','勇氣','棉子',{version:'翻唱'});assert.equal(r.by,'auto:same','同一位歌手，多寫翻唱還是同一首');
 });
 await t.test('歌手填原唱、版本填翻唱的人：查到那個人真的唱過，才放在原唱那首底下',async()=>{
  r=await save('e1','tree','聖誕結','陳奕迅',{version:'張碧晨',artistType:'男歌手'});assert.equal(r.check,'queued');await run();r=await state('e1');assert.deepEqual([r.by,r.artist,r.ver,r.type,r.family],['auto:cover','張碧晨','翻唱','女歌手',xmas.family]);
  assert.equal((await save('e2','michelle','聖誕結','張碧晨')).vid,r.vid);
 });
 await t.test('曲庫有、只是寫法不同：接到曲庫那首，不多一首',async()=>{
  const v=await old('痴心絕對','李聖傑'),thirty=await old('愛情36計','蔡依林',{type:'女歌手'});let n=await active();
  r=await save('f1','papa','癡心絕對','李聖傑');await run();assert.equal((await state('f1')).vid,v.id);r=await save('f2','papa','愛情三十六計','蔡依林');await run();assert.equal((await state('f2')).vid,thirty.id);assert.equal(await active(),n);
 });
 await t.test('改過名字的歌手：主播打舊名字，曲庫存新名字',async()=>{
  assert.equal((await q("select canonical from papa_catalog_artist_aliases where alias='李千娜'"))[0].canonical,'李千那');r=await save('g1','papa','查某囡仔','李千娜',{artistType:'女歌手',cat:'台語'});await run();r=await state('g1');assert.deepEqual([r.check,r.found?.kind,r.found?.type],['look','ok',{typed:'女歌手',found:''}],'只差類型');
  await w.decide(r,'save',{performerType:'女歌手'});r=await state('g1');assert.deepEqual([r.artist,r.lang],['李千那','台語']);
 });
 await t.test('只打符號、測試用的不進曲庫；刪掉的歌不用查；改到一半的舊答案不算',async()=>{
  for(const [i,[title,artist]] of [['(≧ω≦)/','ヾ(@^▽^@)ノ'],['測試','test'],['test 1','我']].entries())assert.deepEqual([(r=await save('x'+i,'papa',title,artist)).status,r.check],['removed',null],title);
  r=await save('y1','papa','刪掉的歌','某人');await q("delete from papa_v2_entities where kind='songs' and id='y1'");const calls=net.calls.length;await run();assert.equal(net.calls.length,calls);
  r=await save('y2','papa','稻香','周杰倫',{artistType:'男歌手'});const [item]=await rpc('papa_catalog_check_claim',[1]);await save('y2','papa','告白氣球','周杰倫',{artistType:'男歌手'});assert.equal(await rpc('papa_catalog_check_save',[item.id,item.source,true,{},{},'']),'stale');assert.equal((await state('y2')).check,'queued','重新排隊');
 });
 assert.equal(await rev(),r0,'不會讓大家的畫面重新讀資料');
});

test('可能打錯、查不到的留給總裁；她點一下就好，錯字會記住',async t=>{
 const w=await world(t),{q,rpc,save,old,state,run,decide,active,net,check}=w;let r;await old('隱形的翅膀','張韶涵',{type:'女歌手'});await old('十年','陳奕迅');await q("delete from papa_catalog_artist_aliases where alias='張紹涵'");
 const page=async()=>(await rpc('papa_catalog_check_page',[10,0]));
 await t.test('歌手打錯一個字：不會自己加，把正確的寫給她看；點了之後主播歌本的字也改好',async()=>{
  const n=await active();await save('a1','tree','魔鏡裡的童話','張紹涵');await save('a2','michelle','口袋的天空','張紹涵');assert.deepEqual(await run(),{ok:true,passed:0,asked:2,later:0});assert.equal(await active(),n);
  r=await state('a1');assert.deepEqual([r.status,r.check,r.found.kind,r.found.options[0]],['pending','look','singer',{title:'魔鏡裡的童話',artist:'張韶涵',type:'女歌手'}]);
  assert.deepEqual(await decide(r,'save',{artist:'張韶涵'}),{ok:true,rule:'new',synced:true,learned:true,again:1,variantId:(await state('a1')).vid});r=await state('a1');assert.deepEqual([r.title,r.artist,r.type,r.typedArtist,r.origin,r.outcome],['魔鏡裡的童話','張韶涵','女歌手','張韶涵','','fixed']);
  const song=(await q("select data from papa_v2_entities where kind='songs' and id='a1'"))[0].data;assert.deepEqual([song.artist,song.murmur,song.tags],['張韶涵','我的筆記',['抒情']],'自己的標籤和備註不變');
  await run();r=await state('a2');assert.deepEqual([r.by,r.artist,r.check],['auto:new','張韶涵','done'],'同一個錯字的另一首自己就過了，不用再點');
 });
 await t.test('歌名打錯：改成對的那首；曲庫已經有就直接接上',async()=>{
  const bag=await old('你的背包','陳奕迅');await save('b1','papa','你的揹包','陳奕迅');await run();r=await state('b1');assert.deepEqual([r.found.kind,r.found.options[0].title,r.found.options[0].id],['title','你的背包',bag.id]);
  await decide(r,'save',{title:'你的背包'});r=await state('b1');assert.deepEqual([r.vid,r.typed],[bag.id,'你的背包']);
 });
 await t.test('查到的是別人唱的：列出來給她選；她也可以說沒打錯',async()=>{
  await save('c1','papa','大叔不要跑','蕭全',{artistType:'男歌手'});await run();r=await state('c1');assert.equal(r.found.kind,'others');assert.deepEqual(r.found.options[0],{title:'大叔不要跑',artist:'胡艾彤',type:'女歌手'});
  await decide(r,'save',{});r=await state('c1');assert.deepEqual([r.artist,r.type,r.outcome],['蕭全','男歌手','kept']);
 });
 await t.test('查不到類型：先問她男歌手還是女歌手；主播選錯也抓得到',async()=>{
  await save('d1','papa','毒藥','蕭秉治',{artistType:'男歌手'});await save('d2','tree','晚風','周林楓',{artistType:'女歌手'});await save('d3','tree','山海','草東沒有派對');await run();
  r=await state('d1');assert.deepEqual([r.found.kind,r.found.type],['ok',{typed:'男歌手',found:''}]);await save('d4','michelle','別的歌','蕭秉治',{artistType:'男歌手'});await run();assert.equal((await state('d4')).found.kind,'none','查不到歌名的不會因為知道是男生就放過');
  assert.equal((await decide(r,'save',{performerType:'男歌手'})).again,1);assert.equal((await state('d1')).type,'男歌手');await run();r=await state('d4');assert.deepEqual([r.check,r.found.kind],['look','none']);await decide(r,'leave');
  r=await state('d2');assert.deepEqual([r.found.kind,r.found.type],['ok',{typed:'女歌手',found:'男歌手'}]);r=await state('d3');assert.deepEqual([r.by,r.type],['auto:new','團體／樂團'],'主播沒選，查得到就自己填');
 });
 await t.test('版本看不懂的也問她；不想放進曲庫就不放，主播歌本照樣能用',async()=>{
  await save('e1','papa','稻香','周杰倫',{artistType:'男歌手',version:'我朋友最愛的那個'});await run();r=await state('e1');assert.equal(r.found.version,true);await decide(r,'leave');r=await state('e1');assert.deepEqual([r.status,r.vid],['removed',null]);assert.equal((await q("select count(*)::int n from papa_v2_entities where kind='songs' and id='e1'"))[0].n,1);
 });
 const waits=s=>(s.waiting||[]).reduce((n,x)=>n+x.left,0),wait=()=>rpc('papa_catalog_check_page',[10,0,false,true]);
 await t.test('01.01-CONFIRM.1 清單：查不出來的先等主播自己確認，不通知總裁；她想幫忙看也看得到',async()=>{
  assert.equal((await page()).total,0);const p=await wait();assert.deepEqual(p.rows.map(x=>x.title),['晚風']);assert.deepEqual([p.summary.look,waits(p.summary),p.summary.queued],[0,1,0]);assert.equal(p.rows[0].streamerId,'tree');
  assert.equal((await q("select count(*)::int n from papa_notifications where recipient='__super__' and entity_id='catalog-review'"))[0].n,0);
  await assert.rejects(decide({...await state('d2'),at:'2020-01-01T00:00:00Z'},'save',{}),/STALE/);await assert.rejects(decide(await state('d2'),'save',{artist:' '}),/INVALID/);await decide(await state('d2'),'save',{performerType:'男歌手'});assert.equal((await wait()).total,0);
 });
 await t.test('別的地方先處理掉、歌刪掉的，卡片自己不見',async()=>{
  await save('h1','papa','風錯過雨','某某',{artistType:'男歌手'});await save('h2','tree','勇氣','某某',{artistType:'男歌手'});await run();assert.equal(waits((await page()).summary),2);
  await q("delete from papa_v2_entities where kind='songs' and id='h1'");assert.deepEqual((await wait()).rows.map(x=>x.title),['勇氣']);
  const c=(await q("select id,source_hash h,updated_at::text u from papa_catalog_candidates where song_id='h2'"))[0];await rpc('papa_catalog_review_page_submit',['independent',[c.id],{[c.id]:c.h},{[c.id]:c.u},'president',null,{}]);assert.equal(waits((await page()).summary),0,'用舊畫面審過也算');
 });
 await t.test('查詢服務暫時連不上：放著等一下再查，越等越久，不會亂加；一整天都不行才問她',async()=>{
  net.state.down=true;await save('f1','papa','風錯過雨','小藍背心');assert.deepEqual(await run(),{ok:true,passed:0,asked:0,later:1});r=await state('f1');assert.deepEqual([r.check,r.status],['queued','pending']);assert.equal(await rpc('papa_catalog_check_due'),false);
  assert.deepEqual((await page()).stuck,[],'剛試過先不急');await q("update papa_catalog_checks set updated_at=now()-interval '2 minutes' where state='queued'");assert.deepEqual((await page()).stuck.map(x=>[x.title,x.artist]),[['風錯過雨','小藍背心']],'伺服器連不上的，她打開頁面時手機可以代查');
  await save('f0','papa','遠方的歌','草東沒有派對');await run();r=await state('f0');assert.deepEqual(await check.device(r.checkId,[['別首','別人']]),{ok:true,state:'look'});assert.equal((await state('f0')).found.kind,'none','手機查回來的，對不對還是伺服器判斷');assert.equal((await check.device(r.checkId,[['遠方的歌','草東沒有派對']])).state,'stale','已經有答案的不能再交一次');await decide(await state('f0'),'leave');
  for(let i=0;i<7;i++){await q("update papa_catalog_checks set not_before=now() where state='queued'");await run();}r=await state('f1');assert.deepEqual([r.check,r.found.kind],['look','offline']);
  net.state.down=false;await save('f2','papa','新歌','理想混蛋');await run();assert.equal((await state('f2')).type,'團體／樂團');
 });
});

test('主播貼簡體字：接到曲庫原本那首，不會多出一首簡體的；曲庫沒有的用繁體放進去',async t=>{
 const w=await world(t),{q,save,old,state,run,active}=w;const ball=await old('告白氣球','周杰倫'),rice=await old('稻香','周杰倫');await old('口袋的天空','張韶涵',{type:'女歌手'});const n=await active();
 const go=async(id,...a)=>{const r=await save(id,'papa',...a);assert.equal(r.check,'queued');await run();return await state(id);};
 let r=await go('s1','稻香','周杰伦',{artistType:'男歌手'});assert.deepEqual([r.by,r.vid],['auto:same',rice.id]);r=await go('s2','告白气球','周杰伦');assert.deepEqual([r.by,r.vid],['auto:same',ball.id]);assert.equal(await active(),n,'一首都沒有多');
 r=await go('s3','告白气球DJ版','周杰伦');assert.deepEqual([r.by,r.title,r.artist,r.ver,r.family],['auto:version','告白氣球','周杰倫','DJ版',ball.family],'寫在歌名裡的版本不能弄丟');
 r=await go('s4','山海','草东没有派对',{version:'粤语版'});assert.deepEqual([r.by,r.title,r.artist,r.ver,r.type],['auto:new','山海','草東沒有派對','粵語版','團體／樂團'],'歌手和版本寫簡體的也換');
 r=await go('s5','隐形的翅膀','张韶涵');assert.deepEqual([r.by,r.title,r.artist,r.type],['auto:new','隱形的翅膀','張韶涵','女歌手']);r=await go('s6','魔镜里的童话','张韶涵');assert.deepEqual([r.by,r.title,r.artist],['auto:new','魔鏡裡的童話','張韶涵'],'先用簡體查不到，換成繁體就查到了');
 assert.equal((await q("select data->>'title' t from papa_v2_entities where kind='songs' and id='s2'"))[0].t,'告白气球','主播自己歌本上的字，系統不會偷改');
 // 還是要她看的：不管按哪個答案，進曲庫的都是繁體
 const edge=loadEdge(w.db,{adminUser:null}),boss=(await edge.call({streamer:'papa',op:'adminLogin',password:'president-secret-2026'})).body.token;assert.ok(boss);
 const answer=async(row,fields={})=>{const x=await edge.call({op:'catalogCheckDecide',streamer:'papa',token:boss,checkId:row.checkId,expectedUpdated:row.at,decision:'save',fields});assert.equal(x.status,200,JSON.stringify(x.body));return await state(row.id);};
 r=await go('s7','勇气','某甲',{artistType:'男歌手'});assert.deepEqual([r.check,r.found.kind,r.found.use],['look','others',{title:'勇氣'}]);r=await answer({...r,id:'s7'});assert.deepEqual([r.title,r.artist,r.type],['勇氣','某甲','男歌手']);
 r=await go('s8','没有人听过','某乙',{artistType:'男歌手'});assert.deepEqual([r.check,r.found.kind,r.found.options[0].title,r.found.use],['look','none','沒有人聽過',undefined]);r=await answer({...r,id:'s8'},{title:'沒有人聽過'});assert.deepEqual([r.title,r.artist],['沒有人聽過','某乙']);
 assert.equal((await q('select title,artist,version_label from papa_catalog_variants where active')).some(x=>hasSimple(x.title+x.artist)),false);
});

test('曲庫原本的歌上鎖：自動的部分一個字都改不了；總裁自己可以改',async t=>{
 const w=await world(t),{q,rpc,save,old,state,run,active}=w;const before=[];for(const [a,b,o] of [['你的背包','陳奕迅'],['大叔不要跑','蕭全'],['大叔不要跑','胡艾彤',{type:'女歌手'}],['口袋的天空','張韶涵',{type:'女歌手'}]])before.push(await old(a,b,o));
 const shot=async()=>JSON.stringify(await q('select id,family_id,title,artist,version_label,performer_type_text,language_text,active,updated_at from papa_catalog_variants where id=any($1) order by id',[before.map(x=>x.id)]));const s0=await shot();
 await save('a1','papa','你的背包','陳奕迅');await save('a2','tree','你的揹包','陳奕迅');await save('a3','papa','口袋的天空','張韶涵',{cat:'台語',artistType:'男歌手'});await save('a4','tree','口袋的天空','張韶涵',{version:'DJ版'});await run();await save('a1','papa','稻香','周杰倫',{artistType:'男歌手'});await q("delete from papa_v2_entities where kind='songs' and id='a3'");await run();
 assert.equal(await shot(),s0);
 await q("select set_config('papa.catalog_auto','papa|a1',false)");
 for(const sql of ["update papa_catalog_variants set title='x' where id='"+before[0].id+"'","delete from papa_catalog_variants where id='"+before[0].id+"'","update papa_catalog_families set active=false where id='"+before[0].family+"'","update papa_catalog_song_links set variant_id='"+before[0].id+"' where song_id='a4'"])await assert.rejects(q(sql),/CATALOG_AUTO_LOCKED/,sql);
 await q("select set_config('papa.catalog_auto','',false)");
 // 曲庫原本的歌也可以核對：有問題只會列出來，總裁點了才改；改好跟另一首一樣就併成一首
 const typo=await old('鹿港小鎮','或大佑');SONGS.push(['鹿港小鎮','羅大佑'],['Glass Bead','GFRIEND']);const queue=async x=>(await q("insert into papa_catalog_checks(variant_id) values($1) returning id",[x.id]))[0].id,look=async i=>(await q('select state,outcome,found,updated_at::text "at" from papa_catalog_checks where id=$1',[i]))[0];
 const quiet=[await queue(before[1]),await queue(await old('沒人聽過的歌','某某')),await queue(await old('유리구슬 Glass Bead','GFriend'))],id=await queue(typo);{const s=await rpc('papa_catalog_auto_summary',[]);assert.deepEqual([s.queued,s.oldQueued],[0,4],'舊歌在排隊，不能算成新歌');}await run();for(const i of quiet)assert.deepEqual([(await look(i)).state,(await look(i)).outcome],['done','passed'],'查不到、別人也唱過、兩種文字一起寫的舊歌不拿出來問');let k=await look(id);assert.deepEqual([k.state,k.found.kind,k.found.options[0].artist],['look','singer','羅大佑']);assert.equal(await shot(),s0);
 const down=await queue(await old('連不上的舊歌','某人'));w.net.state.down=true;for(let i=0;i<8;i++){await q("update papa_catalog_checks set not_before=now() where state='queued'");await run();}w.net.state.down=false;assert.deepEqual([(await look(down)).state,(await look(down)).outcome],['done','skipped']);
 assert.ok((await rpc('papa_catalog_check_page',[10,0])).rows.every(x=>x.kind==='song'),'舊歌不混在新歌裡');const p=await rpc('papa_catalog_check_page',[10,0,true]);assert.deepEqual([p.rows.length,p.rows[0].kind,p.rows[0].title,p.summary.old],[1,'library','鹿港小鎮',1]);
 const right=await old('鹿港小鎮','羅大佑');
 await save('b1','michelle','鹿港小鎮','或大佑');const n=await active(),done=await rpc('papa_catalog_check_decide',[id,k.at,'save',{artist:'羅大佑'},'president']);assert.deepEqual([done.merged,done.variantId],[true,right.id]);assert.equal(await active(),n-1);
 const [{id:id2}]=await q("insert into papa_catalog_checks(variant_id,state,found) values($1,'look','{\"kind\":\"ok\"}') returning id",[before[0].id]);assert.equal((await rpc('papa_catalog_check_page',[10,0,true])).total,1);await q('update papa_catalog_variants set updated_at=clock_timestamp() where id=$1',[before[0].id]);assert.equal((await rpc('papa_catalog_check_page',[10,0,true])).total,0,'她自己改過資料，卡片就不用留');void id2;
 assert.equal((await q('select body from papa_notifications where entity_id=$1',['catalog-review'])).some(x=>/鹿港/.test(x.body)),false);
 assert.equal((await q("select count(*)::int n from papa_release_backups where release='12.26-CAT.1-before'"))[0].n,1,'上線前有備份');
});

test('有新歌才叫伺服器：存檔就叫、一次存好幾首只叫一次、同時只有一個在查、沒查完自己接著叫',async t=>{
 const w=await world(t),{q,rpc,save,old,state,check,net,db}=w;await db.exec("create table net.calls(op text,secret text);create or replace function net.http_post(url text,body jsonb default null,params jsonb default null,headers jsonb default null,timeout_milliseconds int default 5000) returns bigint language sql as 'insert into net.calls values(body->>''op'',body->>''secret'') returning 1::bigint'");
 await q("insert into papa_notice_config(id,value) values('worker',$1) on conflict(id) do update set value=excluded.value",[{secret:'worker-secret-1'}]);const calls=async()=>{const r=await q('select op,secret from net.calls');await q('delete from net.calls');return r;},add=(id,title,artist)=>"('songs','"+id+"','"+JSON.stringify({songId:id,streamer_id:'papa',title,artist,cat:'華語',artistType:'女歌手',version:''})+"'::jsonb,'space-001')";
 await old('隱形的翅膀','張韶涵',{type:'女歌手'});await save('k0','papa','隱形的翅膀','張韶涵');assert.deepEqual(await calls(),[],'曲庫有的不用叫');
 await save('k1','papa','口袋的天空','張韶涵');assert.deepEqual(await calls(),[{op:'catalogCheckWorker',secret:'worker-secret-1'}]);
 await q('insert into papa_v2_entities(kind,id,data,space_id) values '+[add('k2','魔鏡裡的童話','張韶涵'),add('k3','風錯過雨','小藍背心'),add('k4','山海','草東沒有派對')].join(','));assert.equal((await calls()).length,1,'一次存三首只叫一次');
 assert.equal(await rpc('papa_catalog_check_begin',[]),true);assert.equal(await rpc('papa_catalog_check_begin',[]),false,'已經有人在查');const n=net.calls.length;assert.deepEqual(await check.run(),{ok:true,busy:true});assert.equal(net.calls.length,n,'不會兩個一起去敲 Apple');
 await q("update papa_catalog_check_run set until=now()-interval '1 second'");const r=await check.run();assert.equal(r.passed+r.asked,4,'上一個中途斷掉，時間到就放開');assert.deepEqual(await calls(),[],'都查完了就不再叫');assert.equal(await rpc('papa_catalog_check_begin',[]),true);await rpc('papa_catalog_check_end',[true]);assert.equal((await state('k3')).check,'done');
 // 一輪查不完：正常結束就自己接著叫；Apple 連不上就不接著叫，等定時器
 for(let i=0;i<16;i++)await q('insert into papa_catalog_checks(variant_id) values($1)',[(await old('甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳'[i].repeat(4),'天地玄黃宇宙洪荒日月盈昃辰宿列張'[i].repeat(3))).id]);assert.deepEqual(await calls(),[],'整批核對舊歌不會每一首都叫');
 const one=await check.run();assert.ok(one.passed>0&&one.passed<16);assert.equal((await calls()).length,1,'還有沒查完的，接著叫');
 net.state.down=true;const bad=await check.run();assert.equal(bad.later,1);assert.deepEqual(await calls(),[],'連不上就先停');net.state.down=false;assert.equal(await rpc('papa_catalog_check_kick',[]),true,'定時器會再叫');assert.equal((await calls()).length,1);
 while((await check.run()).passed);await q("update papa_catalog_checks set not_before=now()-interval '1 minute' where state='queued'");await check.run();await calls();assert.equal(await rpc('papa_catalog_check_kick',[]),false,'沒有要查的就什麼都不做');assert.deepEqual(await calls(),[]);
 // 總裁教會一個歌手之後，同一位歌手的別首馬上重新核對
 const sql=fs.readFileSync(new URL('../supabase/migrations/202612260005_catalog_check_on_demand.sql',import.meta.url),'utf8');assert.match(sql,/cron\.schedule\('papa-catalog-check','\*\/30 \* \* \* \*'/,'第一版半小時看一次');
 assert.match(fs.readFileSync(new URL('../supabase/migrations/202612260006_catalog_check_every_five_days.sql',import.meta.url),'utf8'),/cron\.schedule\('papa-catalog-check','17 21 \*\/5 \* \*','select public\.papa_catalog_check_kick\(\)'\)/,'怕怕決定：5 天看一次');
 // 總裁打開共同曲庫：有沒查完的就接著查；都查完了就不叫，主播打開也不叫
 const edge=loadEdge(db,{adminUser:null}),boss=(await edge.call({streamer:'papa',op:'adminLogin',password:'president-secret-2026'})).body.token,open=async()=>{const x=await edge.call({op:'catalogReviewList',status:'families',withAuto:true,q:'',language:'',versionKind:'',versionLabel:'',membership:'all',sort:'newest',lyricsFilter:'all',limit:20,offset:0,management:true,streamer:'papa',token:boss});assert.equal(x.status,200,JSON.stringify(x.body).slice(0,200));return (await calls()).length;};
 assert.equal(await open(),0);await q("update papa_catalog_checks set state='queued',tries=1,not_before=now()-interval '1 minute',found='{\"note\":\"HTTP_403\"}' where candidate_id is null and id=(select id from papa_catalog_checks where candidate_id is null limit 1)");await calls();assert.equal(await open(),1);await q("update papa_catalog_checks set not_before=now()+interval '1 hour' where state='queued'");await calls();assert.equal(await open(),0,'還沒到時間就不敲');
 for(const role of ['anon','authenticated'])assert.equal((await q("select has_function_privilege($1,'papa_catalog_check_kick()','execute') a,has_table_privilege($1,'papa_catalog_check_run','select') b",[role]))[0].a,false);
});

test('伺服器：只有總裁能看、能改；排程要帶密碼',async t=>{
 const w=await world(t),{q,db,save,run}=w,edge=loadEdge(db,{adminUser:null});await q("insert into papa_notice_config(id,value) values('worker',$1) on conflict(id) do update set value=excluded.value",[{secret:'worker-secret-1'}]);
 const boss=await edge.call({op:'login',role:'super_admin',password:'x'}).catch(()=>null);
 assert.notEqual((await edge.call({op:'catalogChecks'})).status,200);assert.notEqual((await edge.call({op:'catalogCheckDecide',checkId:'00000000-0000-4000-8000-000000000000',expectedUpdated:new Date().toISOString(),decision:'save'})).status,200);
 assert.notEqual((await edge.call({op:'catalogCheckDevice',checkId:'00000000-0000-4000-8000-000000000000',rows:[]})).status,200);assert.notEqual((await edge.call({op:'catalogCheckWorker',secret:'wrong'})).status,200);
 // 先回「收到」再到背景查，資料庫那條對外的通道才不會被佔住（會擋到「準備好」的推播）
 const net=outside(),live=loadEdge(db,{adminUser:null,outside:net.fetchImpl});await save('w1','papa','勇氣','棉子');let done=false;const go=await live.call({op:'catalogCheckWorker',secret:'worker-secret-1'});assert.deepEqual([go.status,go.body],[200,{ok:true,started:true}]);assert.equal((await w.state('w1')).status,'pending','回覆的時候還沒查完');
 for(let i=0;i<100&&!done;i++){await new Promise(r=>setTimeout(r,100));done=(await w.state('w1')).by==='auto:new';}assert.equal(done,true,'背景有查完、有加進去');await new Promise(r=>setTimeout(r,300));assert.equal((await q('select until<now() free from papa_catalog_check_run'))[0].free,true,'做完有放開');
 const src=fs.readFileSync(new URL('../supabase/functions/party-api/song-check.js',import.meta.url),'utf8');assert.doesNotMatch(src,/api[_-]?key|artworkUrl|previewUrl/i,'不用金鑰，也不拿封面和試聽');void boss;void save;void run;
});
