// 主持看板推播：資料庫「有人點歌」觸發 → 推給班表上這小時的主持（要密鑰）
import { createClient } from "jsr:@supabase/supabase-js@2";
import { pushNew } from "./push.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  try {
    const b = await req.json().catch(() => ({}));
    const { data: sec } = await db.from("papa_notice_config").select("value").eq("id", "host_push_secret").maybeSingle();
    if (!sec?.value || req.headers.get("x-host-push") !== sec.value) return json({ error: "forbidden" }, 403);
    return json(await pushNew(db, Number(b.id)));
  } catch (e) {
    console.error(e);
    return json({ error: "push failed" }, 500);
  }
});
