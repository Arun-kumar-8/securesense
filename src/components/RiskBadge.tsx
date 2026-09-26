import { LEVEL_STYLE, type RiskLevel } from "@/lib/risk";
import { cn } from "@/lib/utils";

export function RiskBadge({ level, className }: { level: string; className?: string }) {
  const s = LEVEL_STYLE[(level as RiskLevel) in LEVEL_STYLE ? (level as RiskLevel) : "LOW"];
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold", s.text, s.bg, s.border, className)}>
      {level}
    </span>
  );
}

export function RiskGauge({ score, level }: { score: number; level: string }) {
  const s = LEVEL_STYLE[(level as RiskLevel) in LEVEL_STYLE ? (level as RiskLevel) : "LOW"];
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn("relative h-36 w-36", s.text)}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-4xl font-bold">{score}</span>
        <span className="text-xs text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}
