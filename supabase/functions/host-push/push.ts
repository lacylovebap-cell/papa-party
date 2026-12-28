// 主持看板推播（12.15）：主持人在看板按「開推播」→ 存這台裝置；PA Party 有人點歌 → 資料庫觸發 → 推給當班主持人
import webpush from "npm:web-push@3.6.7";

const HOUR = 3600e3, TZ = 8 * 3600e3;
const hourMs = (ms = Date.now()) => { const t = ms + TZ; return t - (t % HOUR) - TZ; };

export async function vapidKeys(db: any) {
  const { data } = await db.from("papa_notice_config").select("value").eq("id", "vapid").maybeSingle();
  return data?.value as { publicKey: string; privateKey: string } | undefined;
}

export function validSub(s: any) {
  return s && typeof s === "object" && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 &&
    s.keys && typeof s.keys.p256dh === "string" && typeof s.keys.auth === "string";
}

// 有人點歌：推給這個廳這小時班表上的主持人
export async function pushNew(db: any, id: number) {
  const { data: e } = await db.from("papa_events").select("id,streamer_id,space_id,action,after_data,target_player_name_snapshot,actor_display_name_snapshot,created_at").eq("id", id).maybeSingle();
  if (!e || Date.now() - Date.parse(e.created_at) > 10 * 60e3) return { skipped: "old" };
  const a = e.after_data ?? {};
  if (a.test === true || a.test === "true") return { skipped: "test" };
  const { data: dir } = await db.rpc("papa_streamer_directory");
  const me = ((dir ?? []) as any[]).find((x) => x.id === e.streamer_id);
  const space = e.space_id || me?.spaceId;
  if (!space) return { skipped: "space" };
  const { data: share } = await db.from("papa_host_share").select("token").eq("space_id", space).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!share) return { skipped: "share" };
  const { data: st } = await db.rpc("papa_host_share_open", { p_token: share.token });
  if (!st?.open) return { skipped: "closed" };
  const hs = new Date(hourMs()).toISOString();
  const { data: plan } = await db.from("papa_host_schedule").select("host").eq("space_id", space).eq("hour", hs).maybeSingle();
  // 只推給班表上這小時的主持；沒匯班表就不推（整點換人自動換推給下一位）
  const hosts: string[] = plan?.host ? [plan.host] : [];
  if (!hosts.length) return { skipped: "noschedule" };
  const { data: subs } = await db.from("papa_host_push").select("endpoint,subscription").eq("space_id", space).in("host", hosts);
  if (!subs?.length) return { skipped: "nosub" };
  const items = Array.isArray(a.items) && a.items.length ? a.items : [{ title: a.title }];
  const songs = items.map((i: any) => "《" + String(i?.title ?? "").slice(0, 20) + "》").join("");
  const who = String(e.target_player_name_snapshot || e.actor_display_name_snapshot || "有人").slice(0, 12);
  const verb = a.kind === "saved" ? "提了" : "點了";
  const full = String(me?.display_name || me?.slug || "主播"), name = full.slice(0, 12);
  // 12.28-SHARE.96 只響一次：主持自己的歌，PA Party 原本的推播已經會推（她的 PA Party 有開推播的話），看板不再重複推
  //   12.28-HOST.28 只算最近 3 天還在用的登入（怕怕只剩 11 月的舊登記，以前自己的歌看板也不推，結果哪裡都沒響）
  if (full === hosts[0] && await partyLive(db, e.streamer_id)) return { skipped: "own-party" };
  const keys = await vapidKeys(db);
  if (!keys) return { skipped: "vapid" };
  // kind：看板用來決定響哪一種聲音（song＝有人點歌提歌、popup＝系統提醒）
  // name：主播全名，同一台的 PA Party 推播、看板、氣泡用「song:主播名」認同一件事（只響一次）
  const payload = JSON.stringify({ id: "host-" + e.id, kind: "song", name: full, title: "🎤 " + name + " 有人" + (a.kind === "saved" ? "提歌" : "點歌"), body: who + " " + verb + " " + songs, url: "./", expiresAt: Date.now() + 30 * 60e3 });
  return { sent: await sendAll(db, subs as any[], payload, keys) };
}

// 12.28-HOST.28 PA Party 那邊的主持通知：
//  - 類型用 system（舊版推播程式不認得 host，整則丟掉；用 system 舊版也會跳），entity_id「host:」開頭讓新版認得是主持的事
//  - 怕怕的廳（papa）另外發給總裁登入：怕怕的電腦、手機平常是用總裁登入 PA Party
async function partyNotice(db: any, streamer: string, name: string, body: string, entity: string) {
  const row = { streamer_id: streamer, streamer_name: name, type: "system", level: 1, body, entity_id: entity };
  const rows = [{ ...row, recipient: "__admin__" }, ...(streamer === "papa" ? [{ ...row, recipient: "__super__" }] : [])];
  const { error } = await db.from("papa_notifications").insert(rows);
  return !error;
}
async function partyLive(db: any, streamer: string) {
  const { data: subs } = await db.from("papa_push_subscriptions").select("device_session_id").eq("streamer_id", streamer).eq("recipient", "__admin__");
  const ids = ((subs ?? []) as any[]).map((x) => x.device_session_id).filter(Boolean);
  if (!ids.length) return false;
  const { count } = await db.from("papa_device_sessions").select("id", { count: "exact", head: true }).in("id", ids).is("revoked_at", null).gt("last_seen_at", new Date(Date.now() - 3 * 86400e3).toISOString());
  return (count ?? 0) > 0;
}

