import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Loader2, ShieldCheck, WifiOff } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { submitEvent } from "@/lib/background.functions";
import { enqueueEvent } from "@/lib/pwa-client";

export const Route = createFileRoute("/_authenticated/share")({
  validateSearch: z.object({ title: z.string().optional(), text: z.string().optional(), url: z.string().optional() }),
  head: () => ({ meta: [{ title: "Checking Shared Item – SecureSense" }, { name: "description", content: "SecureSense is checking the link or text you shared." }] }),
  component: SharePage,
});

type Res = Awaited<ReturnType<typeof submitEvent>>;

function SharePage() {
  const s = Route.useSearch();
  const content = [s.title, s.text, s.url].filter(Boolean).join(" ").trim().slice(0, 5000);
  const [state, setState] = useState<"working" | "queued" | "done" | "error">("working");
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current || !content) return;
    ran.current = true;
    if (!navigator.onLine) { void enqueueEvent({ eventType: "share", source: "Share sheet", content }); setState("queued"); return; }
    submitEvent({ data: { eventType: "share", source: "Share sheet", content } })
      .then((r) => { setRes(r); setState("done"); })
      .catch((e) => { setErr(e instanceof Error ? e.message : "Check failed"); setState("error"); });
  }, [content]);

  return (
    <AppShell title="Shared item" back>
      {!content ? <p className="text-sm text-muted-foreground">Nothing was shared. Use your phone's Share button and pick SecureSense.</p> : (
        <div className="rounded-2xl border border-border bg-card shadow-sm p-4">
          <p className="break-all font-mono text-xs text-muted-foreground">{content.slice(0, 300)}</p>
          {state === "working" && <p className="mt-3 flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Checking…</p>}
          {state === "queued" && <p className="mt-3 flex items-center gap-2 text-sm"><WifiOff className="h-4 w-4" />You're offline. Queued — it will be checked automatically when you reconnect.</p>}
          {state === "error" && <p className="mt-3 text-sm text-high">{err}</p>}
          {state === "done" && res && (
            <div className="mt-3 space-y-3">
              <div className="flex items-center gap-2 text-sm">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <span>{res.result === "duplicate" ? "Already checked recently" : res.result === "clean" ? "No warning signs found by quick check" : "Analysis complete"}</span>
                {res.riskLevel && <RiskBadge level={res.riskLevel} />}
              </div>
              {res.scanId && <Link to="/analysis/$id" params={{ id: res.scanId }} className="flex min-h-11 items-center justify-center rounded-xl bg-primary text-sm font-medium text-primary-foreground">View analysis</Link>}
            </div>
          )}
        </div>
      )}
      <Link to="/activity" className="mt-4 block text-center text-sm text-primary">See all activity</Link>
    </AppShell>
  );
}
