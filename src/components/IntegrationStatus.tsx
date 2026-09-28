import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plug } from "lucide-react";
import { getIntegrationStatus } from "@/lib/integrations.functions";

export function IntegrationStatus() {
  const fn = useServerFn(getIntegrationStatus);
  const { data = [] } = useQuery({ queryKey: ["integration-status"], queryFn: () => fn() });
  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <p className="flex items-center gap-2 font-semibold"><Plug className="h-5 w-5 text-primary" />Connected services</p>
      <p className="mt-1 text-sm text-muted-foreground">Unavailable services fall back to on-device checks.</p>
      <ul className="mt-3 space-y-1">
        {data.map((i) => (
          <li key={i.name} className="flex items-center justify-between text-sm">
            <span>{i.name}</span>
            <span className={i.available ? "font-medium text-safe" : "text-muted-foreground"}>{i.available ? "Available" : "Unavailable"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
