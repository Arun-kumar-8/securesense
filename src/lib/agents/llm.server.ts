import {
  streamResponse,
  GatewayError,
  ConfigurationError,
  AuthenticationError,
  PaymentRequiredError,
  PermissionDeniedError,
  RateLimitError,
  InvalidResponseError,
  generateEmbeddings,
} from "@lovable.dev/ai-gateway";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const MODEL = "openai/gpt-6-astra";
const PROVIDER = "Lovable AI Gateway";
const ENDPOINT = "/v1/responses";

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
  runId: string;
  usage: AiUsage;
  failureClass?: string;
};
export type AiExecutionContext = {
  supabase: SupabaseClient<Database>;
  calls: AiCallRecord[];
  runId: string;
  blockedThisRun: boolean;
};
export type CallJsonResult<T> = { data: T | null; call: AiCallRecord };

export const createAiExecutionContext = (supabase: SupabaseClient<Database>): AiExecutionContext => ({
  supabase,
  calls: [],
  runId: crypto.randomUUID(),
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
} satisfies Record<string, unknown>;

type CallOptions = {
  context: AiExecutionContext;
  agent: string;
  system: string;
  user: string;
  image?: string | undefined;
  schema: Record<string, unknown>;
  name: string;
};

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
    for (const key of required) if (!(key in record)) return `${path}.${key} is required`;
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

export function validateStructuredOutput(value: unknown, schema: Record<string, unknown>): boolean {
  return validateSchema(value, schema) === null;
}

function emptyUsage(): AiUsage {
  return { inputTokens: null, outputTokens: null, totalTokens: null };
}

async function persistStatus(context: AiExecutionContext, status: string, message: string | null, httpStatus: number | null) {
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
      last_run_id: context.runId,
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
      status: call.status === "unavailable" ? "error" : call.status,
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

export function hasSuccessfulAiOutput(calls: Pick<AiCallRecord, "status">[]): boolean {
  return calls.some((call) => call.status === "success" && call.agent !== "RAG Embeddings");
}

export async function embedText(context: AiExecutionContext, inputs: string[], purpose: string): Promise<number[][] | null> {
  if (!inputs.length) return [];
  const started = Date.now();
  const call: AiCallRecord = {
    agent: "RAG Embeddings",
    provider: PROVIDER,
    model: "google/gemini-embedding-2",
    endpoint: "/v1/embeddings",
    status: "error",
    httpStatus: null,
    durationMs: 0,
    attempts: 1,
    runId: context.runId,
    usage: emptyUsage(),
  };
  try {
    const response = await generateEmbeddings({
      model: "google/gemini-embedding-2",
      input: inputs,
    }, { runId: context.runId, metadata: { agent: "rag_embeddings", purpose } });
    const vectors = [...response.data].sort((a, b) => a.index - b.index).map((item) => item.embedding);
    if (vectors.length !== inputs.length || vectors.some((v) => !Array.isArray(v) || v.length !== 3072 || v.some((n) => !Number.isFinite(n)))) {
      call.status = "invalid_output";
      call.failureClass = "embedding_dimensions";
      call.durationMs = Date.now() - started;
      await persistCall(context, call);
      return null;
    }
    call.status = "success";
    call.usage = {
      inputTokens: response.usage.prompt_tokens,
      outputTokens: null,
      totalTokens: response.usage.total_tokens,
    };
    call.durationMs = Date.now() - started;
    await persistCall(context, call);
    return vectors as number[][];
  } catch (error) {
    call.durationMs = Date.now() - started;
    if (error instanceof GatewayError) {
      call.httpStatus = error.httpStatus ?? null;
      call.attempts = Math.max(1, error.attemptCount);
      call.runId = error.ids?.runId ?? context.runId;
      call.failureClass = error.code;
      call.status = error instanceof ConfigurationError || error instanceof AuthenticationError ? "unavailable" : error instanceof PermissionDeniedError ? "denied" : "error";
    } else {
      call.failureClass = error instanceof Error ? error.name : "unknown_error";
    }
    console.error("RAG embedding request failed", call.failureClass);
    await persistCall(context, call);
    return null;
  }
}

function statusFromGatewayError(error: GatewayError): { status: AiCallStatus; providerStatus: string; failureClass: string; blocked: boolean; message: string } {
  if (error instanceof ConfigurationError || error instanceof AuthenticationError) {
    return { status: "unavailable", providerStatus: "blocked_configuration", failureClass: error.code, blocked: true, message: "AI analysis is not configured correctly." };
  }
  if (error instanceof PaymentRequiredError) {
    return { status: "denied", providerStatus: "blocked_credits", failureClass: error.code, blocked: true, message: "AI analysis is paused because the workspace needs available AI credits." };
  }
  if (error instanceof PermissionDeniedError) {
    const remoteType = error.remote?.type ?? "";
    const remoteCode = typeof error.remote?.code === "string" ? error.remote.code : "";
    const reason = `${remoteType} ${remoteCode}`.toLowerCase();
    const message = reason.includes("retention")
      ? "AI analysis is blocked by the workspace data-retention setting."
      : reason.includes("vendor")
        ? "AI analysis is blocked because this model vendor is not enabled."
        : reason.includes("region")
          ? "AI analysis is unavailable in this workspace region."
          : "AI analysis is blocked by a provider or workspace policy.";
    return { status: "denied", providerStatus: "blocked_provider", failureClass: error.code, blocked: true, message };
  }
  if (error instanceof RateLimitError) {
    return { status: "error", providerStatus: "rate_limited", failureClass: error.code, blocked: false, message: "AI analysis is temporarily rate limited." };
  }
  if (error instanceof InvalidResponseError) {
    return { status: "error", providerStatus: "error", failureClass: error.code, blocked: false, message: "The AI service returned an invalid response." };
  }
  return { status: "error", providerStatus: "error", failureClass: error.code, blocked: false, message: "The AI service could not complete this analysis." };
}

function readUsage(response: unknown): AiUsage {
  if (!response || typeof response !== "object") return emptyUsage();
  const usage = (response as { usage?: unknown }).usage;
  if (!usage || typeof usage !== "object") return emptyUsage();
  const value = usage as { input_tokens?: unknown; output_tokens?: unknown; total_tokens?: unknown };
  return {
    inputTokens: typeof value.input_tokens === "number" ? value.input_tokens : null,
    outputTokens: typeof value.output_tokens === "number" ? value.output_tokens : null,
    totalTokens: typeof value.total_tokens === "number" ? value.total_tokens : null,
  };
}

function readOutputText(response: unknown): string {
  if (!response || typeof response !== "object") return "";
  const output = (response as { output?: unknown }).output;
  if (!Array.isArray(output)) return "";
  return output.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const content = (item as { content?: unknown }).content;
    if (!Array.isArray(content)) return [];
    return content.flatMap((part) => {
      if (!part || typeof part !== "object") return [];
      const segment = part as { type?: unknown; text?: unknown };
      return segment.type === "output_text" && typeof segment.text === "string" ? [segment.text] : [];
    });
  }).join("");
}

