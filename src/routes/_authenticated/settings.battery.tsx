import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CheckCircle2, MinusCircle, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { useProfile } from "@/hooks/use-profile";
import { overallStatus } from "@/lib/protection";

export const Route = createFileRoute("/_authenticated/settings/battery")({
  head: () => ({ meta: [{ title: "Battery & Performance – SecureSense" }, { name: "description", content: "Background protection status, device capabilities and today's checks." }] }),
  component: BatteryPage,
});

function BatteryPage() {
  const { data: p } = useProfile();
  const [caps, setCaps] = useState<{ label: string; ok: boolean }[]>([]);
  const [battery, setBattery] = useState<string | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean }> };
    setCaps([
      { label: "Service worker (offline & background)", ok: "serviceWorker" in navigator },
      { label: "Notifications", ok: typeof Notification !== "undefined" },
      { label: "Web Push", ok: "PushManager" in window },
      { label: "Background sync", ok: typeof window !== "undefined" && "SyncManager" in window },
      { label: "Share links/text into the app", ok: "share" in navigator },
      { label: "System-wide SMS / call monitoring", ok: false },
      { label: "Screen monitoring", ok: false },
    ]);
    nav.getBattery?.().then((b) => setBattery(`${Math.round(b.level * 100)}%${b.charging ? " · charging" : ""}`)).catch(() => {});
  }, []);

  const { data } = useQuery({
    queryKey: ["battery-stats"],
    queryFn: async () => {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const since = start.toISOString();
      const [ev, deep, scans, last] = await Promise.all([
        supabase.from("background_events").select("id", { count: "exact", head: true }).gte("created_at", since),
        supabase.from("background_events").select("id", { count: "exact", head: true }).gte("created_at", since).eq("deep_analysis", true),
        supabase.from("scans").select("result").gte("created_at", since),
        supabase.from("background_events").select("event_type,result,risk_level,created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      const scanRows = scans.data ?? [];
      const aiScans = scanRows.filter((s) => (s.result as { pipeline?: { ai_used?: boolean } })?.pipeline?.ai_used).length;
      return { checks: (ev.count ?? 0) + scanRows.length, deep: (deep.count ?? 0) + aiScans, last: last.data };
    },
  });

  const status = p ? overallStatus(p.protection) : "Disabled";
  const card = "rounded-2xl border border-border bg-card shadow-sm p-4";
  return (
    <AppShell title="Battery & Performance" back>
      <section className={card}>
        <p className="text-sm text-muted-foreground">Background protection</p>
        <p className={`text-xl font-bold ${status === "Active" ? "text-safe" : status === "Limited" ? "text-medium" : "text-muted-foreground"}`}>{status === "Limited" ? "Protection Limited" : status}</p>
        {battery && <p className="mt-1 text-sm text-muted-foreground">Device battery: <span className="font-mono">{battery}</span></p>}
      </section>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className={card}><p className="text-sm text-muted-foreground">Today's checks</p><p className="font-mono text-2xl font-bold">{data?.checks ?? "–"}</p></div>
        <div className={card}><p className="text-sm text-muted-foreground">Deep AI analyses</p><p className="font-mono text-2xl font-bold">{data?.deep ?? "–"}</p></div>
      </div>
      <section className={`${card} mt-3`}>
        <h2 className="font-semibold">Last background activity</h2>
        {data?.last ? <p className="mt-1 text-sm">{data.last.event_type} · {data.last.result}{data.last.risk_level ? ` · ${data.last.risk_level}` : ""}<br /><span className="text-muted-foreground">{new Date(data.last.created_at).toLocaleString()}</span></p>
          : <p className="mt-1 text-sm text-muted-foreground">No background activity recorded yet.</p>}
      </section>
      <section className={`${card} mt-3`}>
        <h2 className="mb-2 font-semibold">Supported on this device</h2>
        <ul className="space-y-2">
          {caps.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-sm">
              {c.ok ? <CheckCircle2 className="h-4 w-4 text-safe" /> : <MinusCircle className="h-4 w-4 text-muted-foreground" />}
              <span className="flex-1">{c.label}</span><span className="text-xs text-muted-foreground">{c.ok ? "Available" : "Limited"}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className={`${card} mt-3`}>
        <h2 className="flex items-center gap-2 font-semibold"><Zap className="h-4 w-4 text-primary" />How we save battery</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Event-driven: we only check when something is shared or scanned — no constant polling.</li>
          <li>Quick on-device checks run first; AI runs only for suspicious or uncertain content.</li>
          <li>Repeated content is detected and skipped.</li>
          <li>Threat-intelligence results are cached for 12 hours to avoid repeat network calls.</li>
        </ul>
      </section>
    </AppShell>
  );
}
