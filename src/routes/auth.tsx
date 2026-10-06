import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneOtp } from "@/components/PhoneOtp";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in – SecureSense" },
      { name: "description", content: "Sign in to SecureSense with Google, mobile OTP or email." },
      { property: "og:title", content: "Sign in – SecureSense" },
      { property: "og:description", content: "Sign in to SecureSense with Google, mobile OTP or email." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<"email" | "phone">("phone");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => data.session && navigate({ to: "/dashboard", replace: true }));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => s && navigate({ to: "/dashboard", replace: true }));
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error(r.error.message ?? "Google sign-in failed");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/auth" } });
        if (error) throw error;
        if (!data.session) toast.success("Check your email to confirm your account.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <ShieldCheck className="mb-4 h-12 w-12 text-primary" />
      <p className="mb-2 text-lg font-semibold">SecureSense</p>
      <h1 className="text-2xl font-bold">{mode === "in" ? "Welcome back" : "Create your account"}</h1>
      <p className="mt-1 text-muted-foreground">Your protection, synced securely.</p>
      <Button variant="secondary" size="lg" className="mt-8 h-12 text-base" onClick={google}>
        Continue with Google
      </Button>
      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <div role="tablist" className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(["phone", "email"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={method === m} onClick={() => setMethod(m)} className={`min-h-11 rounded-lg text-sm font-medium ${method === m ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{m === "phone" ? "Mobile" : "Email"}</button>
        ))}
      </div>
      {method === "phone" ? <PhoneOtp /> : (<>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 text-base" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw">Password</Label>
          <Input id="pw" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 text-base" />
        </div>
        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>
          {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Sign up"}
        </Button>
      </form>
      <button className="mt-6 min-h-11 text-sm text-primary" onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
      </button>
      </>)}
    </div>
  );
}
