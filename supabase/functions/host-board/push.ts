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
  const name = String(me?.display_name || me?.slug || "主播").slice(0, 12);
  const keys = await vapidKeys(db);
  if (!keys) return { skipped: "vapid" };
  const payload = JSON.stringify({ id: "host-" + e.id, title: "🎤 " + name + " 有人點歌", body: who + " " + verb + " " + songs, url: "./", expiresAt: Date.now() + 30 * 60e3 });
  let sent = 0;
  await Promise.all((subs as any[]).map(async (s) => {
    try {
      const d = webpush.generateRequestDetails(s.subscription, payload, { vapidDetails: { subject: "https://paparty.app/", publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 1800, urgency: "high" });
      const r = await fetch(d.endpoint, { method: "POST", headers: d.headers as any, body: d.body as any, redirect: "error", signal: AbortSignal.timeout(10000) });
      if (r.status === 404 || r.status === 410) await db.from("papa_host_push").delete().eq("endpoint", s.endpoint);
      else if (r.ok) sent++;
    } catch (_) { /* 送不到就算了，下一首再試 */ }
  }));
  return { sent };
}

// 歌手傳話／問某一筆（1.1-PRE）：推給班表上這小時的主持。看板開著的話會自己跳，推播程式會先問看板，同一台不會響兩次
export async function pushTalk(db: any, space: string, id: string, title: string, body: string) {
  const { data: plan } = await db.from("papa_host_schedule").select("host").eq("space_id", space).eq("hour", new Date(hourMs()).toISOString()).maybeSingle();
  if (!plan?.host) return { skipped: "noschedule" };
  const { data: subs } = await db.from("papa_host_push").select("endpoint,subscription").eq("space_id", space).eq("host", plan.host);
  const keys = subs?.length ? await vapidKeys(db) : null; if (!keys) return { skipped: "nosub" };
  const payload = JSON.stringify({ id: "host-" + id, kind: "popup", title, body, url: "./", expiresAt: Date.now() + 30 * 60e3 });
  await Promise.all((subs as any[]).map(async (s) => {
    try {
      const d = webpush.generateRequestDetails(s.subscription, payload, { vapidDetails: { subject: "https://paparty.app/", publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 1800, urgency: "high" });
      const r = await fetch(d.endpoint, { method: "POST", headers: d.headers as any, body: d.body as any, redirect: "error", signal: AbortSignal.timeout(10000) });
      if (r.status === 404 || r.status === 410) await db.from("papa_host_push").delete().eq("endpoint", s.endpoint);
    } catch (_) { /* 送不到就算了 */ }
  }));
  return { sent: subs.length };
}
