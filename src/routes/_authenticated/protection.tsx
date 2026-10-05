import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ClipboardCheck, ChevronRight, BellRing, CloudUpload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { RiskBadge } from "@/components/RiskBadge";
import { useProfile } from "@/hooks/use-profile";
import { SERVICES, statusOf, statusLabel, statusClass, overallStatus } from "@/lib/protection";
import { cn } from "@/lib/utils";
import { submitEvent, sendTestPush } from "@/lib/background.functions";
import { getPushState, enablePush, disablePush, queueSize, enqueueEvent, supportsBackgroundSync, type PushState } from "@/lib/pwa-client";

export const Route = createFileRoute("/_authenticated/protection")({
  head: () => ({ meta: [{ title: "Live Protection – SecureSense" }, { name: "description", content: "Real-time status of SecureSense protection services on this device." }] }),
  component: LiveProtection,
});

const PUSH_TEXT: Record<PushState, string> = {
  subscribed: "Active — this device receives security alerts.",
  "not-subscribed": "Not enabled on this device.",
  denied: "Blocked in browser settings — Protection Limited.",
  unsupported: "This browser doesn't support push — Unavailable.",
  preview: "Push works in the published or installed app, not the editor preview.",
  "not-configured": "Push isn't configured on the server yet.",
};

function LiveProtection() {
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const [push, setPush] = useState<PushState>("unsupported");
  const [queued, setQueued] = useState(0);
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getPushState().then(setPush);
    const upd = () => { setQueued(queueSize()); setOnline(navigator.onLine); };
    upd();
    window.addEventListener("ss-queue", upd); window.addEventListener("online", upd); window.addEventListener("offline", upd);
    return () => { window.removeEventListener("ss-queue", upd); window.removeEventListener("online", upd); window.removeEventListener("offline", upd); };
  }, []);
  const { data: events = [] } = useQuery({
    queryKey: ["background-events", "latest"],
    queryFn: async () => (await supabase.from("background_events").select("*").order("created_at", { ascending: false }).limit(5)).data ?? [],
  });
  const prefs = p?.protection ?? {};
  const overall = overallStatus(prefs);

  async function togglePush() {
    setBusy(true);
    try {
      if (push === "subscribed") { await disablePush(); setPush("not-subscribed"); }
      else {
        const s = await enablePush(); setPush(s);
        if (s === "subscribed") { await supabase.from("profiles").update({ notification_prefs: { critical: true, high: true, medium: true, low: false, report_updates: true, push: true } }).eq("id", p!.id); toast.success("Alerts enabled on this device"); }
      }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not change push setting"); }
    finally { setBusy(false); }
  }
  async function testPush() {
    try { const r = await sendTestPush(); toast.success(`Test sent to ${r.sent} of ${r.total} device(s)`); } catch (e) { toast.error(e instanceof Error ? e.message : "Test failed"); }
  }
  async function clipboardCheck() {
    if (!navigator.clipboard?.readText) { toast.error("Clipboard reading isn't supported in this browser."); return; }
    let text = "";
    try { text = (await navigator.clipboard.readText()).trim(); } catch { toast.error("Clipboard access was not allowed."); return; }
    if (!text) { toast.error("Your clipboard is empty."); return; }
    text = text.slice(0, 5000);
    if (!navigator.onLine) { await enqueueEvent({ eventType: "queued_scan", source: "Clipboard (offline)", content: text }); toast.success("Offline — queued for checking when you reconnect."); return; }
    setBusy(true);
    try {
      const r = await submitEvent({ data: { eventType: "clipboard", source: "Clipboard", content: text } });
      toast.success(r.result === "duplicate" ? "Already checked recently" : r.result === "clean" ? "Quick check: no warning signs" : `Analysis complete: ${r.riskLevel}`);
      qc.invalidateQueries({ queryKey: ["background-events"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Check failed"); }
    finally { setBusy(false); }
  }

  const card = "rounded-2xl border border-border bg-card shadow-sm p-4";
  return (
    <AppShell title="Live Protection" back>
      <section className={card}>
        <p className="text-sm text-muted-foreground">Overall</p>
        <p className="text-xl font-bold">{statusLabel(overall)}</p>
        <p className="mt-1 text-xs text-muted-foreground">{online ? "Online" : "Offline"} · {queued} item{queued === 1 ? "" : "s"} queued · Background sync {supportsBackgroundSync() ? "supported" : "not supported (checks run when the app reopens)"}</p>
      </section>

      <section className={`${card} mt-3`}>
        <p className="flex items-center gap-2 font-semibold"><BellRing className="h-5 w-5 text-primary" />Push alerts</p>
        <p className="mt-1 text-sm text-muted-foreground">{PUSH_TEXT[push]}</p>
        {(push === "subscribed" || push === "not-subscribed") && <Button className="mt-3 h-11 w-full" variant={push === "subscribed" ? "outline" : "default"} disabled={busy} onClick={togglePush}>{push === "subscribed" ? "Turn off on this device" : "Enable push alerts"}</Button>}
        {push === "subscribed" && <Button variant="secondary" className="mt-2 h-11 w-full" onClick={testPush}>Send test alert</Button>}
      </section>

      <section className={`${card} mt-3`}>
        <p className="flex items-center gap-2 font-semibold"><ClipboardCheck className="h-5 w-5 text-primary" />Quick checks</p>
        <p className="mt-1 text-sm text-muted-foreground">Copied a suspicious link or message? Check it in one tap. On Android you can also use Share → SecureSense from any app (after installing SecureSense).</p>
        <Button className="mt-3 h-11 w-full" disabled={busy} onClick={clipboardCheck}>Check my clipboard</Button>
      </section>

      <h2 className="mb-2 mt-5 font-semibold">Services</h2>
      <ul className="space-y-2">
        {SERVICES.map((s) => {
          const st = statusOf(s.key, prefs);
          return (
            <li key={s.key} className={card}>
              <div className="flex items-center gap-3">
                <s.icon className="h-5 w-5 text-primary" />
                <p className="flex-1 font-medium">{s.name}</p>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", statusClass(st))}>{statusLabel(st)}</span>
              </div>
              {s.limitation && <p className="mt-2 text-xs text-muted-foreground">{s.limitation}</p>}
              {s.manual && <Link to="/scan/$type" params={{ type: s.manual.type }} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary">{s.manual.label}<ChevronRight className="h-4 w-4" /></Link>}
            </li>
          );
        })}
      </ul>

      <div className="mb-2 mt-5 flex items-center justify-between"><h2 className="font-semibold">Latest activity</h2><Link to="/activity" className="min-h-11 text-sm text-primary">View all</Link></div>
      {events.length === 0 ? <p className="text-sm text-muted-foreground">No background events yet.</p> : (
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={e.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card shadow-sm p-3 text-sm">
              <CloudUpload className="h-4 w-4 text-primary" />
              <span className="flex-1">{e.event_type} · {e.result}<br /><span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()}</span></span>
              {e.risk_level && <RiskBadge level={e.risk_level} />}
            </li>
          ))}
        </ul>
      )}
      <Link to="/setup" className="mt-4 block text-center text-sm text-primary">Manage protection settings</Link>
    </AppShell>
  );
}
