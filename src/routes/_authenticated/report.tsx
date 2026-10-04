import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Paperclip, X, ChevronRight } from "lucide-react";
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
const ALLOWED = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
const MAX = 10 * 1024 * 1024;

function Report() {
  const search = Route.useSearch();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [category, setCategory] = useState("Message");
  const [target, setTarget] = useState(search.target ?? "");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const { data: reports = [] } = useQuery({
    queryKey: ["reports"],
    queryFn: async () => (await supabase.from("reports").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  function addFiles(list: FileList | null) {
    const next = [...files];
    for (const f of Array.from(list ?? [])) {
      if (!ALLOWED.includes(f.type)) { toast.error(`${f.name}: only PNG, JPG, WEBP or PDF allowed.`); continue; }
      if (f.size > MAX) { toast.error(`${f.name}: file is larger than 10 MB.`); continue; }
      if (next.length >= 5) { toast.error("Up to 5 files per report."); break; }
      next.push(f);
    }
    setFiles(next);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) { toast.error("Please describe what happened (at least 10 characters)."); return; }
    const amt = amount ? Number(amount) : null;
    if (amt !== null && (!Number.isFinite(amt) || amt < 0)) { toast.error("Enter a valid amount."); return; }
    setBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user!.id;
      const { data: rep, error } = await supabase.from("reports").insert({
        user_id: uid, category, target: target.trim().slice(0, 500) || null, description: description.trim().slice(0, 4000), amount: amt,
      }).select("id,reference").single();
      if (error) throw error;
      let failed = 0;
      for (const f of files) {
        const safe = f.name.replace(/[^\w.-]+/g, "_").slice(-80);
        const path = `${uid}/${rep.id}/${crypto.randomUUID()}-${safe}`;
        const up = await supabase.storage.from("report-evidence").upload(path, f, { contentType: f.type });
        if (up.error) { failed++; continue; }
        await supabase.from("report_evidence").insert({ report_id: rep.id, user_id: uid, kind: f.type.startsWith("image/") ? "screenshot" : "file", storage_path: path, file_name: f.name.slice(0, 200), mime_type: f.type, size_bytes: f.size });
      }
      if (failed) toast.error(`${failed} file(s) could not be uploaded.`);
      toast.success(`Report ${rep.reference} submitted. Thank you for helping others stay safe.`);
      qc.invalidateQueries({ queryKey: ["reports"] });
      navigate({ to: "/reports/$id", params: { id: rep.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit report.");
    } finally { setBusy(false); }
  }

  return (
    <AppShell title="Report Scam" back>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label>Type</Label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {CATS.map((c) => (
              <button type="button" key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={`min-h-11 rounded-xl border text-sm ${category === c ? "border-primary bg-primary/15 text-primary" : "border-border bg-card"}`}>{c}</button>
            ))}
          </div>
        </div>
        <div className="space-y-2"><Label htmlFor="t">Suspicious URL / phone / sender</Label><Input id="t" value={target} onChange={(e) => setTarget(e.target.value)} maxLength={500} className="h-12 font-mono" /></div>
        <div className="space-y-2"><Label htmlFor="d">What happened?</Label><Textarea id="d" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} className="min-h-32 text-base" /></div>
        <div className="space-y-2"><Label htmlFor="a">Amount requested or lost (optional)</Label><Input id="a" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-12" /></div>
        <div className="space-y-2">
          <Label htmlFor="f">Evidence / screenshots (optional)</Label>
          <label htmlFor="f" className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card text-sm text-muted-foreground"><Paperclip className="h-4 w-4" />Add files (PNG, JPG, WEBP, PDF · max 10 MB)</label>
          <input id="f" type="file" multiple accept={ALLOWED.join(",")} className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          {files.map((f, i) => (
            <div key={i} className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
              <span className="flex-1 truncate">{f.name}</span><span className="font-mono text-xs text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</span>
              <button type="button" aria-label={`Remove ${f.name}`} className="flex h-9 w-9 items-center justify-center" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <Button type="submit" size="lg" className="h-12 w-full" disabled={busy}>{busy ? "Submitting…" : "Submit report"}</Button>
        <p className="text-center text-xs text-muted-foreground">Lost money? Call the national cybercrime helpline 1930 immediately.</p>
      </form>
      {reports.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 font-semibold">Your reports</h2>
          <ul className="space-y-2">
            {reports.map((r) => (
              <li key={r.id}>
                <Link to="/reports/$id" params={{ id: r.id }} className="flex items-center gap-2 rounded-2xl border border-border bg-card shadow-sm p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-sm"><span className="font-medium">{r.category} · <span className="font-mono text-xs">{r.reference}</span></span><span className="rounded-full bg-primary/15 px-2 text-xs text-primary">{r.status}</span></div>
                    {r.target && <p className="truncate font-mono text-xs text-muted-foreground">{r.target}</p>}
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}
