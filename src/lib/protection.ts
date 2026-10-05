import { Bell, MessageSquare, MonitorSmartphone, Package, Globe, Phone, type LucideIcon } from "lucide-react";

export type ServiceKey = "notification" | "sms" | "screen" | "apk" | "website" | "call";
export type ServiceStatus = "Active" | "Limited" | "Unavailable" | "Disabled";

export const SERVICES: { key: ServiceKey; name: string; icon: LucideIcon; purpose: string; privacy: string; browserSupported: boolean; limitation?: string; manual?: { type: string; label: string } }[] = [
  { key: "notification", name: "Notification Protection", icon: Bell, purpose: "Sends you instant alerts when a threat is detected.", privacy: "We only send alerts; we never read other apps' notifications.", browserSupported: true },
  { key: "sms", name: "SMS Protection", icon: MessageSquare, purpose: "Checks SMS for scam patterns.", privacy: "Messages are only analyzed when you share or paste them.", browserSupported: false,
    limitation: "Browsers and installed web apps cannot read your SMS inbox. Share a message to SecureSense or paste it into Check Message.", manual: { type: "message", label: "Check a message" } },
  { key: "screen", name: "Screen Assistance", icon: MonitorSmartphone, purpose: "Helps spot scams in what's on your screen.", privacy: "Only screenshots you upload are analyzed.", browserSupported: false,
    limitation: "Web apps cannot see other apps or your screen. Take a screenshot and upload it to Check Screenshot.", manual: { type: "screenshot", label: "Check a screenshot" } },
  { key: "apk", name: "APK & File Protection", icon: Package, purpose: "Checks app files before you install them.", privacy: "Files are analyzed, never installed.", browserSupported: true },
  { key: "website", name: "Website Protection", icon: Globe, purpose: "Checks links for phishing and fake sites.", privacy: "Only links you check or share are analyzed.", browserSupported: true },
  { key: "call", name: "Call Safety", icon: Phone, purpose: "Assesses suspicious callers and what they said.", privacy: "Only call details you enter are analyzed.", browserSupported: false,
    limitation: "Web apps cannot detect or listen to phone calls. Enter the number and what the caller said in Check Call.", manual: { type: "call", label: "Check a call" } },
];

export function statusOf(key: ServiceKey, prefs: Record<string, boolean>): ServiceStatus {
  const s = SERVICES.find((x) => x.key === key)!;
  if (!prefs[key]) return "Disabled";
  if (!s.browserSupported) return "Unavailable";
  if (key === "notification") {
    if (typeof Notification === "undefined") return "Unavailable";
    if (Notification.permission !== "granted") return "Limited";
  }
  return "Active";
}

// Overall status considers only what a browser/PWA can actually provide.
export function overallStatus(prefs: Record<string, boolean>): ServiceStatus {
  const st = SERVICES.map((s) => statusOf(s.key, prefs));
  if (st.every((x) => x === "Disabled")) return "Disabled";
  const supported = SERVICES.filter((s) => s.browserSupported).map((s) => statusOf(s.key, prefs));
  if (supported.every((x) => x === "Active")) return "Active";
  return "Limited";
}

export function statusLabel(s: ServiceStatus) {
  return s === "Limited" ? "Protection Limited" : s === "Unavailable" ? "Unavailable in browser" : s;
}
export function statusClass(s: ServiceStatus) {
  return s === "Active" ? "bg-safe/15 text-safe" : s === "Limited" ? "bg-medium/15 text-medium" : s === "Unavailable" ? "bg-high/10 text-high" : "bg-muted text-muted-foreground";
}
