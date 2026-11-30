import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Flag, ScanLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { RiskBadge, RiskGauge } from "@/components/RiskBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { SCAN_TYPES, type ScanType } from "@/lib/risk";
import { PageLoading, PageError } from "@/components/PageState";

export const Route = createFileRoute("/_authenticated/analysis/$id")({
  head: () => ({ meta: [{ title: "Risk Analysis – SecureSense" }, { name: "description", content: "Explainable risk assessment with evidence and recommendations." }] }),
  component: Analysis,
});

type Result = {
  summary: string;
  explanation: string;
  extracted_text?: string;
  agents: { agent: string; score: number; finding: string }[];
  indicators: string[];
  evidence: { label: string; value: string }[];
  recommendations: string[];
  similar_cases: { id: string; title: string; type: string; description: string; similarity?: number | null; source?: string; verified?: boolean; method?: string }[];
  providers?: { provider: string; target: string; status: string; score: number; detail: string }[];
  apk?: { status: string; error?: string; file: { name: string; size: number; sha256: string }; packageName: string | null; appName: string | null; versionName: string | null; versionCode: string | null; targetSdk: string | null; permissions: string[]; dangerousPermissions: string[]; exportedComponents: { kind: string; name: string }[]; components: { kind: string }[]; signing: { v1Files: string[]; v2v3Block: boolean }; indicators: string[] };
  pipeline: {
    local_score: number;
    ai_used: boolean;
    ai_status?: string;
    ai_provider?: string;
    ai_model?: string;
    ai_run_id?: string;
    ai_attempts?: number;
    ai_duration_ms?: number;
    ai_input_tokens?: number;
    ai_output_tokens?: number;
    ai_total_tokens?: number;
    ai_calls?: { agent: string; status: string; durationMs: number; attempts: number; httpStatus: number | null; failureClass?: string; inputTokens: number | null; outputTokens: number | null; totalTokens: number | null }[];
    rag_matches: number;
    rag_method?: string | null;
  };
};

