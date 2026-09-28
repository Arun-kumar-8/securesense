import { useEffect, useState } from "react";
import { Palette, Check } from "lucide-react";
import { cn } from "@/lib/utils";

const THEMES = [
  { id: "light", label: "Light", swatch: ["#F8FAFC", "#2563EB"] },
  { id: "dark", label: "Dark", swatch: ["#0A0F1E", "#3B82F6"] },
  { id: "emerald", label: "Emerald", swatch: ["#F6FBF8", "#047857"] },
  { id: "violet", label: "Violet", swatch: ["#FAF8FF", "#6D28D9"] },
] as const;

export function ThemePicker() {
  const [theme, setTheme] = useState("light");
  useEffect(() => setTheme(localStorage.getItem("ss-theme") ?? "light"), []);
  function pick(id: string) {
    setTheme(id);
    localStorage.setItem("ss-theme", id);
    document.documentElement.dataset["theme"] = id;
  }
  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <p className="flex items-center gap-2 font-semibold"><Palette className="h-5 w-5 text-primary" />Theme</p>
      <div className="mt-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label="App theme">
        {THEMES.map((t) => (
          <button key={t.id} role="radio" aria-checked={theme === t.id} onClick={() => pick(t.id)}
            className={cn("flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium", theme === t.id ? "border-primary ring-2 ring-primary/30" : "border-border")}>
            <span className="relative flex h-7 w-7 overflow-hidden rounded-full border border-border">
              <span className="h-full w-1/2" style={{ background: t.swatch[0] }} />
              <span className="h-full w-1/2" style={{ background: t.swatch[1] }} />
              {theme === t.id && <Check className="absolute inset-0 m-auto h-4 w-4 text-primary-foreground" />}
            </span>
            {t.label}
          </button>
        ))}
      </div>
    </section>
  );
}
