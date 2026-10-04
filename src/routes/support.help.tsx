import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/support/help")({
  head: () => ({ meta: [
    { title: "Help & FAQ – SecureSense" },
    { name: "description", content: "Answers to common questions about scanning, alerts, reports and protection in SecureSense." },
    { property: "og:title", content: "Help & FAQ – SecureSense" },
    { property: "og:description", content: "Answers to common questions about scanning, alerts, reports and protection in SecureSense." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Help,
});

const FAQ = [
  { q: "How do I check a suspicious link or message?", a: "Tap Scan, pick the type (Link, Message, Screenshot, APK, Email or Call), paste or upload it, and tap Analyze. You'll get a 0–100 risk score with reasons and next steps." },
  { q: "What do the risk levels mean?", a: "SAFE and LOW: no meaningful warning signs. MEDIUM: be careful and verify. HIGH and CRITICAL: very likely a scam — don't click, pay or share codes." },
  { q: "Why does a service say “Protection Limited”?", a: "Browsers can't read your SMS, calls or screen. Those services work when you share or paste content into SecureSense." },
  { q: "I think I've been scammed. What now?", a: "Call the national cybercrime helpline 1930 right away, contact your bank, then file a report in SecureSense with any screenshots so you have a record." },
  { q: "How do I track my report?", a: "Open History → Reports, or Profile → Report suspicious activity. Each report has an ID and status." },
  { q: "Is my data private?", a: "Yes. Only you can see your scans, alerts and reports. See the Privacy Center for details." },
];

function Help() {
  return (
    <AppShell title="Help" back>
      <div className="space-y-2">
        {FAQ.map((f) => (
          <details key={f.q} className="rounded-2xl border border-border bg-card shadow-sm p-4">
            <summary className="min-h-6 cursor-pointer font-medium">{f.q}</summary>
            <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
      <div className="mt-4 grid gap-2">
        <Link to="/support/how-it-works" className="flex min-h-11 items-center justify-center rounded-xl border border-border bg-card text-sm">How SecureSense works</Link>
        <Link to="/knowledge" className="flex min-h-11 items-center justify-center rounded-xl border border-border bg-card text-sm">Scam knowledge base</Link>
      </div>
    </AppShell>
  );
}
