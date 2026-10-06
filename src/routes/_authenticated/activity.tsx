import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, Share2, ClipboardCheck, CloudUpload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { PageLoading, PageError } from "@/components/PageState";

export const Route = createFileRoute("/_authenticated/activity")({
  head: () => ({ meta: [{ title: "Background Activity – SecureSense" }, { name: "description", content: "Log of items SecureSense checked from sharing, clipboard and offline queue." }] }),
  component: ActivityPage,
});

const ICON = { share: Share2, clipboard: ClipboardCheck, queued_scan: CloudUpload } as Record<string, typeof Activity>;
const LABEL: Record<string, string> = { share: "Shared to SecureSense", clipboard: "Clipboard check", queued_scan: "Queued offline check" };

function ActivityPage() {
  const { data: events = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["background-events"],
    queryFn: async () => { const { data, error } = await supabase.from("background_events").select("*").order("created_at", { ascending: false }).limit(100); if (error) throw error; return data ?? []; },
  });
  return (
    <AppShell title="Activity" back>
      {isLoading ? <PageLoading /> : isError ? <PageError retry={() => { void refetch(); }} /> : events.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          <Activity className="mx-auto h-10 w-10" />
          <p className="mt-3">No background activity yet.</p>
          <p className="mt-1 text-sm">Share a link or message to SecureSense, or run a clipboard check from Live Protection.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {events.map((e) => {
            const I = ICON[e.event_type] ?? Activity;
            const body = (
              <div className="flex items-start gap-3 rounded-2xl border border-border bg-card shadow-sm p-3">
                <I className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{LABEL[e.event_type] ?? e.event_type}</p>
                  <p className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()} · {e.result}{e.deep_analysis ? " · AI analysis" : ""}</p>
                  {e.action && <p className="text-xs text-muted-foreground">{e.action}</p>}
                </div>
                {e.risk_level && <RiskBadge level={e.risk_level} />}
              </div>
            );
            return <li key={e.id}>{e.scan_id ? <Link to="/analysis/$id" params={{ id: e.scan_id }}>{body}</Link> : body}</li>;
          })}
        </ul>
      )}
    </AppShell>
  );
}
