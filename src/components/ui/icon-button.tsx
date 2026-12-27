import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

/** Icon-only frequent action: accessible name required, 44 px target in both themes. */
export function IconButton({
  "aria-label": label, variant = "outline", type = "button", ...props
}: Omit<ComponentProps<typeof Button>, "size" | "aria-label"> & { "aria-label": string }) {
  return <Button {...props} aria-label={label} type={type} variant={variant} size="icon" />;
}
