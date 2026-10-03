// Static APK analysis. Never installs or executes code: unzips in memory and parses the binary AndroidManifest.xml.
import { unzipSync } from "fflate";

export const MAX_APK_BYTES = 30 * 1024 * 1024;

export type ApkComponent = { kind: string; name: string; exported: boolean; permission: string | null; actions: string[] };
export type ApkReport = {
  status: "analyzed" | "unsupported" | "error";
  error?: string;
  file: { name: string; size: number; sha256: string };
  packageName: string | null;
  appName: string | null;
  versionName: string | null;
  versionCode: string | null;
  minSdk: string | null;
  targetSdk: string | null;
  permissions: string[];
  dangerousPermissions: string[];
  components: ApkComponent[];
  exportedComponents: ApkComponent[];
  features: string[];
  signing: { v1Files: string[]; v1BlockSha256: string[]; v2v3Block: boolean };
  indicators: string[];
  riskScore: number;
};

const DANGEROUS: Record<string, number> = {
  READ_SMS: 20, RECEIVE_SMS: 15, SEND_SMS: 15, RECEIVE_MMS: 8, READ_CALL_LOG: 10, PROCESS_OUTGOING_CALLS: 10, CALL_PHONE: 6,
  READ_CONTACTS: 6, RECORD_AUDIO: 8, CAMERA: 4, ACCESS_FINE_LOCATION: 4, READ_PHONE_STATE: 4, READ_PHONE_NUMBERS: 6,
  SYSTEM_ALERT_WINDOW: 15, REQUEST_INSTALL_PACKAGES: 10, QUERY_ALL_PACKAGES: 5, BIND_ACCESSIBILITY_SERVICE: 25,
  BIND_DEVICE_ADMIN: 20, BIND_NOTIFICATION_LISTENER_SERVICE: 15, READ_EXTERNAL_STORAGE: 3, MANAGE_EXTERNAL_STORAGE: 8,
  WRITE_SETTINGS: 6, REQUEST_IGNORE_BATTERY_OPTIMIZATIONS: 4, FOREGROUND_SERVICE: 1, RECEIVE_BOOT_COMPLETED: 3,
  USE_FULL_SCREEN_INTENT: 4, BIND_VPN_SERVICE: 6, REQUEST_DELETE_PACKAGES: 6,
};

// android attr resource ids for obfuscated manifests with empty attribute names
const ATTR_IDS: Record<number, string> = {
  0x01010001: "label", 0x01010003: "name", 0x01010006: "permission", 0x01010010: "exported",
  0x0101020c: "minSdkVersion", 0x01010270: "targetSdkVersion", 0x0101021b: "versionCode", 0x0101021c: "versionName",
};

type El = { name: string; depth: number; attrs: Record<string, string> };

function parseAxml(buf: Uint8Array): El[] {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint16(0, true) !== 0x0003) throw new Error("Manifest is not Android binary XML");
  let strings: string[] = [];
  let resMap: number[] = [];
  const out: El[] = [];
  let depth = 0;
  let off = dv.getUint16(2, true);
  const str = (i: number) => (i >= 0 && i < strings.length ? strings[i]! : "");
  while (off + 8 <= buf.length) {
    const type = dv.getUint16(off, true), hsize = dv.getUint16(off + 2, true), size = dv.getUint32(off + 4, true);
    if (size < 8 || off + size > buf.length) break;
    if (type === 0x0001) {
      const count = dv.getUint32(off + 8, true), flags = dv.getUint32(off + 16, true), start = dv.getUint32(off + 20, true);
      const utf8 = (flags & 0x100) !== 0;
      strings = [];
      for (let i = 0; i < count; i++) {
        let p = off + start + dv.getUint32(off + hsize + i * 4, true);
        if (utf8) {
          let n = buf[p]!; p += n & 0x80 ? 2 : 1;
          n = buf[p]!; let bl = n;
          if (n & 0x80) { bl = ((n & 0x7f) << 8) | buf[p + 1]!; p += 2; } else p += 1;
          strings.push(new TextDecoder().decode(buf.subarray(p, p + bl)));
        } else {
          let n = dv.getUint16(p, true); p += 2;
          if (n & 0x8000) { n = ((n & 0x7fff) << 16) | dv.getUint16(p, true); p += 2; }
          let s = ""; for (let j = 0; j < n; j++) s += String.fromCharCode(dv.getUint16(p + j * 2, true));
          strings.push(s);
        }
      }
    } else if (type === 0x0180) {
      resMap = []; for (let p = off + hsize; p < off + size; p += 4) resMap.push(dv.getUint32(p, true));
    } else if (type === 0x0102) {
      const ext = off + 16;
      const name = str(dv.getUint32(ext + 4, true));
      const aStart = dv.getUint16(ext + 8, true), aSize = dv.getUint16(ext + 10, true), aCount = dv.getUint16(ext + 12, true);
      const attrs: Record<string, string> = {};
      for (let i = 0; i < aCount; i++) {
        const a = ext + aStart + i * aSize;
        const ni = dv.getUint32(a + 4, true);
        const an = str(ni) || ATTR_IDS[resMap[ni] ?? -1] || `attr${ni}`;
        const raw = dv.getUint32(a + 8, true), dt = buf[a + 15]!, data = dv.getUint32(a + 16, true);
        let v: string;
        if (raw !== 0xffffffff) v = str(raw);
        else if (dt === 0x03) v = str(data);
        else if (dt === 0x12) v = data !== 0 ? "true" : "false";
        else if (dt === 0x10) v = String(data | 0);
        else if (dt === 0x01) v = `@0x${data.toString(16)}`;
        else v = `0x${data.toString(16)}`;
        attrs[an] = v;
      }
      out.push({ name, depth, attrs });
      depth++;
    } else if (type === 0x0103) depth--;
    off += size;
  }
  return out;
}

