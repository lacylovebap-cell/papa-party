import webpush from "npm:web-push@3.6.7";
import { validSub, vapidKeys } from "./push.ts";

const HOUR = 3600e3, TZ = 8 * 3600e3;

// 12.28-SNOW.7 怕怕要的「好冷，快來堆雪人」：發給所有玩家和主播，一台裝置只收一次（同一個推播位址只發一則）。
//   dry＝只數幾台、不發。點進來開那個人自己的房間首頁，直接捲到玩雪。
export async function snowCall(db: any, dry = true) {
  const { data: subs } = await db.from("papa_push_subscriptions").select("endpoint,subscription,streamer_id,recipient,created_at").order("created_at", { ascending: false });
  const { data: dir } = await db.rpc("papa_streamer_directory");
  const slug = new Map(((dir ?? []) as any[]).map((r) => [r.id, r.slug]));
  const one = new Map<string, any>();
  for (const s of (subs ?? []) as any[]) {
    if (!validSub(s.subscription)) continue;
    const cur = one.get(s.endpoint);
    // 同一台有玩家身分就用玩家的房間（玩家一定看得到首頁的玩雪）
    if (!cur || (cur.recipient.startsWith("__") && !s.recipient.startsWith("__"))) one.set(s.endpoint, s);
  }
  const list = [...one.values()];
  if (dry) return { dry: true, devices: list.length, players: list.filter((s) => !s.recipient.startsWith("__")).length };
  const keys = await vapidKeys(db);
  if (!keys) return { skipped: "vapid" };
  const day = new Date(Date.now() + TZ).toISOString().slice(0, 10);
  let sent = 0, gone = 0, fail = 0;
  await Promise.all(list.map(async (s) => {
    const room = slug.get(s.streamer_id) || "papa";
    const payload = JSON.stringify({ id: "snow-call-" + day, title: "PA Party", body: "好冷❄快來 PA Party 堆雪人打雪仗吧！", url: "./?streamer=" + encodeURIComponent(room) + "&snow=1#home", link: null, expiresAt: Date.now() + 24 * HOUR });
    try {
      const d = webpush.generateRequestDetails(s.subscription, payload, { vapidDetails: { subject: "https://paparty.app/", publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 86400, urgency: "normal" });
      const r = await fetch(d.endpoint, { method: "POST", headers: d.headers as any, body: d.body as any, redirect: "error", signal: AbortSignal.timeout(10000) });
      if (r.ok) sent++; else if (r.status === 404 || r.status === 410) gone++; else fail++;
    } catch (_) { fail++; }
  }));
  return { devices: list.length, sent, gone, fail };
}