export async function callJson<T>(opts: CallOptions): Promise<CallJsonResult<T>> {
  const started = Date.now();
  const call: AiCallRecord = {
    agent: opts.agent,
    provider: PROVIDER,
    model: MODEL,
    endpoint: ENDPOINT,
    status: "error",
    httpStatus: null,
    durationMs: 0,
    attempts: 0,
    runId: opts.context.runId,
    usage: emptyUsage(),
  };
  if (opts.context.blockedThisRun) {
    call.status = "denied";
    call.failureClass = "blocked_after_prior_denial";
    return { data: null, call };
  }

  const content = [
    { type: "input_text" as const, text: opts.user },
    ...(opts.image ? [{ type: "input_image" as const, image_url: opts.image }] : []),
  ];

  try {
    const stream = await streamResponse({
      model: MODEL,
      instructions: opts.system,
      input: [{ role: "user", content }],
      stream: true,
      store: false,
      reasoning: { effort: "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
      text: { format: { type: "json_schema", name: opts.name, schema: opts.schema, strict: true } },
    }, { runId: opts.context.runId, metadata: { agent: opts.agent } });
    call.runId = stream.runId ?? opts.context.runId;
    call.attempts = 1;

    let text = "";
    let refused = false;
    let incomplete = false;
    for await (const event of stream) {
      const item = event as { type?: string; delta?: unknown; refusal?: unknown; response?: unknown };
      if (item.type === "response.output_text.delta" && typeof item.delta === "string") text += item.delta;
      if (item.type === "response.refusal.delta" || item.type === "response.refusal.done") refused = true;
      if (item.type === "response.incomplete") incomplete = true;
      if (item.type === "response.completed") {
        call.usage = readUsage(item.response);
        if (!text) text = readOutputText(item.response);
      }
      if (item.type === "response.failed") incomplete = true;
    }
    call.httpStatus = 200;
    call.durationMs = Date.now() - started;
    if (refused) {
      call.status = "refused";
      call.failureClass = "provider_refusal";
      opts.context.blockedThisRun = true;
      await persistCall(opts.context, call);
      await persistStatus(opts.context, "available", "The provider refused this analysis request.", call.httpStatus);
      return { data: null, call };
    }
    if (incomplete || !text.trim()) {
      call.status = "error";
      call.failureClass = incomplete ? "incomplete_response" : "empty_output";
      await persistCall(opts.context, call);
      await persistStatus(opts.context, "error", "The AI response did not complete.", call.httpStatus);
      return { data: null, call };
    }

    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch {
      call.status = "invalid_output";
      call.failureClass = "invalid_json";
      call.durationMs = Date.now() - started;
      await persistCall(opts.context, call);
      await persistStatus(opts.context, "error", "The AI response was not valid structured output.", call.httpStatus);
      return { data: null, call };
    }
    const validationIssue = validateSchema(parsed, opts.schema);
    if (validationIssue) {
      call.status = "invalid_output";
      call.failureClass = "schema_validation";
      await persistCall(opts.context, call);
      await persistStatus(opts.context, "error", "The AI response did not match the required output format.", call.httpStatus);
      return { data: null, call };
    }

    call.status = "success";
    call.durationMs = Date.now() - started;
    await persistCall(opts.context, call);
    await persistStatus(opts.context, "available", null, call.httpStatus);
    return { data: parsed as T, call };
  } catch (error) {
    call.durationMs = Date.now() - started;
    if (error instanceof GatewayError) {
      const failure = statusFromGatewayError(error);
      call.status = failure.status;
      call.httpStatus = error.httpStatus ?? null;
      call.attempts = Math.max(1, error.attemptCount);
      call.runId = error.ids?.runId ?? opts.context.runId;
      call.failureClass = failure.failureClass;
      if (failure.blocked) opts.context.blockedThisRun = true;
      console.error("AI gateway call failed", opts.agent, error.code, call.httpStatus ?? "no HTTP status");
      await persistCall(opts.context, call);
      await persistStatus(opts.context, failure.providerStatus, failure.message, call.httpStatus);
      return { data: null, call };
    }
    call.status = "error";
    call.failureClass = error instanceof Error ? error.name : "unknown_error";
    console.error("AI agent failed", opts.agent, call.failureClass);
    await persistCall(opts.context, call);
    await persistStatus(opts.context, "error", "The AI service could not complete this analysis.", null);
    return { data: null, call };
  }
}

export const clamp = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));