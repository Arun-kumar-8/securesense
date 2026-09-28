import { createServerFn } from "@tanstack/react-start";

// Reports which external services are configured. Never returns key values.
export const getIntegrationStatus = createServerFn({ method: "GET" }).handler(async () => {
  const has = (k: string) => Boolean(process.env[k]);
  return [
    { name: "AI analysis", available: has("LOVABLE_API_KEY") },
    { name: "Google Safe Browsing", available: has("GOOGLE_SAFE_BROWSING_KEY") },
    { name: "VirusTotal", available: has("VIRUSTOTAL_API_KEY") },
    { name: "URLScan.io", available: has("URLSCAN_API_KEY") },
    { name: "AbuseIPDB", available: has("ABUSEIPDB_API_KEY") },
    { name: "Web Push", available: has("VAPID_PRIVATE_KEY") },
  ];
});
