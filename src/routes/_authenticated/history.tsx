import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { SCAN_TYPES, type ScanType } from "@/lib/risk";
import { PageLoading, PageError } from "@/components/PageState";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({ meta: [{ title: "Scan History – SecureSense" }, { name: "description", content: "All your previous scans and analyses." }] }),
  component: HistoryPage,
});

const LEVELS = ["ALL", "SAFE", "LOW", "MEDIUM", "HIGH", "CRITICAL"];

function HistoryPage() {
  const [type, setType] = useState("all");
  const [level, setLevel] = useState("ALL");
  const [view, setView] = useState("scans");
  const { data: scans = [], isPending, isError, refetch } = useQuery({
    queryKey: ["history"],
    queryFn: async () => { const { data, error } = await supabase.from("scans").select("id,scan_type,input,risk_score,risk_level,threat_category,created_at").order("created_at", { ascending: false }); if (error) throw error; return data ?? []; },
  });
  const reports = useQuery({ queryKey: ["reports"], queryFn: async () => { const { data, error } = await supabase.from("reports").select("id,reference,category,status,created_at").order("created_at", { ascending: false }); if (error) throw error; return data ?? []; } });
  const list = scans.filter((s) => (type === "all" || s.scan_type === type) && (level === "ALL" || s.risk_level === level));
  const sel = "h-11 rounded-xl border border-border bg-card px-3 text-sm";

  return (
    <AppShell title="History">
      <Tabs value={view} onValueChange={setView} className="mb-4"><TabsList className="grid w-full grid-cols-2"><TabsTrigger value="scans">Scans</TabsTrigger><TabsTrigger value="reports">Reports</TabsTrigger></TabsList></Tabs>
      {view === "reports" ? (reports.isPending ? <PageLoading /> : reports.isError ? <PageError retry={() => { void reports.refetch(); }} /> : !reports.data?.length ? <p className="text-muted-foreground">No reports yet.</p> : <ul className="space-y-2">{reports.data.map((r) => <li key={r.id}><Link to="/reports/$id" params={{ id: r.id }} className="block rounded-2xl border border-border bg-card p-4"><p className="font-semibold">{r.category} · {r.reference}</p><p className="text-sm text-muted-foreground">{r.status} · {new Date(r.created_at).toLocaleString()}</p></Link></li>)}</ul>) : <>
      <div className="mb-4 grid grid-cols-2 gap-2">
        <select aria-label="Filter by scan type" className={sel} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All types</option>
          {(Object.keys(SCAN_TYPES) as ScanType[]).map((k) => <option key={k} value={k}>{SCAN_TYPES[k].label}</option>)}
        </select>
        <select aria-label="Filter by risk level" className={sel} value={level} onChange={(e) => setLevel(e.target.value)}>
          {LEVELS.map((l) => <option key={l} value={l}>{l === "ALL" ? "All risk levels" : l}</option>)}
        </select>
      </div>
      {isPending ? <PageLoading /> : isError ? <PageError retry={() => { void refetch(); }} /> : list.length === 0 ? <p className="text-sm text-muted-foreground">No scans match.</p> : (
        <ul className="space-y-2">
          {list.map((s) => {
            const T = SCAN_TYPES[s.scan_type as ScanType];
            return (
              <li key={s.id}>
                <Link to="/analysis/$id" params={{ id: s.id }} className="flex items-center gap-3 rounded-2xl border border-border bg-card shadow-sm p-3">
                  {T && <T.icon className="h-5 w-5 shrink-0 text-primary" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.threat_category}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">{s.input}</p>
                    <p className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString()}</p>
                  </div>
                  <div className="text-right"><RiskBadge level={s.risk_level} /><p className="mt-1 font-mono text-xs">{s.risk_score}/100</p></div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      </>}
    </AppShell>
  );
}
