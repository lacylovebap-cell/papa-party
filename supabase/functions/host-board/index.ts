// PA Party 網頁主持模式
//  op=public：公開主持看板（固定網址 /SM/host，不用登入）。休息時間只回 {closed:true}；帶 v 且沒變只回 {same:true}
//    帶 host（主持人名字）時，順便記錄「這小時有開看板」，並回傳她自己的記事本、當檔名單、打卡表資料
//  op=act：主持人手動操作（提歌圓點、現點、金牌、忙碌、備注、當檔名單、未排檔、記事本、快捷、任務、收益、新增其他主播／主持人）
//  op=overtime：加班一次 +1 小時；cancel=true 取消加班
//  op=pushKey／pushSub／pushUnsub：主持看板推播（12.15）；op=pushNew：資料庫觸發「有人點歌」時呼叫（要密鑰）
//  op=board／toggle／watch：PA Party 內主持氣泡用（需登入）
import { createClient } from "jsr:@supabase/supabase-js@2";
import { pushNew, validSub, vapidKeys } from "./push.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, "Content-Type": "application/json" } });
const hash = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((x) => x.toString(16).padStart(2, "0")).join("");
const MAX_MS = 18 * 3600e3, DEFAULT_MS = 3 * 3600e3, TZ = 8 * 3600e3, HOUR = 3600e3;
// 記事本／交接處的歷史版本只留最近 2 小時
const HIST_MS = 2 * HOUR;
const recentHist = (h: unknown) => (Array.isArray(h) ? h : []).filter((x: any) => Date.now() - Date.parse(x?.at) <= HIST_MS);
// 可以匯入整週班表的人；其他主持只能匯入自己當班（主持寫她名字）的時段
const FULL_IMPORT = ["怕怕", "小葵"];
const HANDOVER = "#交接";
const askedAt = new Map<string, number>();
const hourMs = (ms = Date.now()) => { const t = ms + TZ; return t - (t % HOUR) - TZ; };
const hourStart = () => new Date(hourMs()).toISOString();
// 看之前的小時（補登記、休息中看前一晚）：只接受整點、往回 24 小時內，其他一律當作這小時
const pickHour = (at: unknown) => {
  const t = typeof at === "string" ? Date.parse(at) : NaN, back = hourMs() - t;
  return Number.isFinite(t) && back > 0 && back <= 24 * HOUR && back % HOUR === 0 ? new Date(t).toISOString() : hourStart();
};
const validShare = (s: unknown) => typeof s === "string" && /^[A-Za-z0-9-]{2,64}$/.test(s);
const cleanName = (s: unknown) => typeof s === "string" ? s.replace(/[\r\n\t]/g, " ").trim().slice(0, 20) : "";
const clampInt = (n: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));

async function who(token: unknown) {
  if (typeof token !== "string" || !/^(admin|streamer|device):/.test(token)) return null;
  const { data: r } = await db.rpc("papa_verified_session_actor", { session_hash: await hash(token), requested_room: null });
  if (!r || typeof r !== "object") return null;
  if (r.role === "streamer_admin" && r.streamerId && r.spaceId) return { streamerId: r.streamerId as string, spaceId: r.spaceId as string };
  if (r.role === "super_admin") return { streamerId: "papa", spaceId: "space-001" };
  return null;
}

async function hostingState(me: { streamerId: string; spaceId: string }) {
  const now = new Date().toISOString();
  const { data: web } = await db.from("papa_host_web").select("started_at,ends_at,watch,watch_hour").eq("streamer_id", me.streamerId).gt("ends_at", now).maybeSingle();
  const { data: b } = await db.from("papa_wechat_bindings").select("openid").eq("streamer_id", me.streamerId).maybeSingle();
  let wx: any = null;
  if (b?.openid) ({ data: wx } = await db.from("papa_wechat_host_sessions").select("started_at,ends_at").eq("openid", b.openid).gt("ends_at", now).maybeSingle());
  const ends = web?.ends_at ?? wx?.ends_at ?? null;
  const watch = web?.watch && web.watch_hour && Date.parse(web.watch_hour) === Date.parse(hourStart()) ? web.watch : null;
  return { hosting: !!ends, endsAt: ends, startedAt: web?.started_at ?? wx?.started_at ?? null, watch, wechatBound: !!b?.openid };
}

