// Browser-only helpers. Call from effects/event handlers only.
import { getPushConfig, savePushSubscription, removePushSubscription, submitEvent } from "./background.functions";

export function swAllowed() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
  if (!import.meta.env.PROD) return false;
  if (window.self !== window.top) return false;
  const h = location.hostname;
  if (/^(id-preview--|preview--)/.test(h) || /(^|\.)lovableproject(-dev)?\.com$/.test(h) || /(^|\.)beta\.lovable\.dev$/.test(h)) return false;
  if (new URLSearchParams(location.search).get("sw") === "off") return false;
  return true;
}

export async function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  if (!swAllowed()) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.filter((r) => r.active?.scriptURL.endsWith("/sw.js")).map((r) => r.unregister()));
    return null;
  }
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export type PushState = "unsupported" | "preview" | "denied" | "subscribed" | "not-subscribed" | "not-configured";

export async function getPushState(): Promise<PushState> {
  if (typeof window === "undefined" || !("PushManager" in window) || typeof Notification === "undefined") return "unsupported";
  if (!swAllowed()) return "preview";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "subscribed" : "not-subscribed";
}

function keyBytes(b64: string) {
  const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export async function enablePush(): Promise<PushState> {
  const state = await getPushState();
  if (state === "unsupported" || state === "preview" || state === "denied") return state;
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "not-subscribed";
  const { publicKey } = await getPushConfig();
  if (!publicKey) return "not-configured";
  const reg = (await navigator.serviceWorker.getRegistration("/")) ?? (await registerServiceWorker());
  if (!reg) return "preview";
  await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  const j = sub.toJSON();
  await savePushSubscription({ data: { endpoint: sub.endpoint, p256dh: j.keys?.["p256dh"] ?? "", auth: j.keys?.["auth"] ?? "", userAgent: navigator.userAgent.slice(0, 300) } });
  return "subscribed";
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) { await removePushSubscription({ data: { endpoint: sub.endpoint } }); await sub.unsubscribe(); }
}

// ---- Offline event queue (localStorage), flushed on reconnect / background sync ----
type Queued = { eventType: "share" | "clipboard" | "queued_scan"; source: string; content: string; at: number };
const KEY = "ss-event-queue";
const read = (): Queued[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
const write = (q: Queued[]) => { localStorage.setItem(KEY, JSON.stringify(q.slice(-50))); window.dispatchEvent(new Event("ss-queue")); };
export const queueSize = () => (typeof window === "undefined" ? 0 : read().length);

export async function enqueueEvent(ev: Omit<Queued, "at">) {
  const q = read();
  if (!q.some((x) => x.content === ev.content)) q.push({ ...ev, at: Date.now() }); // local dedupe
  write(q);
  try {
    const reg = (await navigator.serviceWorker?.getRegistration("/")) as (ServiceWorkerRegistration & { sync?: { register(t: string): Promise<void> } }) | undefined;
    await reg?.sync?.register("ss-flush");
  } catch { /* background sync unsupported */ }
}

let flushing = false;
export async function flushQueue() {
  if (flushing || !navigator.onLine) return 0;
  flushing = true;
  let done = 0;
  try {
    for (const ev of read()) {
      try { await submitEvent({ data: { eventType: ev.eventType, source: ev.source, content: ev.content } }); }
      catch (e) { if (!navigator.onLine) break; console.error("queued event failed", e); }
      write(read().filter((x) => x.at !== ev.at));
      done++;
    }
  } finally { flushing = false; }
  return done;
}

export function supportsBackgroundSync() {
  return typeof window !== "undefined" && "SyncManager" in window;
}
