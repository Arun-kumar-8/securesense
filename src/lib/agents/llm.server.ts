import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const MODEL = "openai/gpt-6-astra";
const PROVIDER = "Lovable AI Gateway";
const ENDPOINT = "/v1/responses";
const MAX_RETRIES = 1;

export type AiCallStatus = "success" | "unavailable" | "error" | "denied" | "refused" | "invalid_output";
export type AiUsage = { inputTokens: number | null; outputTokens: number | null; totalTokens: number | null };
export type AiCallRecord = {
  agent: string;
  provider: string;
  model: string;
  endpoint: string;
  status: AiCallStatus;
  httpStatus: number | null;
  durationMs: number;
  attempts: number;
  runId: string | null;
  usage: AiUsage;
  failureClass?: string;
};
export type AiExecutionContext = {
  supabase: SupabaseClient<Database>;
  calls: AiCallRecord[];
  runId: string | null;
  blockedThisRun: boolean;
};
export type CallJsonResult<T> = { data: T | null; call: AiCallRecord };

export const createAiExecutionContext = (supabase: SupabaseClient<Database>): AiExecutionContext => ({
  supabase,
  calls: [],
  runId: null,
  blockedThisRun: false,
});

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

type CallOptions = {
  context: AiExecutionContext;
  agent: string;
  system: string;
  user: string;
  image?: string | undefined;
  schema: object;
  name: string;
};

function validateSchema(value: unknown, schema: Record<string, unknown>, path = "output"): string | null {
  const type = schema.type;
  if (Array.isArray(type)) {
    if (!type.some((t) => isType(value, t))) return `${path} has an unexpected type`;
  } else if (typeof type === "string" && !isType(value, type)) {
    return `${path} has an unexpected type`;
  }
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) return `${path} is outside the allowed values`;
  if (type === "object" || (Array.isArray(type) && type.includes("object"))) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return `${path} must be an object`;
    const record = value as Record<string, unknown>;
    const properties = (schema.properties ?? {}) as Record<string, Record<string, unknown>>;
    const required = Array.isArray(schema.required) ? schema.required as string[] : [];
    for (const key of required) {
      if (!(key in record)) return `${path}.${key} is required`;
    }
    if (schema.additionalProperties === false && Object.keys(record).some((key) => !(key in properties))) return `${path} has an unexpected field`;
    for (const [key, child] of Object.entries(properties)) {
      if (key in record) {
        const issue = validateSchema(record[key], child, `${path}.${key}`);
        if (issue) return issue;
      }
    }
  }
  if (type === "array" && Array.isArray(value) && schema.items && typeof schema.items === "object") {
    for (const [index, item] of value.entries()) {
      const issue = validateSchema(item, schema.items as Record<string, unknown>, `${path}[${index}]`);
      if (issue) return issue;
    }
  }
  return null;
}

function isType(value: unknown, type: unknown): boolean {
  if (type === "null") return value === null;
  if (type === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
  if (type === "array") return Array.isArray(value);
  if (type === "integer") return typeof value === "number" && Number.isInteger(value);
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  if (type === "string") return typeof value === "string";
  if (type === "boolean") return typeof value === "boolean";
  return true;
}

function emptyUsage(): AiUsage {
  return { inputTokens: null, outputTokens: null, totalTokens: null };
}

function safeMessage(status: number, type = ""): string {
  if (status === 401) return "AI service credentials are unavailable or invalid.";
  if (status === 402) return "AI analysis is paused because the workspace needs available AI credits.";
  if (status === 403) {
    if (type === "model_requires_retention_consent") return "AI analysis is blocked by the workspace data-retention setting.";
    if (type === "model_vendor_not_enabled") return "AI analysis is blocked because this model vendor is not enabled.";
    if (type === "provider_not_available_in_region") return "AI analysis is unavailable in this workspace region.";
    return "AI analysis is blocked by a provider or workspace policy.";
  }
  if (status === 404) return "The configured AI model or endpoint is unavailable.";
  if (status === 429) return "AI analysis is temporarily rate limited.";
  if (status >= 500) return "The AI service returned a server error.";
  return "The AI service could not complete this analysis.";
}

function safeProviderMessage(status: number, type: string, supplied: string): string {
  if (status === 401 || status === 402) return safeMessage(status, type);
  const cleaned = supplied
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/(?:Bearer\s+|sk-|sk_live_|sk_test_|Lovable-API-Key\s*[:=]\s*)[A-Za-z0-9._-]{8,}/gi, "[redacted]")
    .trim()
    .slice(0, 300);
  return cleaned || safeMessage(status, type);
}

function failureClass(status: number, type = ""): string {
  if (status === 401) return "credentials";
  if (status === 402) return "credits";
  if (status === 403) return type || "access_denied";
  if (status === 404) return "unavailable_endpoint";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "upstream_server_error";
  return "request_error";
}

