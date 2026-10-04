import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/_authenticated/reports/$id")({
  head: () => ({ meta: [{ title: "Report Details – SecureSense" }, { name: "description", content: "Track the status and evidence of your scam report." }] }),
  component: ReportDetail,
});

const STEPS = ["Submitted", "Under Review", "Resolved"];

function ReportDetail() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["report", id],
    queryFn: async () => {
      const { data: r } = await supabase.from("reports").select("*").eq("id", id).maybeSingle();
      const { data: ev } = await supabase.from("report_evidence").select("*").eq("report_id", id).order("created_at");
      const files = await Promise.all((ev ?? []).map(async (e) => {
        const url = e.storage_path ? (await supabase.storage.from("report-evidence").createSignedUrl(e.storage_path, 600)).data?.signedUrl : undefined;
        return { ...e, url };
      }));
      return { r, files };
    },
  });
  const r = data?.r;
  const card = "rounded-2xl border border-border bg-card shadow-sm p-4";
  if (isLoading) return <AppShell title="Report" back><p className="text-sm text-muted-foreground">Loading…</p></AppShell>;
  if (!r) return <AppShell title="Report" back><p className="text-sm text-muted-foreground">Report not found.</p><Link to="/report" className="text-primary underline">Back to reports</Link></AppShell>;
  const idx = Math.max(0, STEPS.indexOf(r.status));

  return (
    <AppShell title={`Report ${r.reference}`} back>
      <section className={card}>
        <p className="text-xs text-muted-foreground">Report ID</p>
        <p className="font-mono text-lg font-semibold">{r.reference}</p>
        <p className="mt-2 text-sm"><span className="font-medium">{r.category}</span> · {new Date(r.created_at).toLocaleString()}</p>
      </section>
      <section className={`${card} mt-3`}>
        <h2 className="mb-3 font-semibold">Status</h2>
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-sm">
              {i <= idx ? <CheckCircle2 className="h-5 w-5 text-safe" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
              <span className={i <= idx ? "font-medium" : "text-muted-foreground"}>{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">Last updated {new Date(r.updated_at).toLocaleString()}</p>
      </section>
      <section className={`${card} mt-3 space-y-2 text-sm`}>
        <h2 className="font-semibold">Details</h2>
        {r.target && <p><span className="text-muted-foreground">Suspicious URL / phone: </span><span className="break-all font-mono">{r.target}</span></p>}
        {r.amount != null && <p><span className="text-muted-foreground">Amount requested/lost: </span><span className="font-mono">₹{Number(r.amount).toLocaleString()}</span></p>}
        <p className="whitespace-pre-wrap">{r.description}</p>
      </section>
      <section className={`${card} mt-3`}>
        <h2 className="mb-2 font-semibold">Evidence</h2>
        {data!.files.length === 0 ? <p className="text-sm text-muted-foreground">No files attached.</p> : (
          <div className="grid grid-cols-2 gap-2">
            {data!.files.map((f) => (
              <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-border">
                {f.mime_type?.startsWith("image/") && f.url ? <img src={f.url} alt={f.file_name ?? "Evidence"} className="h-28 w-full object-cover" />
                  : <div className="flex h-28 items-center justify-center"><FileText className="h-8 w-8 text-primary" /></div>}
                <p className="truncate px-2 py-1 text-xs">{f.file_name}</p>
              </a>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
