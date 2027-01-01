// 1.2-MEMO 主持自己的兩本記事本：不會存到別人的、打到一半不會不見、另一台改過會問、沒打開不去讀
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync as read} from 'node:fs';
import {createMemo} from '../src/host-memo.js';
const t = f => read(new URL('../' + f, import.meta.url), 'utf8'), nap = ms => new Promise(r => setTimeout(r, ms));
// 假後台：跟 host-board 的 op=memo 同一套規則（一本一列、拿舊版來存就說有別的版本）
function server() {
  const rows = new Map(), calls = []; let clock = Date.parse('2027-01-02T00:00:00Z');
  return {rows, calls, down: false, async post(b) {
    calls.push(b); await nap(1); if (this.down) throw Error('連線不穩'); const k = b.n + b.host, r = rows.get(k);
    if (b.do === 'name') { rows.set(k, {text: '', at: null, ...r, name: b.name}); return {ok: true}; }
    if (b.do === 'get') return r?.at && r.at === b.have ? {same: true} : {text: r?.text ?? '', name: r?.name ?? '', at: r?.at ?? null};
    if (r?.text && r.w !== b.w && r.at !== b.base) return {clash: true, text: r.text, at: r.at};
    const at = new Date(clock += 1000).toISOString(); rows.set(k, {...r, text: b.value, at, w: b.w}); return {ok: true, at};
  }};
}
function board(srv, who = '小美', disk = new Map()) {
  const el = {}; globalThis.document = {getElementById: id => el[id] || null, querySelector: () => null}; let host = who, demo = false, drawn = 0;
  const btn = (attr, v = '') => ({closest: s => s === '[' + attr + ']' ? {dataset: {[attr.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())]: v}} : null});
  const m = createMemo({post: (b) => srv.post(b), store: {get: (k, d) => disk.has(k) ? JSON.parse(disk.get(k)) : d, set: (k, v) => disk.set(k, JSON.stringify(v))}, host: () => host, tabs: () => null, demo: () => demo, h: String, hm: () => '00:00', toast() {}, modal() {}, render() { drawn++; if (m.on()) m.html(); }, grip: () => '', hAttr: () => '', wait: 20});
  return {m, disk, press: (a, v) => m.click(btn(a, v)), who: v => { host = v; }, show: v => { demo = v; }};
}
test('沒打開就不去讀；打開才讀那一本', async () => { const s = server(), b = board(s); b.m.chips(); await nap(10); assert.equal(s.calls.length, 0); b.press('data-memo', '2'); await nap(20); assert.deepEqual(s.calls.map(x => [x.do, x.n]), [['get', 2]]); });
test('打到一半換人：存在原本那個人那一本', async () => {
  const s = server(), b = board(s); b.press('data-memo', '1'); await nap(10); b.m.input('小美的'); b.who('阿明'); await nap(60); assert.equal(s.rows.get('1小美').text, '小美的'); assert.equal(s.rows.has('1阿明'), false); assert.equal(b.m.on(), 0, '換人先看到我的麥序');
  b.press('data-memo', '1'); await nap(10); assert.equal(b.m.text(), ''); });
test('連續打字只存最後一次；切到另一本，兩本都存到', async () => { const s = server(), b = board(s); b.press('data-memo', '1'); await nap(10); for (const x of ['a', 'ab', 'abc']) b.m.input(x); b.press('data-memo', '2'); await nap(10); b.m.input('z'); await nap(60); assert.deepEqual(s.calls.filter(x => x.do === 'save').map(x => x.n + x.value), ['1abc', '2z']); });
test('斷線：字記在這台，換新版可以換；重開補存', async () => {
  const s = server(), b = board(s); b.press('data-memo', '1'); await nap(10); s.down = true; b.m.input('斷線打的'); assert.equal(await b.m.flush(), true, '這台有記著就可以換新版'); s.down = false;
  const again = board(s, '小美', b.disk); again.m.resume(); await nap(30); assert.equal(s.rows.get('1小美').text, '斷線打的'); assert.equal(JSON.parse(b.disk.get('memo@小美@1')), null); });
test('這台記不住又存不到：不准換新版', async () => { const s = server(), b = board(s); b.press('data-memo', '1'); await nap(10); b.disk.set = () => b.disk; s.down = true; b.m.input('字'); assert.equal(await b.m.flush(), false); });
test('另一台改過：不蓋掉、先問；留這裡的才存，換成另一台的可以按上一步拿回來', async () => {
  const s = server(), a = board(s); a.press('data-memo', '1'); await nap(10); const z = board(s); z.press('data-memo', '1'); await nap(10);
  a.m.input('電腦'); await nap(50); z.m.input('手機'); await nap(50); assert.equal(s.rows.get('1小美').text, '電腦'); z.press('data-memo-keep', 'mine'); await nap(50); assert.equal(s.rows.get('1小美').text, '手機');
  a.m.input('電腦二'); await nap(50); assert.equal(s.rows.get('1小美').text, '手機'); a.press('data-memo-keep', 'other'); assert.equal(a.m.text(), '手機'); a.press('data-memo-undo'); assert.equal(a.m.text(), '電腦二'); });
test('展示模式：怎麼打都不存', async () => { const s = server(), b = board(s); b.show(true); b.press('data-memo', '1'); await nap(10); b.m.input('亂打'); await nap(50); assert.equal(s.calls.filter(x => x.do !== 'get').length, 0); b.show(false); b.press('data-memo', '2'); await nap(10); b.press('data-memo', '1'); await nap(10); assert.equal(b.m.text(), ''); });
test('從記事本按「我的麥序」只切回去；已經在我的麥序時照舊交給原本的', () => { const b = board(server()); assert.equal(b.press('data-tpl-use'), false); b.press('data-memo', '1'); assert.equal(b.press('data-tpl-use'), true); assert.equal(b.m.on(), 0); assert.equal(b.press('data-tpl-use'), false); });
test('後台：一本一列、名字不可能撞到別人的麥序、只有剛讀到的那一版才寫得進去、存了不叫大家重抓', () => {
  const e = t('supabase/functions/host-board/index.ts'), f = e.slice(e.indexOf('async function memo('), e.indexOf('// 主持人手動操作\nasync function act(')); assert.match(e, /const memoKey = .*\\t/); assert.match(e, /replace\(\/\[\\r\\n\\t\]\/g, " "\)/);
  assert.match(f, /\.eq\("updated_at", cur\.updated_at\)/); assert.match(f, /clash: true/); assert.doesNotMatch(f, /bump/); assert.doesNotMatch(f, /b\.by/); });
