"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Label + hint/error stay linked on a native or Base-UI input. */
export function InputField({
  label, hint, error, id, className, ...props
}: ComponentProps<typeof Input> & {
  label: string;
  hint?: ReactNode;
  error?: string;
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  const describedBy = [props["aria-describedby"], hint ? `${fieldId}-hint` : undefined, error ? `${fieldId}-error` : undefined].filter(Boolean).join(" ");
  return (
    <div className="min-w-0 space-y-1">
      <Label htmlFor={fieldId}>{label}</Label>
      <Input {...props} id={fieldId} aria-invalid={Boolean(error) || props["aria-invalid"]}
        aria-describedby={describedBy || undefined}
        className={cn("min-h-11", className)} />
      {hint && <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
      {error && <p id={`${fieldId}-error`} role="alert" className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  );
}
