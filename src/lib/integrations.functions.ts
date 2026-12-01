import { createServerFn } from "@tanstack/react-start";

// Reports which external services are configured. Never returns key values.
export const getIntegrationStatus = createServerFn({ method: "GET" }).handler(async () => {
  const has = (k: string) => Boolean(process.env[k]);
  let latestAi: { status: string; safe_message: string | null; model: string; updated_at: string } | null = null;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("ai_gateway_status")
      .select("status,safe_message,model,updated_at")
      .eq("provider", "lovable-ai")
      .maybeSingle();
    latestAi = data;
  } catch (error) {
    console.error("AI integration status unavailable", error instanceof Error ? error.name : "unknown");
  }
  const aiStatus = has("LOVABLE_API_KEY") ? latestAi?.status ?? "not_tested" : "unavailable";
  const services: [string, string][] = [
    ["Google Safe Browsing", "GOOGLE_SAFE_BROWSING_KEY"],
    ["VirusTotal", "VIRUSTOTAL_API_KEY"],
    ["URLScan.io", "URLSCAN_API_KEY"],
    ["AbuseIPDB", "ABUSEIPDB_API_KEY"],
    ["Web Push", "VAPID_PRIVATE_KEY"],
  ];
  return [
    {
      name: "AI analysis",
      available: aiStatus === "available",
      status: aiStatus,
      model: latestAi?.model ?? "openai/gpt-6-astra",
      detail: !has("LOVABLE_API_KEY") ? "AI analysis is not configured." : latestAi?.safe_message ?? null,
      checkedAt: latestAi?.updated_at ?? null,
    },
    ...services.map(([name, env]) => {
      const available = has(env);
      return { name, available, status: available ? "available" : "unavailable", model: null, detail: null, checkedAt: null };
    }),
  ];
});
