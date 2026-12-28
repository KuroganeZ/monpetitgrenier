import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const links = [
  ["/history", "Journal"],
  ["/amis", "Amis"],
  ["/leaderboard", "Classements"],
  ["/bilan", "Bilan"],
  ["/defis", "Défis"],
  ["/retro", "Rétrospective de l'année"],
] as const;

/** Sous-navigation des usages du journal. Les URL historiques restent
 * inchangées, y compris l'entrée Amis depuis le menu principal. */
export function JournalNav({ current }: { current: "/history" | "/amis" | "/leaderboard" | "/bilan" | "/defis" }) {
  return (
    <nav aria-label="Journal et joueurs" className="flex flex-wrap gap-x-2 gap-y-1 border-b">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={current === href ? "page" : undefined}
          className={cn("inline-flex min-h-11 items-center border-b-[3px] border-transparent px-2 text-sm font-semibold text-muted-foreground hover:text-foreground sm:px-3",
            current === href && "border-primary text-primary")}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function JournalHeading({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display wrap-anywhere text-4xl leading-none font-bold uppercase text-primary sm:text-5xl xl:text-6xl">{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function JournalMetrics({ items, compact = false }: { items: readonly { label: string; value: string | number }[]; compact?: boolean }) {
  return (
    <dl className={cn("grid grid-cols-3 gap-2 sm:gap-3", compact && "gap-1.5 sm:gap-2")}>
      {items.map(({ value, label }) => (
        <div key={label} className={cn("flex min-w-0 flex-col justify-center gap-1 rounded-xl border bg-card p-3 sm:p-4",
          compact ? "px-2 py-3 sm:px-3" : "xl:flex-row xl:items-baseline xl:justify-start xl:gap-2")}>
          <dt className="order-2 wrap-anywhere text-xs leading-tight font-semibold sm:text-sm">{label}</dt>
          <dd className={cn("font-display text-4xl leading-none font-bold text-primary tabular-nums sm:text-[2.75rem]", compact && "text-3xl sm:text-4xl")}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
