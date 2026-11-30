import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plug } from "lucide-react";
import { getIntegrationStatus } from "@/lib/integrations.functions";

export function IntegrationStatus() {
  const fn = useServerFn(getIntegrationStatus);
  const { data = [] } = useQuery({ queryKey: ["integration-status"], queryFn: () => fn() });
  const label = (status: string) => {
    if (status === "not_tested") return "Configured · not tested";
    if (status === "blocked_configuration") return "Configuration blocked";
    if (status === "blocked_credits") return "Credits required";
    if (status === "blocked_provider") return "Provider access blocked";
    if (status === "rate_limited") return "Rate limited";
    if (status === "error") return "Error";
    if (status === "available") return "Available";
    return "Unavailable";
  };
  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <p className="flex items-center gap-2 font-semibold"><Plug className="h-5 w-5 text-primary" />Connected services</p>
      <p className="mt-1 text-sm text-muted-foreground">AI and threat-check status is shown without exposing service credentials.</p>
      <ul className="mt-3 space-y-1">
        {data.map((i) => (
          <li key={i.name} className="py-1 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span>{i.name}</span>
              <span className={i.available ? "font-medium text-safe" : "text-muted-foreground"}>{label(i.status)}</span>
            </div>
            {i.name === "AI analysis" && (
              <p className="mt-1 text-xs text-muted-foreground">
                {i.model}{i.detail ? ` · ${i.detail}` : ""}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
