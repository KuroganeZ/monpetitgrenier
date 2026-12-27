"use client";

import { Tabs as Primitive } from "@base-ui/react/tabs";
import { cn } from "@/lib/utils";

const Tabs = Primitive.Root;

/** Local panel switches only. URLs/deep links are ordinary nav links with aria-current. */
function TabsList({ className, ...props }: Primitive.List.Props) {
  return <Primitive.List {...props} data-slot="tabs-list" className={cn("flex flex-wrap gap-1 border-b border-border", className)} />;
}

function TabsTrigger({ className, ...props }: Primitive.Tab.Props) {
  return <Primitive.Tab {...props} data-slot="tabs-trigger" className={cn(
    "min-h-11 min-w-0 flex-1 rounded-t-lg border-b-2 border-transparent px-3 py-2 text-center text-sm font-semibold text-muted-foreground transition-colors duration-[var(--motion-menu)] motion-reduce:transition-none hover:bg-muted hover:text-foreground data-active:border-primary data-active:bg-accent data-active:text-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    className
  )} />;
}

function TabsPanel({ className, ...props }: Primitive.Panel.Props) {
  return <Primitive.Panel {...props} data-slot="tabs-panel" className={cn("rounded-lg py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", className)} />;
}

export { Tabs, TabsList, TabsTrigger, TabsPanel };