async function sha256(b: Uint8Array) {
  const h = await crypto.subtle.digest("SHA-256", b as unknown as ArrayBuffer);
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function hasV2Block(buf: Uint8Array) {
  const magic = new TextEncoder().encode("APK Sig Block 42");
  const from = Math.max(0, buf.length - 4 * 1024 * 1024);
  outer: for (let i = buf.length - magic.length; i >= from; i--) {
    for (let j = 0; j < magic.length; j++) if (buf[i + j] !== magic[j]) continue outer;
    return true;
  }
  return false;
}

export function emptyReport(name: string, size: number, sha: string, status: ApkReport["status"], error: string): ApkReport {
  return { status, error, file: { name, size, sha256: sha }, packageName: null, appName: null, versionName: null, versionCode: null, minSdk: null, targetSdk: null,
    permissions: [], dangerousPermissions: [], components: [], exportedComponents: [], features: [], signing: { v1Files: [], v1BlockSha256: [], v2v3Block: false }, indicators: [], riskScore: 0 };
}

export async function analyzeApk(name: string, buf: Uint8Array): Promise<ApkReport> {
  const sha = await sha256(buf);
  if (buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) return emptyReport(name, buf.length, sha, "unsupported", "File is not a valid APK (ZIP) archive.");
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(buf, { filter: (f) => f.name === "AndroidManifest.xml" || /^META-INF\/[^/]+\.(RSA|DSA|EC)$/i.test(f.name) });
  } catch (e) { return emptyReport(name, buf.length, sha, "error", `Could not read archive: ${(e as Error).message}`); }
  const manifest = files["AndroidManifest.xml"];
  if (!manifest) return emptyReport(name, buf.length, sha, "unsupported", "No AndroidManifest.xml found — this is not an Android app package.");

  let els: El[];
  try { els = parseAxml(manifest); } catch (e) { return emptyReport(name, buf.length, sha, "error", `Manifest could not be parsed: ${(e as Error).message}`); }

  const r = emptyReport(name, buf.length, sha, "analyzed", "");
  delete r.error;
  const m = els.find((e) => e.name === "manifest");
  r.packageName = m?.attrs["package"] ?? null;
  r.versionName = m?.attrs["versionName"] ?? null;
  r.versionCode = m?.attrs["versionCode"] ?? null;
  const sdk = els.find((e) => e.name === "uses-sdk");
  r.minSdk = sdk?.attrs["minSdkVersion"] ?? null;
  r.targetSdk = sdk?.attrs["targetSdkVersion"] ?? null;
  const app = els.find((e) => e.name === "application");
  const label = app?.attrs["label"] ?? null;
  r.appName = label && !label.startsWith("@") ? label : label ? `(resource ${label})` : null;

  let cur: ApkComponent | null = null; let curDepth = -1;
  const comps: ApkComponent[] = [];
  const hasFilter = new Set<ApkComponent>();
  for (const e of els) {
    if (cur && e.depth <= curDepth) cur = null;
    if (e.name === "uses-permission" || e.name === "uses-permission-sdk-23") { const p = e.attrs["name"]; if (p) r.permissions.push(p); }
    else if (e.name === "uses-feature" && e.attrs["name"]) r.features.push(e.attrs["name"]);
    else if (["activity", "activity-alias", "service", "receiver", "provider"].includes(e.name)) {
      cur = { kind: e.name, name: e.attrs["name"] ?? "?", exported: e.attrs["exported"] === "true", permission: e.attrs["permission"] ?? null, actions: [] };
      if (e.attrs["exported"] === undefined) (cur as ApkComponent & { implicit?: boolean }).implicit = true;
      curDepth = e.depth; comps.push(cur);
    } else if (cur && e.name === "intent-filter") hasFilter.add(cur);
    else if (cur && e.name === "action" && e.attrs["name"]) cur.actions.push(e.attrs["name"]);
  }
  const target = Number(r.targetSdk ?? 0);
  for (const c of comps) {
    const implicit = (c as ApkComponent & { implicit?: boolean }).implicit;
    delete (c as ApkComponent & { implicit?: boolean }).implicit;
    if (implicit && hasFilter.has(c) && target < 31) c.exported = true;
  }
  r.components = comps.slice(0, 200);
  r.exportedComponents = comps.filter((c) => c.exported && c.kind !== "activity-alias").slice(0, 100);

  const short = (p: string) => p.replace(/^android\.permission\./, "");
  const perms = new Set(r.permissions.map(short));
  const boundPerms = new Set(comps.map((c) => c.permission).filter(Boolean).map((p) => short(p!)));
  const all = new Set([...perms, ...boundPerms]);
  r.dangerousPermissions = [...all].filter((p) => p in DANGEROUS);
  let score = r.dangerousPermissions.reduce((s, p) => s + (DANGEROUS[p] ?? 0), 0) * 0.6;

  const actions = comps.flatMap((c) => c.actions);
  const ind = r.indicators;
  const sms = all.has("READ_SMS") || all.has("RECEIVE_SMS");
  const access = all.has("BIND_ACCESSIBILITY_SERVICE");
  const overlay = all.has("SYSTEM_ALERT_WINDOW");
  const admin = all.has("BIND_DEVICE_ADMIN") || actions.includes("android.app.action.DEVICE_ADMIN_ENABLED");
  if (sms && access) { score += 30; ind.push("SMS access combined with Accessibility service (banking-trojan pattern)"); }
  if (overlay && access) { score += 20; ind.push("Screen overlay combined with Accessibility (can draw fake login screens)"); }
  if (sms && overlay) { score += 15; ind.push("SMS access combined with screen overlay (OTP theft pattern)"); }
  if (admin) { score += 15; ind.push("Requests device administrator capabilities (hard to uninstall)"); }
  if (all.has("BIND_NOTIFICATION_LISTENER_SERVICE")) ind.push("Can read all notifications (including OTPs)");
  if (all.has("REQUEST_INSTALL_PACKAGES")) ind.push("Can install other apps");
  if (actions.includes("android.provider.Telephony.SMS_RECEIVED")) { score += 10; ind.push("Listens for incoming SMS messages"); }
  if (actions.includes("android.intent.action.BOOT_COMPLETED")) ind.push("Starts automatically when the phone boots");
  if (perms.has("SEND_SMS")) ind.push("Can send SMS messages (possible premium-SMS fraud)");
  if (target && target < 23) { score += 10; ind.push(`Targets old Android SDK ${target} (bypasses runtime permission prompts)`); }
  const launchers = comps.filter((c) => c.actions.includes("android.intent.action.MAIN")).length;
  if (comps.length && launchers === 0 && access) { score += 10; ind.push("No launcher icon but uses Accessibility (hidden app)"); }

  r.signing.v1Files = Object.keys(files).filter((f) => f.startsWith("META-INF/"));
  r.signing.v1BlockSha256 = await Promise.all(r.signing.v1Files.map((f) => sha256(files[f]!)));
  r.signing.v2v3Block = hasV2Block(buf);
  if (!r.signing.v1Files.length && !r.signing.v2v3Block) { score += 20; ind.push("APK is not signed"); }

  r.riskScore = Math.min(100, Math.round(score));
  return r;
}

