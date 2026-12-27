import type { ComponentProps } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Controlled input. Query/results/loading never own or remount the field. */
export function SearchInput({
  "aria-label": label, className, ...props
}: Omit<ComponentProps<typeof Input>, "type" | "aria-label"> & { "aria-label": string }) {
  return (
    <div data-slot="search-input" className="relative min-w-0">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input {...props} type="search" aria-label={label} className={cn("min-h-11 pl-10", className)} />
    </div>
  );
}
