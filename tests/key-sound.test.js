// 12.28-KEY.1 PA Party 按鍵聲：哪種按鈕響哪一種（點擊、加、減），PA Party 音效關掉或按鍵聲關掉就不響
import test from 'node:test';
import assert from 'node:assert/strict';
test('PA Party 按鍵聲分類', async () => {
  globalThis.localStorage = { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = v; } };
  globalThis.addEventListener = () => {};
  const {keyKind, keySoundOn} = await import('../src/key-sound.js');
  const b = (act, text = '', extra = {}) => ({dataset: {act, ...extra}, textContent: text, getAttribute: () => null});
  assert.equal(keyKind(b('request', '點歌')), 'plus', '點歌＝加');
  assert.equal(keyKind(b('newSong', '新增歌曲')), 'plus');
  assert.equal(keyKind(b('ownQueueCancel', '取消')), 'minus', '取消點歌＝減');
  assert.equal(keyKind(b('favoritesRemove', '移除')), 'minus');
  assert.equal(keyKind(b('move', '↑', {step: '-1'})), 'plus', '往上移＝加');
  assert.equal(keyKind(b('move', '↓', {step: '1'})), 'minus', '往下移＝減');
  assert.equal(keyKind(b('book', '歌本')), 'tap', '一般按鈕＝點擊');
  assert.equal(keyKind(b('', '')), 'tap');
  assert.equal(keySoundOn(), true, '預設開');
  localStorage.setItem('pa-notice-device-preferences-v1', JSON.stringify({soundEnabled: false}));
  assert.equal(keySoundOn(), false, 'PA Party 音效關掉，按鍵聲也不響');
  localStorage.setItem('pa-notice-device-preferences-v1', '{}'); localStorage.setItem('papa-party-keysound', '0');
  assert.equal(keySoundOn(), false, '按鍵聲關掉就不響');
});
