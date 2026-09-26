import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { KNOWLEDGE_BASE } from "@/lib/knowledge";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const Route = createFileRoute("/knowledge")({
  head: () => ({
    meta: [
      { title: "Scam Knowledge Base – SecureSense" },
      { name: "description", content: "Learn the warning signs of bank, phishing, job, investment, lottery, task and APK scams." },
      { property: "og:title", content: "Scam Knowledge Base – SecureSense" },
      { property: "og:description", content: "Learn the warning signs of common scams and how to stay safe." },
    ],
  }),
  component: Knowledge,
});

function Knowledge() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const list = KNOWLEDGE_BASE.filter((e) => `${e.title} ${e.type} ${e.description} ${e.indicators.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mx-auto min-h-screen max-w-md px-4 pb-10">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 bg-background/90 backdrop-blur">
        <button aria-label="Go back" onClick={() => router.history.back()} className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-muted"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="text-lg font-semibold">Scam Knowledge Base</h1>
      </header>
      <div className="relative my-3">
        <Search className="absolute left-3 top-3.5 h-5 w-5 text-muted-foreground" />
        <Input aria-label="Search scams" placeholder="Search scams…" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 pl-10 text-base" />
      </div>
      <Accordion type="single" collapsible className="space-y-2">
        {list.map((e) => (
          <AccordionItem key={e.id} value={e.id} id={e.id} className="rounded-2xl border-none bg-card px-4">
            <AccordionTrigger className="text-left">
              <div><p className="text-xs text-primary">{e.type}</p><p className="font-semibold">{e.title}</p></div>
            </AccordionTrigger>
            <AccordionContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">{e.description}</p>
              <div className="rounded-xl bg-background/60 p-3 font-mono text-xs">{e.example}</div>
              <div><p className="font-semibold">Warning signs</p><ul className="ml-4 list-disc text-muted-foreground">{e.warningSigns.map((w) => <li key={w}>{w}</li>)}</ul></div>
              <div><p className="font-semibold">How attackers operate</p><p className="text-muted-foreground">{e.attackerBehavior}</p></div>
              <div><p className="font-semibold">Stay safe</p><ul className="ml-4 list-disc text-muted-foreground">{e.recommendations.map((w) => <li key={w}>{w}</li>)}</ul></div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
