// 12.28-KEY.1 PA Party 按鍵聲（怕怕在試聽頁挑的，跟主持看板同一套）：
//   一般點擊＝小泡泡、加（點歌、新增、加入、往上移、愛心）＝木頭叩、減（取消、刪除、移除、往下移）＝水滴、長按（按住、開始拖曳）＝長長嗡。
//   PA Party 原本的通知音效完全不動。關掉 PA Party 音效、或在選單按「按鍵聲：關」就不響；手機靜音時也不會響。
//   主持看板（氣泡裡）是另一個畫面，有自己的按鍵聲，這裡不重複。
import {createSound} from './host-alerts.js?v=12.28-SHARE.100';
const PREF = 'papa-party-keysound', NOTICE = 'pa-notice-device-preferences-v1';
const PLUS_ACT = /^(request|crossRequest|commonRequest|favoritesRequest|requestCrown|favoriteSet|nativePlayerAdd|addLedger|newSong|newPractice)$|^add[A-Z]/;
const MINUS_ACT = /(Cancel|Remove|Void|Clear|Delete)$|^(remove|delete|cancel|undo)/;
const HOLDABLE = 'button,[role=button],[data-act],[draggable=true],[data-drag],li,summary,a,label,img,.card';
const TEXT_FIELD = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),textarea,select,[contenteditable],[contenteditable=""],[contenteditable=true]';

const prefOn = () => { try { return localStorage.getItem(PREF) !== '0'; } catch { return true; } };
export function keySoundOn() {
  try {
    if (localStorage.getItem(PREF) === '0') return false;
    return JSON.parse(localStorage.getItem(NOTICE) || '{}').soundEnabled !== false;
  } catch { return true; }
}
export function keyKind(b) {
  const d = b.dataset || {}, act = d.act || '', t = (b.getAttribute?.('aria-label') || b.textContent || '').trim();
  if (act === 'move' || act === 'cardMove' || act === 'newPracticeMove') return d.step === '-1' ? 'plus' : 'minus';
  if (MINUS_ACT.test(act) || /^[−－]|刪除|移除|取消|拿掉|清空/.test(t)) return 'minus';
  if (PLUS_ACT.test(act) || /^[＋+]|新增|加入|加到|收藏|愛心|^[❤♡💖]/.test(t)) return 'plus';
  return 'tap';
}
export function installKeySound({document} = {}) {
  if (!document || typeof window === 'undefined') return {button: () => ''};
  const snd = createSound();
  let holdAt = 0, holdT = 0, x0 = 0, y0 = 0;
  const play = k => { if (keySoundOn()) snd.tone(k); };
  // 點一下
  document.addEventListener('click', e => {
    const tg = e.target.closest?.('[data-keysound-toggle]');
    if (tg) { // 選單裡的開關
      const on = !prefOn(); try { localStorage.setItem(PREF, on ? '1' : '0'); } catch {}
      document.querySelectorAll('[data-keysound-toggle]').forEach(x => { x.textContent = label(); x.setAttribute('aria-pressed', String(prefOn())); });
      if (keySoundOn()) snd.tone('tap');
      return;
    }
    const b = e.target.closest?.('button,[role=button],[data-act],summary,input[type=checkbox],input[type=radio]');
    if (!b || b.disabled || b.getAttribute?.('aria-disabled') === 'true') return;
    if (Date.now() - holdAt < 900) return; // 剛長按過，已經響長按的聲音
    play(keyKind(b));
  }, true);
  // 按住不放（0.5 秒、手指沒移開）：長按的聲音；拖曳排順序也是先按住
  document.addEventListener('pointerdown', e => {
    clearTimeout(holdT);
    if (e.button > 0 || e.target.closest?.(TEXT_FIELD) || !e.target.closest?.(HOLDABLE)) return;
    x0 = e.clientX; y0 = e.clientY;
    holdT = setTimeout(() => { holdAt = Date.now(); play('hold'); }, 500);
  }, {capture: true, passive: true});
  document.addEventListener('pointermove', e => { if (holdT && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) { clearTimeout(holdT); holdT = 0; } }, {capture: true, passive: true});
  ['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, () => { clearTimeout(holdT); holdT = 0; }, {capture: true, passive: true}));
  const label = () => '按鍵聲：' + (prefOn() ? '開' : '關');
  return window.__papaKeySound = {button: () => '<button type="button" class="tiny" data-keysound-toggle aria-pressed="' + prefOn() + '">' + label() + '</button>'};
}
