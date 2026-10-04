import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/support/how-it-works")({
  head: () => ({ meta: [
    { title: "How SecureSense Works" },
    { name: "description", content: "Detect, analyze, compare, explain and warn: how SecureSense's AI agents assess scam risk." },
    { property: "og:title", content: "How SecureSense Works" },
    { property: "og:description", content: "Detect, analyze, compare, explain and warn: how SecureSense's AI agents assess scam risk." },
    { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: HowItWorks,
});

const STEPS = [
  { t: "1. Quick local check", b: "Instant checks for suspicious links, keywords and known bad indicators — no AI needed for obvious cases." },
  { t: "2. Threat intelligence", b: "Links and domains are compared with reputation services and known threat lists." },
  { t: "3. Specialist AI agents", b: "Only relevant agents run: Communication (pressure, OTP requests, impersonation), Website Trust (fake domains, phishing) and APK Trust (risky app permissions)." },
  { t: "4. Compare with known scams", b: "Your content is matched against verified scam cases and advisories in our knowledge base." },
  { t: "5. Explain & recommend", b: "A final agent combines everything into a 0–100 risk score, level, evidence and clear steps to stay safe." },
  { t: "6. Warn & record", b: "Medium and higher risks create an alert. Everything is saved to your private history." },
];

function HowItWorks() {
  return (
    <AppShell title="How It Works" back>
      <p className="mb-4 font-mono text-xs text-primary">DETECT → ANALYZE → COMPARE → EXPLAIN → WARN → DECIDE</p>
      <ol className="space-y-3">
        {STEPS.map((s) => <li key={s.t} className="rounded-2xl border border-border bg-card shadow-sm p-4"><p className="font-semibold">{s.t}</p><p className="mt-1 text-sm text-muted-foreground">{s.b}</p></li>)}
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">SecureSense helps you decide — it never blocks or deletes anything on your behalf.</p>
    </AppShell>
  );
}
