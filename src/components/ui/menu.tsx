"use client";

import { useRef } from "react";
import { Menu as Primitive } from "@base-ui/react/menu";
import { cn } from "@/lib/utils";

/** Base UI handles focus, but an immediate mouseleave/trigger-hover event
 * can follow Escape while the instant/reduced-motion popup is leaving.
 * Preserve the explicit Escape target across these close notifications.
 * Reset on the next open, and never steal focus from outside clicks, Tab,
 * or selection of an action opening a new dialog. */
function Menu<Payload>({ onOpenChange, onOpenChangeComplete, ...props }: Primitive.Root.Props<Payload>) {
  const escapeTrigger = useRef<HTMLElement | null>(null);
  return (
    <Primitive.Root
      {...props}
      onOpenChange={(open, details) => {
        onOpenChange?.(open, details);
        if (details.isCanceled) return;
        if (open) escapeTrigger.current = null;
        else if (details.reason === "escape-key" && details.trigger instanceof HTMLElement) {
          escapeTrigger.current = details.trigger;
        }
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          const trigger = escapeTrigger.current;
          escapeTrigger.current = null;
          if (trigger) requestAnimationFrame(() => {
            if (trigger.isConnected && trigger.getAttribute("aria-expanded") !== "true") {
              trigger.focus({ preventScroll: true });
            }
          });
        }
        onOpenChangeComplete?.(open);
      }}
    />
  );
}
const MenuTrigger = Primitive.Trigger;

/** For short lists of actions. Base UI manages arrow navigation, Escape and focus return. */
function MenuContent({ children, className, ...props }: Primitive.Popup.Props) {
  return (
    <Primitive.Portal>
      <Primitive.Positioner sideOffset={8} align="end" className="z-50">
        <Primitive.Popup
          {...props}
          data-slot="menu-content"
          className={cn("max-h-(--available-height) min-w-44 max-w-[calc(100vw-2rem)] overflow-auto rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none duration-[var(--motion-menu)] motion-reduce:animate-none motion-reduce:data-open:animate-none motion-reduce:data-closed:animate-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0", className)}
        >
          {children}
        </Primitive.Popup>
      </Primitive.Positioner>
    </Primitive.Portal>
  );
}

function MenuItem({ className, tone = "default", ...props }: Primitive.Item.Props & { tone?: "default" | "danger" }) {
  return (
    <Primitive.Item
      {...props}
      data-slot="menu-item"
      className={cn(
        "flex min-h-11 cursor-default select-none items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
        tone === "danger" && "text-destructive data-highlighted:text-destructive",
        className,
      )}
    />
  );
}

/** Separate dangerous actions from common commands; open a confirmation before mutating data. */
function MenuSeparator() {
  return <div role="separator" className="my-1 border-t border-border" />;
}

export { Menu, MenuTrigger, MenuContent, MenuItem, MenuSeparator };
