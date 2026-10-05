import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { localCheck, extractUrls } from "./detect";

type Ctx = { supabase: SupabaseClient<Database>; userId: string };
export type BgEvent = { eventType: "share" | "clipboard" | "queued_scan"; source: string; content: string };

async function sha256(s: string) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// Event → local pre-filter → dedupe → (threat intel + AI via pipeline, only if needed) → risk → alert → Web Push → activity log
export async function processEvent(ctx: Ctx, ev: BgEvent) {
  const content = ev.content.trim().slice(0, 5000);
  if (!content) throw new Error("Nothing to check.");
  const urls = extractUrls(content);
  const scanType = urls.length && content.replace(urls[0]!, "").trim().length < 10 ? "link" : "message";
  const hash = await sha256(`${scanType}:${content.toLowerCase().replace(/\s+/g, " ")}`);
  const log = (row: Partial<Database["public"]["Tables"]["background_events"]["Insert"]>) =>
    ctx.supabase.from("background_events").insert({ user_id: ctx.userId, event_type: ev.eventType, source: ev.source.slice(0, 100), content_hash: hash, ...row }).select("id").single();

  // Deduplicate within 24h
  const since = new Date(Date.now() - 864e5).toISOString();
  const { data: prior } = await ctx.supabase.from("background_events").select("scan_id,risk_level").eq("content_hash", hash).gte("created_at", since).not("result", "eq", "duplicate").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (prior) {
    await log({ result: "duplicate", action: "Skipped — already checked recently", risk_level: prior.risk_level, scan_id: prior.scan_id });
    return { result: "duplicate" as const, scanId: prior.scan_id, riskLevel: prior.risk_level };
  }

  // Level 1 local pre-filter: clean content with no links skips network + AI entirely
  const local = localCheck(scanType, content);
  if (local.score < 15 && urls.length === 0) {
    await log({ result: "clean", action: "Local check only", risk_level: "SAFE", deep_analysis: false });
    return { result: "clean" as const, scanId: null, riskLevel: "SAFE" };
  }

  const { performScan } = await import("./scan.server");
  const { id } = await performScan(ctx, { type: scanType, content });
  const { data: scan } = await ctx.supabase.from("scans").select("risk_score,risk_level,result").eq("id", id).single();
  const aiUsed = !!(scan?.result as { pipeline?: { ai_used?: boolean } } | null)?.pipeline?.ai_used;
  const level = scan?.risk_level ?? "LOW";
  let action = "Analyzed";
  if ((scan?.risk_score ?? 0) >= 40) {
    action = "Alert created";
    const pushed = await pushToUser(ctx, level);
    if (pushed > 0) action += ` · push sent to ${pushed} device${pushed > 1 ? "s" : ""}`;
  }
  await log({ result: "analyzed", action, risk_level: level, deep_analysis: aiUsed, scan_id: id });
  return { result: "analyzed" as const, scanId: id, riskLevel: level };
}

async function pushToUser(ctx: Ctx, level: string) {
  const { data: p } = await ctx.supabase.from("profiles").select("notification_prefs").eq("id", ctx.userId).maybeSingle();
  const prefs = (p?.notification_prefs ?? {}) as Record<string, boolean>;
  if (!prefs["push"] || prefs[level.toLowerCase()] === false) return 0;
  const { data: subs } = await ctx.supabase.from("push_subscriptions").select("id,endpoint");
  const { sendPush } = await import("./push.server");
  let n = 0;
  for (const s of subs ?? []) {
    const r = await sendPush(s.endpoint);
    if (r.ok) n++;
    else if (r.gone) await ctx.supabase.from("push_subscriptions").delete().eq("id", s.id);
  }
  return n;
}
