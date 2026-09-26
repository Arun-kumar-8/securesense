export type KBEntry = {
  id: string;
  type: string;
  title: string;
  description: string;
  example: string;
  warningSigns: string[];
  attackerBehavior: string;
  recommendations: string[];
  indicators: string[];
};

export const KNOWLEDGE_BASE: KBEntry[] = [
  {
    id: "bank-kyc",
    type: "Bank / Payment Scam",
    title: "Fake bank KYC update",
    description: "Messages claim your bank account or card will be blocked unless you update KYC via a link.",
    example: "Dear customer, your SBI account will be suspended today. Update KYC now: http://sbi-kyc-update.xyz",
    warningSigns: ["Threat of account suspension", "Link not on the bank's official domain", "Asks for card, PIN or OTP"],
    attackerBehavior: "Creates urgency, sends a lookalike login page and captures your credentials and OTP.",
    recommendations: ["Never update KYC via SMS links", "Open your bank's official app", "Call the number printed on your card"],
    indicators: ["kyc", "account blocked", "suspended", "update pan", "bank", "card blocked"],
  },
  {
    id: "otp-share",
    type: "Bank / Payment Scam",
    title: "OTP sharing request",
    description: "Callers or messages posing as bank or delivery staff ask you to read out an OTP.",
    example: "Hi, this is your bank executive. Please share the OTP you just received to stop the fraudulent transaction.",
    warningSigns: ["Anyone asking for your OTP", "Claims of an ongoing fraud", "Pressure to act immediately"],
    attackerBehavior: "Triggers a real transaction or login and uses your OTP to complete it.",
    recommendations: ["Never share an OTP with anyone", "Banks never ask for OTPs", "Hang up and call the bank yourself"],
    indicators: ["otp", "one time password", "share the code", "verification code"],
  },
  {
    id: "phishing-login",
    type: "Phishing",
    title: "Credential phishing website",
    description: "A fake login page imitating a known brand to steal usernames and passwords.",
    example: "Your Netflix payment failed. Verify your details at netf1ix-billing.com/login",
    warningSigns: ["Misspelled domain", "Unusual domain ending", "Payment failure pretext"],
    attackerBehavior: "Clones the real site, harvests passwords and card details.",
    recommendations: ["Type the site address yourself", "Enable two-step verification", "Change password if entered"],
    indicators: ["verify your account", "login", "payment failed", "confirm your details", "password"],
  },
  {
    id: "investment",
    type: "Investment Scam",
    title: "Guaranteed-return investment",
    description: "Promises of doubling money via crypto, forex or stock tips groups.",
    example: "Join our VIP crypto group. Guaranteed 30% daily returns. Minimum ₹5,000.",
    warningSigns: ["Guaranteed high returns", "Pressure to invest quickly", "Unregistered platforms"],
    attackerBehavior: "Shows fake profits, lets small withdrawals, then blocks larger withdrawals.",
    recommendations: ["No legitimate investment is guaranteed", "Check regulator registration", "Never pay to withdraw"],
    indicators: ["guaranteed returns", "double your money", "crypto", "profit daily", "vip group"],
  },
  {
    id: "job",
    type: "Job Scam",
    title: "Work-from-home job offer",
    description: "Unsolicited job offers with high pay that require a registration or training fee.",
    example: "Earn ₹3000/day part time! Pay ₹499 registration to start today. Contact on WhatsApp.",
    warningSigns: ["Upfront fee", "No interview", "Contact only via WhatsApp/Telegram"],
    attackerBehavior: "Collects fees or personal documents, then disappears.",
    recommendations: ["Real employers don't charge fees", "Verify the company independently", "Don't share ID documents"],
    indicators: ["part time", "work from home", "registration fee", "earn per day", "hiring"],
  },
  {
    id: "task",
    type: "Telegram / Task Scam",
    title: "Like-and-earn task scam",
    description: "You are paid small amounts for liking videos, then asked to 'invest' in prepaid tasks.",
    example: "Like 3 YouTube videos and earn ₹150. Join Telegram for more tasks.",
    warningSigns: ["Paid for trivial tasks", "Move to Telegram", "Prepaid 'merchant' tasks"],
    attackerBehavior: "Builds trust with small payouts, then takes large deposits.",
    recommendations: ["Stop at the first request to deposit", "Report the Telegram account", "Don't recruit others"],
    indicators: ["telegram", "like videos", "task", "prepaid", "merchant task"],
  },
  {
    id: "lottery",
    type: "Lottery Scam",
    title: "You won a prize",
    description: "Notices of lottery, lucky draw or KBC wins that require a processing fee.",
    example: "Congratulations! You won ₹25,00,000 in KBC lucky draw. Pay ₹10,000 tax to claim.",
    warningSigns: ["You didn't enter any draw", "Fee to claim prize", "Celebrity names"],
    attackerBehavior: "Asks for repeated 'tax' or 'processing' payments.",
    recommendations: ["Ignore and delete", "Never pay to receive a prize", "Block the sender"],
    indicators: ["congratulations", "you won", "lottery", "lucky draw", "prize", "claim"],
  },
  {
    id: "support",
    type: "Fake Customer Support",
    title: "Fake helpline numbers",
    description: "Scammers publish fake support numbers online or call pretending to be support.",
    example: "Refund pending. Install AnyDesk so our support agent can process your refund.",
    warningSigns: ["Asks to install screen-sharing apps", "Refund pretext", "Number found via ads"],
    attackerBehavior: "Takes remote control of your phone and drains accounts.",
    recommendations: ["Never install remote-access apps on request", "Use numbers from official sites", "Uninstall AnyDesk/TeamViewer if installed"],
    indicators: ["anydesk", "teamviewer", "refund", "customer care", "support agent", "quicksupport"],
  },
  {
    id: "govt",
    type: "Fake Government Communication",
    title: "Electricity / police / customs threats",
    description: "Messages impersonating government bodies threatening disconnection, arrest or fines.",
    example: "Your electricity will be disconnected tonight at 9:30pm. Call officer 98XXXXXXXX immediately.",
    warningSigns: ["Threats with deadlines", "Personal mobile numbers", "Payment to personal accounts"],
    attackerBehavior: "Uses fear to force immediate payment or 'digital arrest' video calls.",
    recommendations: ["Government never demands payment over calls", "Check with the department directly", "Report to cybercrime helpline 1930"],
    indicators: ["disconnected", "electricity", "police", "arrest", "customs", "parcel seized", "digital arrest"],
  },
  {
    id: "social",
    type: "Social Media Scam",
    title: "Hacked friend asks for money",
    description: "A friend's hacked account or fake profile urgently asks to borrow money.",
    example: "Hey, I'm stuck, can you send ₹5000 on UPI? Will return tomorrow. Don't call, phone issue.",
    warningSigns: ["Unusual request from friend", "Refuses to call", "Urgent UPI transfer"],
    attackerBehavior: "Exploits trust in a known contact.",
    recommendations: ["Call the friend on their known number", "Don't send money via chat requests", "Warn the friend their account is hacked"],
    indicators: ["send money", "upi", "urgent", "stuck", "borrow"],
  },
  {
    id: "apk",
    type: "Malicious APK",
    title: "Malicious APK file",
    description: "APK files shared via WhatsApp/SMS posing as bank, wedding invites or reward apps.",
    example: "Download your reward points app: rewards.apk",
    warningSigns: ["APK shared outside Play Store", "Requests SMS and Accessibility permissions", "Unknown developer"],
    attackerBehavior: "Reads your SMS OTPs and overlays fake screens to steal banking access.",
    recommendations: ["Install apps only from Play Store", "Don't grant SMS/Accessibility to unknown apps", "Delete the APK"],
    indicators: [".apk", "install", "reward points", "read_sms", "accessibility", "wedding invitation"],
  },
];

export function retrieveSimilar(text: string, k = 3): KBEntry[] {
  const t = text.toLowerCase();
  return KNOWLEDGE_BASE.map((e) => ({
    e,
    s: e.indicators.reduce((a, i) => a + (t.includes(i) ? 1 : 0), 0),
  }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, k)
    .map((x) => x.e);
}