// 其他主播＋這小時的手動資料（全廳共用；PA Party 內主持氣泡也用這份）
async function manualLayer(space: string, hs = hourStart()) {
  const [{ data: ext }, { data: hourly }] = await Promise.all([
    db.from("papa_host_ext").select("id,name").eq("space_id", space).is("deleted_at", null).order("name"),
    db.from("papa_host_hourly").select("subject,pulls,live,gold,busy,note,gold_asked").eq("space_id", space).eq("hour", hs),
  ]);
  // 最近 30 天每位主播被排進麥序幾個小時：選人時常排的往前
  const { data: lu } = await db.from("papa_host_shift").select("lineup").eq("space_id", space).gte("hour", new Date(Date.now() - 30 * 24 * HOUR).toISOString()).limit(3000);
  const freq: Record<string, number> = {};
  for (const r of lu ?? []) for (const id of r.lineup ?? []) freq[id] = (freq[id] ?? 0) + 1;
  // 班表（前 24 小時到後 14 小時）：匯入時核對「跟原本班表哪裡不一樣」
  const { data: sch } = await db.from("papa_host_schedule").select("hour,host,lineup").eq("space_id", space)
    .gte("hour", new Date(hourMs() - 24 * HOUR).toISOString()).lte("hour", new Date(hourMs() + 14 * HOUR).toISOString());
  const schedule = Object.fromEntries((sch ?? []).map((r) => [String(Date.parse(r.hour)), { host: r.host, lineup: r.lineup }]));
  return { freq, schedule, scheduleFull: FULL_IMPORT, ext: ext ?? [], hourly: Object.fromEntries((hourly ?? []).map((h) => [h.subject, h])) };
}

// 主持人自己的資料：當檔名單、記事本、打卡表要用的每小時明細
async function hostLayer(space: string, host: string, touch = true, hs = hourStart()) {
  const hsMs = Date.parse(hs);
  // 這小時有開看板：記下來（自動算主持時段）；新的小時沿用上一小時的當檔名單（未排檔不沿用）
  const { data: cur } = await db.from("papa_host_shift").select("lineup,unassigned,revenue").eq("space_id", space).eq("host", host).eq("hour", hs).maybeSingle();
  if (!cur) {
    const { data: prev } = await db.from("papa_host_shift").select("lineup").eq("space_id", space).eq("host", host).lt("hour", hs).order("hour", { ascending: false }).limit(1).maybeSingle();
    const recent = prev && hsMs === hourMs() && Date.now() - hourMs() < 70 * 60e3 ? prev : null;
    // 有匯入班表就先用班表排好的人，沒有才沿用上一小時
    const { data: sch } = await db.from("papa_host_schedule").select("lineup").eq("space_id", space).eq("hour", hs).maybeSingle();
    const lineup = sch?.lineup?.length ? sch.lineup : recent?.lineup ?? [];
    // 未排檔只看當下：每個新的小時都從空的開始，不沿用上一小時或更早（例如昨天）的未排檔
    await db.from("papa_host_shift").upsert({ space_id: space, host, hour: hs, lineup, unassigned: [], ...(touch ? { seen_at: new Date().toISOString() } : {}) });
  } else if (touch) {
    await db.from("papa_host_shift").update({ seen_at: new Date().toISOString() }).eq("space_id", space).eq("host", host).eq("hour", hs);
  }
  const since = new Date(hsMs - 14 * HOUR).toISOString();
  const [{ data: shifts }, { data: pad }] = await Promise.all([
    db.from("papa_host_shift").select("hour,lineup,unassigned,revenue").eq("space_id", space).eq("host", host).gte("hour", since).lte("hour", hs).order("hour"),
    db.from("papa_host_pad").select("pad,history,shortcuts,tasks,checkin_override,template,updated_at").eq("space_id", space).eq("host", host).maybeSingle(),
  ]);
  // 班表上這小時是別人主持的，不算她的主持時段（只是開著看而已）
  const { data: plan } = await db.from("papa_host_schedule").select("hour,host").eq("space_id", space).gte("hour", since).lte("hour", hs);
  const planOf = new Map((plan ?? []).map((p) => [Date.parse(p.hour), p.host]));
  // 只取「連續到這小時」的那一段當作這次主持（中間斷超過 1 小時就算前一次）
  const list = (shifts ?? []).filter((x) => Date.parse(x.hour) === hsMs || !planOf.has(Date.parse(x.hour)) || planOf.get(Date.parse(x.hour)) === host);
  let start = list.length - 1;
  while (start > 0 && Date.parse(list[start].hour) - Date.parse(list[start - 1].hour) <= 2 * HOUR) start--;
  const shift = list.slice(start);
  const from = shift.length ? shift[0].hour : hs;
  const [{ data: hourly }, { data: live }] = await Promise.all([
    db.from("papa_host_hourly").select("hour,subject,live,gold").eq("space_id", space).gte("hour", from),
    db.rpc("papa_host_live_by_hour", { p_space: space, p_from: from, p_to: new Date(hsMs + HOUR).toISOString() }),
  ]);
  const thisHour = shift.find((s) => Date.parse(s.hour) === hsMs) ?? { lineup: [], unassigned: [], revenue: "" };
  return {
    host, lineup: thisHour.lineup, unassigned: thisHour.unassigned,
    pad: pad?.pad ?? "", history: recentHist(pad?.history).slice(-30), shortcuts: pad?.shortcuts ?? ["🎤 麥序：", "換檔囉～"],
    template: pad?.template ?? "", tasks: pad?.tasks ?? {}, checkinOverride: pad?.checkin_override ?? null, padUpdatedAt: pad?.updated_at ?? null,
    shift, shiftHourly: hourly ?? [], shiftLive: live ?? [],
  };
}

