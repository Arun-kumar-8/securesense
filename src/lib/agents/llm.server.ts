// Streams a structured JSON response from the Lovable AI Gateway (Responses API).
const MODEL = "openai/gpt-6-astra";

export const AGENT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    riskContribution: { type: "integer" },
    confidence: { type: "integer" },
    indicators: { type: "array", items: { type: "string" } },
    evidence: {
      type: "array",
      items: { type: "object", additionalProperties: false, properties: { label: { type: "string" }, value: { type: "string" } }, required: ["label", "value"] },
    },
    explanation: { type: "string" },
    findings: { type: "array", items: { type: "string" } },
    extractedText: { type: ["string", "null"] },
  },
  required: ["riskContribution", "confidence", "indicators", "evidence", "explanation", "findings", "extractedText"],
};

export async function callJson<T>(opts: { system: string; user: string; image?: string | undefined; schema: object; name: string }): Promise<T | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  const content: unknown[] = [{ type: "input_text", text: opts.user }];
  if (opts.image) content.push({ type: "input_image", image_url: opts.image });
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Lovable-API-Key": key, "Content-Type": "application/json", "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      store: false,
      reasoning: { effort: "low" },
      instructions: opts.system,
      input: [{ role: "user", content }],
      text: { format: { type: "json_schema", name: opts.name, strict: true, schema: opts.schema } },
    }),
  });
  if (!res.ok || !res.body) {
    console.error(`[agent ${opts.name}] gateway error`, res.status, await res.text().catch(() => ""));
    return null;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const ev = JSON.parse(payload);
        if (ev.type === "response.output_text.delta") text += ev.delta ?? "";
        if (ev.type === "error" || ev.type === "response.failed") console.error(`[agent ${opts.name}]`, payload);
      } catch { /* ignore partial */ }
    }
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    console.error(`[agent ${opts.name}] invalid JSON`);
    return null;
  }
}

export const clamp = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
