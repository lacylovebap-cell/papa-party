import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanNoticePrefs,noticeChannels,inQuietHours,messageSender} from '../src/notification-rules.js';
const at=s=>Date.parse(s+'+08:00');
test('勿擾時段用台灣時間，跨午夜時凌晨算前一天的星期',()=>{
 const q={on:true,start:'23:00',end:'08:00',days:[5]};// 只有星期五晚上
 assert.equal(inQuietHours(q,at('2026-12-04T23:30:00')),true);// 週五 23:30
 assert.equal(inQuietHours(q,at('2026-12-05T07:59:00')),true);// 週六凌晨屬於週五那段
 assert.equal(inQuietHours(q,at('2026-12-05T08:00:00')),false);
 assert.equal(inQuietHours(q,at('2026-12-05T23:30:00')),false);// 週六晚上不擋
 assert.equal(inQuietHours({...q,on:false},at('2026-12-04T23:30:00')),false);
});
test('勿擾時段內不推播、不響、不跳提示，但通知中心照收',()=>{
 const p={pushEnabled:true,quiet:{on:true,start:'00:00',end:'23:59'}};
 const c=noticeChannels(p,'call',{recipient:'P1'});
 assert.equal(c.push,false);assert.equal(c.sound,false);assert.equal(c.popup,false);assert.equal(c.center,true);
});
test('新功能與活動：玩家不能關，跟著手機推播總開關；預設不響',()=>{
 const off={pushEnabled:true,types:{feature:{push:false,center:false}}};
 assert.equal(noticeChannels(off,'feature',{recipient:'P1'}).push,true);
 assert.equal(noticeChannels(off,'feature',{recipient:'P1'}).center,true);
 assert.equal(noticeChannels({pushEnabled:false},'feature',{recipient:'P1'}).push,false);
 assert.equal(noticeChannels(off,'feature',{recipient:'__admin__'}).push,false);
 assert.equal(noticeChannels({pushEnabled:true},'feature',{recipient:'__admin__'}).sound,false);
});
test('新預設：快輪到我只推播、唱完了不推播、留言與公告會推播、私訊連發不響預設開',()=>{
 const p=cleanNoticePrefs({});
 assert.equal(p.types.ready.push,true);assert.equal(p.types.ready.sound,false);
 assert.equal(p.types.completed.push,false);assert.equal(p.types.completed.sound,false);
 assert.equal(p.types.comment.push,true);assert.equal(p.types.announcement.push,true);
 assert.equal(p.dmCalm,true);assert.equal(cleanNoticePrefs({dmCalm:false}).dmCalm,false);
 assert.deepEqual(cleanNoticePrefs({quiet:{start:'25:00',days:[9,1]}}).quiet,{on:false,start:'23:00',end:'08:00',days:[1]});
});
test('私訊同一個聊天對象：玩家端看主播房間，主播端看訊息開頭的玩家名字',()=>{
 assert.equal(messageSender({streamer_id:'papa',body:'怕怕｜Ethan：嗨'}),messageSender({streamer_id:'papa',body:'怕怕｜Ethan：再一則'}));
 assert.notEqual(messageSender({streamer_id:'papa',body:'怕怕｜Ethan：嗨'}),messageSender({streamer_id:'papa',body:'怕怕｜小美：嗨'}));
});
