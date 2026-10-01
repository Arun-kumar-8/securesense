import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

const Input = z.object({
  type: z.enum(["link", "message", "screenshot", "apk", "email", "call"]),
  content: z.string().max(20000).default(""),
  image: z.string().max(7_000_000).optional(),
});

export const runScan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    if (!data.content.trim() && !data.image) throw new Error("Please provide something to scan.");
    const { runPipeline } = await import("./agents/pipeline.server");
    const { local, final, cases, extracted, providers } = await runPipeline(context.supabase, data);

    const evidence = [
      ...(data.content ? [{ label: "Original content", value: data.content.slice(0, 600) }] : []),
      ...local.urls.map((u) => ({ label: "URL found", value: u })),
      ...final.evidence,
    ];
    const result = {
      summary: final.summary,
      explanation: final.explanation,
      extracted_text: extracted || undefined,
      agents: final.agentResults.map((a) => ({ agent: a.agentName, score: a.riskContribution, finding: a.explanation })),
      agentResults: final.agentResults.map(({ extractedText: _e, ...a }) => a),
      indicators: [...new Set([...local.indicators, ...final.agentResults.flatMap((a) => a.indicators)])],
      evidence,
      recommendations: final.recommendations,
      similar_cases: cases.map((c) => ({ id: c.id, title: c.title, type: c.type, description: c.description, similarity: c.similarity, source: c.source, verified: c.verified, method: c.method })),
      providers: providers.map(({ cached: _c, ...p }) => p),
      pipeline: { local_score: local.score, ai_used: final.aiUsed, rag_matches: cases.length, rag_method: cases[0]?.method ?? null },
    };

    const { data: scan, error } = await context.supabase
      .from("scans")
      .insert({
        user_id: context.userId,
        scan_type: data.type,
        input: data.content.slice(0, 5000) || "(screenshot)",
        risk_score: final.riskScore,
        risk_level: final.riskLevel,
        confidence: final.confidence,
        threat_category: final.threatCategory,
        result: result as unknown as Json,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const uid = context.userId;
    const writes = [
      context.supabase.from("scan_agents").insert(final.agentResults.map((a) => ({
        scan_id: scan.id, user_id: uid, agent: a.agentName, score: a.riskContribution, status: a.status, summary: a.explanation,
        findings: { confidence: a.confidence, indicators: a.indicators, evidence: a.evidence, findings: a.findings } as unknown as Json,
      }))),
      evidence.length
        ? context.supabase.from("scan_evidence").insert(evidence.map((e) => ({
            scan_id: scan.id, user_id: uid, kind: e.label === "URL found" ? "url" : e.label === "Original content" ? "content" : /VirusTotal|Safe Browsing|URLScan|AbuseIPDB/.test(e.label) ? "threat_intel" : "finding",
            label: e.label, detail: e.value.slice(0, 2000),
          })))
        : null,
      cases.length
        ? context.supabase.from("scan_evidence").insert(cases.map((c) => ({
            scan_id: scan.id, user_id: uid, kind: "rag", label: `Knowledge match: ${c.title}`, detail: c.description,
            data: { knowledge_id: c.slug, similarity: c.similarity, source: c.source, source_url: c.source_url, verified: c.verified, method: c.method } as unknown as Json,
          })))
        : null,
      final.riskScore >= 40
        ? context.supabase.from("alerts").insert({
            user_id: uid, scan_id: scan.id, title: `${final.riskLevel} risk: ${final.threatCategory}`,
            source: data.type, risk_level: final.riskLevel, summary: final.summary,
          })
        : null,
    ];
    const res = await Promise.all(writes.filter(Boolean));
    for (const r of res) if (r?.error) console.error("scan persist error", r.error.message);
    return { id: scan.id };
  });
