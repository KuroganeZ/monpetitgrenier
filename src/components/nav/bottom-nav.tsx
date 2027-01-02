"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, History, Library, Menu, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { currentSection, menuSection, sections, type OwnerSection } from "@/lib/owner-nav";

const icons = { "/": Library, "/jouer": Play, "/griotte": BookOpen, "/history": History };

export function PrimaryLinks({ active, rail = false, guestBase }: { active: OwnerSection; rail?: boolean; guestBase?: string }) {
  const visible = guestBase ? sections.filter(item => item.href === "/" || item.href === "/griotte") : sections;
  return (
    <nav aria-label={guestBase ? "Navigation invitée" : "Navigation principale"} className={cn(
      "grid min-w-0 gap-1", guestBase ? "grid-cols-2" : "grid-cols-4",
      rail && "lg:grid-cols-1 lg:gap-1.5",
    )}>
      {visible.map(item => {
        const Icon = icons[item.href];
        const selected = active === item.href;
        return (
          <Link key={item.href} href={guestBase ? guestBase + (item.href === "/" ? "" : item.href) : item.href} prefetch={guestBase ? false : undefined} aria-current={selected ? "page" : undefined}
            className={cn("flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] min-[400px]:text-xs font-semibold touch-manipulation transition-colors md:min-h-11 md:flex-row md:gap-2 md:px-2 md:text-sm",
              rail && "lg:justify-start lg:px-3",
              selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
            <Icon className="size-5 shrink-0" strokeWidth={selected ? 2.5 : 2} aria-hidden />
            <span className="min-w-0">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function MenuLink({ rail = false }: { rail?: boolean }) {
  const selected = currentSection(usePathname()) === menuSection.href;
  return (
    <Link href={menuSection.href} aria-current={selected ? "page" : undefined}
      className={cn("inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold whitespace-nowrap transition-colors",
        rail && "w-full justify-start px-3",
        selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
      <Menu aria-hidden className="size-5 shrink-0" strokeWidth={selected ? 2.5 : 2} />
      <span>{menuSection.label}</span>
    </Link>
  );
}

export function BottomNav({ active, guestBase }: { active: OwnerSection; guestBase?: string }) {
  return (
    <div className="mpg-dock fixed inset-x-0 bottom-0 z-50 border-t bg-card px-1 pt-1 pb-[calc(.25rem+env(safe-area-inset-bottom))] shadow-[0_-5px_24px_#381a1410] md:hidden">
      <PrimaryLinks active={active} guestBase={guestBase} />
    </div>
  );
}
