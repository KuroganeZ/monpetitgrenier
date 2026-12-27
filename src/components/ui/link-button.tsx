import Link from "next/link";
import type { ComponentProps } from "react";
import type { VariantProps } from "class-variance-authority";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Navigation is always a link; do not attach button semantics or fake disabled states. */
export function LinkButton({
  variant = "outline", size = "default", className, ...props
}: ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>) {
  return <Link {...props} data-slot="link-button" className={cn(buttonVariants({ variant, size }), className)} />;
}
