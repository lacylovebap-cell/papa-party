// 1.1-PRE.10 主持先記：後台和看板、歌手那邊用的是同一份算法；歌手的東西只有自己動得到；沒有先記的時候什麼都不變
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync as read} from 'node:fs';
import {shift, boardPre, preAct, HOUR} from '../src/host-pre.js'; import {queueAddShape} from '../src/queue-add.js';
const t = f => read(new URL('../' + f, import.meta.url), 'utf8');
test('後台那份算法跟看板的一模一樣', () => assert.equal(t('supabase/functions/host-board/host-pre.js'), t('src/host-pre.js')));
test('沒有先記：數字差 0，看板不多任何欄位', () => {
  const rec = {id: 'r', sid: 's', kind: 'live', hour: 0, t: 5, in: 5, who: '小明', songs: '《晴天》', units: 1, amt: 1}; assert.deepEqual(shift([], [rec], 0), {}); assert.deepEqual(boardPre([], [rec], 0), {open: [], ask: [], done: []});
  assert.match(t('supabase/functions/host-board/index.ts'), /if \(!board \|\| \(!d\.marks\.length && !d\.talk\.length\)\) return board;/);
});
test('過了整點才登記、回答「是」：上一檔加一、這一檔減一', () => {
  let {marks} = preAct([], {act: 'pre', sid: 's', kind: 'live', hour: 0, rid: 'a', name: '小葵'}, HOUR - 6e5); const rec = {id: 'r', sid: 's', kind: 'live', hour: HOUR, t: HOUR + 5, in: HOUR + 5, who: '小明', songs: '《晴天》', units: 1, amt: 1};
  assert.deepEqual(shift(marks, [rec], 0), {s: {live: 1, pull: 0}}); ({marks} = preAct(marks, {act: 'answer', sid: 's', ids: ['a:0'], to: 'r', same: true, late: true, name: '樂樂'}, HOUR + 9)); assert.deepEqual([shift(marks, [rec], 0), shift(marks, [rec], HOUR)], [{s: {live: 1, pull: 0}}, {s: {live: -1, pull: 0}}]);
});
test('歌手那一邊要登入、只看自己的；提醒要密鑰；資料表不開放', () => {
  const e = t('supabase/functions/host-board/index.ts'), sql = t('supabase/migrations/202701010020_host_pre.sql'); assert.ok(e.indexOf('const me = await who(b.token)') < e.indexOf('return await singerPre(me, b)')); assert.match(e, /const sid = me\.streamerId/); assert.match(e, /"preRemind"\) \{\s+const \{ data: sec \}[\s\S]{0,200}forbidden/);
  for (const x of ['papa_host_pre', 'papa_host_talk']) assert.ok(sql.includes('alter table public.' + x + ' enable row level security') && sql.includes('revoke all on public.' + x + ' from anon, authenticated'));
  for (const f of sql.matchAll(/create or replace function public\.(papa_\w+)\(/g)) if (f[1] !== 'papa_host_bump') assert.match(sql, new RegExp('revoke all on function public\\.' + f[1] + '\\([^)]*\\) from public, anon, authenticated'), f[1]);
});
test('加入待播：沒有先記的時候清單的樣子跟以前一樣不會多重畫；有問句時選了才重畫', () => { const r = [{key: 1, songId: 'a', playerId: 'p', kind: 'live'}]; assert.equal(queueAddShape(r), queueAddShape(r)); assert.notEqual(queueAddShape(r, {ask: () => 'x|'}), queueAddShape(r, {ask: () => 'x|same'})); });
<<<<<<< HEAD
test('看板、待播頁、阿碧用同一版', () => { const v = '1.1-PRE.10', page = '1.2-SHOW.1'; for (const f of ['host.html', 'sm/host/index.html']) for (const x of ['js', 'css']) assert.ok(t(f).includes('/src/host-page.' + x + '?v=' + page)); const a = t('src/app.js'); for (const x of ['host-pre-singer', 'queue-add', 'notification-target']) assert.ok(a.includes("'./" + x + '.js?v=' + v + "'"), x); });
=======
test('看板、待播頁、阿碧用同一版', () => { const v = '1.1-PRE.10', page = '1.2-FAST.2'; for (const f of ['host.html', 'sm/host/index.html']) for (const x of ['js', 'css']) assert.ok(t(f).includes('/src/host-page.' + x + '?v=' + page)); const a = t('src/app.js'); for (const x of ['host-pre-singer', 'queue-add', 'notification-target']) assert.ok(a.includes("'./" + x + '.js?v=' + v + "'"), x); });
>>>>>>> origin/main
test('拿掉先記的、手動圈圈：先改畫面再存，沒存到會退回', () => {
  const s = t('src/host-page.js');
  assert.doesNotMatch(s, /return act\(\{act:'(preDel|pull|busy)'/); assert.match(s, /沒存到，數字改回來了/);
});
test('填收益：存到才說存好，沒存到數字留著', () => {
  const s = t('src/host-page.js'), a = s.indexOf("if ((el = q('[data-rev-save]')))"), b = s.slice(a, s.indexOf('收益存好了</b>', a));
  assert.match(b, /if \(!good\) \{[^\n]*return; \}/); assert.doesNotMatch(s, /act\(\{act:'revenue'/);
});
