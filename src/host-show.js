// 1.2-SHOW.1 主持看板「1/2 活動」分頁：《歲末有信・聲瑪有情》當天的流程、每組是誰、規則，給主持看的
//   內容全寫在這裡，不連後台；時間用台灣時間算，跟這台設定的時區無關；看板開著每分鐘自己換
//   1/3 凌晨 3 點自己收掉（不用再推一版）。收掉以後這個檔案就沒作用了，之後改看板時可以順手拿掉
const at = (d, t) => Date.parse('2027-01-0' + d + 'T' + t + ':00+08:00');
export const SHOW = {tab:'1/2 活動', name:'歲末有信・聲瑪有情', end: at(3, '03:00'), host:'烈子', help:'樹兒、風間'};
const team = (...n) => n.map((name, i) => ({mic: i + 3 + '麥', name}));
export const PARTS = [
  {t:'20:00', name:'開場', min:15, text:'重新開廳、主持開場和活動解說、第一組人員預備、場控', note:'歌手參與活動 5R/1小'},
  {t:'20:15', name:'第一組', min:50, team: team('風間', '米雪', '玫瑰', '怕怕')},
  {t:'21:05', name:'第二組', min:50, team: team('烈子', '樹兒', '涼茶', '眠眠')},
  {t:'21:55', name:'中場遊戲', min:10},
  {t:'22:05', name:'第三組', min:50, team: team('不點', '菜菜', '鈴鈴', '小葵')},
  {t:'22:55', name:'閉幕式'},
].map(p => ({...p, from: at(2, p.t)}));
const EACH = '念信、唱回覆信的歌、才藝表演、2026 和 2027 想對大家說的話';
const RULES = [
  '玩家匿名寫下想對聲瑪樂團說的話，歌手隨機抽信，再唱一首歌回應。',
  '信都是匿名的，投稿的人沒同意，不公開是誰寫的。',
  '信要投稿的人同意，才能在活動中公開朗讀。',
  '抽到的信不能自己換。',
  '歌不限語言和曲風，但要跟信的內容或情感有呼應。',
  '不能有人身攻擊、洩漏隱私或不當言論，要遵守平台規範。',
  '信太多排不完的，主辦單位可以留著備選。',
];

// ---------- 現在到哪一段（純計算） ----------
export const showOn = now => now < SHOW.end;
// i＝第幾段（-1 還沒開始）；left＝還剩幾分鐘（還沒開始＝還有幾分鐘開場；閉幕式沒有排結束時間＝null）
export function showAt(now) {
  const i = PARTS.filter(p => now >= p.from).length - 1, next = PARTS[i + 1] || null;
  return {i, part: PARTS[i] || null, next, left: next ? Math.ceil((next.from - now) / 60e3) : null, done: next && i >= 0 ? (now - PARTS[i].from) / (next.from - PARTS[i].from) : null};
}
export const spanText = m => m < 60 ? m + ' 分鐘' : Math.floor(m / 60) + ' 小時' + (m % 60 ? ' ' + m % 60 + ' 分' : '');
const names = p => p.team.map(x => x.name).join('、');
const label = p => p.name + (p.team ? ' <span>' + names(p) + '</span>' : '');

// 一鍵複製
export function showText() {
  return ['《' + SHOW.name + '》1/2 流程', '主持：' + SHOW.host + '　輔助：' + SHOW.help, '',
    ...PARTS.flatMap((p, i) => [p.t + '～' + (PARTS[i + 1]?.t || '') + ' ' + p.name + (p.min ? '（' + p.min + ' 分鐘）' : ''), ...(p.team ? [p.team.map(x => x.mic + ' ' + x.name).join('、')] : []), ...(p.text ? [p.text] : []), ...(p.note ? [p.note] : [])]),
    '', '每人 10 分鐘：' + EACH, '空麥可以讓歌手臨時加入', '', '規則', ...RULES.map((r, i) => i + 1 + '. ' + r)].join('\n');
}

