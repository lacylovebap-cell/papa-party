// 12.13-HOST.2 主播端氣泡收邊：💬、小阿碧、🎙️ 主持氣泡平常收成貼邊的一條，
// 點一下那條才滑出來；滑出後再點一次才打開。用完幾秒後自動收回。拖到哪一邊就收在哪一邊。
// 只在主播後台（active() 為真）作用，玩家端不受影響。
const SELECTOR = '.pm-fab,.abi-fab'; // 主持氣泡勾選期間一直顯示，不收邊
const STRIP = 9, PEEK_MS = 4500, AFTER_CLOSE_MS = 2500;

// classList 只在真的要改時才動，避免 MutationObserver 自己觸發自己
const setClass = (el, name, on) => { if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); };

export function createEdgeDock({document, active}) {
  const timers = new WeakMap();
  const isOpen = fab => fab.classList.contains('pm-on') || fab.classList.contains('on') || document.documentElement.classList.contains('abi-open');
  const dragging = fab => fab.classList.contains('pm-dragging') || fab.classList.contains('dragging');
  const unread = fab => { const em = fab.querySelector('em'); return !!em && !em.hidden && em.textContent.trim() !== '' && em.textContent.trim() !== '0'; };

  function measure(fab) {
    const r = fab.getBoundingClientRect(), w = innerWidth;
    const left = r.left + r.width / 2 < w / 2;
    fab.dataset.dockSide = left ? 'left' : 'right';
    fab.style.setProperty('--dock-x', (left ? -(r.right - STRIP) : (w - r.left - STRIP)) + 'px');
  }
  function collapse(fab) {
    if (!active() || fab.hidden || isOpen(fab) || dragging(fab) || unread(fab)) return; // 有新訊息就留在外面
    measure(fab); setClass(fab, 'dock-in', true); setClass(fab, 'dock-unread', unread(fab));
  }
  function later(fab, ms) { clearTimeout(timers.get(fab)); timers.set(fab, setTimeout(() => collapse(fab), ms)); }
  function peek(fab) { setClass(fab, 'dock-in', false); later(fab, PEEK_MS); }

  // 收起來的時候，第一下只負責滑出來，不打開也不拖曳
  const swallow = e => {
    const fab = e.target.closest?.(SELECTOR);
    if (!fab) return;
    if (e.type === 'pointerdown' && fab.classList.contains('dock-in')) { fab.dataset.dockTap = '1'; peek(fab); }
    else if (e.type === 'click' && e.detail === 0 && fab.classList.contains('dock-in')) { peek(fab); }
    else if (!fab.dataset.dockTap) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'click') delete fab.dataset.dockTap;
    else if (e.type === 'pointerup') setTimeout(() => delete fab.dataset.dockTap, 400);
  };
  for (const type of ['pointerdown', 'pointerup', 'click']) addEventListener(type, swallow, true);

  const watched = new WeakSet();
  function watch(fab) {
    if (watched.has(fab)) return; watched.add(fab);
    new MutationObserver(() => {
      if (!active()) { setClass(fab, 'dock-in', false); setClass(fab, 'dock-unread', false); return; }
      if (isOpen(fab) || dragging(fab)) { clearTimeout(timers.get(fab)); setClass(fab, 'dock-in', false); return; }
      if (fab.classList.contains('dock-in')) { if (unread(fab)) setClass(fab, 'dock-in', false); return; }
      later(fab, AFTER_CLOSE_MS);
    }).observe(fab, {attributes: true, attributeFilter: ['class', 'hidden'], subtree: true, childList: true, characterData: true});
    later(fab, 1500);
  }

  function sync() {
    document.documentElement.classList.toggle('edge-dock', !!active());
    document.querySelectorAll(SELECTOR).forEach(fab => {
      watch(fab);
      if (!active()) { setClass(fab, 'dock-in', false); setClass(fab, 'dock-unread', false); }
      else if (fab.classList.contains('dock-in')) measure(fab);
    });
  }
  addEventListener('resize', () => document.querySelectorAll(SELECTOR + '.dock-in').forEach(measure));
  return {sync};
}
