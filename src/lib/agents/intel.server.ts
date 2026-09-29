import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { AgentResult, Evidence } from "./types";
import type { LocalFinding } from "../detect";
import { retrieveSimilar } from "../knowledge";

function hostOf(u: string) {
  try { return new URL(u.startsWith("http") ? u : `http://${u}`).hostname.toLowerCase(); } catch { return u.toLowerCase(); }
}

// Threat Intelligence Agent: cached indicators + Google Safe Browsing (when configured) + local signals.
export async function threatIntelAgent(supabase: SupabaseClient<Database>, local: LocalFinding, content: string): Promise<AgentResult> {
  const indicators: string[] = [];
  const evidence: Evidence[] = [];
  const findings: string[] = [];
  let score = 0;
  const hosts = local.urls.map(hostOf);
  const phones = (content.match(/\+?\d[\d\s-]{8,}\d/g) ?? []).map((p) => p.replace(/[\s-]/g, "")).slice(0, 3);
  const values = [...hosts, ...local.urls, ...phones];

  if (values.length) {
    const { data } = await supabase.from("threat_indicators").select("value, verdict, source, indicator_type").in("value", values);
    for (const row of data ?? []) {
      if (row.verdict === "malicious" || row.verdict === "suspicious") {
        score = Math.max(score, row.verdict === "malicious" ? 95 : 70);
        indicators.push(`Known ${row.verdict} ${row.indicator_type}: ${row.value}`);
        evidence.push({ label: `Threat feed (${row.source})`, value: `${row.value} — ${row.verdict}` });
      }
    }
    findings.push(`Checked ${values.length} indicator(s) against the threat database.`);
  }

  const gsb = process.env["GOOGLE_SAFE_BROWSING_KEY"];
  let sources = "local database";
  if (gsb && local.urls.length) {
    sources += ", Google Safe Browsing";
    try {
      const r = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${gsb}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client: { clientId: "securesense", clientVersion: "1.0" },
          threatInfo: { threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"], platformTypes: ["ANY_PLATFORM"], threatEntryTypes: ["URL"], threatEntries: local.urls.map((url) => ({ url })) },
        }),
      });
      const j = (await r.json()) as { matches?: { threat: { url: string }; threatType: string }[] };
      for (const m of j.matches ?? []) {
        score = 100;
        indicators.push(`Google Safe Browsing: ${m.threatType}`);
        evidence.push({ label: "Google Safe Browsing", value: `${m.threat.url} — ${m.threatType}` });
      }
    } catch (e) { console.error("GSB error", e); }
  } else if (local.urls.length) {
    findings.push("External threat feeds are not configured; used local threat database only.");
  }

  if (!indicators.length) score = Math.round(local.score * 0.5);
  return {
    agentName: "Threat Intelligence", status: "completed", riskContribution: score,
    confidence: indicators.length ? 90 : values.length ? 55 : 40, indicators, evidence, findings,
    explanation: indicators.length ? "This content matches known threat reports." : `No matches found in ${sources}.`,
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
