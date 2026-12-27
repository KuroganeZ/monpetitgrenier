import type { ReactNode } from "react";
import { AlertCircle, CheckCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  tone?: "info" | "success" | "error";
  title: string;
  children?: ReactNode;
  /** Render as a live region for dynamic feedback, not every static notice. */
  live?: boolean;
  className?: string;
};

export function Notice({ tone = "info", title, children, live = false, className }: Props) {
  const Icon = tone === "success" ? CheckCircle : tone === "error" ? AlertCircle : Info;
  return (
    <div data-slot="notice" role={live ? (tone === "error" ? "alert" : "status") : undefined}
      className={cn("flex gap-2 rounded-lg border p-3",
        tone === "success" && "border-success/40 bg-success/5 text-success",
        tone === "error" && "border-destructive/40 bg-destructive/5 text-destructive",
        tone === "info" && "border-border bg-card text-foreground", className)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-0.5 text-sm text-foreground">{children}</div>}
      </div>
    </div>
  );
}
