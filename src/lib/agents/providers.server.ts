// External threat-intelligence providers. Server-only: keys are read from process.env inside calls.
export type ProviderStatus = "available" | "unavailable" | "clean" | "suspicious" | "malicious" | "error";
export type ProviderFinding = {
  provider: string;
  target: string;
  status: ProviderStatus;
  score: number; // 0-100 risk contribution
  detail: string;
  cached?: boolean;
};

const TIMEOUT_MS = 8000;
const CACHE_HOURS = 12;

async function req(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (r.status === 429) throw new Error("rate limited — try again later");
  return r;
}

function errMsg(e: unknown) {
  if (e instanceof Error) return e.name === "TimeoutError" || e.name === "AbortError" ? "request timed out" : e.message;
  return "unknown error";
}

const b64url = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const isIp = (h: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(":");

async function virusTotal(url: string): Promise<ProviderFinding> {
  const key = process.env["VIRUSTOTAL_API_KEY"];
  const base = { provider: "VirusTotal", target: url };
  if (!key) return { ...base, status: "unavailable", score: 0, detail: "API key not configured" };
  try {
    const r = await req(`https://www.virustotal.com/api/v3/urls/${b64url(url)}`, { headers: { "x-apikey": key } });
    if (r.status === 404) return { ...base, status: "available", score: 0, detail: "URL not previously analysed by VirusTotal" };
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = (await r.json()) as { data?: { attributes?: { last_analysis_stats?: Record<string, number> } } };
    const s = j.data?.attributes?.last_analysis_stats ?? {};
    const mal = s["malicious"] ?? 0, sus = s["suspicious"] ?? 0, total = Object.values(s).reduce((a, b) => a + b, 0);
    const detail = `${mal} malicious, ${sus} suspicious of ${total} engines`;
    if (mal >= 2) return { ...base, status: "malicious", score: Math.min(100, 80 + mal * 2), detail };
    if (mal + sus > 0) return { ...base, status: "suspicious", score: 60, detail };
    return { ...base, status: "clean", score: 0, detail };
  } catch (e) { return { ...base, status: "error", score: 0, detail: errMsg(e) }; }
}

async function safeBrowsing(urls: string[]): Promise<ProviderFinding[]> {
  const key = process.env["GOOGLE_SAFE_BROWSING_KEY"];
  if (!key) return urls.map((u) => ({ provider: "Google Safe Browsing", target: u, status: "unavailable", score: 0, detail: "API key not configured" }));
  try {
    const r = await req(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${key}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: { clientId: "securesense", clientVersion: "1.0" },
        threatInfo: { threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"], platformTypes: ["ANY_PLATFORM"], threatEntryTypes: ["URL"], threatEntries: urls.map((url) => ({ url })) },
      }),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = (await r.json()) as { matches?: { threat: { url: string }; threatType: string }[] };
    return urls.map((u) => {
      const m = j.matches?.find((x) => x.threat.url === u);
      return m
        ? { provider: "Google Safe Browsing", target: u, status: "malicious" as const, score: 100, detail: `Flagged as ${m.threatType}` }
        : { provider: "Google Safe Browsing", target: u, status: "clean" as const, score: 0, detail: "No matches in Safe Browsing lists" };
    });
  } catch (e) { return urls.map((u) => ({ provider: "Google Safe Browsing", target: u, status: "error", score: 0, detail: errMsg(e) })); }
}

async function urlScan(host: string): Promise<ProviderFinding> {
  const key = process.env["URLSCAN_API_KEY"];
  const base = { provider: "URLScan.io", target: host };
  if (!key) return { ...base, status: "unavailable", score: 0, detail: "API key not configured" };
  try {
    const r = await req(`https://urlscan.io/api/v1/search/?q=${encodeURIComponent(`page.domain:${host}`)}&size=20`, { headers: { "API-Key": key } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = (await r.json()) as { total?: number; results?: { verdicts?: { overall?: { malicious?: boolean; score?: number } } }[] };
    const res = j.results ?? [];
    if (!res.length) return { ...base, status: "available", score: 0, detail: "No previous public scans of this domain" };
    const mal = res.filter((x) => x.verdicts?.overall?.malicious).length;
    const detail = `${mal} of ${res.length} recent scans marked malicious`;
    if (mal >= 2) return { ...base, status: "malicious", score: 85, detail };
    if (mal === 1) return { ...base, status: "suspicious", score: 55, detail };
    return { ...base, status: "clean", score: 0, detail };
  } catch (e) { return { ...base, status: "error", score: 0, detail: errMsg(e) }; }
}

async function abuseIpdb(ip: string): Promise<ProviderFinding> {
  const key = process.env["ABUSEIPDB_API_KEY"];
  const base = { provider: "AbuseIPDB", target: ip };
  if (!key) return { ...base, status: "unavailable", score: 0, detail: "API key not configured" };
  try {
    const r = await req(`https://api.abuseipdb.com/api/v2/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=90`, { headers: { Key: key, Accept: "application/json" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = (await r.json()) as { data?: { abuseConfidenceScore?: number; totalReports?: number } };
    const c = j.data?.abuseConfidenceScore ?? 0;
    const detail = `Abuse confidence ${c}% from ${j.data?.totalReports ?? 0} reports`;
    if (c >= 75) return { ...base, status: "malicious", score: 85, detail };
    if (c >= 25) return { ...base, status: "suspicious", score: 55, detail };
    return { ...base, status: "clean", score: 0, detail };
  } catch (e) { return { ...base, status: "error", score: 0, detail: errMsg(e) }; }
}

export function hostOf(u: string) {
  try { return new URL(u.startsWith("http") ? u : `http://${u}`).hostname.toLowerCase(); } catch { return u.toLowerCase(); }
}

// Queries all configured providers with a shared cache in threat_indicators.
export async function queryProviders(rawUrls: string[]): Promise<ProviderFinding[]> {
  const urls = [...new Set(rawUrls.map((u) => (u.startsWith("http") ? u : `http://${u}`)))].slice(0, 3);
  if (!urls.length) return [];
  const hosts = [...new Set(urls.map(hostOf))];

  let admin: typeof import("@/integrations/supabase/client.server").supabaseAdmin | null = null;
  try { admin = (await import("@/integrations/supabase/client.server")).supabaseAdmin; } catch { admin = null; }

  const cached = new Map<string, ProviderFinding>();
  if (admin) {
    try {
      const { data } = await admin.from("threat_indicators").select("value, source, details, expires_at")
        .in("value", [...urls, ...hosts]).gt("expires_at", new Date().toISOString());
      for (const row of data ?? []) {
        const d = row.details as unknown as ProviderFinding | null;
        if (d?.provider) cached.set(`${row.source}|${row.value}`, { ...d, cached: true });
      }
    } catch (e) { console.error("intel cache read", e); }
  }
  const hit = (p: string, t: string) => cached.get(`${p}|${t}`);

  const tasks: Promise<ProviderFinding | ProviderFinding[]>[] = [];
  const gsbTodo = urls.filter((u) => !hit("Google Safe Browsing", u));
  urls.forEach((u) => { const c = hit("Google Safe Browsing", u); if (c) tasks.push(Promise.resolve(c)); });
  if (gsbTodo.length) tasks.push(safeBrowsing(gsbTodo));
  for (const u of urls) tasks.push(Promise.resolve(hit("VirusTotal", u) ?? virusTotal(u)));
  for (const h of hosts) {
    tasks.push(Promise.resolve(hit("URLScan.io", h) ?? urlScan(h)));
    if (isIp(h)) tasks.push(Promise.resolve(hit("AbuseIPDB", h) ?? abuseIpdb(h)));
  }
  const settled = await Promise.allSettled(tasks);
  const out = settled.flatMap((s) => (s.status === "fulfilled" ? s.value : [])).flat();

  // Cache fresh, definitive findings (never unavailable/error).
  if (admin) {
    const fresh = out.filter((f) => !f.cached && ["clean", "suspicious", "malicious", "available"].includes(f.status));
    if (fresh.length) {
      const expires = new Date(Date.now() + CACHE_HOURS * 3600_000).toISOString();
      try {
        await admin.from("threat_indicators").insert(fresh.map((f) => ({
          value: f.target, source: f.provider, indicator_type: f.target.includes("/") ? "url" : isIp(f.target) ? "ip" : "domain",
          verdict: f.status === "available" ? "unknown" : f.status, details: f as unknown as never, expires_at: expires,
        })));
      } catch (e) { console.error("intel cache write", e); }
    }
  }
  return out;
}
