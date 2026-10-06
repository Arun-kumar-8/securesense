import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, Link2, MessageSquare, Brain, FileSearch } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SecureSense – Stop scams before they happen" },
      { name: "description", content: "Check links, messages, screenshots, emails, calls and APKs for scams with explainable AI risk scores." },
      { property: "og:title", content: "SecureSense – Stop scams before they happen" },
      { property: "og:description", content: "Check links, messages, screenshots, emails, calls and APKs for scams with explainable AI risk scores." },
    ],
  }),
  component: Welcome,
});

function Welcome() {
  const navigate = useNavigate();
  const [splash, setSplash] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => { if (!cancelled) setSplash(false); }, 700);
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled && data.session) navigate({ to: "/dashboard", replace: true });
    }).catch(() => { if (!cancelled) setSplash(false); });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [navigate]);

  if (splash)
    return (
      <div role="status" aria-label="Loading SecureSense" className="flex min-h-screen flex-col items-center justify-center gap-4">
        <ShieldCheck className="h-20 w-20 animate-pulse text-primary" />
        <p className="text-2xl font-bold">SecureSense</p>
        <p className="text-sm text-muted-foreground">A Digital Deception Shield</p>
      </div>
    );

  const points = [
    { icon: Link2, t: "Check suspicious links & websites" },
    { icon: MessageSquare, t: "Analyze SMS, emails, calls & screenshots" },
    { icon: Brain, t: "Six AI agents explain every risk" },
    { icon: FileSearch, t: "Evidence, similar scams & clear next steps" },
  ];
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col px-6 py-10">
      <div className="flex flex-1 flex-col justify-center">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15">
          <ShieldCheck className="h-9 w-9 text-primary" />
        </div>
         <p className="mb-3 text-lg font-semibold">SecureSense</p>
         <h1 className="text-3xl font-extrabold leading-tight">Stop scams <span className="text-primary">before</span> they reach your wallet.</h1>
        <p className="mt-3 text-muted-foreground">SecureSense detects, explains and warns you about phishing, fraud messages and malicious apps.</p>
        <ul className="mt-8 space-y-4">
          {points.map(({ icon: I, t }) => (
            <li key={t} className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-card"><I className="h-5 w-5 text-primary" /></span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </div>
      <Button asChild size="lg" className="mt-10 h-12 text-base">
        <Link to="/auth">Get started</Link>
      </Button>
      <Link to="/knowledge" className="mt-4 text-center text-sm text-muted-foreground underline">Browse the scam knowledge base</Link>
    </div>
  );
}
