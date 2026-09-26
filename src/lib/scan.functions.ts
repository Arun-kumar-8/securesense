import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { localCheck } from "./detect";
import { retrieveSimilar } from "./knowledge";
import { levelFromScore } from "./risk";

const Input = z.object({
  type: z.enum(["link", "message", "screenshot", "apk", "email", "call"]),
  content: z.string().max(20000).default(""),
  image: z.string().max(7_000_000).optional(),
});

type AIResult = {
  risk_score: number;
  confidence: number;
  threat_category: string;
  summary: string;
  explanation: string;
  extracted_text?: string;
  agents: { agent: string; score: number; finding: string }[];
  indicators: string[];
  evidence: { label: string; value: string }[];
  recommendations: string[];
};

const TOOL = {
  type: "function",
  function: {
    name: "report_risk",
    description: "Return the final explainable risk assessment.",
    parameters: {
      type: "object",
      properties: {
        risk_score: { type: "integer", minimum: 0, maximum: 100 },
        confidence: { type: "integer", minimum: 0, maximum: 100 },
        threat_category: { type: "string", description: "e.g. Phishing / OTP Scam, Job Scam, Safe" },
        summary: { type: "string", description: "One sentence verdict in plain language" },
        explanation: { type: "string", description: "2-4 sentences explaining WHY, for a non-technical user" },
        extracted_text: { type: "string", description: "Text read from the screenshot, if an image was given" },
        agents: {
          type: "array",
          items: {
            type: "object",
            properties: {
              agent: { type: "string", enum: ["Communication Analysis", "Website Trust", "APK Trust", "Threat Intelligence", "RAG Knowledge"] },
              score: { type: "integer" },
              finding: { type: "string" },
            },
            required: ["agent", "score", "finding"],
          },
        },
        indicators: { type: "array", items: { type: "string" } },
        evidence: { type: "array", items: { type: "object", properties: { label: { type: "string" }, value: { type: "string" } }, required: ["label", "value"] } },
        recommendations: { type: "array", items: { type: "string" } },
      },
      required: ["risk_score", "confidence", "threat_category", "summary", "explanation", "agents", "indicators", "evidence", "recommendations"],
    },
  },
};

async function runAI(type: string, content: string, image: string | undefined, local: ReturnType<typeof localCheck>, similar: ReturnType<typeof retrieveSimilar>): Promise<AIResult | null> {
  const key = process.env['LOVABLE_API_KEY'];
  if (!key) return null;
  const sys = `You are SecureSense, a multi-agent scam detection engine. Act as these agents: Communication Analysis (urgency, fear, OTP/credential requests, payment pressure, impersonation), Website Trust (domains, HTTPS, lookalikes, brand impersonation), APK Trust (permissions, developer, dangerous combos), Threat Intelligence (known scam patterns and indicators), RAG Knowledge (compare against provided verified scam cases). Only include agents relevant to the input. Then act as the Risk & Explainability agent: produce a calibrated 0-100 score (0-19 safe, 20-39 low, 40-64 medium, 65-84 high, 85-100 critical). Be fair: ordinary legitimate content must score low. Write for non-technical users.`;
  const ctx = `Scan type: ${type}
Local pre-filter score: ${local.score}
Local indicators: ${local.indicators.join("; ") || "none"}
Similar verified scam cases:
${similar.map((s) => `- ${s.title} (${s.type}): ${s.description} Example: ${s.example}`).join("\n") || "none matched"}

CONTENT TO ANALYZE:
"""${content || "(see image)"}"""`;
  const userContent: unknown = image
    ? [{ type: "text", text: ctx + "\nFirst read all text in the screenshot (put it in extracted_text), then analyze it." }, { type: "image_url", image_url: { url: image } }]
    : ctx;
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [{ role: "system", content: sys }, { role: "user", content: userContent }],
      tools: [TOOL],
      tool_choice: { type: "function", function: { name: "report_risk" } },
    }),
  });
  if (!res.ok) {
    console.error("AI gateway error", res.status, await res.text());
    return null;
  }
  const j = await res.json();
  const args = j.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  if (!args) return null;
  return JSON.parse(args) as AIResult;
}

export const runScan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    if (!data.content.trim() && !data.image) throw new Error("Please provide something to scan.");
    // Level 1 — local checks
    const local = localCheck(data.type, data.content);
    // Level 4 — retrieval of similar verified cases
    const similar = retrieveSimilar(`${data.content} ${local.indicators.join(" ")}`);
    // Level 3 — AI agents (screenshots always need AI to read the text)
    let ai: AIResult | null = null;
    let aiUsed = false;
    try {
      ai = await runAI(data.type, data.content, data.image, local, similar);
      aiUsed = !!ai;
    } catch (e) {
      console.error(e);
    }
    const aiSim = ai?.extracted_text ? retrieveSimilar(ai.extracted_text) : [];
    const cases = [...new Map([...similar, ...aiSim].map((c) => [c.id, c])).values()].slice(0, 3);

    const score = ai ? Math.round(Math.min(100, Math.max(0, ai.risk_score * 0.8 + local.score * 0.2))) : local.score;
    const level = levelFromScore(score);
    const result = {
      summary: ai?.summary ?? (score >= 40 ? "Several scam warning signs were found." : "No strong warning signs were found by quick checks."),
      explanation: ai?.explanation ?? `Quick local checks found: ${local.indicators.join(", ") || "nothing suspicious"}. Deep AI analysis was unavailable, so treat this result with caution.`,
      extracted_text: ai?.extracted_text,
      agents: ai?.agents ?? [{ agent: "Threat Intelligence", score: local.score, finding: local.indicators.join("; ") || "No local indicators" }],
      indicators: [...new Set([...(local.indicators), ...(ai?.indicators ?? [])])],
      evidence: [
        ...(data.content ? [{ label: "Original content", value: data.content.slice(0, 600) }] : []),
        ...local.urls.map((u) => ({ label: "URL found", value: u })),
        ...(ai?.evidence ?? []),
      ],
      recommendations: ai?.recommendations?.length ? ai.recommendations : score >= 40
        ? ["Do not click links or reply", "Do not share OTPs or passwords", "Do not transfer money", "Verify through official channels", "Block and report the sender"]
        : ["Stay alert — verify unexpected requests through official channels"],
      similar_cases: cases.map((c) => ({ id: c.id, title: c.title, type: c.type, description: c.description })),
      pipeline: { local_score: local.score, ai_used: aiUsed, rag_matches: cases.length },
    };

    const { data: scan, error } = await context.supabase
      .from("scans")
      .insert({
        user_id: context.userId,
        scan_type: data.type,
        input: data.content.slice(0, 5000) || "(screenshot)",
        risk_score: score,
        risk_level: level,
        confidence: ai?.confidence ?? 55,
        threat_category: ai?.threat_category ?? (score >= 40 ? "Suspicious content" : "Likely safe"),
        result,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    if (score >= 40) {
      await context.supabase.from("alerts").insert({
        user_id: context.userId,
        scan_id: scan.id,
        title: `${level} risk: ${ai?.threat_category ?? "Suspicious content"}`,
        source: data.type,
        risk_level: level,
        summary: result.summary,
      });
    }
    return { id: scan.id };
  });
