import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Notice } from "@/components/ui/notice";
import { cn } from "@/lib/utils";

export type ContentStatus = "loading" | "empty" | "error" | "ready";

/** One stable region for async content. The caller sets its reserved minimum geometry
 * to fit the expected result, not a fake hard-coded height that clips at zoom. */
export function ContentState({
  state, children, empty, retry, error = "Le contenu n’a pas pu être chargé.", className,
}: {
  state: ContentStatus;
  children: ReactNode;
  empty: ReactNode;
  retry?: ReactNode;
  error?: string;
  className?: string;
}) {
  return (
    <div data-slot="content-state" aria-busy={state === "loading"}
      className={cn("min-h-36 rounded-xl border bg-card p-4", className)}>
      {state === "loading" && <>
        <span role="status" className="sr-only">Chargement…</span>
        <div aria-hidden className="space-y-3">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </>}
      {state === "empty" && empty}
      {state === "error" && <div className="space-y-3"><Notice tone="error" title="Erreur" live>{error}</Notice>{retry}</div>}
      {state === "ready" && children}
    </div>
  );
}