async function persistStatus(context: AiExecutionContext, status: string, message: string | null, httpStatus: number | null, runId: string | null) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    await supabaseAdmin.from("ai_gateway_status").upsert({
      provider: "lovable-ai",
      status,
      model: MODEL,
      endpoint: ENDPOINT,
      http_status: httpStatus,
      safe_message: message,
      last_run_id: runId,
      last_success_at: status === "available" ? now : undefined,
      last_failure_at: status === "available" || status === "not_tested" ? undefined : now,
      updated_at: now,
    }, { onConflict: "provider" });
  } catch (error) {
    console.error("AI status persistence failed", error instanceof Error ? error.name : "unknown");
  }
}

async function persistCall(context: AiExecutionContext, call: AiCallRecord) {
  context.calls.push(call);
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("ai_gateway_runs").insert({
      run_id: call.runId,
      agent: call.agent,
      provider: call.provider,
      model: call.model,
      endpoint: call.endpoint,
      status: call.status,
      http_status: call.httpStatus,
      duration_ms: call.durationMs,
      attempts: call.attempts,
      input_tokens: call.usage.inputTokens,
      output_tokens: call.usage.outputTokens,
      total_tokens: call.usage.totalTokens,
      failure_class: call.failureClass ?? null,
    });
  } catch (error) {
    console.error("AI usage persistence failed", error instanceof Error ? error.name : "unknown");
  }
}

function parseErrorBody(body: string): { type: string; message: string } {
  try {
    const parsed = JSON.parse(body) as { type?: string; message?: string; error?: { type?: string; code?: string; message?: string } };
    return {
      type: parsed.type ?? parsed.error?.type ?? parsed.error?.code ?? "",
      message: parsed.message ?? parsed.error?.message ?? "",
    };
  } catch {
    return { type: "", message: "" };
  }
}

function retryDelay(response: Response, attempt: number): number {
  const header = response.headers.get("Retry-After");
  if (header) {
    const seconds = Number(header);
    const at = Date.parse(header);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
    if (Number.isFinite(at)) return Math.max(0, at - Date.now());
  }
  return Math.round(250 * 2 ** attempt + Math.random() * 250);
}

export function hasSuccessfulAiOutput(calls: Pick<AiCallRecord, "status">[]): boolean {
  return calls.some((call) => call.status === "success");
}

type StreamResult = { text: string; usage: AiUsage; refused: boolean; failure: string | null };

async function consumeResponsesStream(body: ReadableStream<Uint8Array>): Promise<StreamResult> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let usage = emptyUsage();
  let refused = false;
  let failure: string | null = null;

  function processEvent(line: string) {
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") return;
    let event: Record<string, unknown>;
    try { event = JSON.parse(data) as Record<string, unknown>; } catch { return; }
    const response = event.response && typeof event.response === "object" ? event.response as Record<string, unknown> : null;
    const eventUsage = response?.usage && typeof response.usage === "object" ? response.usage as Record<string, unknown> : null;
    if (eventUsage) {
      usage = {
        inputTokens: typeof eventUsage.input_tokens === "number" ? eventUsage.input_tokens : usage.inputTokens,
        outputTokens: typeof eventUsage.output_tokens === "number" ? eventUsage.output_tokens : usage.outputTokens,
        totalTokens: typeof eventUsage.total_tokens === "number" ? eventUsage.total_tokens : usage.totalTokens,
      };
    }
    if (event.type === "response.output_text.delta" && typeof event.delta === "string") text += event.delta;
    if (event.type === "response.refusal.delta" || event.type === "response.refusal.done") refused = true;
    if (event.type === "response.output_item.done" && event.item && typeof event.item === "object") {
      const item = event.item as { content?: { type?: string }[] };
      if (item.content?.some((part) => part.type === "refusal")) refused = true;
      if (!text && Array.isArray(item.content)) {
        text += item.content.flatMap((part) => (part as { type?: string; text?: string } | null)?.type === "output_text" ? [(part as { text?: string }).text ?? ""] : []).join("");
      }
    }
    if (event.type === "response.completed" && response) {
      if (response.status === "incomplete") failure = "incomplete";
      if (!text && Array.isArray(response.output)) {
        text += response.output.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const content = (item as { content?: { type?: string; text?: string }[] }).content;
          return (content ?? []).filter((part) => part.type === "output_text").map((part) => part.text ?? "");
        }).join("");
      }
    }
    if (event.type === "response.failed" || event.type === "error") failure = "upstream_failure";
  }

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) processEvent(line.trimEnd());
  }
  buffer += decoder.decode();
  if (buffer.trim()) processEvent(buffer.trimEnd());
  return { text, usage, refused, failure };
}

