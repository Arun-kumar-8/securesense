import { describe, expect, it } from "bun:test";
import { AGENT_SCHEMA, hasSuccessfulAiOutput, validateStructuredOutput } from "../src/lib/agents/llm.server";

describe("SecureSense AI output validation", () => {
  it("does not count retrieval embeddings as a completed risk-analysis model response", () => {
    expect(hasSuccessfulAiOutput([{ agent: "RAG Embeddings", status: "success" }])).toBe(false);
    expect(hasSuccessfulAiOutput([{ agent: "Communication Analysis", status: "error" }])).toBe(false);
    expect(hasSuccessfulAiOutput([{ agent: "Communication Analysis", status: "success" }])).toBe(true);
  });

  it("accepts structured output only when it matches the complete required schema", () => {
    const valid = {
      riskContribution: 64,
      confidence: 91,
      indicators: ["Requests a one-time code"],
      evidence: [{ label: "Message phrase", value: "Share the verification code" }],
      explanation: "The sender asks for a one-time code.",
      findings: ["Credential request"],
      extractedText: null,
    };
    expect(validateStructuredOutput(valid, AGENT_SCHEMA)).toBe(true);
    expect(validateStructuredOutput({ ...valid, confidence: "high" }, AGENT_SCHEMA)).toBe(false);
    expect(validateStructuredOutput({ ...valid, unexpected: true }, AGENT_SCHEMA)).toBe(false);
    const { findings: _findings, ...missing } = valid;
    expect(validateStructuredOutput(missing, AGENT_SCHEMA)).toBe(false);
  });
});