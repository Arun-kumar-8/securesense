// Web Push via VAPID (RFC 8292). Keys are derived server-side from the VAPID_SEED secret.
// Pushes carry no payload (no encryption needed); the service worker shows a generic alert
// and opens the Alerts screen, where the authenticated app loads the details.
import { p256 } from "@noble/curves/nist.js";

const enc = (s: string) => new TextEncoder().encode(s);
export const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function keys() {
  const seed = process.env["VAPID_SEED"];
  if (!seed) return null;
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc(`securesense-vapid:${seed}`)));
  return { d, pub: p256.getPublicKey(d, false) };
}

export async function vapidPublicKey() {
  const k = await keys();
  return k ? b64u(k.pub) : null;
}

export async function sendPush(endpoint: string): Promise<{ ok: boolean; status: number; gone: boolean }> {
  const k = await keys();
  if (!k) return { ok: false, status: 0, gone: false };
  const aud = new URL(endpoint).origin;
  const head = b64u(enc(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:security@securesense.app" })));
  const sig = p256.sign(enc(`${head}.${body}`), k.d);
  const jwt = `${head}.${body}.${b64u(sig)}`;
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { TTL: "86400", Urgency: "high", Authorization: `vapid t=${jwt}, k=${b64u(k.pub)}`, "Content-Length": "0" },
      signal: AbortSignal.timeout(8000),
    });
    return { ok: r.ok, status: r.status, gone: r.status === 404 || r.status === 410 };
  } catch {
    return { ok: false, status: 0, gone: false };
  }
}
