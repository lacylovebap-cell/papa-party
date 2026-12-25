import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAnalysisPrompt,normalizeAnalysis,createSongAnalysisApi} from '../supabase/functions/party-api/song-analysis-api.js';
const good={theme:'放手',story:'看著對方離開選擇祝福',moods:{失戀:4,釋懷:3},tempo:'慢板',energy:2,valence:-1,vibes:['深情','哀傷','溫柔','多的'],scenes:['失戀療傷'],genres:['流行抒情'],images:['雨','月亮'],synonyms:['分手','再見','時光','x'],feel:{lyric:'不捨',melody:'深情抒情',gap:'一致'},caution:'',confidence:'高'};
test('沒歌詞：信心最多「中」、故事標推測、狀態部分',()=>{
 const r=normalizeAnalysis(JSON.stringify(good),{title:'a',lyrics:''});
 assert.equal(r.confidence,'中');assert.match(r.story,/^（推測）/);assert.equal(r.status,'partial');assert.equal(r.vibes.length,3);
 assert.deepEqual(r.synonyms,['分手','再見'],'排除誤判詞和太短的詞');
});
test('有歌詞且高信心：完整',()=>{const r=normalizeAnalysis(good,{lyrics:'有歌詞'});assert.equal(r.status,'ok');assert.equal(r.reliable,true);});
test('欄位超出範圍會被修正，沒有情緒就不收',()=>{
 const r=normalizeAnalysis({...good,tempo:'超快',energy:9,valence:-7},{lyrics:'x'});assert.equal(r.tempo,'中板');assert.equal(r.energy,5);assert.equal(r.valence,-2);
 assert.throws(()=>normalizeAnalysis({...good,moods:{}},{}),/AI_NO_MOODS/);assert.throws(()=>normalizeAnalysis('不是json',{}),/AI_BAD_JSON/);
});
test('提示：沒歌詞要求保守，有歌詞限制引用',()=>{
 assert.match(buildAnalysisPrompt({title:'甲',artist:'乙'},{moods:['失戀']}),/沒有歌詞/);
 assert.match(buildAnalysisPrompt({title:'甲',artist:'乙',lyrics:'第一行'},{}),/不要引用超過 6 個字/);
});
test('429 就停：放回去、不再做下一首',async()=>{
 const calls=[];const api=async(p,b)=>{const f=p.split('/').pop();calls.push([f,b]);if(f==='papa_song_analysis_claim')return [{variantId:'v1',title:'a'},{variantId:'v2',title:'b'}];return {};};
 let n=0;const ask=async()=>{n++;throw Error('AI_HTTP_429');};
 const r=await createSongAnalysisApi({api,ask,env:()=>''}).run();
 assert.equal(n,1);assert.equal(r.paused,true);assert.deepEqual(calls.find(c=>c[0]==='papa_song_analysis_fail')[1],{p_variant:'v1',p_error:'AI_HTTP_429',p_quota:true});
});
test('成功存結果；關掉開關就不做',async()=>{
 const calls=[];const api=async(p,b)=>{const f=p.split('/').pop();calls.push(f);if(f==='papa_song_analysis_claim')return [{variantId:'v1',title:'a',lyrics:'x'}];return {};};
 const r=await createSongAnalysisApi({api,ask:async()=>JSON.stringify(good),env:()=>''}).run();assert.equal(r.done,1);assert.ok(calls.includes('papa_song_analysis_finish'));
 const off=await createSongAnalysisApi({api,ask:async()=>'',env:k=>k==='SONG_ANALYSIS_DISABLED'?'true':''}).run();assert.equal(off.skipped,'disabled');
});
test('12.24-CAT.1 AI 一直不回：40 秒放棄這首（記一次失敗），整批超過 100 秒就停，不會卡到 Edge 被關掉',async()=>{
 const calls=[];const api=async(p,b)=>{const f=p.split('/').pop();calls.push([f,b]);if(f==='papa_song_analysis_claim')return [{variantId:'v1',title:'a'},{variantId:'v2',title:'b'},{variantId:'v3',title:'c'}];return {};};
 let t=0,asked=0;const ask=async()=>{asked++;t+=60000;throw Error('AI_TIMEOUT');};
 const r=await createSongAnalysisApi({api,ask,env:()=>'',now:()=>t}).run();
 assert.equal(asked,2,'第三首超過時間預算，留給下一輪');assert.equal(r.failed,2);
 assert.deepEqual(calls.filter(c=>c[0]==='papa_song_analysis_fail').map(c=>c[1]),[{p_variant:'v1',p_error:'AI_TIMEOUT',p_quota:false},{p_variant:'v2',p_error:'AI_TIMEOUT',p_quota:false}]);
});
