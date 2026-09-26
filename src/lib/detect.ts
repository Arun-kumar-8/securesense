// Level 1: lightweight local checks (no network, no AI).
export type LocalFinding = { score: number; indicators: string[]; urls: string[] };

const KEYWORDS: [RegExp, number, string][] = [
  [/\botp\b|one[- ]time password|verification code/i, 25, "Requests an OTP / verification code"],
  [/password|\bpin\b|cvv/i, 20, "Asks for password, PIN or CVV"],
  [/urgent|immediately|within 24 ?hours|today only|last chance|act now/i, 15, "Creates urgency"],
  [/blocked|suspended|deactivat|disconnect|arrest|legal action/i, 20, "Uses threats or fear"],
  [/\bkyc\b|update (your )?(pan|aadhaar)/i, 20, "KYC / identity update pretext"],
  [/won|winner|lottery|lucky draw|prize|congratulations/i, 20, "Prize or lottery lure"],
  [/refund|cashback|reward points/i, 10, "Refund or reward pretext"],
  [/guaranteed|double your money|daily profit/i, 20, "Unrealistic financial promise"],
  [/anydesk|teamviewer|quicksupport|screen shar/i, 25, "Asks to install remote-access app"],
  [/registration fee|processing fee|pay .* to (claim|start)/i, 20, "Upfront fee request"],
  [/telegram|whatsapp me/i, 5, "Moves conversation to messaging app"],
  [/\.apk\b/i, 20, "Mentions an APK file"],
];

const DANGEROUS_PERMS: [string, number][] = [
  ["READ_SMS", 20], ["RECEIVE_SMS", 15], ["SEND_SMS", 15], ["BIND_ACCESSIBILITY_SERVICE", 25],
  ["SYSTEM_ALERT_WINDOW", 15], ["REQUEST_INSTALL_PACKAGES", 10], ["READ_CONTACTS", 8],
  ["CALL_PHONE", 8], ["READ_CALL_LOG", 10], ["BIND_DEVICE_ADMIN", 20], ["QUERY_ALL_PACKAGES", 5],
];

const BRANDS = ["sbi", "hdfc", "icici", "axis", "paytm", "phonepe", "amazon", "flipkart", "netflix", "paypal", "google", "apple", "microsoft", "whatsapp", "instagram", "facebook"];
const BAD_TLDS = [".xyz", ".top", ".click", ".tk", ".ml", ".ga", ".cf", ".gq", ".buzz", ".rest", ".icu", ".live", ".info"];
const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy", "shorturl.at"];

export function extractUrls(text: string): string[] {
  const m = text.match(/\b((https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/[^\s]*)?)/gi) ?? [];
  return [...new Set(m)].slice(0, 5);
}

function checkUrl(raw: string, out: LocalFinding) {
  let u: URL;
  try {
    u = new URL(raw.startsWith("http") ? raw : `http://${raw}`);
  } catch {
    out.indicators.push(`Malformed URL: ${raw}`);
    out.score += 10;
    return;
  }
  const host = u.hostname.toLowerCase();
  if (u.protocol === "http:" && raw.startsWith("http:")) { out.score += 10; out.indicators.push(`${host} does not use HTTPS`); }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) { out.score += 25; out.indicators.push(`Uses a raw IP address (${host})`); }
  if (host.startsWith("xn--") || host.includes(".xn--")) { out.score += 25; out.indicators.push(`Punycode / lookalike characters in ${host}`); }
  if (BAD_TLDS.some((t) => host.endsWith(t))) { out.score += 15; out.indicators.push(`High-risk domain ending on ${host}`); }
  if (SHORTENERS.includes(host)) { out.score += 15; out.indicators.push(`Link shortener hides destination (${host})`); }
  if (host.split(".").length > 4) { out.score += 10; out.indicators.push(`Excessive subdomains in ${host}`); }
  if (raw.includes("@")) { out.score += 15; out.indicators.push("URL contains '@' which can hide the real destination"); }
  const brand = BRANDS.find((b) => host.includes(b) && !host.endsWith(`${b}.com`) && !host.endsWith(`${b}.co.in`) && !host.endsWith(`${b}.in`));
  if (brand) { out.score += 25; out.indicators.push(`Brand "${brand}" used on a non-official domain`); }
  if (/(login|verify|secure|update|kyc|account|wallet|bonus)/i.test(host)) { out.score += 10; out.indicators.push(`Sensitive keywords in domain name`); }
  if (/(\d)/.test(host.replace(/\.\w+$/, "")) && brand) { out.score += 5; }
}

export function localCheck(type: string, text: string): LocalFinding {
  const out: LocalFinding = { score: 0, indicators: [], urls: [] };
  for (const [re, w, label] of KEYWORDS) if (re.test(text)) { out.score += w; out.indicators.push(label); }
  out.urls = extractUrls(text);
  for (const u of out.urls) checkUrl(u, out);
  if (type === "apk") {
    const up = text.toUpperCase();
    for (const [p, w] of DANGEROUS_PERMS) if (up.includes(p)) { out.score += w; out.indicators.push(`Dangerous permission: ${p}`); }
    if (up.includes("READ_SMS") && up.includes("BIND_ACCESSIBILITY_SERVICE")) { out.score += 20; out.indicators.push("SMS + Accessibility combination (banking trojan pattern)"); }
  }
  if (type === "call" && /^\s*\+?(?!91)\d{2,3}/.test(text) && /\+\d/.test(text)) {
    out.indicators.push("International caller number");
    out.score += 5;
  }
  out.score = Math.min(100, out.score);
  return out;
}