async function publicBoard(share: string, v?: string, hostName?: string, byName?: string, at?: unknown) {
  const hs = pickHour(at), past = hs !== hourStart();
  const { data: st } = await db.rpc("papa_host_share_open", { p_token: share });
  if (!st) return json({ error: "這個網址已失效，請向主播要新的網址" }, 404);
  const [{ data: sp }, { data: people }] = await Promise.all([
    db.from("papa_spaces").select("display_name").eq("id", st.space).maybeSingle(),
    db.from("papa_host_people").select("name").eq("space_id", st.space).order("created_at"),
  ]);
  const space = sp?.display_name ?? "";
  const hosts = (people ?? []).map((p) => p.name);
  // 打烊後：沒帶時間就只回「休息中」；帶了之前的小時，就回那一小時的畫面（停在最後的樣子）
  if (!st.open && !past) return json({ closed: true, space, opensAt: st.opensAt, hours: st.hours, hosts });
  const host = cleanName(hostName);
  const [{ data: board, error }, manual, mine, { data: ho }] = await Promise.all([
    db.rpc("papa_host_board", { p_space: st.space, p_hour: hs }),
    manualLayer(st.space, hs),
    host && hosts.includes(host) ? hostLayer(st.space, host, !past && (!byName || cleanName(byName) === host), hs) : Promise.resolve(null),
    db.from("papa_host_pad").select("pad,updated_at,checkin_override").eq("space_id", st.space).eq("host", HANDOVER).maybeSingle(),
  ]);
  if (error) throw error;
  const { now: _now, ...rest } = (board ?? {}) as Record<string, unknown>;
  const payload = { ...rest, ...manual, space, hosts, hours: st.hours, extendUntil: st.extendUntil, closesAt: st.extendUntil ?? st.closesAt, mine, past, closed: !st.open, opensAt: st.opensAt ?? null, handover: { text: ho?.pad ?? "", at: ho?.updated_at ?? null, by: ho?.checkin_override ?? "" } };
  const ver = (await hash(JSON.stringify(payload))).slice(0, 16);
  if (v === ver) return json({ same: true, v: ver });
  return json({ ...payload, v: ver });
}

