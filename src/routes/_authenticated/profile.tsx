import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, ShieldCheck, BookOpen, Flag, Lock, Trash2, LogOut, BatteryMedium, Bell, Activity, CircleHelp, Info } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { ThemePicker } from "@/components/ThemePicker";
import { IntegrationStatus } from "@/components/IntegrationStatus";
import { PhoneOtp } from "@/components/PhoneOtp";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile & Settings – SecureSense" }, { name: "description", content: "Manage your account, protection and privacy." }] }),
  component: Profile,
});

function Profile() {
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  async function clearHistory() {
    if (!confirm("Delete all your scan history and alerts? This can't be undone.")) return;
    await supabase.from("scans").delete().eq("user_id", p!.id);
    await supabase.from("alerts").delete().eq("user_id", p!.id);
    qc.invalidateQueries();
    toast.success("History deleted");
  }

  const [phone, setPhone] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setPhone(data.user?.phone || null)); }, [linking]);

  const row = "flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card shadow-sm px-4";
  return (
    <AppShell title="Profile">
      <section className="flex items-center gap-4 rounded-2xl border border-border bg-card shadow-sm p-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/20 text-xl font-bold text-primary">{(p?.display_name ?? p?.email ?? "?").charAt(0).toUpperCase()}</div>
        <div className="min-w-0"><p className="truncate font-semibold">{p?.display_name}</p><p className="truncate text-sm text-muted-foreground">{p?.email}</p></div>
      </section>
      <div className="mt-4 space-y-2">
        <div className="rounded-2xl border border-border bg-card shadow-sm p-4">
          <p className="font-semibold">Mobile number</p>
          {phone ? <p className="mt-1 font-mono text-sm text-muted-foreground">+{phone.replace(/^\+/, "")} · linked</p>
            : linking ? <div className="mt-3"><PhoneOtp mode="link" onDone={() => setLinking(false)} /></div>
            : <Button variant="secondary" className="mt-3 h-11" onClick={() => setLinking(true)}>Link mobile number</Button>}
        </div>
        <Link to="/setup" className={row}><ShieldCheck className="h-5 w-5 text-primary" /><span className="flex-1">Protection settings</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/knowledge" className={row}><BookOpen className="h-5 w-5 text-primary" /><span className="flex-1">Scam knowledge base</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/report" className={row}><Flag className="h-5 w-5 text-primary" /><span className="flex-1">Report suspicious activity</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/protection" className={row}><ShieldCheck className="h-5 w-5 text-primary" /><span className="flex-1">Live protection</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/activity" className={row}><Activity className="h-5 w-5 text-primary" /><span className="flex-1">Background activity</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/settings/notifications" className={row}><Bell className="h-5 w-5 text-primary" /><span className="flex-1">Notification settings</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/settings/battery" className={row}><BatteryMedium className="h-5 w-5 text-primary" /><span className="flex-1">Battery & performance</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/settings/privacy" className={row}><Lock className="h-5 w-5 text-primary" /><span className="flex-1">Privacy center</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/support/help" className={row}><CircleHelp className="h-5 w-5 text-primary" /><span className="flex-1">Help & FAQ</span><ChevronRight className="h-4 w-4" /></Link>
        <Link to="/support/how-it-works" className={row}><Info className="h-5 w-5 text-primary" /><span className="flex-1">How SecureSense works</span><ChevronRight className="h-4 w-4" /></Link>
      </div>
      <ThemePicker />
      <IntegrationStatus />
      <section className="mt-4 rounded-2xl border border-border bg-card shadow-sm p-4">
        <p className="flex items-center gap-2 font-semibold"><BatteryMedium className="h-5 w-5 text-primary" />Battery & performance</p>
        <p className="mt-1 text-sm text-muted-foreground">SecureSense runs quick checks on your device first and only uses deeper AI analysis when something looks suspicious — no constant background scanning.</p>
      </section>
      <section className="mt-4 rounded-2xl border border-border bg-card shadow-sm p-4">
        <p className="flex items-center gap-2 font-semibold"><Lock className="h-5 w-5 text-primary" />Privacy center</p>
        <p className="mt-1 text-sm text-muted-foreground">Only content you choose to scan is analyzed. Your history is private to your account.</p>
        <Button variant="outline" className="mt-3 h-11 w-full" onClick={clearHistory}><Trash2 className="h-4 w-4" />Delete my scan history</Button>
      </section>
      <Button variant="secondary" className="mt-4 h-12 w-full" onClick={signOut}><LogOut className="h-4 w-4" />Sign out</Button>
    </AppShell>
  );
}
