import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/hooks/use-profile";
import { SERVICES, statusOf } from "@/lib/protection";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/setup")({
  head: () => ({ meta: [{ title: "Activate Your Protection – SecureSense" }, { name: "description", content: "Choose which SecureSense protection services to enable." }] }),
  component: Setup,
});

function Setup() {
  const { data: profile } = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [, force] = useState(0);
  useEffect(() => {
    if (profile) setPrefs(profile.onboarded ? profile.protection : Object.fromEntries(SERVICES.map((s) => [s.key, true])));
  }, [profile]);

  async function toggle(key: string, v: boolean) {
    if (key === "notification" && v && typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission();
      force((n) => n + 1);
    }
    setPrefs((p) => ({ ...p, [key]: v }));
  }

  async function save() {
    const { error } = await supabase.from("profiles").update({ protection: prefs, onboarded: true }).eq("id", profile!.id);
    if (error) { toast.error(error.message); return; }
    await qc.invalidateQueries({ queryKey: ["profile"] });
    toast.success("Protection settings saved");
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="mx-auto min-h-screen max-w-md px-4 py-8">
      <ShieldCheck className="h-10 w-10 text-primary" />
      <h1 className="mt-3 text-2xl font-bold">Activate Your Protection</h1>
      <p className="mt-1 text-muted-foreground">Turn on the services you want. You can change these anytime in Profile.</p>
      <div className="mt-6 space-y-3">
        {SERVICES.map((s) => {
          const st = statusOf(s.key, prefs);
          return (
            <div key={s.key} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <s.icon className="mt-0.5 h-5 w-5 text-primary" />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{s.name}</p>
                    <Switch aria-label={`Toggle ${s.name}`} checked={!!prefs[s.key]} onCheckedChange={(v) => toggle(s.key, v)} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{s.purpose}</p>
                  <p className="mt-1 text-xs text-muted-foreground/80">🔒 {s.privacy}</p>
                  <span className={cn("mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium", st === "Active" ? "bg-safe/15 text-safe" : st === "Limited" ? "bg-medium/15 text-medium" : "bg-muted text-muted-foreground")}>
                    {st === "Limited" ? "Protection Limited" : st}
                  </span>
                  {st === "Limited" && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.key === "notification" ? "Allow notifications in your browser to fully activate." : "Your phone's browser doesn't allow automatic monitoring. Share or paste items into Scan instead."}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Button size="lg" className="mt-6 h-12 w-full text-base" onClick={save} disabled={!profile}>
        {profile?.onboarded ? "Save changes" : "Complete setup"}
      </Button>
    </div>
  );
}