// ---------- 畫面 ----------
function topHtml(s) {
  const row = (small, big, side) => '<div class="sh-row"><span><small>' + small + '</small><b>' + big + '</b></span>' + (side ? '<span class="sh-left">' + side + '</span>' : '') + '</div>';
  if (s.i < 0) return row('還沒開始，1/2 晚上', PARTS[0].t + ' 開場', '<small>還有</small><b>' + spanText(s.left) + '</b>') + '<p>' + PARTS[1].t + ' ' + label(PARTS[1]) + '</p>';
  return row('現在', s.part.name, s.next ? '<small>還剩</small><b>' + spanText(s.left) + '</b>' : '') +
    (s.next ? '<i class="sh-bar"><u style="width:' + Math.round(s.done * 100) + '%"></u></i><p>下一段 ' + s.next.t + ' ' + label(s.next) + '</p>' : '<p>' + s.part.t + ' 開始，最後一段</p>');
}
const partHtml = (p, i, s) => '<li class="' + (i === s.i ? 'on' : i < s.i ? 'past' : '') + '"' + (i === s.i ? ' aria-current="step"' : '') + '><div class="sh-t"><b>' + p.t + '</b><small>' + (PARTS[i + 1] ? '～' + PARTS[i + 1].t : '開始') + '</small></div><div class="sh-b"><p><b>' + p.name + '</b>' + (p.min ? '<small>' + p.min + ' 分鐘</small>' : '') + (i === s.i ? '<em>現在</em>' : '') + '</p>' +
  (p.team ? '<div class="sh-m">' + p.team.map(x => '<span><small>' + x.mic + '</small>' + x.name + '</span>').join('') + '</div>' : '') + (p.text ? '<p class="sh-x">' + p.text + '</p>' : '') + (p.note ? '<p class="sh-x">' + p.note + '</p>' : '') + '</div></li>';
const liveHtml = s => '<div class="sh-top">' + topHtml(s) + '</div><div class="sh-each"><b>每人 10 分鐘</b>' + EACH + '<small>空麥可以讓歌手臨時加入</small></div><ol class="sh-list">' + PARTS.map((p, i) => partHtml(p, i, s)).join('') + '</ol>';

// onEnd：到 1/3 凌晨 3 點叫看板收掉這個分頁
export function createShow({onEnd, now = Date.now, every = 1000}) {
  let open = false, was = '', over = !showOn(now());
  const key = s => s.i + '|' + s.left;
  const ruleBtn = () => (open ? '收起規則 ▴' : '活動規則 ▾'), ruleList = () => open ? '<ol>' + RULES.map(r => '<li>' + r + '</li>').join('') + '</ol>' : '';
  function html() {
    const s = showAt(now()); was = key(s);
    return '<div class="sh"><p class="sh-hd"><b>《' + SHOW.name + '》</b><span>主持 <b>' + SHOW.host + '</b></span><span>輔助 <b>' + SHOW.help + '</b></span></p><div class="sh-live">' + liveHtml(s) + '</div>' +
      '<div class="sh-rule"><button type="button" class="hc-b g" data-show-rule aria-expanded="' + open + '">' + ruleBtn() + '</button><div>' + ruleList() + '</div></div><p class="sh-tip">時間照流程表算，現場有延後就以現場為準</p></div>';
  }
  // 只有換了一分鐘或換段才重畫上面那塊；規則那塊不動，正在按也不會按不到
  function tick() {
    try {
      if (!showOn(now())) { if (!over) { over = true; onEnd(); } return; }
      over = false;
      const box = document.querySelectorAll('.sh-live'); if (!box.length) return;
      const s = showAt(now()); if (key(s) === was) return;
      was = key(s); for (const b of box) b.innerHTML = liveHtml(s);
    } catch {} // 這一頁出什麼事都不能影響看板其他地方
  }
  if (every) { setInterval(tick, every); document.addEventListener('visibilitychange', tick); }
  return {
    on: () => showOn(now()), html, text: showText, tick,
    click(t) {
      const b = t.closest?.('[data-show-rule]'); if (!b) return false;
      open = !open; b.textContent = ruleBtn(); b.setAttribute('aria-expanded', open); b.nextElementSibling.innerHTML = ruleList(); return true;
    },
  };
}
