import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { AgentResult } from "./types";
import { AGENT_SCHEMA, callJson, clamp, type AiExecutionContext } from "./llm.server";
import { KNOWLEDGE_BASE, retrieveSimilar } from "../knowledge";

const EMBED_MODEL = "google/gemini-embedding-2";
const MIN_SIMILARITY = 0.55;

export type RagMatch = {
  id: string; slug: string; title: string; type: string; description: string;
  source: string; source_url: string | null; verified: boolean; similarity: number | null;
  method: "vector" | "keyword";
};

async function embed(inputs: string[]): Promise<number[][] | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key || !inputs.length) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Lovable-API-Key": key, "Content-Type": "application/json", "X-Lovable-AIG-SDK": "fetch" },
        body: JSON.stringify({ model: EMBED_MODEL, input: inputs }),
      });
      if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 800 + Math.random() * 700)); continue; }
      if (!r.ok) { console.error("embedding error", r.status, await r.text()); return null; }
      const j = (await r.json()) as { data: { index: number; embedding: number[] }[] };
      return [...j.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
    } catch (e) { console.error("embedding fetch", e); return null; }
  }
  return null;
}

const docText = (e: (typeof KNOWLEDGE_BASE)[number]) =>
  `${e.type}: ${e.title}\n${e.description}\nExample: ${e.example}\nWarning signs: ${e.warningSigns.join("; ")}\nAttacker behaviour: ${e.attackerBehavior}`;

let indexed: Promise<void> | null = null;
// Syncs the built-in verified scam library into knowledge_base and embeds any rows missing a vector.
export function ensureKnowledgeIndexed() {
  indexed ??= (async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("knowledge_base").upsert(KNOWLEDGE_BASE.map((e) => ({
      slug: e.id, category: e.type, scam_type: e.type, title: e.title, description: e.description,
      example: e.example, examples: [e.example], warning_signs: e.warningSigns, attacker_behavior: e.attackerBehavior,
      recommendations: e.recommendations, indicators: e.indicators, source: "SecureSense verified library", verified: true,
    })), { onConflict: "slug", ignoreDuplicates: true });
    const { data: missing } = await supabaseAdmin.from("knowledge_base")
      .select("id, title, scam_type, category, description, example, warning_signs, attacker_behavior").is("embedding", null).limit(50);
    if (!missing?.length) return;
    const vecs = await embed(missing.map((m) => `${m.scam_type ?? m.category}: ${m.title}\n${m.description}\nExample: ${m.example ?? ""}\nWarning signs: ${m.warning_signs.join("; ")}\nAttacker behaviour: ${m.attacker_behavior ?? ""}`));
    if (!vecs) throw new Error("embeddings unavailable");
    await Promise.all(missing.map((m, i) => supabaseAdmin.from("knowledge_base")
      .update({ embedding: JSON.stringify(vecs[i]), embedding_model: EMBED_MODEL, updated_at: new Date().toISOString() }).eq("id", m.id)));
  })().catch((e) => { indexed = null; throw e; });
  return indexed;
}
void docText;

async function vectorSearch(supabase: SupabaseClient<Database>, text: string): Promise<RagMatch[] | null> {
  try { await ensureKnowledgeIndexed(); } catch (e) { console.error("KB index", e); return null; }
  const v = await embed([text.slice(0, 8000)]);
  if (!v?.[0]) return null;
  const { data, error } = await supabase.rpc("match_knowledge_base", { query_embedding: JSON.stringify(v[0]), match_count: 3, min_similarity: MIN_SIMILARITY });
  if (error) { console.error("match_knowledge_base", error.message); return null; }
  return (data ?? []).map((d) => ({
    id: d.slug, slug: d.slug, title: d.title, type: d.scam_type, description: d.description,
    source: d.source ?? "Knowledge base", source_url: d.source_url, verified: d.verified,
    similarity: Math.round(d.similarity * 1000) / 1000, method: "vector" as const,
  }));
}

// RAG Knowledge Agent: embedding → pgvector search → AI reasoning over retrieved context. Falls back to keyword matching.
export async function ragAgent(context: AiExecutionContext, supabase: SupabaseClient<Database>, text: string): Promise<{ result: AgentResult; cases: RagMatch[] }> {
  let cases = await vectorSearch(supabase, text);
  const method = cases ? "vector" : "keyword";
  if (!cases) cases = retrieveSimilar(text).slice(0, 3).map((c) => ({
    id: c.id, slug: c.id, title: c.title, type: c.type, description: c.description,
    source: "SecureSense verified library", source_url: null, verified: true, similarity: null, method: "keyword" as const,
  }));
  const evidence = cases.map((c) => ({ label: `Similar case: ${c.type}`, value: `${c.title}${c.similarity !== null ? ` (similarity ${c.similarity})` : ""} — ${c.description}` }));
  const base: AgentResult = {
    agentName: "RAG Knowledge", status: "completed",
    riskContribution: cases.length ? Math.min(85, 45 + cases.length * 12) : 0,
    confidence: cases.length ? 65 : 45,
    indicators: cases.map((c) => `Resembles: ${c.title}`), evidence, findings: cases.map((c) => c.title),
    explanation: cases.length ? `Matches ${cases.length} verified scam pattern(s) (${method} search).` : `No similar verified scam cases found (${method} search).`,
  };
  if (!cases.length) return { result: base, cases };

  const ctx = cases.map((c, i) => {
    const kb = KNOWLEDGE_BASE.find((k) => k.id === c.slug);
    return `[${i + 1}] ${c.title} (${c.type}; ${c.verified ? "verified" : "unverified"}${c.similarity !== null ? `; similarity ${c.similarity}` : ""})\n${kb ? docText(kb) : c.description}`;
  }).join("\n\n");
  const { data: raw, call } = await callJson<Omit<AgentResult, "agentName" | "status">>({
    context,
    agent: "RAG Knowledge",
    name: "rag_knowledge", schema: AGENT_SCHEMA,
    system: "You are the SecureSense RAG Knowledge Agent. Compare the content to the retrieved verified scam cases. Only count a case as relevant if the content genuinely shares its tactics; retrieval similarity alone is not proof. Scores 0-100. Cite cases by title in evidence. Plain language. extractedText: null.",
    user: `CONTENT:\n"""${text.slice(0, 6000)}"""\n\nRETRIEVED KNOWLEDGE:\n${ctx}`,
  });
  if (!raw) return {
    cases,
    result: {
      ...base,
      status: call.status === "unavailable" ? "unavailable" : "error",
      explanation: `${base.explanation} AI comparison is ${call.status === "unavailable" ? "unavailable" : "not available"}; these are retrieval matches only, not AI-confirmed findings.`,
    },
  };
  return {
    cases,
    result: {
      ...base, riskContribution: clamp(raw.riskContribution), confidence: clamp(raw.confidence),
      indicators: raw.indicators ?? base.indicators, findings: raw.findings ?? base.findings,
      evidence: [...evidence, ...(raw.evidence ?? [])], explanation: raw.explanation || base.explanation,
    },
  };
}