export function apkSummary(r: ApkReport) {
  if (r.status !== "analyzed") return `APK static analysis ${r.status}: ${r.error}`;
  return [
    `APK static analysis (file ${r.file.name}, ${r.file.size} bytes, SHA-256 ${r.file.sha256})`,
    `Package: ${r.packageName ?? "?"}; App name: ${r.appName ?? "?"}; Version: ${r.versionName ?? "?"} (${r.versionCode ?? "?"}); minSdk ${r.minSdk ?? "?"}, targetSdk ${r.targetSdk ?? "?"}`,
    `Signing: v1 files ${r.signing.v1Files.join(", ") || "none"}; v2/v3 block ${r.signing.v2v3Block ? "present" : "absent"}`,
    `Permissions (${r.permissions.length}): ${r.permissions.join(", ") || "none"}`,
    `Dangerous: ${r.dangerousPermissions.join(", ") || "none"}`,
    `Exported components (${r.exportedComponents.length}): ${r.exportedComponents.slice(0, 25).map((c) => `${c.kind} ${c.name}${c.permission ? ` [${c.permission}]` : ""}${c.actions.length ? ` {${c.actions.slice(0, 4).join(", ")}}` : ""}`).join("; ") || "none"}`,
    `Services: ${r.components.filter((c) => c.kind === "service").length}; Receivers: ${r.components.filter((c) => c.kind === "receiver").length}`,
    `Static indicators: ${r.indicators.join("; ") || "none"} (static score ${r.riskScore})`,
  ].join("\n");
}