function Analysis() {
  const { id } = Route.useParams();
  const { data: scan, isLoading, isError, refetch } = useQuery({
    queryKey: ["scan", id],
    queryFn: async () => { const { data, error } = await supabase.from("scans").select("*").eq("id", id).maybeSingle(); if (error) throw error; return data; },
  });

  if (isLoading) return <AppShell title="Risk Analysis" back><PageLoading /></AppShell>;
  if (isError) return <AppShell title="Risk Analysis" back><PageError retry={() => { void refetch(); }} /></AppShell>;
  if (!scan) return <AppShell title="Risk Analysis" back><p>Analysis not found.</p><Button asChild variant="outline" className="mt-4"><Link to="/history">Back to history</Link></Button></AppShell>;
  const r = scan.result as unknown as Result;
  const danger = scan.risk_score >= 40;

  return (
    <AppShell title="Risk Analysis" back>
      <section className="flex flex-col items-center rounded-2xl border border-border bg-card shadow-sm p-5 text-center">
        <RiskGauge score={scan.risk_score} level={scan.risk_level} />
        <RiskBadge level={scan.risk_level} className="mt-3 text-sm" />
        <p className="mt-2 text-lg font-bold">{scan.threat_category}</p>
        <p className="text-sm text-muted-foreground">Confidence <span className="font-mono">{scan.confidence}%</span> · {SCAN_TYPES[scan.scan_type as ScanType]?.label}</p>
        <div className={`mt-4 flex items-start gap-2 rounded-xl p-3 text-left text-sm ${danger ? "bg-high/10" : "bg-safe/10"}`}>
          {danger ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-high" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-safe" />}
          <span>{r.summary}</span>
        </div>
      </section>

      <section className="mt-4 rounded-2xl border border-border bg-card shadow-sm p-4">
        <h2 className="font-semibold">Why?</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.explanation}</p>
      </section>

      <section className="mt-4 rounded-2xl border border-primary/30 bg-primary/5 p-4">
        <h2 className="font-semibold">What you should do</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {r.recommendations.map((x) => <li key={x} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{x}</li>)}
        </ul>
      </section>

      <Tabs defaultValue="agents" className="mt-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="agents">Agents</TabsTrigger>
          <TabsTrigger value="evidence">Evidence</TabsTrigger>
          <TabsTrigger value="similar">Similar</TabsTrigger>
        </TabsList>
        <TabsContent value="agents" className="space-y-2">
          {r.agents.map((a) => (
            <div key={a.agent} className="rounded-xl bg-card p-3">
              <div className="flex items-center justify-between"><p className="text-sm font-semibold">{a.agent} Agent</p><span className="font-mono text-sm">{a.score}</span></div>
              <div className="mt-2 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, a.score)}%` }} /></div>
              <p className="mt-2 text-sm text-muted-foreground">{a.finding}</p>
            </div>
          ))}
          <div className="space-y-1 px-1 font-mono text-xs text-muted-foreground">
            <p>Pipeline: local={r.pipeline.local_score} · AI={r.pipeline.ai_status === "available" ? "completed" : r.pipeline.ai_status === "blocked" ? "blocked" : r.pipeline.ai_status === "error" ? "error · local fallback" : "unavailable · local fallback"} · known-scam matches={r.pipeline.rag_matches}</p>
            <p>{r.pipeline.ai_provider ?? "Lovable AI Gateway"} · {r.pipeline.ai_model ?? "openai/gpt-6-astra"} · {r.pipeline.ai_attempts ?? 0} request attempt(s) · {r.pipeline.ai_duration_ms ?? 0} ms · {r.pipeline.ai_total_tokens ?? 0} tokens</p>
            {r.pipeline.ai_calls?.map((call, index) => (
              <p key={`${call.agent}-${index}`}>{call.agent}: {call.status} · {call.durationMs} ms · {call.totalTokens ?? 0} tokens{call.failureClass ? ` · ${call.failureClass}` : ""}</p>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="evidence" className="space-y-2">
          {r.indicators.length > 0 && (
            <div className="rounded-xl bg-card p-3">
              <p className="text-sm font-semibold">Threat indicators</p>
              <ul className="mt-2 space-y-1 text-sm">{r.indicators.map((i) => <li key={i} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-medium" />{i}</li>)}</ul>
            </div>
          )}
          {r.apk && (
            <div className="rounded-xl bg-card p-3">
              <p className="text-sm font-semibold">APK static analysis</p>
              {r.apk.status !== "analyzed" ? <p className="mt-1 text-sm text-muted-foreground">{r.apk.error}</p> : (
                <dl className="mt-2 space-y-1 text-xs">
                  {([
                    ["File", `${r.apk.file.name} · ${(r.apk.file.size / 1048576).toFixed(2)} MB`],
                    ["SHA-256", r.apk.file.sha256],
                    ["Package", r.apk.packageName ?? "—"],
                    ["App name", r.apk.appName ?? "—"],
                    ["Version", `${r.apk.versionName ?? "—"} (${r.apk.versionCode ?? "—"}) · target SDK ${r.apk.targetSdk ?? "—"}`],
                    ["Signing", `${r.apk.signing.v1Files.length ? `v1 (${r.apk.signing.v1Files.join(", ")})` : "no v1"} · ${r.apk.signing.v2v3Block ? "v2/v3 present" : "no v2/v3"}`],
                    ["Permissions", `${r.apk.permissions.length} requested`],
                    ["Dangerous", r.apk.dangerousPermissions.join(", ") || "none"],
                    ["Services / receivers", `${r.apk.components.filter((c) => c.kind === "service").length} / ${r.apk.components.filter((c) => c.kind === "receiver").length}`],
                    ["Exported", r.apk.exportedComponents.slice(0, 8).map((c) => `${c.kind}: ${c.name}`).join("\n") || "none"],
                  ] as const).map(([k, v]) => (
                    <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="whitespace-pre-wrap break-all font-mono">{v}</dd></div>
                  ))}
                </dl>
              )}
            </div>
          )}
          {r.providers && r.providers.length > 0 && (
            <div className="rounded-xl bg-card p-3">
              <p className="text-sm font-semibold">Threat intelligence providers</p>
              <ul className="mt-2 space-y-2 text-sm">{r.providers.map((p, i) => (
                <li key={i}>
                  <div className="flex items-center justify-between gap-2"><span>{p.provider}</span><span className={`font-mono text-xs uppercase ${p.status === "malicious" ? "text-critical" : p.status === "suspicious" ? "text-medium" : p.status === "clean" ? "text-safe" : "text-muted-foreground"}`}>{p.status}</span></div>
                  <p className="break-words font-mono text-xs text-muted-foreground">{p.target} — {p.detail}</p>
                </li>
              ))}</ul>
            </div>
          )}
          {r.extracted_text && <div className="rounded-xl bg-card p-3"><p className="text-sm font-semibold">Text read from screenshot</p><p className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-muted-foreground">{r.extracted_text}</p></div>}
          {r.evidence.map((e, i) => (
            <div key={i} className="rounded-xl bg-card p-3"><p className="text-xs text-muted-foreground">{e.label}</p><p className="mt-1 whitespace-pre-wrap break-words font-mono text-xs">{e.value}</p></div>
          ))}
        </TabsContent>
        <TabsContent value="similar" className="space-y-2">
          {r.similar_cases.length === 0 ? <p className="text-sm text-muted-foreground">No closely matching known scams.</p> : r.similar_cases.map((c) => (
            <Link key={c.id} to="/knowledge" hash={c.id} className="block rounded-xl bg-card p-3">
              <div className="flex items-center justify-between gap-2"><p className="text-xs text-primary">{c.type}</p>{c.similarity != null && <span className="font-mono text-xs text-muted-foreground">{Math.round(c.similarity * 100)}% match</span>}</div><p className="text-sm font-semibold">{c.title}</p><p className="text-sm text-muted-foreground">{c.description}</p>
              {c.source && <p className="mt-1 text-xs text-muted-foreground">{c.verified ? "Verified · " : ""}{c.source}{c.method ? ` · ${c.method === "vector" ? "semantic search" : "keyword match"}` : ""}</p>}
            </Link>
          ))}
        </TabsContent>
      </Tabs>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button asChild variant="secondary" className="h-12"><Link to="/report" search={{ target: scan.input.slice(0, 200) }}><Flag className="h-4 w-4" />Report</Link></Button>
        <Button asChild className="h-12"><Link to="/scan"><ScanLine className="h-4 w-4" />New scan</Link></Button>
      </div>
    </AppShell>
  );
}
