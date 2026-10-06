import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { SCAN_TYPES, type ScanType } from "@/lib/risk";
import { PageLoading, PageError } from "@/components/PageState";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/alerts")({
  head: () => ({ meta: [{ title: "Security Alerts – SecureSense" }, { name: "description", content: "Threats SecureSense has flagged for you." }] }),
  component: Alerts,
});

function Alerts() {
  const qc = useQueryClient();
  const { data: alerts = [], isPending, isError, refetch } = useQuery({
    queryKey: ["alerts"],
    queryFn: async () => { const { data, error } = await supabase.from("alerts").select("*").order("created_at", { ascending: false }); if (error) throw error; return data ?? []; },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["alerts"] }); qc.invalidateQueries({ queryKey: ["alerts-unread"] }); };
  const markRead = async (id: string) => { await supabase.from("alerts").update({ is_read: true }).eq("id", id); refresh(); };
  const dismiss = async (id: string) => { await supabase.from("alerts").delete().eq("id", id); refresh(); };
  const markAll = async () => { await supabase.from("alerts").update({ is_read: true }).eq("is_read", false); refresh(); };

  return (
    <AppShell title="Security Alerts" action={alerts.some((a) => !a.is_read) ? <Button variant="ghost" onClick={markAll} className="min-h-11 text-sm text-primary">Mark all read</Button> : undefined}>
      {isPending ? <PageLoading /> : isError ? <PageError retry={() => { void refetch(); }} /> : alerts.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center text-muted-foreground"><BellOff className="h-10 w-10" /><p className="mt-3">No alerts. You're all clear.</p></div>
      ) : (
        <ul className="space-y-3">
          {alerts.map((a) => (
            <li key={a.id} className={`rounded-2xl border bg-card p-4 ${a.is_read ? "border-transparent opacity-75" : "border-primary/40"}`}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">{!a.is_read && <span className="h-2 w-2 rounded-full bg-primary" aria-label="Unread" />}<RiskBadge level={a.risk_level} /></div>
                  <p className="mt-2 font-semibold">{a.title}</p>
                  <p className="text-xs text-muted-foreground">{SCAN_TYPES[a.source as ScanType]?.label ?? a.source} · {new Date(a.created_at).toLocaleString()}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{a.summary}</p>
                </div>
                <Button variant="ghost" size="icon" aria-label="Dismiss alert" onClick={() => dismiss(a.id)} className="h-11 w-11 shrink-0 rounded-full"><X className="h-4 w-4" /></Button>
              </div>
              {a.scan_id && (
                <Link to="/analysis/$id" params={{ id: a.scan_id }} onClick={() => markRead(a.id)} className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-primary">View analysis →</Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
