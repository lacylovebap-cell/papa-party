// PA Party 網頁主持模式
//  op=public：公開主持看板（固定網址 /SM/host，不用登入）。休息時間只回 {closed:true}；帶 v 且沒變只回 {same:true}
//    帶 host（主持人名字）時，順便記錄「這小時有開看板」，並回傳她自己的記事本、當檔名單、打卡表資料
//  op=day：昨天（前一個營業日）每位主持的打卡表，只讀（12.16）
//  op=act：主持人手動操作（提歌圓點、現點、金牌、忙碌、備注、當檔名單、未排檔、記事本、快捷、任務、收益、新增其他主播／主持人）
//  op=overtime：加班一次 +1 小時；cancel=true 取消加班
//  op=event：活動登記（誰有幾次骰子、骰到什麼、給了沒），帶 since 只回有變的、帶 team 順便回主持和主播名單；act=event 是登記（12.26-SHARE.87，主持和同廳主播都能登記）
//  op=pushKey／pushSub／pushUnsub：主持看板推播（12.15）；op=pushNew：資料庫觸發「有人點歌」時呼叫（要密鑰）
//  op=board／toggle／watch：PA Party 內主持氣泡用（需登入）
//  op=show（1.2-SHOW）：「1/2 活動」的流程，全廳共用一份；存的時候要帶看到的是哪一版，兩個人同時改不會互蓋；1/3 凌晨 3 點以後不再讀寫
//  op=memo（1.2-MEMO）：主持自己的兩本記事本，打開那一本才讀（沒變只回 same）、停手才存；存了不叫大家的看板重抓
//  op=who：「目前誰在看」＋修改紀錄（只有用 PA Party 登入過的怕怕看得到；看板上已不顯示）
//  op=watchers：PA Party 待播最下面的「目前誰在看」（主持看板＋玩家），只有總裁帳號（12.15）；現在沒人時也回最近幾筆，more=true 回更多
//  op=here：主播畫面開著時每 2 分鐘報到一次（12.31），總裁的「誰在看」才看得到主播
//  分得出是誰改的（12.15）：每台裝置帶一個固定代號 dev；從 PA Party 打開的看板另外帶 tk（伺服器簽的登入證明，裡面是她在 PA Party 的名字）
//  12.24（v34）加速：沒變就先回「沒變」（fp 指紋，不跑整套查詢）、選主播排序改由資料庫算、
//  1.1-PRE（1/1）主持先記：主持先按、歌手後補登記，兩邊共用同一筆。act=pre／preDel／preFill／preKeep／preAnswer／preRedo／say（主持）、
//    op=pre／preAct（歌手，要登入，只碰得到自己的）、op=preRemind（資料庫排程，整點前提醒，要密鑰）
//  1.2-FAST（1/2）看板變快：整份資料本來分 9 段排隊問資料庫，改成一起問（3 段）；同一張表重複問的合成一次，問的次數也變少。算法、回傳內容都沒變。
//    讀不到（資料庫忙）就當這次失敗：看板留著原本的畫面、等一下再試，不拿空的當真的（以前會變成空的麥序、0 首、空的記事本）
//    新的一小時只沿用「上一小時」的麥序（原本會抓到好幾天前的）、怕怕的權限要有登入證明（tk 或 PA Party 主持氣泡）
//  1.3-ONCE.1（1/3）少傳重複的：原本一次更新問資料庫十幾句、每句都有固定的開銷，改成一句把要的表一起帶回來（papa_host_open／pack／pack2／me）；
//    主持氣泡沒變就只回「沒變」。算法、回傳內容都沒變；資料庫那邊沒有、被關掉（papa_room_copy_gate.ask_once）就照原本一句一句問
import { createClient } from "jsr:@supabase/supabase-js@2";
import { pushNew, pushTalk, validSub, vapidKeys } from "./push.ts";
// 跟 src/host-pre.js 同一份（tests/host-pre-edge.test.js 會比對），部署時一起放進來
import { boardPre, KIND, markWords, shift as preShift, talkIn, toTell } from "./host-pre.js";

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
// 怕怕的權限（幫別人改、匯整週班表）要證明是本人：從 PA Party 打開過的看板（tk，30 天）或 PA Party 主持氣泡
const PAPA_NEED = "要用怕怕的權限，請從 PA Party 的「另開主持端」打開一次（證明是怕怕本人）";
// 「有沒有變」指紋：資料沒變時最多每 5 分鐘還是整套重算一次（時間到了才會變的東西，例如通知的 3 小時範圍）
const FP_MS = 5 * 60e3;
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
// 營業時間內的整點才算主持時段（12.16）：開門 18:50 → 19:00 那檔起算、01:10 打烊 → 最後一檔 00:00；
// 開門前先打開看板照樣能看能用，只是不算；打烊後只有按了加班，才多算到加班那一小時
const minsOf = (t: unknown) => { const [a, b] = String(t ?? "").split(":").map(Number); return (a || 0) * 60 + (b || 0); };
function bizHour(ms: number, sh: { open_from?: string; open_to?: string; extend_until?: string | null } | null) {
  if (!sh?.open_from || !sh?.open_to) return true;
  const from = (Math.ceil(minsOf(sh.open_from) / 60) * 60) % 1440, to = Math.floor(minsOf(sh.open_to) / 60) * 60;
  const m = Math.floor(((ms + TZ) % 86400e3) / 60e3);
  if (from <= to ? m >= from && m < to : m >= from || m < to) return true;
  const ext = sh.extend_until ? Date.parse(sh.extend_until) : NaN;
  const afterClose = from > to ? m >= to && m < from : m >= to;
  return Number.isFinite(ext) && afterClose && ms < hourMs(ext) && ext - ms <= 9 * HOUR; // 加班到 02:10 → 多算 01:00 那一檔
}
// 收益：全形數字也收（手機輸入法有時打出全形），其他符號去掉
const cleanRevenue = (v: unknown) => String(v ?? "").replace(/[\uFF10-\uFF19]/g, (c) => String(c.charCodeAt(0) - 0xFF10)).replace(/\uFF0E/g, ".").replace(/[^\d.+\-]/g, "").slice(0, 20);