export async function callJson<T>(opts: CallOptions): Promise<CallJsonResult<T>> {
  const started = Date.now();
  const context = opts.context;
  const call: AiCallRecord = {
    agent: opts.agent, provider: PROVIDER, model: MODEL, endpoint: ENDPOINT, status: "error", httpStatus: null,
    durationMs: 0, runId: context.runId, usage: emptyUsage(), failureClass: "unknown",
    attempts: 0,
  };
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) {
    call.status = "unavailable";
    call.failureClass = "not_configured";
    call.durationMs = Date.now() - started;
    await persistCall(context, call);
    await persistStatus(context, "unavailable", "AI analysis is not configured.", null, null);
    return { data: null, call };
  }
  if (context.blockedThisRun) {
    call.status = "denied";
    call.failureClass = "blocked_after_prior_denial";
    call.durationMs = Date.now() - started;
    return { data: null, call };
  }

  const content: unknown[] = [{ type: "input_text", text: opts.user }];
  if (opts.image) content.push({ type: "input_image", image_url: opts.image });
  let retries = 0;
  for (;;) {
    let response: Response;
    try {
      call.attempts += 1;
      response = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Lovable-API-Key": key, "Content-Type": "application/json", "X-Lovable-AIG-SDK": "fetch", ...(context.runId ? { "X-Lovable-AIG-Run-ID": context.runId } : {}) },
        body: JSON.stringify({
          model: MODEL,
          stream: true,
          store: false,
          reasoning: { effort: "low", summary: "auto" },
          include: ["reasoning.encrypted_content"],
          instructions: opts.system,
          input: [{ role: "user", content }],
          text: { format: { type: "json_schema", name: opts.name, strict: true, schema: opts.schema } },
        }),
      });
    } catch (error) {
      call.status = "error";
      call.failureClass = error instanceof Error && error.name === "AbortError" ? "aborted" : "network_error";
      call.durationMs = Date.now() - started;
      console.error("AI gateway request failed", opts.agent, call.failureClass);
      await persistCall(context, call);
      await persistStatus(context, "error", "The AI service could not be reached.", null, context.runId);
      return { data: null, call };
    }

    const responseRunId = response.headers.get("X-Lovable-AIG-Run-ID")?.trim();
    if (responseRunId) context.runId ??= responseRunId;
    call.runId = context.runId;
    if (!response.ok || !response.body) {
      const body = await response.text().catch(() => "");
      const parsed = parseErrorBody(body);
      if ((response.status === 429 || response.status >= 500) && retries < MAX_RETRIES) {
        const wait = retryDelay(response, retries++);
        await new Promise((resolve) => setTimeout(resolve, wait));
        continue;
      }
      call.httpStatus = response.status;
      call.status = response.status === 403 ? "denied" : response.status === 402 || response.status === 401 || response.status === 429 || response.status >= 500 || response.status === 404 ? "error" : "error";
      call.failureClass = failureClass(response.status, parsed.type);
      if (response.status === 401 || response.status === 402 || response.status === 403) context.blockedThisRun = true;
      call.durationMs = Date.now() - started;
      console.error("AI gateway returned an error", opts.agent, response.status, call.failureClass);
      await persistCall(context, call);
      await persistStatus(context, response.status === 401 ? "blocked_configuration" : response.status === 402 ? "blocked_credits" : response.status === 403 ? "blocked_provider" : response.status === 429 ? "rate_limited" : "error", safeProviderMessage(response.status, parsed.type, parsed.message), response.status, context.runId);
      return { data: null, call };
    }

    let streamed: StreamResult;
    try {
      streamed = await consumeResponsesStream(response.body);
    } catch (error) {
      call.status = "error";
      call.failureClass = error instanceof Error && error.name === "AbortError" ? "aborted" : "stream_error";
      call.durationMs = Date.now() - started;
      console.error("AI gateway stream failed", opts.agent, call.failureClass);
      await persistCall(context, call);
      await persistStatus(context, "error", "The AI response stream did not complete.", response.status, context.runId);
      return { data: null, call };
    }
    call.usage = streamed.usage;
    call.httpStatus = response.status;
    call.durationMs = Date.now() - started;
    call.failureClass = undefined;
    if (streamed.refused) {
      call.status = "refused";
      call.failureClass = "provider_refusal";
      context.blockedThisRun = true;
      await persistCall(context, call);
      await persistStatus(context, "available", "The provider refused this analysis request.", response.status, context.runId);
      return { data: null, call };
    }
    if (streamed.failure) {
      call.status = "error";
      call.failureClass = streamed.failure;
      await persistCall(context, call);
      await persistStatus(context, "error", "The AI response did not complete.", response.status, context.runId);
      return { data: null, call };
    }
    let parsed: unknown;
    try { parsed = JSON.parse(streamed.text); } catch {
      call.status = "invalid_output";
      call.failureClass = "invalid_json";
      await persistCall(context, call);
      await persistStatus(context, "error", "The AI response was not valid structured output.", response.status, context.runId);
      return { data: null, call };
    }
    const schemaError = validateSchema(parsed, opts.schema as Record<string, unknown>);
    if (schemaError) {
      call.status = "invalid_output";
      call.failureClass = "schema_validation";
      await persistCall(context, call);
      await persistStatus(context, "error", "The AI response did not match the required output format.", response.status, context.runId);
      return { data: null, call };
    }
    call.status = "success";
    call.failureClass = undefined;
    await persistCall(context, call);
    await persistStatus(context, "available", null, response.status, context.runId);
    return { data: parsed as T, call };
  }
}

export const clamp = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));