import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const COUNTRIES = [
  { code: "+91", label: "India (+91)" }, { code: "+1", label: "US/Canada (+1)" }, { code: "+44", label: "UK (+44)" },
  { code: "+971", label: "UAE (+971)" }, { code: "+65", label: "Singapore (+65)" }, { code: "+61", label: "Australia (+61)" },
];
const COOLDOWN_S = 60;
const MAX_SENDS = 3;
const OTP_TTL_S = 300;

function friendly(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("expired")) return "This code has expired. Request a new one.";
  if (m.includes("invalid") || m.includes("token")) return "That code is incorrect. Check it and try again.";
  if (m.includes("rate") || m.includes("too many") || m.includes("security purposes")) return "Too many attempts. Please wait a few minutes and try again.";
  if (m.includes("phone") && m.includes("provider")) return "Mobile sign-in isn't available yet. Please use Google or email for now.";
  if (m.includes("unsupported") || m.includes("disabled")) return "Mobile sign-in isn't available yet. Please use Google or email for now.";
  return "Something went wrong. Please try again.";
}

// mode "signin": phone OTP sign-in. mode "link": attach a phone to the signed-in account.
export function PhoneOtp({ mode = "signin", onDone }: { mode?: "signin" | "link"; onDone?: () => void }) {
  const [country, setCountry] = useState("+91");
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sends, setSends] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [sentAt, setSentAt] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (step !== "code") return;
    const t = setInterval(() => { setNow(Date.now()); setCooldown((c) => Math.max(0, c - 1)); }, 1000);
    return () => clearInterval(t);
  }, [step]);

  const phone = `${country}${number.replace(/\D/g, "")}`;
  const valid = /^\+\d{8,15}$/.test(phone);
  const remaining = Math.max(0, OTP_TTL_S - Math.floor((now - sentAt) / 1000));
  const expired = step === "code" && remaining === 0;

  async function send() {
    if (!valid) { setError("Enter a valid mobile number."); return; }
    if (sends >= MAX_SENDS) { setError("You've reached the maximum number of codes. Please try again later."); return; }
    setBusy(true); setError(null);
    const { error: e } = mode === "link"
      ? await supabase.auth.updateUser({ phone })
      : await supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: true } });
    setBusy(false);
    if (e) { setError(friendly(e.message)); return; }
    setSends((s) => s + 1); setCooldown(COOLDOWN_S); setSentAt(Date.now()); setNow(Date.now());
    setAttempts(0); setCode(""); setStep("code");
    toast.success("Code sent by SMS");
  }

  async function verify(ev: React.FormEvent) {
    ev.preventDefault();
    if (expired) { setError("This code has expired. Request a new one."); return; }
    if (!/^\d{6}$/.test(code)) { setError("Enter the 6-digit code."); return; }
    if (attempts >= 5) { setError("Too many incorrect attempts. Request a new code."); return; }
    setBusy(true); setError(null);
    const { error: e } = await supabase.auth.verifyOtp({ phone, token: code, type: mode === "link" ? "phone_change" : "sms" });
    setBusy(false);
    setCode("");
    if (e) { setAttempts((a) => a + 1); setError(friendly(e.message)); return; }
    toast.success(mode === "link" ? "Mobile number linked" : "Signed in");
    onDone?.();
  }

  if (step === "phone")
    return (
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="phone">Mobile number</Label>
          <div className="flex gap-2">
            <select aria-label="Country code" value={country} onChange={(e) => setCountry(e.target.value)} className="h-12 rounded-md border border-input bg-background px-2 text-base">
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
            <Input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required value={number} onChange={(e) => setNumber(e.target.value)} className="h-12 flex-1 text-base" placeholder="98765 43210" />
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>{busy ? "Sending…" : "Send code"}</Button>
      </form>
    );

  return (
    <form onSubmit={verify} className="space-y-4">
      <p className="text-sm text-muted-foreground">Enter the 6-digit code sent to <span className="font-mono">{phone}</span>.</p>
      <div className="space-y-2">
        <Label htmlFor="otp">Verification code</Label>
        <Input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="h-12 text-center font-mono text-xl tracking-[0.5em]" />
        <p className="text-xs text-muted-foreground">{expired ? "Code expired." : `Code expires in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy || expired}>{busy ? "Verifying…" : "Verify"}</Button>
      <div className="flex justify-between text-sm">
        <button type="button" className="min-h-11 text-primary" onClick={() => { setStep("phone"); setError(null); }}>Change number</button>
        <button type="button" className="min-h-11 text-primary disabled:text-muted-foreground" disabled={cooldown > 0 || busy || sends >= MAX_SENDS} onClick={() => void send()}>
          {sends >= MAX_SENDS ? "Resend limit reached" : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </form>
  );
}
