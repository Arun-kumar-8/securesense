import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { ShieldCheck, ShieldAlert, ChevronRight, BookOpen, Flag } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { useProfile } from "@/hooks/use-profile";
import { SERVICES, statusOf, overallStatus } from "@/lib/protection";
import { SCAN_TYPES, type ScanType } from "@/lib/risk";
import { cn } from "@/lib/utils";
import { PageLoading, PageError } from "@/components/PageState";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard – SecureSense" }, { name: "description", content: "Your protection status and recent activity." }] }),
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const { data: profile } = useProfile();
  useEffect(() => {
    if (profile && !profile.onboarded) navigate({ to: "/setup", replace: true });
  }, [profile, navigate]);

  const { data: scans = [], isPending, isError, refetch } = useQuery({
    queryKey: ["scans"],
    queryFn: async () => { const { data, error } = await supabase.from("scans").select("id,scan_type,input,risk_score,risk_level,threat_category,created_at").order("created_at", { ascending: false }).limit(200); if (error) throw error; return data ?? []; },
  });

  const prefs = profile?.protection ?? {};
  const overall = overallStatus(prefs);
  const today = new Date().toDateString();
  const todays = scans.filter((s) => new Date(s.created_at).toDateString() === today);
  const stats = [
    { label: "Threats today", value: todays.filter((s) => s.risk_score >= 40).length },
    { label: "Links checked", value: scans.filter((s) => s.scan_type === "link").length },
    { label: "Messages analyzed", value: scans.filter((s) => ["message", "email", "screenshot"].includes(s.scan_type)).length },
    { label: "Suspicious total", value: scans.filter((s) => s.risk_score >= 40).length },
  ];
  const activeCount = SERVICES.filter((s) => statusOf(s.key, prefs) === "Active").length;

  return (
    <AppShell>
      <section className={cn("rounded-2xl border p-5", overall === "Active" ? "border-safe/40 bg-gradient-to-br from-safe/10 to-card shadow-sm" : overall === "Limited" ? "border-medium/40 bg-gradient-to-br from-medium/10 to-card shadow-sm" : "border-high/40 bg-gradient-to-br from-high/10 to-card shadow-sm")}>
        <div className="flex items-center gap-3">
          {overall === "Disabled" ? <ShieldAlert className="h-10 w-10 text-high" /> : <ShieldCheck className={cn("h-10 w-10", overall === "Active" ? "text-safe" : "text-medium")} />}
          <div>
            <p className="text-sm text-muted-foreground">Protection status</p>
            <p className="text-xl font-bold">{overall === "Limited" ? "Protection Limited" : overall}</p>
            <p className="text-sm text-muted-foreground">{activeCount} of 6 services fully active</p>
          </div>
        </div>
        <Link to="/setup" className="mt-4 flex min-h-11 items-center justify-between rounded-xl bg-card shadow-sm px-3 text-sm font-medium">
          Manage protection <ChevronRight className="h-4 w-4" />
        </Link>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-card shadow-sm p-4">
            <p className="font-mono text-2xl font-bold">{isPending || isError ? "–" : s.value}</p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </section>

      <h2 className="mb-3 mt-6 font-semibold">Quick scan</h2>
      <section className="grid grid-cols-3 gap-3">
        {(Object.keys(SCAN_TYPES) as ScanType[]).map((k) => {
          const t = SCAN_TYPES[k];
          return (
            <Link key={k} to="/scan/$type" params={{ type: k }} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-card shadow-sm p-3 text-center text-xs font-medium hover:bg-accent">
              <t.icon className="h-6 w-6 text-primary" />
              {t.label}
            </Link>
          );
        })}
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3">
        <Link to="/knowledge" className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card shadow-sm px-4 text-sm font-medium"><BookOpen className="h-5 w-5 text-primary" />Scam guide</Link>
        <Link to="/report" className="flex min-h-14 items-center gap-2 rounded-2xl border border-border bg-card shadow-sm px-4 text-sm font-medium"><Flag className="h-5 w-5 text-primary" />Report scam</Link>
      </section>

      <div className="mb-3 mt-6 flex items-center justify-between">
        <h2 className="font-semibold">Recent activity</h2>
        <Link to="/history" className="inline-flex min-h-11 items-center text-sm text-primary">See all</Link>
      </div>
      {isPending ? <PageLoading /> : isError ? <PageError retry={() => { void refetch(); }} /> : scans.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card shadow-sm p-4 text-sm text-muted-foreground">No scans yet. Try checking a suspicious link or message above.</p>
      ) : (
        <ul className="space-y-2">
          {scans.slice(0, 5).map((s) => (
            <li key={s.id}>
              <Link to="/analysis/$id" params={{ id: s.id }} className="flex items-center gap-3 rounded-2xl border border-border bg-card shadow-sm p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.threat_category}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">{s.input}</p>
                </div>
                <RiskBadge level={s.risk_level} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
