import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/settings/privacy")({
  head: () => ({ meta: [{ title: "Privacy Center – SecureSense" }, { name: "description", content: "How SecureSense uses, stores and protects your data." }] }),
  component: PrivacyPage,
});

const SECTIONS = [
  { t: "Data usage", b: "We only analyze content you choose to scan or report — links, messages, screenshots, app files, emails and call details. We never read your other apps, SMS inbox or calls in the background." },
  { t: "Permissions", b: "Each protection service explains why it needs a permission. Notifications are used only to warn you. If your browser or device doesn't allow a capability, the service shows “Protection Limited” instead of asking for more access." },
  { t: "AI analysis", b: "Quick checks run first. Only suspicious or uncertain content is sent to our AI agents on our secure servers to explain the risk. Your content isn't used to train public AI models." },
  { t: "Third-party threat intelligence", b: "For links and domains, we may check reputation services such as Google Safe Browsing, VirusTotal, URLScan.io and AbuseIPDB. Only the link, domain or IP is sent — never your message text, name or account details." },
  { t: "Storage", b: "Scans, alerts and reports are stored in your private account and protected so only you can access them. Evidence files are kept in private storage and opened only through short-lived secure links. App files you scan are analyzed and not kept." },
];

function PrivacyPage() {
  const qc = useQueryClient();
  async function wipe(kind: "scans" | "reports") {
    if (!confirm(kind === "scans" ? "Delete all your scans and alerts?" : "Delete all evidence files you uploaded?")) return;
    const { data: u } = await supabase.auth.getUser();
    const uid = u.user!.id;
    if (kind === "scans") {
      await supabase.from("alerts").delete().eq("user_id", uid);
      await supabase.from("scans").delete().eq("user_id", uid);
    } else {
      const { data: ev } = await supabase.from("report_evidence").select("id,storage_path").eq("user_id", uid);
      const paths = (ev ?? []).map((e) => e.storage_path).filter(Boolean) as string[];
      if (paths.length) await supabase.storage.from("report-evidence").remove(paths);
      await supabase.from("report_evidence").delete().eq("user_id", uid);
    }
    qc.invalidateQueries();
    toast.success("Deleted");
  }
  const card = "rounded-2xl border border-border bg-card shadow-sm p-4";
  return (
    <AppShell title="Privacy Center" back>
      <div className="space-y-3">
        {SECTIONS.map((s) => <section key={s.t} className={card}><h2 className="font-semibold">{s.t}</h2><p className="mt-1 text-sm text-muted-foreground">{s.b}</p></section>)}
        <section className={card}>
          <h2 className="font-semibold">Your controls</h2>
          <p className="mt-1 text-sm text-muted-foreground">Turn services on or off, choose alerts, or delete your data at any time.</p>
          <div className="mt-3 grid gap-2">
            <Link to="/setup" className="flex min-h-11 items-center justify-center rounded-md border border-border text-sm">Manage protection services</Link>
            <Link to="/settings/notifications" className="flex min-h-11 items-center justify-center rounded-md border border-border text-sm">Notification preferences</Link>
            <Button variant="outline" className="h-11" onClick={() => wipe("scans")}><Trash2 className="h-4 w-4" />Delete scan history & alerts</Button>
            <Button variant="outline" className="h-11" onClick={() => wipe("reports")}><Trash2 className="h-4 w-4" />Delete uploaded evidence files</Button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
