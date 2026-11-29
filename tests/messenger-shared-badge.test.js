// 鈴鐺與泡泡必須共用同一份未讀來源（訊息中心整合 第五節）。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const messenger=readFileSync(new URL('../src/messenger.js',import.meta.url),'utf8');
const notifications=readFileSync(new URL('../src/notifications.js',import.meta.url),'utf8');

test('泡泡只讀 notifications.badges()，不再用舊的 unreadOf 自算', ()=>{
 assert.match(messenger,/notifications\?\.badges\?\.\(\)/);
 assert.doesNotMatch(messenger,/unreadOf\(/);
});

test('badges() 在訊息中心啟用時以伺服器分類紅點為唯一來源，與鈴鐺總數同公式', ()=>{
 const fn=notifications.slice(notifications.indexOf('function badges()'),notifications.indexOf('async function openCenter'));
 assert.match(fn,/center\.snapshot\(\)/);
 // 總數＝六個分類紅點全部加總（與鈴鐺相同），泡泡「訊息中心」列＝總數扣掉私訊與留言
 assert.match(fn,/Object\.values\(v\.badges\)\.reduce/);
 assert.match(fn,/system:total-message-board/);
 // 鈴鐺：center 啟用時把 badges 全部加總
 assert.match(notifications,/Object\.values\(center\.snapshot\(\)\.badges\)\.reduce/);
});

test('泡泡與鈴鐺都能開啟同一個訊息中心', ()=>{
 assert.match(notifications,/async function openCenter\(category\)/);
 assert.match(messenger,/data-pm="hub"/);
 assert.match(messenger,/openHub=\(\)=>notifications\?\.openCenter\?\.\(\)/);
});

test('泡泡仍保留拖曳、靜音、私訊與留言入口', ()=>{
 for(const k of ['pointerdown','data-pm="quiet"','data-pm="chat"','data-pm="board"','pm-idle'])assert.ok(messenger.includes(k),k);
});

test('開頁計數被丟棄時會在鈴鐺重繪時補算，且有 5 秒節流、就緒後不再送', ()=>{
 const fn=notifications.slice(notifications.indexOf('function ensureCounts()'),notifications.indexOf('function button('));
 assert.match(fn,/countsReady\)return/);
 assert.match(fn,/countsRetryAt=now\+5000/);
 assert.match(notifications,/function button\(compact=false\)\{identity\(\);ensureCounts\(\);/);
});
