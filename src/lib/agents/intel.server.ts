import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { AgentResult, Evidence } from "./types";
import type { LocalFinding } from "../detect";
import { retrieveSimilar } from "../knowledge";
import { hostOf, queryProviders, type ProviderFinding } from "./providers.server";

// Threat Intelligence Agent: local threat database + external providers (VirusTotal, GSB, URLScan, AbuseIPDB).
export async function threatIntelAgent(supabase: SupabaseClient<Database>, local: LocalFinding, content: string): Promise<{ result: AgentResult; providers: ProviderFinding[] }> {
  const indicators: string[] = [];
  const evidence: Evidence[] = [];
  const findings: string[] = [];
  let score = 0;
  const hosts = local.urls.map(hostOf);
  const phones = (content.match(/\+?\d[\d\s-]{8,}\d/g) ?? []).map((p) => p.replace(/[\s-]/g, "")).slice(0, 3);
  const values = [...hosts, ...local.urls, ...phones];

  if (values.length) {
    const { data } = await supabase.from("threat_indicators").select("value, verdict, source, indicator_type").in("value", values).not("source", "in", "(VirusTotal,\"Google Safe Browsing\",URLScan.io,AbuseIPDB)");
    for (const row of data ?? []) {
      if (row.verdict === "malicious" || row.verdict === "suspicious") {
        score = Math.max(score, row.verdict === "malicious" ? 95 : 70);
        indicators.push(`Known ${row.verdict} ${row.indicator_type}: ${row.value}`);
        evidence.push({ label: `Threat feed (${row.source})`, value: `${row.value} — ${row.verdict}` });
      }
    }
    findings.push(`Checked ${values.length} indicator(s) against the local threat database.`);
  }

  let providers: ProviderFinding[] = [];
  try { providers = await queryProviders(local.urls); } catch (e) { console.error("providers failed", e); }
  for (const p of providers) {
    findings.push(`${p.provider}: ${p.status} — ${p.detail}`);
    if (p.status === "malicious" || p.status === "suspicious") {
      score = Math.max(score, p.score);
      indicators.push(`${p.provider} reports ${p.status}: ${p.target}`);
      evidence.push({ label: `${p.provider} (${p.status})`, value: `${p.target} — ${p.detail}` });
    }
  }
  const answered = providers.filter((p) => ["clean", "suspicious", "malicious", "available"].includes(p.status));

  if (!indicators.length) score = Math.round(local.score * (answered.some((p) => p.status === "clean") ? 0.3 : 0.5));
  return {
    providers,
    result: {
      agentName: "Threat Intelligence", status: "completed", riskContribution: score,
      confidence: indicators.length ? 90 : answered.length ? 70 : values.length ? 55 : 40, indicators, evidence, findings,
      explanation: indicators.length
        ? "This content matches known threat reports."
        : answered.length ? `No threats reported by ${[...new Set(answered.map((p) => p.provider))].join(", ")}.`
        : local.urls.length ? "External threat feeds were unavailable; used local checks only." : "No links to check against threat feeds.",
    },
  };
}

// RAG Knowledge Agent: retrieves similar verified scam cases.
export function ragAgent(text: string) {
  const cases = retrieveSimilar(text).slice(0, 3);
  const result: AgentResult = {
    agentName: "RAG Knowledge", status: "completed",
    riskContribution: cases.length ? Math.min(85, 45 + cases.length * 12) : 0,
    confidence: cases.length ? 65 : 45,
    indicators: cases.map((c) => `Resembles: ${c.title}`),
    evidence: cases.map((c) => ({ label: `Similar case: ${c.type}`, value: c.description })),
    findings: cases.map((c) => c.title),
    explanation: cases.length ? `Matches ${cases.length} verified scam pattern(s) in the knowledge base.` : "No similar verified scam cases found.",
  };
  return { result, cases };
}
