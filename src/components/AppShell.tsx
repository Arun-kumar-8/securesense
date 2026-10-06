import { Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Home, ScanLine, Bell, History, User, ArrowLeft, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function useUnreadAlerts() {
  return useQuery({
    queryKey: ["alerts-unread"],
    queryFn: async () => {
      const { count } = await supabase.from("alerts").select("id", { count: "exact", head: true }).eq("is_read", false);
      return count ?? 0;
    },
  });
}

const NAV = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/scan", label: "Scan", icon: ScanLine },
  { to: "/alerts", label: "Alerts", icon: Bell },
  { to: "/history", label: "History", icon: History },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function AppShell({ title, back, children, action }: { title?: string; back?: boolean; children: ReactNode; action?: ReactNode }) {
  const router = useRouter();
  const { data: unread = 0 } = useUnreadAlerts();
  return (
    <div className="mx-auto min-h-screen max-w-md bg-background pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:p-3 focus:text-primary-foreground">Skip to content</a>
      <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 border-b border-border/60 bg-background/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur">
        {back ? (
          <Button variant="ghost" size="icon" aria-label="Go back" onClick={() => window.history.length > 1 ? router.history.back() : router.navigate({ to: "/dashboard" })} className="-ml-2 h-11 w-11 shrink-0 rounded-full">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        ) : (
          <ShieldCheck className="h-6 w-6 text-primary" />
        )}
        <h1 className="flex-1 truncate text-lg font-semibold">{title ?? "SecureSense"}</h1>
        {action}
      </header>
      <main id="main-content" tabIndex={-1} className="px-4 py-4">{children}</main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-sm backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground"
              activeProps={{ className: "text-primary", "aria-current": "page" }}
            >
              <Icon aria-hidden="true" className="h-5 w-5" />
              {label}
              {to === "/alerts" && unread > 0 && (
                <span className="absolute right-4 top-2 min-w-5 rounded-full bg-critical px-1.5 text-center text-[11px] font-bold text-destructive-foreground">
                  {unread}
                </span>
              )}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
