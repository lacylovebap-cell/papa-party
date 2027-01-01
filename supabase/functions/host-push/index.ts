// 主持看板推播：資料庫「有人點歌」觸發 → 推給班表上這小時的主持（要密鑰）
// 12.28-ALERT.1 op=remind：排程每小時 00／05／55 分叫一次，推系統提醒
import { createClient } from "jsr:@supabase/supabase-js@2";
import { pushNew, remindNow, testPush } from "./push.ts";
import { snowCall } from "./snow.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  try {
    const b = await req.json().catch(() => ({}));
    // 1.2-SHARE.110 看板推播程式的收據（不用密鑰）：只寫一行紀錄，欄位都先切短、只收固定幾種，不碰資料庫
    if (b.op === "seen") {
      const t = (v: unknown, n: number) => String(v ?? "").replace(/[^\w:#.\-]/g, "").slice(0, n);
      const r = { at: new Date().toISOString(), ver: t(b.ver, 20), id: t(b.id, 60), kind: t(b.kind, 10), shown: b.shown === true, n: Math.min(99, Number(b.n) || 0), silent: b.silent === true, played: b.played === true, first: b.first === true, err: t(b.err, 40), perm: t(b.perm, 10), os: t(b.os, 8), sub: t(b.sub, 12) };
      console.log("host-seen " + JSON.stringify(r));
      // 1.2-SHARE.111 紀錄留太短、也不好查：最近 60 張收據另外記在設定表的一格（不加新表），查的時候一次小小的讀
      const { data: cur } = await db.from("papa_notice_config").select("value").eq("id", "host_seen_log").maybeSingle();
      const list = Array.isArray(cur?.value) ? cur.value : [];
      await db.from("papa_notice_config").upsert({ id: "host_seen_log", value: [r, ...list].slice(0, 60) });
      return json({ ok: true });
    }
    const { data: sec } = await db.from("papa_notice_config").select("value").eq("id", "host_push_secret").maybeSingle();
    if (!sec?.value || req.headers.get("x-host-push") !== sec.value) return json({ error: "forbidden" }, 403);
    if (b.op === "test") return json(await testPush(db, String(b.kind || ""), String(b.title || ""), String(b.body || ""), String(b.target || "both")));
    if (b.op === "snow") return json(await snowCall(db, b.send !== true));
    if (b.op === "remind") return json(await remindNow(db, String(b.at || "")));
    return json(await pushNew(db, Number(b.id)));
  } catch (e) {
    console.error(e);
    return json({ error: "push failed" }, 500);
  }
});
