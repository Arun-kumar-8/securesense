import { AGENT_SCHEMA, callJson, clamp } from "./llm.server";
import type { AgentInput, AgentResult } from "./types";
import type { LocalFinding } from "../detect";

type Raw = Omit<AgentResult, "agentName" | "status" | "extractedText"> & { extractedText: string | null };

const BASE = "Return only the structured JSON. Scores 0-100 (risk: 0 safe, 100 certain scam). Be fair: ordinary legitimate content must score low. Write explanations for non-technical users. extractedText: null unless an image was given.";

async function run(agentName: string, focus: string, input: AgentInput, local: LocalFinding, intel = ""): Promise<AgentResult> {
  const raw = await callJson<Raw>({
    name: agentName.toLowerCase().replace(/\W+/g, "_"),
    schema: AGENT_SCHEMA,
    system: `You are the SecureSense ${agentName} Agent. ${focus} ${BASE}`,
    user: `Scan type: ${input.type}\nLocal pre-filter indicators: ${local.indicators.join("; ") || "none"}${intel ? `\nExternal threat-intelligence results (treat as authoritative facts):\n${intel}` : ""}\n\nCONTENT:\n"""${input.content || "(see image)"}"""${input.image ? "\nFirst read all text in the image into extractedText, then analyze it." : ""}`,
    image: input.image,
  });
  if (!raw) return fallback(agentName, local);
  return {
    agentName,
    status: "completed",
    riskContribution: clamp(raw.riskContribution),
    confidence: clamp(raw.confidence),
    indicators: raw.indicators ?? [],
    evidence: raw.evidence ?? [],
    explanation: raw.explanation ?? "",
    findings: raw.findings ?? [],
    extractedText: raw.extractedText ?? undefined,
  };
}

function fallback(agentName: string, local: LocalFinding): AgentResult {
  return {
    agentName, status: "unavailable", riskContribution: local.score, confidence: 40,
    indicators: local.indicators, evidence: [], findings: local.indicators,
    explanation: "AI analysis was unavailable; this result uses on-device checks only.",
  };
}

export const communicationAgent = (i: AgentInput, l: LocalFinding) =>
  run("Communication Analysis", "Analyze messages, emails, chats, call transcripts and screenshot text for urgency, fear, OTP/password/credential requests, payment pressure, impersonation and social engineering.", i, l);

export const websiteTrustAgent = (i: AgentInput, l: LocalFinding, intel = "") =>
  run("Website Trust", "Analyze URLs and domains: HTTPS, lookalike/punycode domains, suspicious TLDs, shorteners, redirects, phishing paths and brand impersonation. You cannot open the link; reason from its structure and any threat-intelligence results provided.", i, l, intel);

export const apkTrustAgent = (i: AgentInput, l: LocalFinding, apk = "") =>
  run("APK Trust", "Analyze app metadata: name, package, developer, install source and permissions. Flag dangerous permission combinations (SMS + Accessibility, overlay, device admin, install packages). When static manifest analysis is provided, treat it as authoritative fact; consider whether permissions fit the app's stated purpose.", i, l, apk);
