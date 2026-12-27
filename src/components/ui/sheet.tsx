"use client";

import type { ComponentProps } from "react";
import { DialogContent } from "@/components/ui/dialog";

export {
  Dialog as Sheet, DialogTrigger as SheetTrigger, DialogClose as SheetClose,
  DialogTitle as SheetTitle, DialogDescription as SheetDescription,
} from "@/components/ui/dialog";

/** Responsive dialog: bottom sheet at touch sizes; centered at sm.
 * The header/footer stay in place while the body can scroll. */
export function SheetContent({ children, ...props }: Omit<ComponentProps<typeof DialogContent>, "sheet">) {
  return <DialogContent {...props} sheet>{children}</DialogContent>;
}
