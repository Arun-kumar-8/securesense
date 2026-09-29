import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { localCheck } from "../detect";
import { apkTrustAgent, communicationAgent, websiteTrustAgent } from "./specialists.server";
import { ragAgent, threatIntelAgent } from "./intel.server";
import { riskAgent } from "./risk.server";
import type { AgentInput, AgentResult } from "./types";

// Input → L1 local → relevant specialists → Threat Intel → RAG → Risk Agent
export async function runPipeline(supabase: SupabaseClient<Database>, input: AgentInput) {
  const local = localCheck(input.type, input.content);
  const t = input.type;
  const specialists: Promise<AgentResult>[] = [];
  if (["message", "email", "call", "screenshot"].includes(t)) specialists.push(communicationAgent(input, local));
  if (t === "link" || (local.urls.length > 0 && t !== "apk")) specialists.push(websiteTrustAgent(input, local));
  if (t === "apk") specialists.push(apkTrustAgent(input, local));

  const [spec, intel] = await Promise.all([Promise.all(specialists), threatIntelAgent(supabase, local, input.content)]);
  const extracted = spec.find((a) => a.extractedText)?.extractedText ?? "";
  const rag = ragAgent(`${input.content} ${extracted} ${local.indicators.join(" ")}`);
  const agents = [...spec, intel, rag.result];
  const final = await riskAgent(t, agents, local.score);
  return { local, final, cases: rag.cases, extracted };
}
