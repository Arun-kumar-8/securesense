import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export function PageLoading() {
  return <div role="status" aria-label="Loading content" className="space-y-3"><span className="sr-only">Loading content…</span>{[0, 1, 2].map((i) => <Skeleton key={i} aria-hidden="true" className="h-20 w-full" />)}</div>;
}

export function PageError({ retry }: { retry: () => void }) {
  return <div role="alert" className="space-y-3 py-4"><p>Couldn’t load this content. Check your connection and try again.</p><Button variant="outline" onClick={retry}>Try again</Button></div>;
}