// ---------- 是誰在用：裝置代號、裝置種類、PA Party 登入證明 ----------
// 一次問完（1.3-ONCE.1）：回 null＝這次照原本的問。沒有這個功能或被關掉：一分鐘內都不再試；資料庫忙就當這次失敗，不再重問一輪
let onceRest = 0;
async function once(fn: string, ask: Record<string, unknown>): Promise<any> {
  if (Date.now() < onceRest) return null;
  const { data, error, status } = await db.rpc(fn, { ask }) as any;
  if (error) { if (!(status >= 400 && status < 500)) throw error; console.error("once", fn, error.message); }
  if (error && error.code !== "PGRST202") return null;
  if (error || data?.v !== 1 || data.off) { onceRest = Date.now() + 60e3; return null; }
  return data;
}
const got = (data: unknown): any => ({ data, error: null });
type Who = { dev: string; label: string; tkName: string; tkSpace: string };
const cleanDev = (d: unknown) => typeof d === "string" && /^[A-Za-z0-9-]{8,64}$/.test(d) ? d : "";
// 只記大概的裝置種類（不記 IP）；同一種裝置靠代號後 4 碼分開
function deviceLabel(ua: string, dev: string, emb: boolean) {
  const os = /iPad/.test(ua) ? "iPad" : /iPhone|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows 電腦"
    : /Macintosh|Mac OS X/.test(ua) ? "Mac 電腦" : /CrOS|Linux/.test(ua) ? "電腦" : "其他裝置";
  const br = /MicroMessenger/i.test(ua) ? "微信" : /Line\//.test(ua) ? "LINE" : /QQ\//.test(ua) ? "QQ" : /SamsungBrowser/.test(ua) ? "三星瀏覽器" : /EdgA?\/|EdgiOS|Edg\//.test(ua) ? "Edge"
    : /OPR\/|Opera/.test(ua) ? "Opera" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "瀏覽器";
  return (emb ? "PA Party・" : "") + os + "・" + br + (dev ? " #" + dev.replace(/-/g, "").slice(-4).toUpperCase() : "");
}
let tkKey: CryptoKey | null = null;
async function tkSig(s: string) {
  tkKey ??= await crypto.subtle.importKey("raw", new TextEncoder().encode("host-board-tk:" + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", tkKey, new TextEncoder().encode(s))).slice(0, 16)).map((x) => x.toString(16).padStart(2, "0")).join("");
}
// 登入證明：名字|廳|到期（30 天）|簽章
async function makeTk(name: string, space: string) {
  const exp = Math.floor(Date.now() / 86400e3) * 86400 + 31 * 86400;
  const body = encodeURIComponent(name) + "|" + space + "|" + exp;
  return body + "|" + await tkSig(body);
}
async function readTk(tk: unknown) {
  if (typeof tk !== "string" || tk.length > 300) return null;
  const p = tk.split("|"); if (p.length !== 4) return null;
  const body = p.slice(0, 3).join("|");
  if (Number(p[2]) * 1000 < Date.now() || p[3] !== await tkSig(body)) return null;
  try { return { name: cleanName(decodeURIComponent(p[0])), space: p[1] }; } catch { return null; }
}
async function whoOf(req: Request, b: any): Promise<Who> {
  const dev = cleanDev(b.dev), t = await readTk(b.tk);
  return { dev, label: deviceLabel(req.headers.get("user-agent") ?? "", dev, b.emb === 1 || b.emb === true), tkName: t?.name ?? "", tkSpace: t?.space ?? "" };
}
const KNOWN_ACTS = ["addHost", "addExt", "askNew", "pull", "live", "gold", "goldAnswer", "busy", "note", "lineup", "unassigned", "schedule", "swapHost", "handover", "revenue", "pad", "shortcuts", "tasks", "checkin", "template", "fullMic", "event", "pre", "preDel", "preFill", "say"];
// 記一筆修改／打開，回傳標籤（login／usual／new／papa／papa_as／unknown）
async function track(space: string, w: Who | null, by: string, host: string, act: string, subject: string, hour: string, verified = false) {
  const ok = !!w && w.tkSpace === space;
  const { data, error } = await db.rpc("papa_host_track", {
    p_space: space, p_dev: w?.dev || null, p_label: w?.label ?? "", p_by: by, p_host: host,
    p_verified: verified || (ok && w!.tkName === by && !!by), p_verified_papa: ok && w!.tkName === "怕怕",
    p_act: act, p_subject: subject, p_hour: hour,
  });
  if (error) console.error("track", error.message);
  return (data as string) || "unknown";
}
// 開著的看板每 15 秒更新一次：順便記「還開著」，每台每分鐘最多寫一次；每小時記一筆「打開」
const seenAt = new Map<string, number>(), openedAt = new Map<string, string>(), hereAt = new Map<string, number>();
async function seen(space: string, w: Who, by: string, host: string) {
  if (!w.dev) return;
  const k = space + "|" + w.dev, hs = hourStart();
  if ((seenAt.get(k) ?? 0) > Date.now() - 60e3) return;
  seenAt.set(k, Date.now());
  if (seenAt.size > 5000) seenAt.clear();
  if (by && openedAt.get(k + "|" + by) !== hs) {
    openedAt.set(k + "|" + by, hs); if (openedAt.size > 5000) openedAt.clear();
    await track(space, w, by, host, "open", "", hs);
  } else {
    const { error } = await db.rpc("papa_host_seen", { p_space: space, p_dev: w.dev, p_label: w.label, p_by: by });
    if (error) console.error("seen", error.message);
  }
}

async function who(token: unknown) {
  if (typeof token !== "string" || !/^(admin|streamer|device):/.test(token)) return null;
  const { data: r } = await db.rpc("papa_verified_session_actor", { session_hash: await hash(token), requested_room: null });
  return meOf(r);
}
const signed = (token: unknown): token is string => typeof token === "string" && /^(admin|streamer|device):/.test(token);
function meOf(r: any) {
  if (!r || typeof r !== "object") return null;
  if (r.role === "streamer_admin" && r.streamerId && r.spaceId) return { streamerId: r.streamerId as string, spaceId: r.spaceId as string, role: "streamer_admin" };
  if (r.role === "super_admin") return { streamerId: "papa", spaceId: "space-001", role: "super_admin" };
  return null;
}

async function hostingState(me: { streamerId: string; spaceId: string }) {
  const now = new Date().toISOString();
  const { data: web } = await db.from("papa_host_web").select("started_at,ends_at,watch,watch_hour").eq("streamer_id", me.streamerId).gt("ends_at", now).maybeSingle();
  const { data: b } = await db.from("papa_wechat_bindings").select("openid").eq("streamer_id", me.streamerId).maybeSingle();
  let wx: any = null;
  if (b?.openid) ({ data: wx } = await db.from("papa_wechat_host_sessions").select("started_at,ends_at").eq("openid", b.openid).gt("ends_at", now).maybeSingle());
  return stateOf(web, b, wx);
}
function stateOf(web: any, b: any, wx: any) {
  const ends = web?.ends_at ?? wx?.ends_at ?? null;
  const watch = web?.watch && web.watch_hour && Date.parse(web.watch_hour) === Date.parse(hourStart()) ? web.watch : null;
  return { hosting: !!ends, endsAt: ends, startedAt: web?.started_at ?? wx?.started_at ?? null, watch, wechatBound: !!b?.openid };
}

// 其他主播＋這小時的手動資料（全廳共用；PA Party 內主持氣泡也用這份）
async function manualLayer(space: string, hs = hourStart(), pk: any = null) {
  // 最近 30 天每位主播被排進麥序幾個小時：選人時常排的往前（12.24：在資料庫算好，只回幾十個數字，不再把 30 天的麥序整批讀出來）
  // 班表（前 24 小時到後 14 小時）：匯入時核對「跟原本班表哪裡不一樣」
  const [{ data: ext, error: e1 }, { data: hourly, error: e2 }, { data: fq, error: fqErr }, { data: sch, error: e3 }] = pk?.layer ? [got(pk.layer.ext), got(pk.layer.hourly), got(pk.layer.freq), got(pk.layer.sch)] : await Promise.all([
    db.from("papa_host_ext").select("id,name").eq("space_id", space).is("deleted_at", null).order("name"),
    db.from("papa_host_hourly").select("subject,pulls,live,gold,busy,note,gold_asked").eq("space_id", space).eq("hour", hs),
    db.rpc("papa_host_lineup_freq", { p_space: space }),
    db.from("papa_host_schedule").select("hour,host,lineup").eq("space_id", space)
      .gte("hour", new Date(hourMs() - 24 * HOUR).toISOString()).lte("hour", new Date(hourMs() + 14 * HOUR).toISOString()),
  ]);
  if (fqErr) console.error("freq", fqErr.message);
  if (e1 || e2 || e3) throw e1 ?? e2 ?? e3;
  const freq: Record<string, number> = fq && typeof fq === "object" && !Array.isArray(fq) ? fq as Record<string, number> : {};
  const schedule = Object.fromEntries((sch ?? []).map((r) => [String(Date.parse(r.hour)), { host: r.host, lineup: r.lineup }]));
  return { freq, schedule, scheduleFull: FULL_IMPORT, ext: ext ?? [], hourly: Object.fromEntries((hourly ?? []).map((h) => [h.subject, h])) };
}

// 每小時實際是誰主持（12.25）：班表有寫、那位那小時也開著看板（或整小時沒人開）→ 照班表；
// 班表沒寫主持 → 算開著看板的那位（先接上一小時的主持，再接下一小時班表那位，再看誰有填收益、排麥序）；
// 班表那位整小時都沒開、上一小時的主持還開著（或有人填了那小時收益）→ 算臨時代班（例如班表寫烈子、樹兒接著主持）。事後才打開看的（開的時間不在那小時內）不算
function whoHosted(plan: any[] | null, rows: any[] | null) {
  const named = new Map<number, string>();
  for (const p of plan ?? []) if (p.host) named.set(Date.parse(p.hour), p.host);
  const opened = new Map<number, any[]>();
  for (const r of rows ?? []) {
    const t = Date.parse(r.hour), seen = r.seen_at ? Date.parse(r.seen_at) : NaN;
    if (seen >= t && seen <= t + HOUR + 5 * 60e3) { if (!opened.has(t)) opened.set(t, []); opened.get(t)!.push(r); }
  }
  const out = new Map<number, string>();
  for (const t of [...new Set([...named.keys(), ...opened.keys()])].sort((x, y) => x - y)) {
    const n = named.get(t), c = opened.get(t) ?? [];
    const prev = out.get(t - HOUR), next = named.get(t + HOUR);
    if (n) {
      // 班表那位沒開、別人開著：只有「接著上一小時主持下來」或「那小時有填收益」的才算代班（只是開著看的，例如怕怕，不算）
      const sub = c.some((r) => r.host === n) ? null : c.find((r) => r.host === prev) ?? c.find((r) => String(r.revenue ?? "").trim());
      out.set(t, sub ? sub.host : n);
      continue;
    }
    const pick = c.find((r) => r.host === prev) ?? c.find((r) => r.host === next) ?? c.find((r) => String(r.revenue ?? "").trim()) ?? c.find((r) => r.lineup?.length) ?? c[0];
    out.set(t, pick.host);
  }
  return out;
}

// 主持人自己的資料：當檔名單、記事本、打卡表要用的每小時明細
const shiftFrom = new Map<string, string>();
const fromArg = (space: string | undefined, host: string, hs: string) => { const from = space && host ? shiftFrom.get([space, host, hs].join("|")) : ""; return from ? { from, to: new Date(Date.parse(hs) + HOUR).toISOString() } : {}; };
async function hostLayer(space: string, host: string, touch = true, hs = hourStart(), pk: any = null) {
  const hsMs = Date.parse(hs), since = new Date(hsMs - 14 * HOUR).toISOString();
  // 1.2-FAST：這幾樣互不相干，一起問。全廳這段時間的每小時紀錄問一次就好（她自己的、上一小時的、這小時有沒有開過，都在裡面）
  const [{ data: everyone0, error: e1 }, { data: pad, error: e2 }, { data: plan, error: e3 }, { data: biz, error: e4 }] = pk?.mine ? [got(pk.mine.everyone), got(pk.mine.pad), got(pk.mine.plan), got(pk.mine.biz)] : await Promise.all([
    db.from("papa_host_shift").select("host,hour,lineup,unassigned,revenue,full_mic,seen_at").eq("space_id", space).gte("hour", since).lte("hour", hs).order("hour"),
    db.from("papa_host_pad").select("pad,history,shortcuts,tasks,checkin_override,template,updated_at,edited_by,edited_tag").eq("space_id", space).eq("host", host).maybeSingle(),
    // 班表上這小時是別人主持的，不算她的主持時段（只是開著看而已）
    db.from("papa_host_schedule").select("hour,host,lineup").eq("space_id", space).gte("hour", since).lte("hour", hs),
    db.from("papa_host_share").select("open_from,open_to,extend_until").eq("space_id", space).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (e1 || e2 || e3 || e4) throw e1 ?? e2 ?? e3 ?? e4;
  const everyone = everyone0 ?? [], rowAt = (t: number) => everyone.find((x) => x.host === host && Date.parse(x.hour) === t);
  // 這小時有開看板：記下來（自動算主持時段）；新的小時沿用上一小時的當檔名單（未排檔不沿用）
  const cur = rowAt(hsMs), nowIso = new Date().toISOString();
  let wrote: PromiseLike<unknown> = Promise.resolve();
  if (!cur) {
    // 只沿用「上一小時」她自己的名單（12.24 修：原本抓的是她上一次主持的名單，可能是好幾天前，例如 12/22 20:00 帶到 12/21 02:00 的）；
    // 補登記之前的小時不沿用。有匯入班表就先用班表排好的人，沒有才沿用上一小時
    const prev = hsMs === hourMs() ? rowAt(hsMs - HOUR) : null, sch = (plan ?? []).find((p) => Date.parse(p.hour) === hsMs);
    const lineup = sch?.lineup?.length ? sch.lineup : prev?.lineup ?? [];
    // 未排檔只看當下：每個新的小時都從空的開始，不沿用上一小時或更早（例如昨天）的未排檔
    // 剛好兩台同時打開：先寫的那台算，不蓋掉（另一台可能已經排了麥序）
    wrote = db.from("papa_host_shift").upsert({ space_id: space, host, hour: hs, lineup, unassigned: [], ...(touch ? { seen_at: nowIso } : {}) }, { onConflict: "space_id,host,hour", ignoreDuplicates: true });
    everyone.push({ host, hour: hs.replace(".000Z", "+00:00"), lineup, unassigned: [], revenue: "", full_mic: 0, seen_at: nowIso });
  } else if (cur && touch) {
    wrote = db.from("papa_host_shift").update({ seen_at: nowIso }).eq("space_id", space).eq("host", host).eq("hour", hs);
    cur.seen_at = nowIso;
  }
  const shifts = everyone.filter((x: any) => x.host === host).map((x: any) => ({ hour: x.hour, lineup: x.lineup, unassigned: x.unassigned, revenue: x.revenue, full_mic: x.full_mic }));
  // 每小時實際的主持：照班表；班表沒寫主持或班表那位沒來、別人開著看板代班，就算代班的那位（12.25）
  const planOf = whoHosted(plan, everyone);
  const planLineup = new Map((plan ?? []).map((p) => [Date.parse(p.hour), p.lineup ?? []]));
  // 開門前、打烊後（沒加班）的小時不算主持時段
  const rows = (shifts ?? []).filter((x) => bizHour(Date.parse(x.hour), biz));
  let shift: NonNullable<typeof shifts> = [];
  // 班表上她今天（這個營業日）到 end 為止排到的所有小時（照左上角「改時段」改過的班表；沒排班的小時，就算她剛好開著看板，例如 18:59 先打開，也不算）
  // 班表有排、但那小時她沒開過看板：照樣列進打卡表（麥序先用班表排的人）
  // 12.21：同一個營業日中間有斷開（例如 19–20、21–23）也合併成一張打卡表
  const planned = (end: number) => {
    const out: any[] = [];
    for (let t = end - 12 * HOUR; t <= end; t += HOUR) {
      // 班表排她的小時；班表沒排人、但她那小時有實際主持（有排麥序或填收益）的也算；只是開著看板沒做事的不算
      if (t < hsMs - 14 * HOUR) continue;
      if (planOf.get(t) !== host && !(!planOf.get(t) && rows.some((x) => Date.parse(x.hour) === t && ((x.lineup ?? []).length > 0 || String(x.revenue ?? "").trim() !== "")))) continue;
      if (!bizHour(t, biz)) continue;
      out.push(rows.find((x) => Date.parse(x.hour) === t) ?? { hour: new Date(t).toISOString(), lineup: planLineup.get(t) ?? [], unassigned: [], revenue: "", full_mic: 0 });
    }
    return out;
  };
  // 這小時班表是別人主持、她剛下班還開著看板：打卡表算她剛主持完的那一段（3 小時內）
  let mineEnd = planOf.get(hsMs) === host ? hsMs : NaN;
  if (Number.isNaN(mineEnd) && planOf.has(hsMs)) for (let t = hsMs - HOUR; t >= hsMs - 3 * HOUR; t -= HOUR) if (planOf.get(t) === host) { mineEnd = t; break; }
  if (!Number.isNaN(mineEnd)) shift = planned(mineEnd);
  else {
    // 沒有班表時：取「連續到這小時」的那一段當作這次主持（中間斷超過 1 小時就算前一次）
    const list = rows.filter((x) => Date.parse(x.hour) === hsMs || !planOf.has(Date.parse(x.hour)) || planOf.get(Date.parse(x.hour)) === host);
    let start = list.length - 1;
    while (start > 0 && Date.parse(list[start].hour) - Date.parse(list[start - 1].hour) <= 2 * HOUR) start--;
    shift = list.slice(start);
  }
  const from = shift.length ? shift[0].hour : hs;
  if (shiftFrom.size > 2000) shiftFrom.clear();
  shiftFrom.set([space, host, hs].join("|"), from); // 下次整份的時候，打卡表明細就能一起帶回來，少等一趟
  const p2 = !pk?.mine ? null : pk.more && pk.from === from ? (await wrote, pk.more) : (await Promise.all([once("papa_host_pack2", { space, from, to: new Date(hsMs + HOUR).toISOString() }), wrote]))[0];
  const [{ data: hourly, error: e5 }, { data: live, error: e6 }] = p2 ? [got(p2.hourly), got(p2.live)] : await Promise.all([
    db.from("papa_host_hourly").select("hour,subject,live,gold").eq("space_id", space).gte("hour", from),
    db.rpc("papa_host_live_by_hour", { p_space: space, p_from: from, p_to: new Date(hsMs + HOUR).toISOString() }),
    wrote,
  ]);
  if (e5 || e6) throw e5 ?? e6;
  const thisHour = (shifts ?? []).find((s) => Date.parse(s.hour) === hsMs) ?? { lineup: [], unassigned: [], revenue: "", full_mic: 0 };
  return {
    host, lineup: thisHour.lineup, unassigned: thisHour.unassigned, fullMic: thisHour.full_mic ?? 0,
    pad: pad?.pad ?? "", history: recentHist(pad?.history).slice(-30), shortcuts: pad?.shortcuts ?? ["🎤 麥序：", "換檔囉～"],
    template: pad?.template ?? "", tasks: pad?.tasks ?? {}, checkinOverride: pad?.checkin_override ?? null, padUpdatedAt: pad?.updated_at ?? null,
    padBy: pad?.edited_by ?? null, padTag: pad?.edited_tag ?? null,
    shift, shiftHourly: hourly ?? [], shiftLive: live ?? [],
  };
}

// ---------- 主持先記（1.1-PRE） ----------
// 沒有先記的時候只查兩張小表，數字完全不動；有先記才去讀那幾位的登記，把差的幾首加上去
type Pre = { marks: any[]; recs: any[]; talk: any[] };
const talkRow = (t: any) => ({ id: "t" + t.id, sid: t.sid, hour: t.hour, at: t.at, from: t.side, name: t.name, text: t.text, ref: t.ref });
async function preData(space: string, fromMs: number, sid = "", pk: any = null): Promise<Pre> {
  if (pk) return { marks: pk.marks, recs: pk.recs, talk: pk.talk.map(talkRow) };
  let q1 = db.from("papa_host_pre").select("id,sid,kind,hour,at,name,song,whom,rec,no,deny,gone,quit,told,dec").eq("space_id", space).gte("hour", fromMs).order("seq").limit(1000);
  let q2 = db.from("papa_host_talk").select("id,sid,hour,at,side,name,text,ref").eq("space_id", space).gte("hour", fromMs).order("id").limit(500);
  if (sid) { q1 = q1.eq("sid", sid); q2 = q2.eq("sid", sid); }
  const [{ data: marks, error: e1 }, { data: talk, error: e2 }] = await Promise.all([q1, q2]);
  if (e1 || e2) throw e1 ?? e2;
  const live = (marks ?? []).filter((m: any) => !m.gone);
  let recs: any[] = [];
  if (live.length) {
    const { data, error } = await db.rpc("papa_pre_recs", { p_sids: [...new Set(live.map((m: any) => m.sid))], p_from: new Date(Math.min(...live.map((m: any) => m.hour)) - HOUR).toISOString() });
    if (error) throw error;
    recs = data ?? [];
  }
  return { marks: marks ?? [], recs, talk: (talk ?? []).map(talkRow) };
}
const talkBy = (d: Pre, hour: number) => {
  const by: Record<string, any[]> = {};
  for (const t of d.talk) (by[t.sid] ||= []).push(t);
  return Object.fromEntries(Object.entries(by).map(([sid, l]) => [sid, talkIn(l, d.marks, d.recs, hour).map(({ sid: _s, hour: _h, ...x }: any) => x)]).filter(([, l]) => (l as any[]).length));
};
function preAdd(board: any, d: Pre, hour: number) {
  if (!board || (!d.marks.length && !d.talk.length)) return board;
  const add = preShift(d.marks, d.recs, hour);
  return { ...board, streamers: (board.streamers ?? []).map((x: any) => add[x.id] ? { ...x, pulled: Math.max(0, Number(x.pulled) + add[x.id].pull), live: Math.max(0, Number(x.live) + add[x.id].live) } : x), pre: boardPre(d.marks, d.recs, hour), talk: talkBy(d, hour) };
}
// 打卡表：每小時的現點也加上先記的
function preLive(rows: any[], d: Pre, hours: number[]) {
  if (!d.marks.length) return rows;
  const out = rows.map((x) => ({ ...x }));
  for (const h of new Set(hours)) for (const [sid, n] of Object.entries(preShift(d.marks, d.recs, h) as Record<string, { live: number }>)) {
    if (!n.live) continue;
    const row = out.find((x) => x.streamer_id === sid && Date.parse(x.hour) === h);
    if (row) row.live = Math.max(0, row.live + n.live); else if (n.live > 0) out.push({ streamer_id: sid, hour: new Date(h).toISOString(), live: n.live });
  }
  return out;
}
const none: Pre = { marks: [], recs: [], talk: [] };
const safePre = (space: string, from: number, sid = "", pk: any = null) => preData(space, from, sid, pk).catch((e) => { console.error("pre", e?.message ?? e); return none; });
// 看板收「有變」的頻道（資料庫給，猜不到）
const topics = new Map<string, string>();
async function topicOf(space: string) {
  if (!topics.has(space)) { const { data } = await db.rpc("papa_host_topic", { p_space: space }); if (!data) return null; topics.set(space, data as string); }
  return topics.get(space) ?? null;
}
const timeOf = (ms: number) => new Date(ms + TZ).toISOString().slice(11, 16);
const wake = async (sid: string) => { const { error } = await db.rpc("papa_pre_wake", { p_sid: sid }); if (error) console.error("wake", error.message); };
const idText = (v: unknown, max = 80) => typeof v === "string" && v.length > 0 && v.length <= max ? v : "";
const sayText = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
// 回答、補字、拿掉……兩邊共用：整理好欄位再交給資料庫（同一位歌手排隊做）
function preBody(kind: string, b: any, sid: string, name: string) {
  const o: Record<string, unknown> = { act: kind, sid, name };
  if (kind === "answer" || kind === "redo") { o.ids = (Array.isArray(b.ids) ? b.ids : []).map((x: unknown) => idText(x)).filter(Boolean).slice(0, 50); o.to = idText(b.to, 120); o.same = b.same === true; o.late = b.late === true; if (!(o.ids as unknown[]).length || !o.to) return null; return o; }
  o.id = idText(b.id); if (!o.id) return null;
  if (kind === "bind") { o.rec = idText(b.rec, 120); if (!o.rec) return null; }
  if (kind === "fill") {
    const clean = (v: unknown, n: number) => String(v ?? "").replace(/[《》\r\n\t]/g, " ").trim().slice(0, n), was = b.was && typeof b.was === "object" ? b.was : {};
    if (b.song != null) o.song = clean(b.song, 40); if (b.whom != null) o.whom = clean(b.whom, 20);
    o.was = { song: clean(was.song, 40), whom: clean(was.whom, 20) };
  }
  return o;
}
async function preRun(o: Record<string, unknown>) { const { data, error } = await db.rpc("papa_pre_act", { b: o }); if (error) throw error; return data as Record<string, unknown>; }
// 問的是哪一筆：「小葵 19:50 先記的提歌（第 2 筆）」
async function refWords(space: string, sid: string, ref: string, h: number) {
  if (!ref) return "";
  const { marks } = await preData(space, h - 14 * HOUR, sid), x = talkIn([{ ref, hour: h }], marks, [], h)[0]?.ref;
  return x ? markWords(x, timeOf) : "";
}
// 主持按的
async function hostPre(space: string, b: any, host: string, hs: string) {
  const sid = idText(b.subject) || idText(b.sid);
  if (b.act === "pre" || b.act === "say") {
    if (!sid || sid.startsWith("ext:") || sid.startsWith("host:")) return json({ error: "這位主播是手動記的，不用先記" }, 400);
    const { data: own } = await db.from("papa_space_streamers").select("streamer_id").eq("space_id", space).eq("streamer_id", sid).is("deleted_at", null).maybeSingle();
    if (!own) return json({ error: "找不到這位主播" }, 400);
  }
  if (b.act === "pre") {
    const rid = idText(b.rid, 60); if (!rid || !["live", "pull"].includes(b.kind)) return json({ error: "資料不正確" }, 400);
    const out = await preRun({ act: "pre", space, sid, kind: b.kind, hour: Date.parse(hs), name: host, rid, n: clampInt(b.n || 1, 1, 50) });
    await wake(sid); return json({ ok: true, ...out });
  }
  if (b.act === "say") {
    const text = sayText(b.text); if (!text) return json({ error: "還沒有打字" }, 400);
    const ref = idText(b.ref), { data: id, error } = await db.rpc("papa_pre_say", { b: { space, sid, hour: Date.parse(hs), side: "host", name: host, text, ref } });
    if (error) throw error;
    const about = await refWords(space, sid, ref, Date.parse(hs));
    await db.rpc("papa_pre_notice", { p_sid: sid, p_body: "💬 " + host + (about ? "問「" + about + "」" : "") + "：" + text, p_entity: "pre:say:" + id });
    await wake(sid); return json({ ok: true });
  }
  // 其他都是對某一筆：先找出那筆是哪位歌手的，而且要是這個廳的
  const first = idText(b.id) || idText(Array.isArray(b.ids) ? b.ids[0] : ""), { data: m } = await db.from("papa_host_pre").select("sid").eq("space_id", space).eq("id", first).maybeSingle();
  if (!m) return json({ ok: true, miss: true });
  const o = preBody(String(b.act).slice(3).toLowerCase(), b, m.sid, host); if (!o) return json({ error: "資料不正確" }, 400);
  const out = await preRun(o); await wake(m.sid); return json({ ok: true, ...out });
}
// 這檔誰在主持（1.1-TALK）：班表上的那位；班表沒寫就是正開著看板的那位。on＝5 分鐘內看板還開著。打烊了就沒有
async function dutyOf(me: { streamerId: string; spaceId: string }, h: number) {
  const hs = new Date(h).toISOString();
  const [{ data: sh }, { data: plan }, { data: rows }, name] = await Promise.all([
    db.from("papa_host_share").select("token").eq("space_id", me.spaceId).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("papa_host_schedule").select("host").eq("space_id", me.spaceId).eq("hour", hs).maybeSingle(),
    db.from("papa_host_shift").select("host,seen_at").eq("space_id", me.spaceId).eq("hour", hs), appName(me)]);
  const { data: st } = sh ? await db.rpc("papa_host_share_open", { p_token: sh.token }) : { data: null };
  return dutyFrom(!!st?.open, plan, rows, name);
}
function dutyFrom(open: boolean, plan: any, rows: any[] | null, name: string) {
  if (!open) return null;
  const here = (rows ?? []).filter((r: any) => r.seen_at && Date.now() - Date.parse(r.seen_at) < 300e3).sort((a: any, b: any) => Date.parse(b.seen_at) - Date.parse(a.seen_at)).map((r: any) => r.host as string);
  const host = plan?.host && (here.includes(plan.host) || !here.length) ? plan.host : here[0];
  return host ? { name: host, on: here.includes(host), me: host === name } : null;
}
// 歌手傳話：通知這檔的主持。看板的推播一份；用 PA Party 主持氣泡的走 PA Party 的通知（氣泡收著、沒開看板也收得到）。同一台同一句只響一次（兩邊用同一個編號）
async function tellHost(me: { streamerId: string; spaceId: string }, h: number, say: string, name: string, about: string, text: string) {
  const duty = await dutyOf(me, h); if (!duty || duty.me) return;
  const words = "💬 " + name + (about ? "問「" + about + "」" : "");
  const bubble = async () => {
    const [{ data: webs }, { data: dir }] = await Promise.all([db.from("papa_host_web").select("streamer_id").eq("space_id", me.spaceId).gt("ends_at", new Date().toISOString()), db.rpc("papa_streamer_directory")]);
    const to = (webs ?? []).map((w: any) => w.streamer_id as string).filter((x: string) => x !== me.streamerId && ((dir ?? []) as any[]).some((d) => d.id === x && String(d.display_name || "") === duty.name));
    if (!to.length) return;
    const row = { streamer_name: name, type: "host", level: 1, body: words + "：" + text, entity_id: "host:say:" + say };
    const { error } = await db.from("papa_notifications").insert(to.flatMap((x: string) => [{ ...row, streamer_id: x, recipient: "__admin__" }, ...(x === "papa" ? [{ ...row, streamer_id: x, recipient: "__super__" }] : [])])); if (error) throw error;
    const { data: w } = await db.from("papa_notice_config").select("value").eq("id", "worker").maybeSingle();
    await fetch(Deno.env.get("SUPABASE_URL") + "/functions/v1/party-api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "pushWorker", secret: w?.value?.secret }), signal: AbortSignal.timeout(10000) });
  };
  for (const r of await Promise.allSettled([pushTalk(db, me.spaceId, duty.name, say, me.streamerId, words, text), bubble()])) if (r.status === "rejected") console.error("tellHost", (r.reason as any)?.message ?? r.reason);
}
// 歌手自己的：只看得到、只動得到自己那幾筆
async function singerPre(me: { streamerId: string; spaceId: string }, b: any, pk: any = null, name = "") {
  let out: Record<string, unknown> = {};
  const sid = me.streamerId, h = hourMs();
  if (b.op === "preAct") {
    const kind = String(b.act ?? ""), name = await appName(me);
    if (kind === "say") {
      const text = sayText(b.text); if (!text) return json({ error: "還沒有打字" }, 400);
      const { data: id, error } = await db.rpc("papa_pre_say", { b: { space: me.spaceId, sid, hour: h, side: "singer", name, text, ref: idText(b.ref) } });
      if (error) throw error;
      const about = await refWords(me.spaceId, sid, idText(b.ref), h);
      const job = tellHost(me, h, "t" + id, name, about, text).catch((e: any) => console.error("tellHost", e?.message ?? e));
      (globalThis as any).EdgeRuntime?.waitUntil?.(job);
    } else {
      if (!["answer", "redo", "deny", "bind"].includes(kind)) return json({ error: "未知操作" }, 400);
      const o = preBody(kind, b, sid, name); if (!o) return json({ error: "資料不正確" }, 400);
      out = await preRun(o);
    }
    const { error } = await db.rpc("papa_host_bump", { p_space: me.spaceId }); if (error) console.error("bump", error.message);
  }
  const [d, duty] = pk?.duty ? [await preData(me.spaceId, h - 14 * HOUR, sid, pk), dutyFrom(pk.duty.open === true, pk.duty.plan, pk.duty.rows, name)] : await Promise.all([preData(me.spaceId, h - 14 * HOUR, sid), dutyOf(me, h).catch((e: any) => { console.error("duty", e?.message ?? e); return undefined; })]), p = boardPre(d.marks, d.recs, h);
  return json({ ...out, now: Date.now(), hour: h, duty, open: p.open.filter((m: any) => !m.deny), ask: p.ask, done: p.done, talk: talkBy(d, h)[sid] ?? [] });
}
// 整點前提醒：這小時還沒登記、沒提醒過的，一位歌手一則；剛記不到 2 分鐘的先不吵
async function preRemind() {
  const h = hourMs(), { data: rows } = await db.from("papa_host_pre").select("space_id").eq("hour", h).is("told", null).is("rec", null).eq("gone", false).eq("deny", false);
  let sent = 0;
  for (const space of new Set((rows ?? []).map((x: any) => x.space_id as string))) {
    const d = await preData(space, h - 14 * HOUR), due = new Set(toTell(d.marks, d.recs, h)), by = new Map<string, string[]>();
    for (const m of d.marks) if (due.has(m.id) && m.at <= Date.now() - 120e3) by.set(m.sid, [...(by.get(m.sid) ?? []), m.id]);
    for (const [sid, ids] of by) {
      const told = new Set(((await preRun({ act: "tell", sid, ids })).told as string[]) ?? []), l = boardPre(d.marks, d.recs, h).open.filter((m: any) => told.has(m.id));
      if (!l.length) continue;
      await db.rpc("papa_pre_notice", { p_sid: sid, p_body: "⏰ 快 " + ((new Date(h + TZ).getUTCHours() + 1) % 24) + " 點了，" + l[0].name + "幫你先記的還沒登記：" + l.slice(0, 5).map((m: any) => timeOf(m.at) + " " + KIND(m.kind) + (m.nth ? "（第 " + m.nth + " 筆）" : "")).join("、") + (l.length > 5 ? "…共 " + l.length + " 首" : ""), p_entity: "pre:tell:" + h });
      await wake(sid); sent++;
    }
    if (by.size) await db.rpc("papa_host_bump", { p_space: space });
  }
  return { sent };
}

// 最近要生日的玩家（12.27-SHARE.89）：跟 PA Party「最近要生日的玩家」同一份資料，只給名字和月日，只給接下來 8 天的
// （畫面顯示 7 天內，多給一天是為了半夜 12 點過後自己會往前推）。查不到就當沒有，不影響看板
const bdays = new Map<string, [{ n: string; md: string }[], number]>();
const daysTo = (md: string) => {
  const t = new Date(Date.now() + TZ), y = t.getUTCFullYear(), base = Date.UTC(y, t.getUTCMonth(), t.getUTCDate()), [m, d] = md.split("-").map(Number);
  for (const yr of [y, y + 1]) {
    const leap = yr % 4 === 0 && (yr % 100 !== 0 || yr % 400 === 0), diff = Math.round((Date.UTC(yr, m - 1, m === 2 && d === 29 && !leap ? 28 : d) - base) / 864e5);
    if (diff >= 0) return diff;
  }
  return 999;
};
const bdayFresh = (space: string) => (bdays.get(space)?.[1] ?? 0) > Date.now() - 5 * 60e3;
async function birthdays(space: string, pk: any = null) {
  const c = bdays.get(space);
  if (c && c[1] > Date.now() - 5 * 60e3) return c[0];
  // 聲瑪是最早的空間，玩家資料的 space_id 是空的
  const { data, error } = pk?.bday ? got(pk.bday) : await db.from("papa_v2_entities").select("n:data->>name,md:data->>birthday,test:data->>test,arch:data->>archived")
    .eq("kind", "players").or(space === "space-001" ? "space_id.is.null,space_id.eq.space-001" : "space_id.eq." + space).like("data->>birthday", "__-__");
  if (error) { console.error("birthdays", error.message); return c?.[0] ?? []; }
  const list = ((data ?? []) as any[]).filter((x) => x.n && x.test !== "true" && x.arch !== "true" && /^\d{2}-\d{2}$/.test(x.md))
    .map((x) => ({ n: String(x.n).slice(0, 20), md: String(x.md), d: daysTo(x.md) })).filter((x) => x.d <= 8)
    .sort((a, b) => a.d - b.d || a.n.localeCompare(b.n)).slice(0, 30).map(({ n, md }) => ({ n, md }));
  bdays.set(space, [list, Date.now()]);
  return list;
}

// 網址對到哪個廳（不會變）、名單上有誰：這支程式醒著的時候記著，才能一起問、不用一段一段等。是不是還有效、還開著，每次照樣問
const spaceBy = new Map<string, string>(), knownHost = new Set<string>();
const fpOf = async (space: string, hs: string) => { const { data, error } = await db.rpc("papa_host_fp", { p_space: space, p_hour: hs }); if (error) console.error("fp", error.message); return error ? null : data; };
const packTimes = (hsMs: number) => ({ since: new Date(hsMs - 14 * HOUR).toISOString(), schFrom: new Date(hourMs() - 24 * HOUR).toISOString(), schTo: new Date(hourMs() + 14 * HOUR).toISOString() });
async function publicBoard(share: string, v?: string, hostName?: string, byName?: string, at?: unknown, w?: Who, fpIn?: unknown) {
  const hs = pickHour(at), past = hs !== hourStart();
  const guess = spaceBy.get(share), host = cleanName(hostName), meName = cleanName(byName) || host, hsMs = Date.parse(hs), bucket = Math.floor(Date.now() / FP_MS);
  const opened = await once("papa_host_open", { token: share, hour: hs, past, bucket, fp: typeof v === "string" && v && typeof fpIn === "string" ? fpIn : null, pack: {
    hour: hs, board: hs, preFrom: hsMs - 14 * HOUR, names: 1, handover: HANDOVER, ...packTimes(hsMs), ...fromArg(guess, host, hs),
    ...(host ? { host } : {}), ...(meName ? { memo: [memoKey(1, meName), memoKey(2, meName)] } : {}), ...(host && !(guess && bdayFresh(guess)) ? { bday: 1 } : {}), ...(guess && topics.has(guess) ? {} : { topic: 1 }),
  } });
  const [{ data: st }, early] = opened ? [got(opened.st), opened.fp] : await Promise.all([db.rpc("papa_host_share_open", { p_token: share }), guess ? fpOf(guess, hs) : null]);
  if (!st) return json({ error: "這個網址已失效，請向主播要新的網址" }, 404);
  if (spaceBy.size > 500) spaceBy.clear();
  spaceBy.set(share, st.space);
  // 12.24：先算「有沒有變」的指紋（一次小查詢）；跟上次一樣就直接回「沒變」，不跑整套查詢。
  // 指紋在讀資料「之前」算：讀資料途中才發生的變動，下一次指紋一定不同，會再整套重算
  let fp = "";
  if (st.open || past) {
    const raw = opened || guess === st.space ? early : await fpOf(st.space, hs);
    if (raw != null) fp = (await hash([raw, hs, bucket, st.open, past, st.closesAt ?? "", st.extendUntil ?? "", host].join("~"))).slice(0, 16);
    // 1.2-FAST.2 打烊後一律回整份（裡面有「已打烊」）：只回「沒變」的話，看板會以為又開門了，一直重問
    if (st.open && fp && typeof fpIn === "string" && fpIn === fp && typeof v === "string" && v) {
      if (w && !past) await seen(st.space, w, cleanName(byName), host).catch((e) => console.error(e));
      return json({ same: true, v, fp });
    }
  }
  const pk = opened && (st.open || past) ? opened.pack?.v === 1 ? opened.pack : null : null;
  if (pk?.topic) topics.set(st.space, pk.topic);
  const names = pk ? Promise.resolve([got(pk.names.sp), got(pk.names.people)]) : Promise.all([
    db.from("papa_spaces").select("display_name").eq("id", st.space).maybeSingle(),
    db.from("papa_host_people").select("name").eq("space_id", st.space).order("created_at"),
  ]);
  const listed = async () => { const [{ data: sp }, { data: people, error: e }] = await names; if (e) throw e; const l = (people ?? []).map((p: any) => p.name as string); if (knownHost.size > 2000) knownHost.clear(); for (const n of l) knownHost.add(st.space + "|" + n); return { space: sp?.display_name ?? "", hosts: l }; };
  // 打烊後：沒帶時間就只回「休息中」；帶了之前的小時，就回那一小時的畫面（停在最後的樣子）
  if (!st.open && !past) return json({ closed: true, ...(({ space, hosts }) => ({ space, opensAt: st.opensAt, hours: st.hours, hosts }))(await listed()) });
  // 名字在名單上才讀她的資料；這支程式見過的名字不用等名單回來
  const isHost = async (n: string) => !!n && (knownHost.has(st.space + "|" + n) || (await listed()).hosts.includes(n));
  const [{ data: board0, error }, pre, manual, mine, { data: ho }, bday, memos, { space, hosts }, topic, show] = await Promise.all([
    pk ? got(pk.board) : db.rpc("papa_host_board", { p_space: st.space, p_hour: hs }), safePre(st.space, hsMs - 14 * HOUR, "", pk),
    manualLayer(st.space, hs, pk),
    isHost(host).then((ok) => ok ? hostLayer(st.space, host, !past && (!byName || cleanName(byName) === host), hs, pk) : null),
    pk ? got(pk.handover) : db.from("papa_host_pad").select("pad,updated_at,checkin_override,edited_by,edited_tag").eq("space_id", st.space).eq("host", HANDOVER).maybeSingle().then((r: any) => { if (r.error) throw r.error; return r; }),
    isHost(host).then((ok) => ok ? birthdays(st.space, pk) : []),
    isHost(meName).then((ok) => ok ? memoTabs(st.space, meName, pk) : null),
    listed(),
    st.open ? topicOf(st.space) : null,
    Date.now() < SHOW_END ? showRow(st.space).catch((e) => { console.error("show", e?.message ?? e); return null; }) : null,
    // 誰在看：不多送請求，順著這次更新記下來（每台每分鐘最多一次）
    w && !past ? seen(st.space, w, cleanName(byName), host).catch((e) => console.error(e)) : Promise.resolve(),
  ]);
  if (error) throw error;
  const board = preAdd(board0, pre, hsMs);
  if (mine) mine.shiftLive = preLive(mine.shiftLive, pre, mine.shift.map((x: any) => Date.parse(x.hour)));
  const { now: _now, ...rest } = (board ?? {}) as Record<string, unknown>;
  const payload = { ...rest, ...manual, space, hosts, hours: st.hours, extendUntil: st.extendUntil, closesAt: st.extendUntil ?? st.closesAt, mine, past, live: topic, closed: !st.open, opensAt: st.opensAt ?? null, handover: { text: ho?.pad ?? "", at: ho?.updated_at ?? null, by: ho?.edited_by ?? ho?.checkin_override ?? "", tag: ho?.edited_tag ?? null }, ...(bday.length ? { bday } : {}), ...(memos ? { memo: memos } : {}), ...(show ? { show } : {}) };
  const ver = (await hash(JSON.stringify(payload))).slice(0, 16);
  if (st.open && v === ver) return json({ same: true, v: ver, fp });
  return json({ ...payload, v: ver, fp });
}

// 看昨天的打卡表（12.16）：只讀，不記「有開看板」。昨天＝最近一個已經打烊的營業日（12.18 修正：凌晨打烊後看的是剛結束那晚）
// 營業小時：19:00–00:00 那六檔；打烊後的小時只有那位主持當時有填收益（表示有加班）才算
const WD = "日一二三四五六";
async function dayBoard(share: string) {
  const { data: s } = await db.from("papa_host_share").select("space_id,open_from,open_to,extend_until").eq("token", share).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!s) return json({ error: "這個網址已失效" }, 404);
  const space = s.space_id;
  const fromMin = (Math.ceil(minsOf(s.open_from ?? "19:00") / 60) * 60) % 1440, toMin = Math.floor(minsOf(s.open_to ?? "01:00") / 60) * 60;
  const openLen = (((toMin - fromMin) % 1440) + 1440) % 1440 * 60e3 || 6 * HOUR;
  // 最近一次開門（12.18）：還開著（含加班）→ 昨天＝再前一晚；已經打烊 → 昨天＝剛結束的這一晚（凌晨打烊後、隔天白天都看得到）
  const local = Date.now() + TZ;
  let L = local - (local % 86400e3) + fromMin * 60e3 - TZ;
  if (L > Date.now()) L -= 24 * HOUR;
  const extUntil = s.extend_until ? Date.parse(s.extend_until) : NaN;
  const openNow = Date.now() < L + openLen || (Number.isFinite(extUntil) && Date.now() < extUntil);
  const Y = openNow ? L - 24 * HOUR : L;
  const a = new Date(Y).toISOString(), z = new Date(Y + 18 * HOUR).toISOString();
  const [pre, { data: plan }, { data: rows }, { data: hourly }, { data: live0 }, { data: ext }, { data: dir }] = await Promise.all([
    safePre(space, Y - HOUR),
    db.from("papa_host_schedule").select("hour,host,lineup").eq("space_id", space).gte("hour", a).lt("hour", z).order("hour"),
    db.from("papa_host_shift").select("host,hour,lineup,unassigned,revenue,full_mic,seen_at").eq("space_id", space).gte("hour", a).lt("hour", z),
    db.from("papa_host_hourly").select("hour,subject,live,gold").eq("space_id", space).gte("hour", a).lt("hour", z),
    db.rpc("papa_host_live_by_hour", { p_space: space, p_from: a, p_to: z }),
    db.from("papa_host_ext").select("id,name").eq("space_id", space),
    db.rpc("papa_streamer_directory"),
  ]);
  const live = preLive(live0 ?? [], pre, Array.from({ length: 18 }, (_, i) => Y + i * HOUR));
  const streamers = ((dir ?? []) as any[]).map((x) => ({ id: String(x.id), name: String(x.display_name ?? ""), open: x.active !== false }));
  const nameOf = (id: string) => id.startsWith("host:") ? id.slice(5) : id.startsWith("ext:") ? (ext ?? []).find((e) => e.id === id)?.name ?? "（已移除）" : streamers.find((x) => x.id === id)?.name ?? "（已移除）";
  // 還沒開通的主播歌數是主持手動記的，跟看板上一樣先找手動那一筆（12.29）
  const idOf = (n: string) => streamers.find((x) => x.name === n && x.open)?.id ?? (ext ?? []).find((e) => e.name === n)?.id ?? streamers.find((x) => x.name === n)?.id ?? "host:" + n;
  const rowOf = (host: string, t: number) => (rows ?? []).find((r) => r.host === host && Date.parse(r.hour) === t);
  const counts = (host: string, t: number) => t < Y + openLen || !!String(rowOf(host, t)?.revenue ?? "").trim();
  // 每位主持連續排班的一段＝一張打卡表（跟看板上一樣）
  const blocks: { host: string; hours: number[] }[] = [];
  // 每小時實際的主持（跟看板同一套）：照班表；班表沒寫或班表那位沒來、別人開著看板代班，就算代班的那位（12.25）
  const named = new Map((plan ?? []).filter((p) => p.host).map((p) => [Date.parse(p.hour), p.host as string]));
  const slots = [...whoHosted(plan, rows)].map(([t, host]) => ({ host, t })).sort((x, y) => x.t - y.t);
  for (const { host, t } of slots) {
    if (!host || !counts(host, t)) continue;
    const last = blocks.find((b) => b.host === host && b.hours[b.hours.length - 1] === t - HOUR);
    if (last) last.hours.push(t); else blocks.push({ host, hours: [t] });
  }
  // 只靠開看板、整段沒排麥序也沒填收益（例如打烊前後有人開著看）：不算一張打卡表
  const real = blocks.filter(({ host, hours }) => hours.some((t) => named.get(t) === host || String(rowOf(host, t)?.revenue ?? "").trim() || rowOf(host, t)?.lineup?.length));
  // 同一位主持一晚中間斷開（例如 19–20、21–23）合併成一張，主持時段寫「19-20、21-23」（跟看板 SHARE.82 一樣）
  const merged: { host: string; hours: number[] }[] = [];
  for (const b of real) { const m = merged.find((x) => x.host === b.host); if (m) m.hours.push(...b.hours); else merged.push({ host: b.host, hours: [...b.hours] }); }
  const hh = (t: number) => String(new Date(t + TZ).getUTCHours());
  const segsOf = (hours: number[]) => { const out: string[] = []; let sa = hours[0]; for (let i = 1; i <= hours.length; i++) if (i === hours.length || hours[i] - hours[i - 1] > HOUR) { out.push(hh(sa) + "-" + hh(hours[i - 1] + HOUR)); sa = hours[i]; } return out.join("、"); };
  const sheets = merged.map(({ host, hours }) => {
    const shift = hours.map((t) => {
      const r = rowOf(host, t), p = (plan ?? []).find((x) => Date.parse(x.hour) === t);
      return { t, lineup: (r?.lineup?.length ? r.lineup : p?.lineup) ?? [], unassigned: r?.unassigned ?? [], revenue: String(r?.revenue ?? "").trim(), full: Number(r?.full_mic) || 0 };
    });
    const isAuto = (id: string) => !id.startsWith("ext:") && !id.startsWith("host:");
    const songs = (id: string) => hours.reduce((n, t) => n + (isAuto(id)
      ? Number(((live ?? []) as any[]).find((x) => x.streamer_id === id && Date.parse(x.hour) === t)?.live) || 0
      : Number((hourly ?? []).find((x) => x.subject === id && Date.parse(x.hour) === t)?.live) || 0), 0);
    // 麥序、未排檔不列主持本人（跟看板 SHARE.81 一樣）
    const me = idOf(host);
    const order: string[] = [], times = new Map<string, number>(), un: string[] = [];
    for (const s of shift) {
      for (const id of s.lineup) { if (id === me) continue; if (!times.has(id)) order.push(id); times.set(id, (times.get(id) ?? 0) + 1); }
      for (const id of s.unassigned) if (id !== me && !un.includes(id)) un.push(id);
    }
    const d = new Date(hours[0] + TZ - (new Date(hours[0] + TZ).getUTCHours() < 6 ? 86400e3 : 0));
    const day = (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + "(" + WD[d.getUTCDay()] + ")";
    const revs = shift.map((s) => s.revenue).filter((x) => x && Number(x) !== 0);
    const sum = revs.reduce((n, x) => n + (Number(x) || 0), 0);
    const full = shift.reduce((n, s) => n + s.full, 0);
    const gold = new Map<string, number>();
    for (const r of hourly ?? []) if (r.gold > 0 && hours.includes(Date.parse(r.hour))) gold.set(r.subject, (gold.get(r.subject) ?? 0) + r.gold);
    const end = hours[hours.length - 1] + HOUR;
    const text = ["打卡日期：" + day, "主持姓名：" + host + "(" + songs(idOf(host)) + ")", "主持時段：" + segsOf(hours),
      "本檔收益：" + (revs.length > 1 ? revs.join("+") + "=" + sum : revs[0] ?? ""), "", "麥序：", "",
      ...order.map((id) => nameOf(id) + (times.get(id) ?? 0) + "(" + songs(id) + ")"), "", "/",
      "未排檔：" + un.filter((id) => !times.has(id)).map((id) => nameOf(id) + "(" + songs(id) + ")").join("、"), "",
      "全麥：" + (full ? host + "全麥+" + full + "波" : ""), "金牌：" + [...gold].map(([id, n]) => nameOf(id) + "+" + n).join("、"),
      "冠廳：", "刷卡：", "辦卡：", "活動："].join("\n");
    // hours：她實際主持的那幾小時（中間斷開時 from–to 會跨過別人的小時，看板帶活動登記要照這個）
    return { host, from: new Date(hours[0]).toISOString(), to: new Date(end).toISOString(), hours: hours.map((t) => new Date(t).toISOString()), text };
  });
  const yd = new Date(Y + TZ);
  return json({ day: (yd.getUTCMonth() + 1) + "/" + yd.getUTCDate() + "(" + WD[yd.getUTCDay()] + ")", sheets });
}

// 活動登記：讀（帶 since 只拿有變的）
const eventId = (v: unknown) => typeof v === "string" && /^[a-z0-9-]{1,24}$/.test(v) ? v : "";
const EVENT_ERR: Record<string, string> = {
  NAME: "請輸入玩家名字", SINGER: "請填是哪位歌手的卡", BAD: "這樣登記不了，再檢查一下", FULL: "這個活動的登記太多了，請找怕怕", GONE: "找不到這一筆，可能剛被改掉了",
  ROLLED: "這次已經有人填過骰子了", CHILD: "「再骰一次」那次已經骰了，先把那次刪掉", USED: "這個已經給出去了，先按「取消」再改", CHANGED: "剛剛有人改過了，看一下最新的再按",
};
async function eventRows(share: string, b: any) {
  const { data: s } = await db.from("papa_host_share").select("space_id").eq("token", share).is("revoked_at", null).maybeSingle();
  if (!s) return json({ error: "這個網址已失效" }, 404);
  const ev = eventId(b.ev);
  if (!ev) return json({ error: "活動不正確" }, 400);
  const since = typeof b.since === "string" && Number.isFinite(Date.parse(b.since)) ? b.since.slice(0, 40) : null;
  const [{ data, error }, team] = await Promise.all([db.rpc("papa_host_event_rows", { p_space: s.space_id, p_event: ev, p_since: since }), b.team === true ? eventTeam(s.space_id) : null]);
  if (error) throw error;
  return json(team ? { ...data, team } : data);
}
// 活動可以由誰登記：主持＋同廳的主播（PA Party 主播、其他主播）
async function eventTeam(space: string) {
  const [{ data: people }, { data: ext }, { data: dir }] = await Promise.all([
    db.from("papa_host_people").select("name").eq("space_id", space).order("created_at"),
    db.from("papa_host_ext").select("name").eq("space_id", space).is("deleted_at", null).order("name"),
    db.rpc("papa_streamer_directory"),
  ]);
  const names = (list: any[]) => [...new Set(list.map((x) => cleanName(x)).filter(Boolean))];
  return { hosts: names((people ?? []).map((x) => x.name)), singers: names([...((dir ?? []) as any[]).filter((x) => x.spaceId === space).map((x) => x.display_name), ...(ext ?? []).map((x) => x.name)]) };
}

// ---------- 1/2 活動的流程（1.2-SHOW）：全廳共用一份，誰改大家都看得到 ----------
// 也放在 papa_host_pad，一列；鑰匙有 \t，不會跟主持的名字撞到。還沒有人改過就沒有這一列，看板用原本的流程
const SHOW_KEY = "#活動\t0102", SHOW_END = Date.parse("2027-01-03T03:00:00+08:00");
const showOut = (r: any) => ({ text: r?.pad ?? "", at: r?.updated_at ?? null, by: r?.edited_by ?? "" });
async function showRow(space: string) {
  const { data, error } = await db.from("papa_host_pad").select("pad,updated_at,edited_by").eq("space_id", space).eq("host", SHOW_KEY).maybeSingle();
  if (error) throw error;
  return showOut(data);
}
async function show(share: string, b: any) {
  const { data: s } = await db.from("papa_host_share").select("space_id").eq("token", share).is("revoked_at", null).maybeSingle();
  if (!s) return json({ error: "這個網址已失效" }, 404);
  if (Date.now() >= SHOW_END) return json({ error: "活動已經結束" }, 410);
  const space = s.space_id as string, host = cleanName(b.host);
  if (b.do === "get") { const r = await showRow(space); return json(sameAt(r.at, b.have) ? { same: true } : r); }
  if (b.do !== "save") return json({ error: "未知操作" }, 400);
  const { data: known } = await db.from("papa_host_people").select("name").eq("space_id", space).eq("name", host).maybeSingle();
  if (!known) return json({ error: "請先選你是哪位主持" }, 400);
  const text = typeof b.value === "string" ? b.value : "";
  try { if (!text || text.length > 3000 || !Array.isArray(JSON.parse(text).parts)) throw 0; } catch { return json({ error: "流程的內容不對，沒有存" }, 400); }
  const { data: cur, error } = await db.from("papa_host_pad").select("pad,history,updated_at,edited_by").eq("space_id", space).eq("host", SHOW_KEY).maybeSingle();
  if (error) throw error;
  if (cur ? !sameAt(cur.updated_at, b.base) : b.base) return json({ clash: true, ...showOut(cur) });
  const at = new Date(Math.max(Date.now(), cur ? Date.parse(cur.updated_at) + 1 : 0)).toISOString();
  const history = [...(cur ? [{ at, text: cur.pad, by: cur.edited_by ?? "" }] : []), ...(Array.isArray(cur?.history) ? cur.history : [])].slice(0, 40);
  const row = { pad: text, history, edited_by: host, updated_at: at };
  // 只有「還是剛剛讀到的那一版」才寫得進去；剛好被別人先寫了就回最新的，看板會把這一下再套上去
  const { data: done, error: e2 } = cur
    ? await db.from("papa_host_pad").update(row).eq("space_id", space).eq("host", SHOW_KEY).eq("updated_at", cur.updated_at).select("updated_at")
    : await db.from("papa_host_pad").insert({ space_id: space, host: SHOW_KEY, ...row }).select("updated_at");
  if (e2 && e2.code !== "23505") throw e2;
  if (!done?.length) return json({ clash: true, ...(await showRow(space)) });
  return await bumpAfter(space, json({ ok: true, at: done[0].updated_at })); // 叫大家的看板馬上更新
}

// ---------- 主持自己的兩本記事本（1.2-MEMO） ----------
// 跟交接處一樣放在 papa_host_pad，一本一列；鑰匙裡有 \t，主持的名字不可能有（cleanName 會拿掉），不會跟誰的麥序記事本撞到。
// template＝自己取的名字、checkin_override＝最後是哪個畫面存的（分得出是不是另一台改的）。只認選的名字，怕怕代改也碰不到別人的
const memoKey = (n: number, host: string) => "#記事本" + n + "\t" + host, sameAt = (a: unknown, b: unknown) => !!a && !!b && Date.parse(String(a)) === Date.parse(String(b));
// 看板上的分頁只要名字和最後存的時間，內容打開才讀
async function memoTabs(space: string, host: string, pk: any = null) {
  const { data, error } = pk?.memo ? got(pk.memo) : await db.from("papa_host_pad").select("host,template,updated_at").eq("space_id", space).in("host", [memoKey(1, host), memoKey(2, host)]);
  if (error) { console.error("memo", error.message); return null; }
  return { host, tabs: [1, 2].map((n) => { const r = (data ?? []).find((x: any) => x.host === memoKey(n, host)); return { name: r?.template ?? "", at: r?.updated_at ?? null }; }) };
}
async function memo(share: string, b: any, w: Who) {
  const { data: s } = await db.from("papa_host_share").select("space_id").eq("token", share).is("revoked_at", null).maybeSingle();
  if (!s) return json({ error: "這個網址已失效" }, 404);
  const space = s.space_id as string, host = cleanName(b.host), n = b.n === 1 || b.n === 2 ? b.n : 0;
  if (!host || !n) return json({ error: "請先選你是哪位主持" }, 400);
  const { data: known } = await db.from("papa_host_people").select("name").eq("space_id", space).eq("name", host).maybeSingle();
  if (!known) return json({ error: "找不到這位主持人" }, 400);
  const key = memoKey(n, host), read = (cols: string) => db.from("papa_host_pad").select(cols).eq("space_id", space).eq("host", key).maybeSingle();
  if (b.do === "get") {
    const { data: r, error } = await read(b.hist ? "history" : "pad,template,updated_at") as any;
    if (error) throw error;
    if (b.hist) return json({ hist: recentHist(r?.history) });
    if (sameAt(r?.updated_at, b.have)) return json({ same: true });
    return json({ text: r?.pad ?? "", name: r?.template ?? "", at: r?.updated_at ?? null });
  }
  if (b.do === "name") {
    const template = [...cleanName(b.name)].slice(0, 12).join("");
    for (let i = 0; i < 2; i++) {
      const { data: done, error } = await db.from("papa_host_pad").update({ template }).eq("space_id", space).eq("host", key).select("host");
      if (error) throw error;
      if (done?.length) return json({ ok: true, name: template });
      const { error: e2 } = await db.from("papa_host_pad").insert({ space_id: space, host: key, template, updated_at: new Date().toISOString() });
      if (!e2) return json({ ok: true, name: template });
      if (e2.code !== "23505") throw e2; // 剛好同時有別台先寫了：再改一次名字就好
    }
  }
  if (b.do === "save") {
    const text = String(b.value ?? "").slice(0, 8000), me = idText(b.w, 40), tag = await track(space, w, host, host, "pad", "記事本" + n, hourStart());
    for (let i = 0; i < 4; i++) {
      const { data: cur, error } = await read("pad,history,checkin_override,edited_tag,updated_at") as any;
      if (error) throw error;
      if (cur && cur.pad === text) return json({ ok: true, at: cur.updated_at });
      const other = cur?.checkin_override !== me; // 上一次不是這個畫面存的
      if (cur?.pad && other && !sameAt(cur.updated_at, b.base)) return json({ clash: true, text: cur.pad, at: cur.updated_at });
      const hist = recentHist(cur?.history), last = hist[hist.length - 1], now = Math.max(Date.now(), cur ? Date.parse(cur.updated_at) + 1 : 0), at = new Date(now).toISOString();
      if (cur?.pad && (other || !last || now - Date.parse(last.at) > 60e3)) hist.push({ at, text: cur.pad, tag: cur.edited_tag ?? null });
      const row = { pad: text, history: hist.slice(-30), checkin_override: me, edited_by: host, edited_tag: tag, updated_at: at };
      // 只有「還是剛剛讀到的那一版」才寫得進去：兩台同一秒存，不會有一台悄悄蓋掉另一台
      const { data: done, error: e2 } = cur
        ? await db.from("papa_host_pad").update(row).eq("space_id", space).eq("host", key).eq("updated_at", cur.updated_at).select("updated_at")
        : await db.from("papa_host_pad").insert({ space_id: space, host: key, ...row }).select("updated_at");
      if (e2 && e2.code !== "23505") throw e2;
      if (done?.length) return json({ ok: true, at: done[0].updated_at });
    }
    return json({ error: "別台也正在存，等一下會自動再試" }, 409);
  }
  return json({ error: "未知操作" }, 400);
}

// 主持人手動操作
async function act(share: string, b: any, w: Who) {
  const { data: s } = await db.from("papa_host_share").select("space_id").eq("token", share).is("revoked_at", null).maybeSingle();
  if (!s) return json({ error: "這個網址已失效" }, 404);
  const res = await actCore(s.space_id, b, w);
  return b.act === "event" ? res : await bumpAfter(s.space_id, res); // 活動登記有自己的更新，不用叫大家的看板整個重抓
}
// 手動操作寫完之後：主持操作版本 +1（看板的「有沒有變」指紋就會不同，大家下一次更新就拿到新資料）
async function bumpAfter(space: string, res: Response) {
  if (res.ok) {
    const { error } = await db.rpc("papa_host_bump", { p_space: space });
    if (error) console.error("bump", error.message);
  }
  return res;
}

// PA Party 裡登入的主播＝主持人（用她在 PA Party 的名字，跟主持看板同一份資料）
const nameCache = new Map<string, [string, number]>();
async function appName(me: { streamerId: string; spaceId: string }) {
  const c = nameCache.get(me.streamerId);
  if (c && c[1] > Date.now() - 10 * 60e3) return c[0];
  const { data: dir } = await db.rpc("papa_streamer_directory");
  const name = cleanName(((dir ?? []) as any[]).find((x) => x.id === me.streamerId)?.display_name) || (me.streamerId === "papa" ? "怕怕" : "");
  nameCache.set(me.streamerId, [name, Date.now()]);
  return name;
}
const nameOfMe = (me: { streamerId: string }, n: unknown) => { const name = cleanName(n) || (me.streamerId === "papa" ? "怕怕" : ""); nameCache.set(me.streamerId, [name, Date.now()]); return name; };
// 主持氣泡（1.3-ONCE.1）：先問一句「登入是誰、有沒有在主持、跟上次一不一樣」，一樣就只回沒變；不一樣才拿整份。跟看板一樣最多 5 分鐘整份重算一次
async function bubble(b: any) {
  const hs = hourStart(), hn = cleanName(b.hn), m = await once("papa_host_me", { hash: await hash(b.token), hour: hs, state: 1, name: 1, hn });
  if (!m) return null;
  const me = meOf(m.who); if (!me) return json({ error: "請先登入主播後台" }, 401);
  const state = stateOf(m.web, m.bind, m.wx), mine = nameOfMe(me, m.name), name = state.hosting ? mine : "";
  const fp = (await hash([m.fp, hs, Math.floor(Date.now() / FP_MS), JSON.stringify(state), mine, m.token ?? "", me.streamerId, me.spaceId].join("~"))).slice(0, 16);
  if (b.fp === fp && (!name || m.row && hn === name)) return json({ same: true, fp });
  const hsMs = Date.parse(hs), pk = await once("papa_host_pack", { space: me.spaceId, hour: hs, board: hs, preFrom: hsMs - 14 * HOUR, ...packTimes(hsMs), ...(name ? { host: name, ...fromArg(me.spaceId, name, hs) } : {}) });
  if (!pk) return null;
  if (name) await db.from("papa_host_people").upsert({ space_id: me.spaceId, name }, { onConflict: "space_id,name", ignoreDuplicates: true });
  return json({ ...await bubbleOut(me, pk.board, await safePre(me.spaceId, 0, "", pk), await manualLayer(me.spaceId, hs, pk), name ? await hostLayer(me.spaceId, name, true, hs, pk) : null, m.token, name, await makeTk(name || mine, me.spaceId), state), fp });
}
function bubbleOut(me: { streamerId: string }, board0: any, pre: Pre, manual: any, mine: any, token: string | undefined, name: string, tk: string, state: any) {
  const board = preAdd(board0, pre, hourMs());
  if (mine) mine.shiftLive = preLive(mine.shiftLive, pre, mine.shift.map((x: any) => Date.parse(x.hour)));
  return { ...board, ...manual, me: me.streamerId, hostName: name, mine, boardUrl: token ? `/${token}/host/?as=${encodeURIComponent(name)}&tk=${encodeURIComponent(tk)}` : null, ...state };
}
async function appHost(me: { streamerId: string; spaceId: string }) {
  const name = await appName(me);
  if (name) await db.from("papa_host_people").upsert({ space_id: me.spaceId, name }, { onConflict: "space_id,name", ignoreDuplicates: true });
  return name;
}

async function actCore(space: string, b: any, w: Who | null, verified = false) {
  const hs = pickHour(b.at), host = cleanName(b.host);
  const subject = typeof b.subject === "string" && b.subject.length < 80 ? b.subject : "";
  // 看別人的班：只能看；怕怕可以幫忙改（資料還是記在當班主持名下）
  const by = b.by ? cleanName(b.by) : host;
  // 12.24：只選名字「怕怕」不算，要有登入證明（從 PA Party 打開過的看板帶 tk，或 PA Party 主持氣泡）才有怕怕的權限
  const isPapa = by === "怕怕" && (verified || (!!w && w.tkSpace === space && w.tkName === "怕怕"));
  if (by && by !== host && !isPapa && !["addHost", "swapHost", "askNew", "schedule", "handover", "event"].includes(b.act)) return json({ error: by === "怕怕" ? PAPA_NEED : "這小時是「" + host + "」主持，妳只能看喔" }, 403);
  // 記下這次是哪台裝置、用誰的身分改的（資料記在誰名下另外記）
  const tag = KNOWN_ACTS.includes(b.act)
    ? await track(space, w, by, b.act === "handover" ? HANDOVER : host, b.act, subject || (b.act === "addHost" || b.act === "addExt" || b.act === "askNew" ? cleanName(b.name) : ""), hs, verified)
    : "unknown";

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

  if (["pre", "preDel", "preFill", "preKeep", "preAnswer", "preRedo", "say"].includes(b.act)) return host ? await hostPre(space, b, host, hs) : json({ error: "請先選你是哪位主持" }, 400);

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
  if (!known && !(b.act === "event" && (await eventTeam(space)).singers.includes(host))) return json({ error: b.act === "event" ? "名單上找不到「" + host + "」，請重新選名字" : "找不到這位主持人" }, 400);

  // 活動登記（12.26-SHARE.87）：全廳共用一份，主持和同廳主播都能登記，記是誰登記的；規則在前端 src/host-event.js
  if (b.act === "event") {
    const ev = eventId(b.ev), x = b.p && typeof b.p === "object" ? b.p : {};
    if (!ev) return json({ error: "活動不正確" }, 400);
    const int = (v: unknown) => Number.isSafeInteger(v) ? v : null, txt = (v: unknown) => typeof v === "string" ? v.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, 20) : "";
    const { data, error } = await db.rpc("papa_host_event_act", {
      p_space: space, p_event: ev, p_do: String(b.do ?? "").slice(0, 12), p_by: host,
      p: {
        player: txt(x.player), from: typeof x.from === "string" ? x.from.slice(0, 20) : "", kind: txt(x.kind), src: txt(x.src), singer: txt(x.singer), what: txt(x.what),
        n: int(x.n), id: int(x.id), expect: int(x.expect), play: int(x.play), pend: x.pend === true, day: /^\d{4}-\d{2}-\d{2}$/.test(x.day ?? "") ? x.day : null,
        ids: (Array.isArray(x.ids) ? x.ids : []).map(int).filter((v: unknown) => v != null).slice(0, 60),
        rolls: (Array.isArray(x.rolls) ? x.rolls : []).slice(0, 31).map((v: unknown) => int(v) ?? -1),
      },
    });
    if (error) {
      if (EVENT_ERR[error.message]) return json({ error: EVENT_ERR[error.message] }, 400);
      throw error;
    }
    return json({ ok: true, ...(data as Record<string, unknown>) });
  }

  if (b.act === "lineup" || b.act === "unassigned") {
    const ids = Array.isArray(b.ids) ? b.ids.filter((x: unknown) => typeof x === "string" && x.length < 80).slice(0, 30) : [];
    // 別人（例如怕怕）幫忙調，不算這位主持「有開看板」
    await db.from("papa_host_shift").upsert({ space_id: space, host, hour: hs, [b.act]: ids, ...(by === host ? { seen_at: new Date().toISOString() } : {}) });
    return json({ ok: true });
  }
  // 匯入班表：[{hour, host, ids}]，同一小時重貼會蓋掉；已經開著、但麥序還空著的小時順便帶進去
  if (b.act === "schedule") {
    let items = (Array.isArray(b.items) ? b.items : []).slice(0, 7 * 24).map((x: any) => ({
      space_id: space, hour: new Date(Date.parse(x?.hour)).toISOString(), host: cleanName(x?.host),
      lineup: (Array.isArray(x?.ids) ? x.ids : []).filter((y: unknown) => typeof y === "string" && y.length < 80).slice(0, 12),
      imported_by: host, imported_at: new Date().toISOString(),
    })).filter((x: any) => Number.isFinite(Date.parse(x.hour)) && Math.abs(Date.parse(x.hour) - Date.now()) < 21 * 24 * HOUR);
    // 班表只收營業時間（19:00–01:00；有加班才多收加班那幾檔）
    const { data: biz } = await db.from("papa_host_share").select("open_from,open_to,extend_until").eq("space_id", space).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
    items = items.filter((x: any) => bizHour(Date.parse(x.hour), biz));
    if (!items.length) return json({ error: "沒有營業時間內的時段（19:00–01:00，加班才多）" }, 400);
    const all = items.length;
    // 怕怕匯整週（別人的時段）要有登入證明；小葵照舊
    if (host === "怕怕" && !isPapa && items.some((x: any) => x.host !== host)) return json({ error: PAPA_NEED }, 403);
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
    const { data: cur } = await db.from("papa_host_pad").select("pad,history,checkin_override,edited_by,edited_tag").eq("space_id", space).eq("host", HANDOVER).maybeSingle();
    const hist = recentHist(cur?.history);
    const last = hist[hist.length - 1];
    // 歷史版本記「那一版是誰寫的」
    if (cur?.pad && cur.pad !== text && (!last || Date.now() - Date.parse(last.at) > 60e3)) hist.push({ at: new Date().toISOString(), text: cur.pad, by: cur.edited_by ?? cur.checkin_override ?? "", tag: cur.edited_tag ?? null });
    const at = new Date().toISOString();
    const { error } = await db.from("papa_host_pad").upsert({ space_id: space, host: HANDOVER, pad: text, history: hist.slice(-30), checkin_override: by, edited_by: by, edited_tag: tag, updated_at: at });
    if (error) throw error;
    return json({ ok: true, updatedAt: at, tag });
  }
  if (b.act === "revenue") {
    const hour = typeof b.hour === "string" ? b.hour : hs;
    // 那小時她沒開過看板也要記得到：沒有那一列就新增
    const { error } = await db.from("papa_host_shift").upsert({ space_id: space, host, hour: new Date(Date.parse(hour)).toISOString(), revenue: cleanRevenue(b.value) });
    if (error) throw error;
    return json({ ok: true });
  }
  // 全麥歌單：每小時從 0 重新記（記在那一小時、那位主持名下），打卡表再把她這次主持的每小時加總
  if (b.act === "fullMic") {
    const { error } = await db.from("papa_host_shift").upsert({ space_id: space, host, hour: hs, full_mic: clampInt(b.value, 0, 999) });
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
      if (row.pad && row.pad !== text && (!last || Date.now() - Date.parse(last.at) > 60e3)) hist.push({ at: new Date().toISOString(), text: row.pad, by: row.edited_by ?? null, tag: row.edited_tag ?? null });
      row.history = hist.slice(-30);
      row.pad = text;
      row.edited_by = by; row.edited_tag = tag;
    }
    if (b.act === "shortcuts") row.shortcuts = (Array.isArray(b.value) ? b.value : []).map((x: unknown) => String(x).slice(0, 40)).filter(Boolean).slice(0, 12);
    if (b.act === "tasks") row.tasks = Object.fromEntries(Object.entries(b.value ?? {}).slice(0, 12).map(([k, v]) => [String(k).slice(0, 10), String(v).slice(0, 30)]));
    if (b.act === "template") row.template = String(b.value ?? "").slice(0, 4000);
    if (b.act === "checkin") row.checkin_override = b.value == null ? null : String(b.value).slice(0, 4000);
    row.updated_at = new Date().toISOString();
    const { error } = await db.from("papa_host_pad").upsert(row);
    if (error) throw error;
    return json({ ok: true, updatedAt: row.updated_at, tag });
  }
  return json({ error: "未知操作" }, 400);
}

// 底下「目前誰在看」：最近 5 分鐘還開著的裝置＋最後一個動作；log=true 時再附最近 24 小時的修改紀錄
async function whoList(share: string, w: Who, log: boolean) {
  const { data: s } = await db.from("papa_host_share").select("space_id").eq("token", share).is("revoked_at", null).maybeSingle();
  if (!s) return json({ error: "這個網址已失效" }, 404);
  if (w.tkName !== "怕怕" || w.tkSpace !== s.space_id) return json({ error: "只有怕怕看得到" }, 403);
  return json(await watchData(s.space_id, w.dev, log, false, false));
}

// 「目前誰在看」：主持看板上開著的裝置（5 分鐘內）＋ PA Party 玩家（沿用玩家既有的活動紀錄，不多連線）
// players=true（總裁的待播頁）時另外回「最近看過」：主持看板裝置、還沒記到裝置的主持（看板開過的時間）、玩家，各 5 筆；more=true 各 30 筆
async function watchData(space: string, myDev: string, log: boolean, players: boolean, more: boolean) {
  const today = new Date(Date.now() + TZ).toISOString().slice(0, 10);
  const nowCut = Date.now() - 5 * 60e3, dayAgo = new Date(Date.now() - 24 * HOUR).toISOString(), lim = more ? 30 : 5;
  const { data: allDevs } = await db.from("papa_host_devices").select("device_id,label,papa,last_at,last_name,last_act,last_subject,last_act_at")
    .eq("space_id", space).gt("last_at", players ? dayAgo : new Date(nowCut).toISOString()).order("last_at", { ascending: false }).limit(players ? 60 : 30);
  const devs = (allDevs ?? []).filter((d) => Date.parse(d.last_at) > nowCut);
  const oldDevs = (allDevs ?? []).filter((d) => Date.parse(d.last_at) <= nowCut);
  const ids = (allDevs ?? []).map((d) => d.device_id);
  const { data: names } = ids.length ? await db.from("papa_host_device_names").select("device_id,name,first_day,days,verified").eq("space_id", space).in("device_id", ids) : { data: [] };
  const nm = new Map((names ?? []).map((n) => [n.device_id + "|" + n.name, n]));
  const mapDev = (d: any) => {
    const n = nm.get(d.device_id + "|" + (d.last_name ?? ""));
    const tag = !d.last_name ? "unknown" : d.papa && d.last_name !== "怕怕" ? "papa_as" : n?.verified ? "login" : n && n.first_day < today ? "usual" : "new";
    return { me: !!myDev && d.device_id === myDev, label: d.label, name: d.last_name ?? "", tag, papa: d.papa, at: d.last_at, act: d.last_act, subject: d.last_subject, actAt: d.last_act_at, days: n?.days ?? 0 };
  };
  const people = devs.map(mapDev);
  let recentHosts: unknown[] | undefined;
  if (players) {
    // 主持看板 12/15 22:42 才開始記裝置；之前（或還沒換新版的看板）只知道「某位主持幾點開過看板」
    const { data: sh } = await db.from("papa_host_shift").select("host,seen_at").eq("space_id", space).gt("seen_at", dayAgo).order("seen_at", { ascending: false }).limit(200);
    // 12/15 以前怕怕幫別人調麥序也會蓋到那位主持的時間：對到「別人改這位主持」的紀錄就不算
    const { data: byOthers } = await db.from("papa_host_edits").select("host,by_name,at").eq("space_id", space).gt("at", dayAgo).limit(300);
    const otherAt = (byOthers ?? []).filter((e) => e.by_name !== e.host).map((e) => [e.host, Date.parse(e.at)] as const);
    const lastByName = new Map<string, number>();
    for (const d of allDevs ?? []) if (d.last_name) lastByName.set(d.last_name, Math.max(lastByName.get(d.last_name) ?? 0, Date.parse(d.last_at)));
    const noDev = new Map<string, string>();
    for (const r of sh ?? []) {
      const t = Date.parse(r.seen_at);
      if (t > nowCut && lastByName.has(r.host)) continue;
      if ((lastByName.get(r.host) ?? 0) >= t - 3 * 60e3 || noDev.has(r.host)) continue;
      if (otherAt.some(([h, at]) => h === r.host && Math.abs(at - t) < 5e3)) continue;
      noDev.set(r.host, r.seen_at);
    }
    recentHosts = [...oldDevs.map(mapDev), ...[...noDev].map(([name, at]) => ({ name, at, noDev: true, label: "", tag: "" }))]
      .sort((a: any, b: any) => Date.parse(b.at) - Date.parse(a.at)).slice(0, lim);
  }
  let edits: unknown[] | undefined;
  if (log) {
    const { data } = await db.from("papa_host_edits").select("at,first_at,n,host,by_name,label,tag,act,subject")
      .eq("space_id", space).gt("at", new Date(Date.now() - 24 * HOUR).toISOString()).order("at", { ascending: false }).limit(60);
    edits = data ?? [];
  }
  let viewers: unknown[] | undefined, recentPlayers: unknown[] | undefined;
  if (players) {
    const { data } = await db.from("papa_player_activity").select("player_id,streamer_id,page,visible,last_seen")
      .eq("space_id", space).gt("last_seen", dayAgo).order("last_seen", { ascending: false }).limit(300);
    const seenP = new Map<string, any>();
    for (const r of data ?? []) {
      const k = r.player_id + "|" + r.streamer_id, on = r.visible && Date.parse(r.last_seen) > Date.now() - 3 * 60e3;
      const p = seenP.get(k);
      if (!p) seenP.set(k, { id: r.player_id, room: r.streamer_id, page: r.page, at: r.last_seen, online: on });
      else if (on) p.online = true;
    }
    const all = [...seenP.values()];
    viewers = all.filter((p) => p.online).slice(0, 80);
    recentPlayers = all.filter((p) => !p.online).slice(0, lim);
  }
  let streamers: unknown[] | undefined;
  if (players) {
    const { data } = await db.from("papa_streamer_activity").select("streamer_id,label,page,last_seen")
      .eq("space_id", space).gt("last_seen", dayAgo).order("last_seen", { ascending: false }).limit(100);
    const by = new Map<string, any>();
    for (const r of data ?? []) if (!by.has(r.streamer_id)) by.set(r.streamer_id, { room: r.streamer_id, page: r.page, label: r.label, at: r.last_seen, online: Date.parse(r.last_seen) > Date.now() - 3 * 60e3 });
    streamers = [...by.values()].slice(0, 40);
  }
  return { people, edits, players: viewers, recentHosts, recentPlayers, streamers, now: new Date().toISOString() };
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
    if (b.op === "preRemind") {
      const { data: sec } = await db.from("papa_notice_config").select("value").eq("id", "host_push_secret").maybeSingle();
      if (!sec?.value || req.headers.get("x-host-push") !== sec.value) return json({ error: "forbidden" }, 403);
      return json(await preRemind());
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
      return await publicBoard(b.share, b.v, b.host, b.by, b.at, await whoOf(req, b), b.fp);
    }
    if (b.op === "act") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      return await act(b.share, b, await whoOf(req, b));
    }
    if (b.op === "memo") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      return await memo(b.share, b, await whoOf(req, b));
    }
    if (b.op === "show") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      return await show(b.share, b);
    }
    if (b.op === "event") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      return await eventRows(b.share, b);
    }
    if (b.op === "day") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      return await dayBoard(b.share);
    }
    if (b.op === "who") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      return await whoList(b.share, await whoOf(req, b), !!b.log);
    }
    if (b.op === "overtime") {
      if (!validShare(b.share)) return json({ error: "網址不正確" }, 404);
      const { error } = await db.rpc("papa_host_share_overtime", { p_token: b.share, p_cancel: !!b.cancel });
      if (error) return json({ error: /TOO_LONG/.test(error.message) ? "一次最多加班到 8 小時後" : "加班沒有成功，請再試一次" }, 400);
      return await publicBoard(b.share, undefined, b.host);
    }

    // 1.3-ONCE.1 問得最多的三樣：登入和要的東西一次問完；沒有這個功能或被關掉就往下照原本的
    if (signed(b.token) && Date.now() >= onceRest) {
      if (b.op === "board") { const r = await bubble(b); if (r) return r; }
      if (b.op === "pre") {
        const h = hourMs(), m = await once("papa_host_me", { hash: await hash(b.token), hour: new Date(h).toISOString(), name: 1, pack: { hour: new Date(h).toISOString(), preFrom: h - 14 * HOUR, duty: 1 } });
        if (m) { const me = meOf(m.who); return me ? await singerPre(me, b, m.pack?.v === 1 ? m.pack : null, nameOfMe(me, m.name)) : json({ error: "請先登入主播後台" }, 401); }
      }
      if (b.op === "here") {
        const t = await hash(b.token), key = t.slice(0, 16);
        if ((hereAt.get(t) ?? 0) > Date.now() - 100e3) return json({ ok: true });
        const m = await once("papa_host_me", { hash: t, here: { key, label: deviceLabel(req.headers.get("user-agent") ?? "", "", false), page: typeof b.page === "string" && /^[a-z-]{1,20}$/.test(b.page) ? b.page : "" } });
        if (m) {
          if (!meOf(m.who)) return json({ error: "請先登入主播後台" }, 401);
          hereAt.set(t, Date.now()); if (hereAt.size > 5000) hereAt.clear();
          if (Math.random() < 0.02) await db.from("papa_streamer_activity").delete().lt("last_seen", new Date(Date.now() - 7 * 24 * HOUR).toISOString());
          return json({ ok: true });
        }
      }
    }

    const me = await who(b.token);
    if (!me) return json({ error: "請先登入主播後台" }, 401);

    if (b.op === "pre" || b.op === "preAct") return await singerPre(me, b);

    // 主播報到（12.31）：每台每 100 秒最多寫一次；只記大概裝置種類，不記 IP
    if (b.op === "here") {
      const key = (await hash(String(b.token))).slice(0, 16), k = me.spaceId + "|" + me.streamerId + "|" + key;
      if ((hereAt.get(k) ?? 0) > Date.now() - 100e3) return json({ ok: true });
      hereAt.set(k, Date.now()); if (hereAt.size > 5000) hereAt.clear();
      const page = typeof b.page === "string" && /^[a-z-]{1,20}$/.test(b.page) ? b.page : "";
      const { error } = await db.from("papa_streamer_activity").upsert({ space_id: me.spaceId, streamer_id: me.streamerId, device_key: key, label: deviceLabel(req.headers.get("user-agent") ?? "", "", false), page, last_seen: new Date().toISOString() });
      if (error) console.error("here", error.message);
      if (Math.random() < 0.02) await db.from("papa_streamer_activity").delete().lt("last_seen", new Date(Date.now() - 7 * 24 * HOUR).toISOString());
      return json({ ok: true });
    }

    // PA Party 待播最下面的「目前誰在看」：只有總裁帳號
    if (b.op === "watchers") {
      if (me.role !== "super_admin") return json({ error: "只有 PA Party總裁看得到" }, 403);
      return json(await watchData(me.spaceId, "", !!b.log, true, !!b.more));
    }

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
      // 從 PA Party 打開的看板帶登入證明（沒在主持也帶，分得出是本人）
      const tk = await makeTk(name || await appName(me), me.spaceId);
      const [{ data: board0, error }, pre, manual, mine, { data: sh }] = await Promise.all([
        db.rpc("papa_host_board", { p_space: me.spaceId }), safePre(me.spaceId, hourMs() - 14 * HOUR), manualLayer(me.spaceId),
        name ? hostLayer(me.spaceId, name) : Promise.resolve(null),
        db.from("papa_host_share").select("token").eq("space_id", me.spaceId).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (error) throw error;
      return json(bubbleOut(me, board0, pre, manual, mine, sh?.token, name, tk, state));
    }
    // PA Party 主持氣泡裡的手動操作：跟主持看板同一套
    if (b.op === "hostAct") {
      const name = await appHost(me);
      return await bumpAfter(me.spaceId, await actCore(me.spaceId, { ...b, host: name, by: name }, { dev: "", label: "PA Party App", tkName: "", tkSpace: "" }, true));
    }
    return json({ error: "未知操作" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "主持看板暫時無法讀取" }, 500);
  }
});
