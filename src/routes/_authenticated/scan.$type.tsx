import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SCAN_TYPES, type ScanType } from "@/lib/risk";
import { runScan } from "@/lib/scan.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/scan/$type")({
  beforeLoad: ({ params }) => {
    if (!(params.type in SCAN_TYPES)) throw notFound();
  },
  head: ({ params }) => ({ meta: [{ title: `${SCAN_TYPES[params.type as ScanType]?.label ?? "Scan"} – SecureSense` }, { name: "description", content: "Run a SecureSense security check." }] }),
  component: ScanInput,
});

const STEPS = ["Local pre-filter checks", "Threat intelligence lookup", "AI agents analyzing", "Comparing with known scams", "Building risk assessment"];

function ScanInput() {
  const { type } = Route.useParams() as { type: ScanType };
  const cfg = SCAN_TYPES[type];
  const scan = useServerFn(runScan);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [content, setContent] = useState("");
  const [image, setImage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!busy) return undefined;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400);
    return () => clearInterval(t);
  }, [busy]);

  function onFile(f?: File) {
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error("Please choose an image file."); return; }
    if (f.size > 5 * 1024 * 1024) { toast.error("Image must be under 5 MB."); return; }
    const r = new FileReader();
    r.onload = () => setImage(r.result as string);
    r.readAsDataURL(f);
  }

  async function submit() {
    if (type === "screenshot" ? !image : !content.trim()) { toast.error("Please add something to check."); return; }
    setBusy(true);
    try {
      const { id } = await scan({ data: { type, content, image } });
      qc.invalidateQueries();
      navigate({ to: "/analysis/$id", params: { id } });
    } catch (e) {
      toast.error((e as Error).message || "Scan failed");
      setBusy(false);
    }
  }

  if (busy)
    return (
      <AppShell title="Analyzing" >
        <div className="flex flex-col items-center py-10">
          <Loader2 className="h-14 w-14 animate-spin text-primary" />
          <p className="mt-4 text-lg font-semibold">Checking for deception…</p>
          <ul className="mt-8 w-full space-y-3">
            {STEPS.map((s, i) => (
              <li key={s} className={cn("flex items-center gap-3 rounded-xl bg-card p-3 text-sm", i > step && "opacity-40")}>
                {i < step ? <Check className="h-4 w-4 text-safe" /> : i === step ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <span className="h-4 w-4" />}
                {s}
              </li>
            ))}
          </ul>
        </div>
      </AppShell>
    );

  return (
    <AppShell title={cfg.label} back>
      <p className="mb-4 text-muted-foreground">{cfg.desc}</p>
      {type === "screenshot" && (
        <label className="mb-4 flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-card p-4 text-center">
          {image ? <img src={image} alt="Selected screenshot" className="max-h-64 rounded-lg" /> : (<><Upload className="h-8 w-8 text-primary" /><span className="text-sm">Tap to upload a screenshot</span></>)}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      )}
      <Textarea
        aria-label="Content to scan"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={cfg.placeholder}
        className={cn("font-mono text-base", type === "link" ? "min-h-24" : "min-h-48")}
      />
      <Button size="lg" className="mt-4 h-12 w-full text-base" onClick={submit}>Analyze now</Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">Nothing is opened, installed or clicked. Content is analyzed securely.</p>
    </AppShell>
  );
}
