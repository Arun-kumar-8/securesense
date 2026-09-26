import { Link2, MessageSquare, Image, Package, Mail, Phone, type LucideIcon } from "lucide-react";

export type RiskLevel = "SAFE" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ScanType = "link" | "message" | "screenshot" | "apk" | "email" | "call";

export function levelFromScore(s: number): RiskLevel {
  if (s >= 85) return "CRITICAL";
  if (s >= 65) return "HIGH";
  if (s >= 40) return "MEDIUM";
  if (s >= 20) return "LOW";
  return "SAFE";
}

export const LEVEL_STYLE: Record<RiskLevel, { text: string; bg: string; border: string }> = {
  SAFE: { text: "text-safe", bg: "bg-safe/15", border: "border-safe/40" },
  LOW: { text: "text-low", bg: "bg-low/15", border: "border-low/40" },
  MEDIUM: { text: "text-medium", bg: "bg-medium/15", border: "border-medium/40" },
  HIGH: { text: "text-high", bg: "bg-high/15", border: "border-high/40" },
  CRITICAL: { text: "text-critical", bg: "bg-critical/20", border: "border-critical/50" },
};

export const SCAN_TYPES: Record<
  ScanType,
  { label: string; desc: string; icon: LucideIcon; placeholder: string }
> = {
  link: { label: "Check Link", desc: "Paste a URL or website", icon: Link2, placeholder: "https://example.com/login" },
  message: { label: "Check Message", desc: "SMS, WhatsApp or chat", icon: MessageSquare, placeholder: "Paste the message you received…" },
  screenshot: { label: "Check Screenshot", desc: "Upload an image to read", icon: Image, placeholder: "Optional note about the screenshot" },
  apk: { label: "Scan APK", desc: "App name & permissions", icon: Package, placeholder: "App name, package name, source and permissions (e.g. READ_SMS, BIND_ACCESSIBILITY_SERVICE)" },
  email: { label: "Check Email", desc: "Sender, subject & body", icon: Mail, placeholder: "From: …\nSubject: …\n\nEmail body…" },
  call: { label: "Check Call", desc: "Number & what was said", icon: Phone, placeholder: "Caller number and a summary of what the caller said…" },
};
