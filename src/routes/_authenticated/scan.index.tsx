import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SCAN_TYPES, type ScanType } from "@/lib/risk";

export const Route = createFileRoute("/_authenticated/scan/")({
  head: () => ({ meta: [{ title: "Security Scan – SecureSense" }, { name: "description", content: "Choose what you want SecureSense to check." }] }),
  component: ScanHome,
});

function ScanHome() {
  return (
    <AppShell title="Security Scan">
      <p className="mb-4 text-muted-foreground">What would you like to check?</p>
      <ul className="space-y-3">
        {(Object.keys(SCAN_TYPES) as ScanType[]).map((k) => {
          const t = SCAN_TYPES[k];
          return (
            <li key={k}>
              <Link to="/scan/$type" params={{ type: k }} className="flex min-h-16 items-center gap-4 rounded-2xl border border-border bg-card shadow-sm p-4 hover:bg-accent">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15"><t.icon className="h-5 w-5 text-primary" /></span>
                <div className="flex-1">
                  <p className="font-semibold">{t.label}</p>
                  <p className="text-sm text-muted-foreground">{t.desc}</p>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </AppShell>
  );
}
