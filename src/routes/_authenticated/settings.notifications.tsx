import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/settings/notifications")({
  head: () => ({ meta: [{ title: "Notification Settings – SecureSense" }, { name: "description", content: "Choose which security alerts SecureSense sends you." }] }),
  component: NotificationsPage,
});

type Prefs = Record<string, boolean>;
const DEFAULTS: Prefs = { critical: true, high: true, medium: true, low: false, report_updates: true, push: false };
const ITEMS = [
  { key: "critical", label: "Critical risk alerts", desc: "Scams that can cause immediate loss." },
  { key: "high", label: "High risk alerts", desc: "Very likely phishing or fraud." },
  { key: "medium", label: "Medium risk alerts", desc: "Suspicious content worth checking." },
  { key: "low", label: "Low risk notices", desc: "Minor warning signs." },
  { key: "report_updates", label: "Report status updates", desc: "When a report you submitted changes status." },
];

function NotificationsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["notification-prefs"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { data: p } = await supabase.from("profiles").select("id,notification_prefs").eq("id", u.user!.id).maybeSingle();
      return { id: u.user!.id, prefs: { ...DEFAULTS, ...((p?.notification_prefs ?? {}) as Prefs) } };
    },
  });
  const [perm, setPerm] = useState<string>("unsupported");
  useEffect(() => { if (typeof Notification !== "undefined") setPerm(Notification.permission); }, []);

  async function save(next: Prefs) {
    if (!data) return;
    qc.setQueryData(["notification-prefs"], { ...data, prefs: next });
    const { error } = await supabase.from("profiles").update({ notification_prefs: next }).eq("id", data.id);
    if (error) { toast.error(error.message); qc.invalidateQueries({ queryKey: ["notification-prefs"] }); }
  }
  async function enableBrowser() {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted" && data) save({ ...data.prefs, push: true });
    else toast.error("Notifications were not allowed. You can change this in your browser settings.");
  }

  const prefs = data?.prefs ?? DEFAULTS;
  return (
    <AppShell title="Notifications" back>
      <section className="rounded-2xl border border-border bg-card shadow-sm p-4">
        <p className="font-semibold">Device notifications</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {perm === "granted" ? "Allowed on this device." : perm === "denied" ? "Blocked in your browser settings — Protection Limited." : perm === "unsupported" ? "This browser doesn't support notifications — Protection Limited." : "Not enabled yet."}
        </p>
        {perm === "default" && <Button className="mt-3 h-11 w-full" onClick={enableBrowser}>Allow notifications</Button>}
        {perm === "granted" && (
          <label className="mt-3 flex min-h-11 items-center justify-between gap-3"><span className="text-sm">Show alerts on this device</span>
            <Switch checked={!!prefs["push"]} onCheckedChange={(v) => save({ ...prefs, push: v })} aria-label="Show alerts on this device" /></label>
        )}
      </section>
      <h2 className="mb-2 mt-5 font-semibold">Alert preferences</h2>
      <ul className="space-y-2">
        {ITEMS.map((i) => (
          <li key={i.key} className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card shadow-sm px-4 py-3">
            <div className="flex-1"><p className="font-medium">{i.label}</p><p className="text-sm text-muted-foreground">{i.desc}</p></div>
            <Switch checked={!!prefs[i.key]} onCheckedChange={(v) => save({ ...prefs, [i.key]: v })} aria-label={i.label} />
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted-foreground">Alerts always remain in your Alerts tab, even when notifications are off.</p>
    </AppShell>
  );
}
