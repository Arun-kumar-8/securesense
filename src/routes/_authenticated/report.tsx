import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/report")({
  validateSearch: z.object({ target: z.string().optional() }),
  head: () => ({ meta: [{ title: "Report Suspicious Activity – SecureSense" }, { name: "description", content: "Report a scam website, number, message, email, account or app." }] }),
  component: Report,
});

const CATS = ["Website", "Phone", "Message", "Email", "Social Media", "APK/App"];

function Report() {
  const search = Route.useSearch();
  const qc = useQueryClient();
  const [category, setCategory] = useState("Message");
  const [target, setTarget] = useState(search.target ?? "");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: reports = [] } = useQuery({
    queryKey: ["reports"],
    queryFn: async () => (await supabase.from("reports").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) { toast.error("Please describe what happened (at least 10 characters)."); return; }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("reports").insert({
      user_id: u.user!.id, category, target: target.slice(0, 500) || null, description: description.slice(0, 4000), amount: amount ? Number(amount) : null,
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Report submitted. Thank you for helping others stay safe.");
    setDescription(""); setTarget(""); setAmount("");
    qc.invalidateQueries({ queryKey: ["reports"] });
  }

  return (
    <AppShell title="Report Scam" back>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label>Type</Label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {CATS.map((c) => (
              <button type="button" key={c} onClick={() => setCategory(c)} className={`min-h-11 rounded-xl border text-sm ${category === c ? "border-primary bg-primary/15 text-primary" : "border-border bg-card"}`}>{c}</button>
            ))}
          </div>
        </div>
        <div className="space-y-2"><Label htmlFor="t">Suspicious URL / phone / sender</Label><Input id="t" value={target} onChange={(e) => setTarget(e.target.value)} className="h-12 font-mono" /></div>
        <div className="space-y-2"><Label htmlFor="d">What happened?</Label><Textarea id="d" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-32 text-base" /></div>
        <div className="space-y-2"><Label htmlFor="a">Amount requested or lost (optional)</Label><Input id="a" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-12" /></div>
        <Button type="submit" size="lg" className="h-12 w-full" disabled={busy}>Submit report</Button>
        <p className="text-center text-xs text-muted-foreground">Lost money? Call the national cybercrime helpline 1930 immediately.</p>
      </form>
      {reports.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 font-semibold">Your reports</h2>
          <ul className="space-y-2">
            {reports.map((r) => (
              <li key={r.id} className="rounded-2xl border border-border bg-card shadow-sm p-3">
                <div className="flex justify-between text-sm"><span className="font-medium">{r.category}</span><span className="rounded-full bg-primary/15 px-2 text-xs text-primary">{r.status}</span></div>
                {r.target && <p className="truncate font-mono text-xs text-muted-foreground">{r.target}</p>}
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}
