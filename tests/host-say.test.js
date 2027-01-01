// 1.1-PRE.10 主持和歌手互傳：每一句都要響，同一台同一句只響一次（畫面響過，推播就靜音；兩個推播程式也只響一次）
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
function device() { const m = new Map(); return {open: async () => ({match: async u => m.has(u) ? new Response(m.get(u)) : undefined, put: async (u, r) => { m.set(u, await r.text()); }})}; }
function worker(file, {caches, pages = [], scope = 'https://x.test/', fetch, ua = 'Chrome'} = {}) {
  const on = {}, shown = [];
  const notes = () => shown.filter(n => !n.closed);
  const self = {navigator: {userAgent: ua}, Notification: {permission: 'granted'}, registration: {scope, pushManager: {getSubscription: async () => ({endpoint: 'https://fcm.googleapis.com/fcm/send/abc:xyz-f0zF5fARdUN3'})}, getNotifications: async f => notes().filter(n => !f?.tag || n.tag === f.tag), showNotification: async (title, o) => { shown.push({title, ...o, timestamp: Date.now(), close() { this.closed = true; }}); }}, addEventListener: (t, f) => on[t] = f, skipWaiting() {}, clients: {claim: async () => {}, matchAll: async () => pages, openWindow: async () => {}}};
  vm.runInNewContext(read(file), {self, URL, caches, Response, MessageChannel, fetch, setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 20)), clearTimeout});
  return {shown, push: async d => { let p; on.push({data: {json: () => d}, waitUntil: x => p = x}); await p; }};
}
const page = (played, url = 'https://x.test/room/host/') => ({url, visibilityState: 'visible', postMessage(m, ports) { ports?.[0].postMessage({played}); ports?.[0].close?.(); }});
const talk = (n, sid = 'a') => ({id: 'host-talk-' + n, kind: 'popup', say: n, sid, title: '💬 小雨', body: '第 ' + n + ' 句', url: './'});
const party = (entityId, type = 'host') => ({id: 'n-' + entityId, title: 'PA • PARTY · 小雨', body: '💬 小雨：嗨', link: {version: 1, spaceId: 's', streamerId: 'papa', streamerSlug: 'papa', section: 'center', entityType: type, entityId, notificationId: 'n1'}});

test('看板沒開著：連續傳的每一句推播都有聲音', async () => {
  const w = worker('sm/host/sw.js', {caches: device()}); await w.push(talk('t1')); await w.push(talk('t2')); await w.push(talk('t3', 'b'));
  assert.deepEqual(w.shown.map(n => !!n.silent), [false, false, false]);
  assert.deepEqual(w.shown.map(n => !!n.closed), [true, false, false], '同一位歌手只留最新一句，別位的不動');
});
test('看板自己響過了：推播照跳、不出聲', async () => {
  const w = worker('sm/host/sw.js', {caches: device(), pages: [page(true)]}); await w.push(talk('t1')); assert.equal(w.shown.length, 1); assert.equal(w.shown[0].silent, true);
});
test('同一台有看板推播和 PA Party 推播：同一句只響一次', async () => {
  const caches = device(), a = worker('sm/host/sw.js', {caches}), b = worker('sw.js', {caches}); await a.push(talk('t9')); await b.push(party('host:say:t9'));
  assert.equal(!!a.shown[0].silent, false); assert.equal(b.shown[0].silent, true); assert.equal(a.shown[0].tag, b.shown[0].tag, '同一個標籤，只留一則');
  await b.push(party('host:say:t10')); assert.equal(!!b.shown[1].silent, false);
});
test('主持傳給歌手：畫面響過就靜音，沒響過就出聲；同一句兩份只響一次', async () => {
  const caches = device(), w = worker('sw.js', {caches, pages: [page(false, 'https://x.test/')]});
  await (await caches.open()).put('/__papa-host-ring/' + encodeURIComponent('pre:say:1'), new Response(String(Date.now())));
  await w.push(party('pre:say:1', 'system')); await w.push(party('pre:say:2', 'system')); await w.push({...party('pre:say:2', 'system'), id: 'other'});
  assert.deepEqual(w.shown.map(n => !!n.silent), [true, false, true]); assert.equal(w.shown[1].tag, w.shown[2].tag);
});
test('兩個推播程式、Mac 關舊的慢半拍：同一件事同一個標籤，隔久了的下一件換新標籤，不會被關掉', async () => {
  const caches = device(), a = worker('sm/host/sw.js', {caches}), b = worker('sw.js', {caches});
  const d = {id: '1', kind: 'song', name: '小雨', title: '🎤 小雨 有人點歌', body: 'x'}; await a.push(d);
  await b.push({...party('host:77'), title: 'PA • PARTY · 小雨', body: '🎙️ 阿明 點了 小雨《歌》'});
  assert.equal(a.shown[0].tag, b.shown[0].tag); assert.equal(b.shown[0].silent, true);
  await (await caches.open()).put('/__papa-host-ring/' + encodeURIComponent('song:小雨'), new Response(String(Date.now() - 60e3))); await a.push({...d, id: '2'});
  assert.equal(a.shown[0].closed, true); assert.notEqual(a.shown[1].tag, a.shown[0].tag); assert.equal(!!a.shown[1].silent, false); assert.equal(!!a.shown[1].closed, false);
});
test('原本的推播不變：點歌 45 秒內同一位主播第二則照舊靜音', async () => {
  const w = worker('sm/host/sw.js', {caches: device()}); const d = {id: '1', kind: 'song', name: '小雨', title: '有人點歌', body: 'x'}; await w.push(d); await w.push({...d, id: '2'});
  assert.deepEqual(w.shown.map(n => !!n.silent), [false, true]);
});

// 1.2-SHARE.110 收據：看板推播程式跳完通知，回報有沒有真的留在通知中心（不帶名字和內容）
test('看板推播程式跳完會回一張收據：有沒有跳、是不是 Mac、推播登記最後幾碼', async () => {
  const sent = []; const w = worker('sm/host/sw.js', {caches: device(), ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131', fetch: async (u, o) => { sent.push({u, ...JSON.parse(o.body)}); return {}; }});
  await w.push({id: 'remind-55', kind: 'popup', title: '⏳ 倒數 10 分鐘換檔！', body: '請確認', url: './'});
  assert.equal(sent.length, 1); const r = sent[0];
  assert.match(r.u, /functions\/v1\/host-push$/);
  assert.equal(r.op, 'seen'); assert.equal(r.shown, true); assert.equal(r.os, 'mac'); assert.equal(r.sub, 'f0zF5fARdUN3'); assert.equal(r.perm, 'granted');
  assert.ok(!JSON.stringify(r).includes('倒數'), '不帶內容');
});
