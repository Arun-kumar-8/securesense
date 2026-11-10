import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { localCheck } from "../detect";
import { apkTrustAgent, communicationAgent, websiteTrustAgent } from "./specialists.server";
import { threatIntelAgent } from "./intel.server";
import { ragAgent } from "./rag.server";
import { riskAgent } from "./risk.server";
import type { AgentInput, AgentResult } from "./types";
import { createAiExecutionContext } from "./llm.server";

// Input → L1 local → Threat Intel (external providers) → specialists (with intel) → RAG → Risk Agent
export async function runPipeline(supabase: SupabaseClient<Database>, input: AgentInput) {
  const aiContext = createAiExecutionContext(supabase);
  const local = localCheck(input.type, input.content);
  if (input.apkScore !== undefined) { local.score = Math.max(local.score, input.apkScore); local.indicators.push(...(input.apkIndicators ?? [])); }
  const t = input.type;
  const intel = await threatIntelAgent(supabase, local, input.content);
  const intelSummary = intel.providers.map((p) => `${p.provider} [${p.target}]: ${p.status} — ${p.detail}`).join("\n");

  const specialists: Promise<AgentResult>[] = [];
  if (["message", "email", "call", "screenshot"].includes(t)) specialists.push(communicationAgent(aiContext, input, local));
  if (t === "link" || (local.urls.length > 0 && t !== "apk")) specialists.push(websiteTrustAgent(aiContext, input, local, intelSummary));
  if (t === "apk") specialists.push(apkTrustAgent(aiContext, input, local, input.apkSummary ?? ""));
  const spec = await Promise.all(specialists);

  const extracted = spec.find((a) => a.extractedText)?.extractedText ?? "";
  const rag = await ragAgent(aiContext, supabase, `${input.content} ${extracted} ${local.indicators.join(" ")}`);
  const agents = [...spec, intel.result, rag.result];
  const final = await riskAgent(aiContext, t, agents, local.score, [intelSummary, input.apkSummary].filter(Boolean).join("\n\n"));
  return { local, final, cases: rag.cases, extracted, providers: intel.providers };
}
