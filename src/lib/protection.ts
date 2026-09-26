import { Bell, MessageSquare, MonitorSmartphone, Package, Globe, Phone, type LucideIcon } from "lucide-react";

export type ServiceKey = "notification" | "sms" | "screen" | "apk" | "website" | "call";
export type ServiceStatus = "Active" | "Limited" | "Disabled";

export const SERVICES: { key: ServiceKey; name: string; icon: LucideIcon; purpose: string; privacy: string; browserSupported: boolean }[] = [
  { key: "notification", name: "Notification Protection", icon: Bell, purpose: "Sends you instant alerts when a threat is detected.", privacy: "We only send alerts; we never read other apps' notifications.", browserSupported: true },
  { key: "sms", name: "SMS Protection", icon: MessageSquare, purpose: "Checks incoming SMS for scam patterns.", privacy: "Messages are only analyzed when you share or paste them.", browserSupported: false },
  { key: "screen", name: "Screen Assistance", icon: MonitorSmartphone, purpose: "Helps spot scams in what's on your screen.", privacy: "Only screenshots you upload are analyzed.", browserSupported: false },
  { key: "apk", name: "APK & File Protection", icon: Package, purpose: "Checks app files before you install them.", privacy: "Only details you provide are analyzed; files are never installed.", browserSupported: true },
  { key: "website", name: "Website Protection", icon: Globe, purpose: "Checks links for phishing and fake sites.", privacy: "Only links you check are analyzed.", browserSupported: true },
  { key: "call", name: "Call Safety", icon: Phone, purpose: "Assesses suspicious callers and what they said.", privacy: "Only call details you enter are analyzed.", browserSupported: false },
];

export function statusOf(key: ServiceKey, prefs: Record<string, boolean>): ServiceStatus {
  const s = SERVICES.find((x) => x.key === key)!;
  if (!prefs[key]) return "Disabled";
  if (!s.browserSupported) return "Limited";
  if (key === "notification" && typeof Notification !== "undefined" && Notification.permission !== "granted") return "Limited";
  return "Active";
}

export function overallStatus(prefs: Record<string, boolean>): ServiceStatus {
  const st = SERVICES.map((s) => statusOf(s.key, prefs));
  if (st.every((x) => x === "Disabled")) return "Disabled";
  if (st.every((x) => x === "Active")) return "Active";
  return "Limited";
}