// 主持人手動操作
async function act(share: string, b: any) {
  const { data: s } = await db.from("papa_host_share").select("space_id").eq("token", share).is("revoked_at", null).maybeSingle();
  if (!s) return json({ error: "這個網址已失效" }, 404);
  return await actCore(s.space_id, b);
}

// PA Party 裡登入的主播＝主持人（用她在 PA Party 的名字，跟主持看板同一份資料）
async function appHost(me: { streamerId: string; spaceId: string }) {
  const { data: dir } = await db.rpc("papa_streamer_directory");
  const name = cleanName(((dir ?? []) as any[]).find((x) => x.id === me.streamerId)?.display_name) || (me.streamerId === "papa" ? "怕怕" : "");
  if (name) await db.from("papa_host_people").upsert({ space_id: me.spaceId, name }, { onConflict: "space_id,name", ignoreDuplicates: true });
  return name;
}

async function actCore(space: string, b: any) {
  const hs = pickHour(b.at), host = cleanName(b.host);
  const subject = typeof b.subject === "string" && b.subject.length < 80 ? b.subject : "";
  // 看別人的班：只能看；怕怕可以幫忙改（資料還是記在當班主持名下）
  const by = b.by ? cleanName(b.by) : host;
  if (by && by !== host && by !== "怕怕" && !["addHost", "swapHost", "askNew", "schedule", "handover"].includes(b.act)) return json({ error: "這小時是「" + host + "」主持，妳只能看喔" }, 403);

  if (b.act === "addHost") {
    const name = cleanName(b.name); if (!name) return json({ error: "請輸入名字" }, 400);
    await db.from("papa_host_people").upsert({ space_id: space, name });
    return json({ ok: true, name });
  }
  if (b.act === "addExt") {
    const name = cleanName(b.name); if (!name) return json({ error: "請輸入主播名字" }, 400);
    const { data: ex } = await db.from("papa_host_ext").select("id").eq("space_id", space).eq("name", name).is("deleted_at", null).maybeSingle();
    if (ex) return json({ ok: true, id: ex.id });
    const { data, error } = await db.from("papa_host_ext").insert({ space_id: space, name }).select("id").single();
    if (error) throw error;
    return json({ ok: true, id: data.id });
  }

  // 名單裡沒有這個人：用微信通知總裁（怕怕）加新人；同一個名字 10 分鐘內只送一次
  if (b.act === "askNew") {
    const name = cleanName(b.name); if (!name) return json({ error: "請輸入新人的名字" }, 400);
    const key = space + "|" + name;
    if ((askedAt.get(key) ?? 0) > Date.now() - 10 * 60e3) return json({ ok: true, dup: true });
    askedAt.set(key, Date.now());
    const { data: cfg } = await db.from("papa_wechat_config").select("value").eq("key", "notify_token").maybeSingle();
    const r = await fetch(Deno.env.get("SUPABASE_URL") + "/functions/v1/wechat-carry", {
      method: "POST", headers: { "Content-Type": "application/json", "x-notify-token": cfg?.value ?? "" },
      body: JSON.stringify({ template_to: "papa", from: host || "主持", text: `主持看板｜${host || "主持人"}找不到「${name}」，請幫忙加新人` }),
    });
    if (!r.ok) return json({ error: "通知沒有送出，請直接私訊總裁" }, 502);
    return json({ ok: true });
  }

  // 每小時的主播手動資料（全廳共用）：在資料庫裡一次完成，兩位主持同時按也不會互相蓋掉
  if (["pull", "live", "gold", "goldAnswer", "busy", "note"].includes(b.act)) {
    if (!subject) return json({ error: "缺少主播" }, 400);
    const { data, error } = await db.rpc("papa_host_hourly_act", {
      p_space: space, p_hour: hs, p_subject: subject, p_act: b.act,
      p_value: b.value == null ? null : String(b.value).slice(0, 120),
      p_delta: clampInt(b.delta, -1, 1), p_level: clampInt(b.level, 0, 50), p_yes: !!b.yes,
    });
    if (error) throw error;
    return json({ ok: true, row: data });
  }

  if (!host) return json({ error: "請先選你是哪位主持" }, 400);
  const { data: known } = await db.from("papa_host_people").select("name").eq("space_id", space).eq("name", host).maybeSingle();
  if (!known) return json({ error: "找不到這位主持人" }, 400);

  if (b.act === "lineup" || b.act === "unassigned") {
    const ids = Array.isArray(b.ids) ? b.ids.filter((x: unknown) => typeof x === "string" && x.length < 80).slice(0, 30) : [];
    await db.from("papa_host_shift").upsert({ space_id: space, host, hour: hs, [b.act]: ids, seen_at: new Date().toISOString() });
    return json({ ok: true });
  }
  // 匯入班表：[{hour, host, ids}]，同一小時重貼會蓋掉；已經開著、但麥序還空著的小時順便帶進去
  if (b.act === "schedule") {
    let items = (Array.isArray(b.items) ? b.items : []).slice(0, 7 * 24).map((x: any) => ({
      space_id: space, hour: new Date(Date.parse(x?.hour)).toISOString(), host: cleanName(x?.host),
      lineup: (Array.isArray(x?.ids) ? x.ids : []).filter((y: unknown) => typeof y === "string" && y.length < 80).slice(0, 12),
      imported_by: host, imported_at: new Date().toISOString(),
    })).filter((x: any) => Number.isFinite(Date.parse(x.hour)) && Math.abs(Date.parse(x.hour) - Date.now()) < 21 * 24 * HOUR);
    if (!items.length) return json({ error: "沒有讀到可以匯入的時段" }, 400);
    const all = items.length;
    if (!FULL_IMPORT.includes(host)) items = items.filter((x: any) => x.host === host);
    if (!items.length) return json({ error: "只能匯入妳自己當班的時段（主持那格寫妳名字的）" }, 400);
    const { error } = await db.from("papa_host_schedule").upsert(items);
    if (error) throw error;
    const cur = items.find((x: any) => Date.parse(x.hour) === hourMs());
    if (cur?.lineup.length) await db.from("papa_host_shift").update({ lineup: cur.lineup }).eq("space_id", space).eq("hour", cur.hour).eq("lineup", "{}");
    return json({ ok: true, count: items.length, skipped: all - items.length });
  }
  // 臨時換班：班表這小時是別人主持，改成我，並用微信通知總裁
  if (b.act === "swapHost") {
    const hour = new Date(Date.parse(b.hour)).toISOString();
    if (Date.parse(hour) !== hourMs()) return json({ error: "只能接現在這個小時" }, 400);
    const { data: plan } = await db.from("papa_host_schedule").select("host").eq("space_id", space).eq("hour", hour).maybeSingle();
    if (!plan || plan.host === host) return json({ ok: true });
    await db.from("papa_host_schedule").update({ host }).eq("space_id", space).eq("hour", hour);
    const { data: cfg } = await db.from("papa_wechat_config").select("value").eq("key", "notify_token").maybeSingle();
    const hh = new Date(Date.parse(hour) + TZ).getUTCHours();
    await fetch(Deno.env.get("SUPABASE_URL") + "/functions/v1/wechat-carry", {
      method: "POST", headers: { "Content-Type": "application/json", "x-notify-token": cfg?.value ?? "" },
      body: JSON.stringify({ template_to: "papa", from: host, text: `換班｜${hh}:00 原本 ${plan.host || "沒排"} 主持，改由 ${host} 接` }),
    }).catch(() => {});
    return json({ ok: true });
  }
  // 交接處：全廳共用一份（日任交接等），換檔不會清掉
  if (b.act === "handover") {
    const text = String(b.value ?? "").slice(0, 8000);
    const { data: cur } = await db.from("papa_host_pad").select("pad,history").eq("space_id", space).eq("host", HANDOVER).maybeSingle();
    const hist = recentHist(cur?.history);
    const last = hist[hist.length - 1];
    if (cur?.pad && cur.pad !== text && (!last || Date.now() - Date.parse(last.at) > 60e3)) hist.push({ at: new Date().toISOString(), text: cur.pad, by: host });
    const at = new Date().toISOString();
    const { error } = await db.from("papa_host_pad").upsert({ space_id: space, host: HANDOVER, pad: text, history: hist.slice(-30), checkin_override: host, updated_at: at });
    if (error) throw error;
    return json({ ok: true, updatedAt: at });
  }
  if (b.act === "revenue") {
    const hour = typeof b.hour === "string" ? b.hour : hs;
    // 那小時她沒開過看板也要記得到：沒有那一列就新增
    const { error } = await db.from("papa_host_shift").upsert({ space_id: space, host, hour: new Date(Date.parse(hour)).toISOString(), revenue: String(b.value ?? "").replace(/[^\d.+\-]/g, "").slice(0, 20) });
    if (error) throw error;
    return json({ ok: true });
  }
  if (["pad", "shortcuts", "tasks", "checkin", "template"].includes(b.act)) {
    const { data: cur } = await db.from("papa_host_pad").select("*").eq("space_id", space).eq("host", host).maybeSingle();
    const row: any = cur ?? { space_id: space, host, pad: "", history: [], shortcuts: ["🎤 麥序：", "換檔囉～"], tasks: {}, checkin_override: null };
    if (b.act === "pad") {
      const text = String(b.value ?? "").slice(0, 8000);
      // 歷史版本：跟上一版差超過 1 分鐘才存一版，只留最近 2 小時（最多 30 版）
      const hist = recentHist(row.history);
      const last = hist[hist.length - 1];
      if (row.pad && row.pad !== text && (!last || Date.now() - Date.parse(last.at) > 60e3)) hist.push({ at: new Date().toISOString(), text: row.pad });
      row.history = hist.slice(-30);
      row.pad = text;
    }
    if (b.act === "shortcuts") row.shortcuts = (Array.isArray(b.value) ? b.value : []).map((x: unknown) => String(x).slice(0, 40)).filter(Boolean).slice(0, 12);
    if (b.act === "tasks") row.tasks = Object.fromEntries(Object.entries(b.value ?? {}).slice(0, 12).map(([k, v]) => [String(k).slice(0, 10), String(v).slice(0, 30)]));
    if (b.act === "template") row.template = String(b.value ?? "").slice(0, 4000);
    if (b.act === "checkin") row.checkin_override = b.value == null ? null : String(b.value).slice(0, 4000);
    row.updated_at = new Date().toISOString();
    const { error } = await db.from("papa_host_pad").upsert(row);
    if (error) throw error;
    return json({ ok: true, updatedAt: row.updated_at });
  }
  return json({ error: "未知操作" }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const b = await req.json().catch(() => ({}));

    // 資料庫觸發：有人點歌 → 推播給當班主持
    if (b.op === "pushNew") {
      const { data: sec } = await db.from("papa_notice_config").select("value").eq("id", "host_push_secret").maybeSingle();
      if (!sec?.value || req.headers.get("x-host-push") !== sec.value) return json({ error: "forbidden" }, 403);
      return json(await pushNew(db, Number(b.id)));
    }
    if (b.op === "pushKey" || b.op === "pushSub" || b.op === "pushUnsub") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      const { data: s } = await db.from("papa_host_share").select("space_id").eq("token", b.share).is("revoked_at", null).maybeSingle();
      if (!s) return json({ error: "這個網址已失效" }, 404);
      if (b.op === "pushKey") return json({ publicKey: (await vapidKeys(db))?.publicKey ?? null });
      if (b.op === "pushUnsub") {
        if (typeof b.endpoint === "string") await db.from("papa_host_push").delete().eq("endpoint", b.endpoint).eq("space_id", s.space_id);
        return json({ ok: true });
      }
      const host = cleanName(b.host);
      const { data: known } = await db.from("papa_host_people").select("name").eq("space_id", s.space_id).eq("name", host).maybeSingle();
      if (!known) return json({ error: "請先選你是哪位主持" }, 400);
      if (!validSub(b.subscription)) return json({ error: "推播設定不正確" }, 400);
      const { error } = await db.from("papa_host_push").upsert({ endpoint: b.subscription.endpoint, space_id: s.space_id, host, subscription: { endpoint: b.subscription.endpoint, keys: { p256dh: b.subscription.keys.p256dh, auth: b.subscription.keys.auth } }, updated_at: new Date().toISOString() });
      if (error) throw error;
      return json({ ok: true });
    }

    if (b.op === "public") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      return await publicBoard(b.share, b.v, b.host, b.by, b.at);
    }
    if (b.op === "act") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      return await act(b.share, b);
    }
    if (b.op === "overtime") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      const { error } = await db.rpc("papa_host_share_overtime", { p_token: b.share, p_cancel: !!b.cancel });
      if (error) return json({ error: /TOO_LONG/.test(error.message) ? "一次最多加班到 8 小時後" : "加班沒有成功，請再試一次" }, 400);
      return await publicBoard(b.share, undefined, b.host);
    }

    const me = await who(b.token);
    if (!me) return json({ error: "請先登入主播後台" }, 401);

    if (b.op === "toggle") {
      const { data: bind } = await db.from("papa_wechat_bindings").select("openid").eq("streamer_id", me.streamerId).maybeSingle();
      if (b.on) {
        let ends = typeof b.endsAt === "string" ? Date.parse(b.endsAt) : NaN;
        if (!Number.isFinite(ends) || ends <= Date.now()) ends = Date.now() + DEFAULT_MS;
        ends = Math.min(ends, Date.now() + MAX_MS);
        const endsAt = new Date(ends).toISOString();
        const { data: old } = await db.from("papa_host_web").select("started_at").eq("streamer_id", me.streamerId).gt("ends_at", new Date().toISOString()).maybeSingle();
        const startedAt = old?.started_at ?? new Date().toISOString();
        await db.from("papa_host_web").upsert({ streamer_id: me.streamerId, space_id: me.spaceId, started_at: startedAt, ends_at: endsAt });
        if (bind?.openid) await db.from("papa_wechat_host_sessions").upsert({ openid: bind.openid, streamer_id: me.streamerId, started_at: startedAt, ends_at: endsAt, awaiting_time: false });
      } else {
        await db.from("papa_host_web").delete().eq("streamer_id", me.streamerId);
        if (bind?.openid) await db.from("papa_wechat_host_sessions").delete().eq("openid", bind.openid);
      }
      return json({ ok: true, ...(await hostingState(me)) });
    }
    if (b.op === "watch") {
      const ids = Array.isArray(b.ids) ? b.ids.filter((x: unknown) => typeof x === "string" && x.length < 100).slice(0, 50) : null;
      await db.from("papa_host_web").update({ watch: ids && ids.length ? ids : null, watch_hour: hourStart() }).eq("streamer_id", me.streamerId);
      return json({ ok: true, ...(await hostingState(me)) });
    }
    if (b.op === "board") {
      // 沒在主持就不算主持時段（只有勾了主持才記錄、才帶自己的麥序）
      const state = await hostingState(me);
      const name = state.hosting ? await appHost(me) : "";
      const [{ data: board, error }, manual, mine, { data: sh }] = await Promise.all([
        db.rpc("papa_host_board", { p_space: me.spaceId }), manualLayer(me.spaceId),
        name ? hostLayer(me.spaceId, name) : Promise.resolve(null),
        db.from("papa_host_share").select("token").eq("space_id", me.spaceId).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (error) throw error;
      return json({ ...board, ...manual, me: me.streamerId, hostName: name, mine, boardUrl: sh?.token ? `/${sh.token}/host/?as=${encodeURIComponent(name)}` : null, ...state });
    }
    // PA Party 主持氣泡裡的手動操作：跟主持看板同一套
    if (b.op === "hostAct") {
      const name = await appHost(me);
      return await actCore(me.spaceId, { ...b, host: name });
    }
    return json({ error: "未知操作" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "主持看板暫時無法讀取" }, 500);
  }
});
