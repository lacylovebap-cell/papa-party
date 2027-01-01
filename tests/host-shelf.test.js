// 1.2-FAST 換時段、換人馬上看到：先拿手上那份。不知道的數字不能拿 0 或別檔的充數；記錯檔、跳回前一檔都不行
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync as read} from 'node:fs';
import {createShelf, carry, draftBoard, latest} from '../src/host-shelf.js';
const H = 3600e3, now = Date.parse('2027-01-02T10:00:00Z'), iso = t => new Date(t).toISOString(), page = read(new URL('../src/host-page.js', import.meta.url), 'utf8'), fn = read(new URL('../supabase/functions/host-board/index.ts', import.meta.url), 'utf8');
const cur = () => ({hour: 'x', hourStart: iso(now), hosts: ['小美', '阿明'], ext: [{id: 'e1', name: '小草'}], feed: [1], schedule: {[now]: {host: '小美', lineup: ['a', 'e1']}, [now - H]: {host: '小美', lineup: ['b']}, [now + H]: {host: '阿明', lineup: ['e1']}},
  streamers: [{id: 'a', name: 'A', live: 5, pulled: 1, rows: [1]}, {id: 'b', name: 'B', live: 9, pulled: 2, rows: [2]}], hourly: {e1: {pulls: 2, live: 7, gold: 1, busy: true, note: '', gold_asked: 1}},
  mine: {host: '小美', lineup: ['a', 'e1'], unassigned: [], fullMic: 3, pad: '小美的字', history: [], tasks: {}, template: '', checkinOverride: null,
    shift: [{hour: iso(now - H), lineup: ['b', 'e1'], unassigned: [], revenue: '50', full_mic: 2}, {hour: iso(now), lineup: ['a', 'e1'], unassigned: [], revenue: '', full_mic: 3}],
    shiftHourly: [{hour: iso(now - H), subject: 'e1', live: 4, gold: 0}, {hour: iso(now), subject: 'e1', live: 7, gold: 1}], shiftLive: [{hour: iso(now - H), streamer_id: 'b', live: 6}, {hour: iso(now), streamer_id: 'a', live: 5}]}});
test('換到她自己上一檔：用那一檔的麥序和數字，提歌、忙碌不知道就空著，不拿這檔的充數', () => {
  const d = draftBoard({cur: cur(), hour: now - H, who: '小美', now});
  assert.equal(d.draft, 'half'); assert.equal(d.hourStart, iso(now - H)); assert.deepEqual(d.mine.lineup, ['b', 'e1']); assert.equal(d.mine.fullMic, 2);
  assert.equal(d.streamers.find(s => s.id === 'b').live, 6); assert.equal(d.hourly.e1.live, 4); assert.equal(d.hourly.e1.pulls, null); assert.equal(d.hourly.e1.busy, null); assert.ok(d.streamers.every(s => s.pulled === null));
  assert.deepEqual(d.mine.shift.map(r => r.hour), [iso(now - H)], '打卡表不會多出後面那幾檔');
});
test('換到別人那檔：只知道班表排誰，數字全部空著，也不會把自己的記事本當成別人的', () => {
  const d = draftBoard({cur: cur(), hour: now + H, who: '阿明', now});
  assert.equal(d.draft, 'none'); assert.deepEqual(d.mine.lineup, ['e1']); assert.equal(d.noPad, true); assert.notEqual(d.mine.pad, '小美的字'); assert.ok(d.streamers.every(s => s.live === null)); assert.deepEqual(d.hourly, {});
});
test('先拼的那份不會改到原本那份', () => { const a = cur(), b = JSON.stringify(a); const d = draftBoard({cur: a, hour: now - H, who: '小美', now}); d.streamers[0].live = 99; d.hourly.e1.live = 99; assert.equal(JSON.stringify(a), b); });
test('看過的最多留 24 檔；舊的拿出來時名單、班表換成最新的', () => {
  const s = createShelf(); for (let i = 0; i < 30; i++) s.put('k' + i, {board: {i}}); assert.equal(s.boards().length, 24); assert.equal(s.get('k0'), undefined); assert.ok(s.get('k29'));
  const o = {ext: [], mine: {x: 1}}; assert.deepEqual(carry(o, {ext: [1], mine: {x: 2}}), {ext: [1], mine: {x: 1}});
});
test('看板接好：等的時候換了檔就不用那份；還在更新時不能改、不能複製打卡表；沒存到要退回', () => {
  assert.match(page, /if \(key !== shelfKey\(\) && board\) \{ again = true; return; \}/); assert.match(page, /const canEdit = \(\) => mayEdit\(\) && !warm;/); assert.match(page, /q\('\[data-copy="checkin"\]'\) && warm/);
  assert.match(page, /const b = \{host: view\(\), by: host, at: new Date\(curH\(\)\)\.toISOString\(\), \.\.\.body\}/, '記到按下去那一檔'); assert.match(page, /if \(!d\) takeBack\(was, back, say\)/);
  for (const x of ['lineup', 'unassigned', 'note', 'revenue', 'goldAnswer', 'preAnswer', 'preRedo']) assert.doesNotMatch(page, new RegExp("return act\\(\\{act:'" + x + "'"), x);
});
test('後台：同一批一起問，讀不到要說讀不到，不能當成沒資料', () => { assert.match(fn, /const fpOf\b|fpOf\s*=/); for (const x of ['e1', 'e2', 'e3', 'e4', 'e5', 'e6']) assert.match(fn, new RegExp('\\b' + x + '\\b')); });
test('記事本是「人」的：拿舊的那檔出來時用最後看到的字，不會拿到改之前的；別人的不會混進來', () => {
  const o = {mine: {host: '小美', pad: '舊的', lineup: ['a']}, memo: {host: '小美', tabs: ['舊']}}, l = latest(o, [{mine: {host: '阿明', pad: '別人的'}}, {noPad: true, mine: {host: '小美', pad: ''}}, {mine: {host: '小美', pad: '新的', lineup: ['b']}, memo: {host: '小美', tabs: ['新']}}], '小美');
  assert.equal(l.mine.pad, '新的'); assert.deepEqual(l.mine.lineup, ['a']); assert.deepEqual(l.memo.tabs, ['新']);
});
test('打烊後：後台一律回整份、看板不收「沒變」，才不會以為又開門一直重問', () => {
  assert.match(fn, /if \(st\.open && fp && typeof fpIn === "string" && fpIn === fp/); assert.match(fn, /if \(st\.open && v === ver\) return json\(\{ same: true/); assert.match(page, /blank = touched \|\| !version \|\| !!frozenInfo \|\| !!frozen;/);
});