async function sendAll(db: any, subs: any[], payload: string, keys: { publicKey: string; privateKey: string }) {
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      const d = webpush.generateRequestDetails(s.subscription, payload, { vapidDetails: { subject: "https://paparty.app/", publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 1800, urgency: "high" });
      const r = await fetch(d.endpoint, { method: "POST", headers: d.headers as any, body: d.body as any, redirect: "error", signal: AbortSignal.timeout(10000) });
      if (r.status === 404 || r.status === 410) await db.from("papa_host_push").delete().eq("endpoint", s.endpoint);
      else if (r.ok) sent++;
    } catch (_) { /* 送不到就算了，下一首再試 */ }
  }));
  return sent;
}

// 12.28-ALERT.1 系統提醒（05 分確認人員、55 分快換檔、整點填收益）：伺服器準時推，看板放在背景、手機鎖屏也收得到。
// 推給班表上那小時的主持：看板網頁開過推播的裝置，加上在 PA Party 勾了「主持」的同名主播（走 PA Party 原本的通知）。
const REMIND: Record<string, [string, string]> = {
  "05": ["⏰ 05 分囉，請確認人員", "麥序的人都到齊了嗎？沒到的請在群組 @麥序取消。"],
  "55": ["⏳ 倒數 10 分鐘換檔！", "請確認這檔還沒完成的內容，並標記下一檔歌手進場。"],
  "00": ["🕐 換檔了，記得填收益", "請到主持看板填上一檔的收益。"],
};
// 測試（怕怕要的）：只推給怕怕自己的裝置（看板網頁登記成「怕怕」的＋PA Party 怕怕帳號），標明是測試，不動任何點歌、麥序、打卡表
// 12.28-SHARE.96 target：board＝只推主持看板、party＝只走 PA Party 的主持通知、both＝兩邊一起（測「只響一次」）。
//   測試用的主播名是「測試主播」（當成別的主播的事，才會響主持音效）
export async function testPush(db: any, kind: string, title: string, body: string, target = "both") {
  if (!["song", "popup", "other"].includes(kind)) return { skipped: "kind" };
  if (!["board", "party", "both"].includes(target)) return { skipped: "target" };
  const keys = await vapidKeys(db);
  const id = "test-" + kind + "-" + Date.now(), name = "測試主播";
  let web = 0, sent = 0, app = false;
  if (target !== "party") {
    const { data: subs } = await db.from("papa_host_push").select("endpoint,subscription").eq("host", "怕怕");
    web = subs?.length ?? 0;
    if (keys && web) sent = await sendAll(db, subs as any[], JSON.stringify({ id, kind, name, test: true, title: String(title).slice(0, 60), body: String(body).slice(0, 200), url: "./", expiresAt: Date.now() + 10 * 60e3 }), keys);
  }
  if (target !== "board") {
    app = await partyNotice(db, "papa", name, "趴趴踢｜" + String(title).slice(0, 60) + "：" + String(body).slice(0, 200), "host:" + id);
  }
  return { target, web, sent, app };
}

export async function remindNow(db: any, at: string) {
  const msg = REMIND[at];
  if (!msg) return { skipped: "at" };
  const hs = hourMs(), target = new Date(at === "00" ? hs - HOUR : hs).toISOString();
  const { data: plans } = await db.from("papa_host_schedule").select("space_id,host").eq("hour", target);
  const keys = await vapidKeys(db);
  const { data: dir } = await db.rpc("papa_streamer_directory");
  const out: any[] = [];
  for (const p of (plans ?? []) as any[]) {
    if (!p.host) continue;
    const { data: share } = await db.from("papa_host_share").select("token").eq("space_id", p.space_id).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!share) continue;
    const { data: st } = await db.rpc("papa_host_share_open", { p_token: share.token });
    if (!st?.open) continue;
    const id = "remind-" + at + "-" + hs;
    let sent = 0, app = 0;
    if (keys) {
      const { data: subs } = await db.from("papa_host_push").select("endpoint,subscription").eq("space_id", p.space_id).eq("host", p.host);
      if (subs?.length) sent = await sendAll(db, subs, JSON.stringify({ id, kind: "popup", title: msg[0], body: msg[1], url: "./", expiresAt: Date.now() + 10 * 60e3 }), keys);
    }
    // PA Party 主持氣泡：勾了「主持」、名字跟班表主持一樣的主播，用 PA Party 原本的通知（手機、電腦都會推）
    const { data: webs } = await db.from("papa_host_web").select("streamer_id").eq("space_id", p.space_id).gt("ends_at", new Date().toISOString());
    for (const w of (webs ?? []) as any[]) {
      const me = ((dir ?? []) as any[]).find((x) => x.id === w.streamer_id);
      if (!me || String(me.display_name || "") !== p.host) continue;
      if (await partyNotice(db, w.streamer_id, me.display_name, msg[0] + "：" + msg[1], "host:" + id)) app++;
    }
    out.push({ space: p.space_id, host: p.host, sent, app });
  }
  return { at, out };
}
