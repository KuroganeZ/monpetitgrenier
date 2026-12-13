"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, Library, ListChecks, Menu, PartyPopper, Plus, Settings, Trophy, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { currentSection, sections } from "@/lib/owner-nav";

const icons = {
  "/": Library, "/nights": PartyPopper, "/parties/nouvelle": Plus, "/amis": Users,
  "/more": Menu, "/history": History, "/listes": ListChecks, "/leaderboard": Trophy, "/settings": Settings,
};

export function DesktopNav() {
  const active = currentSection(usePathname(), false);
  return (
    <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
      {sections.map(item => {
        const Icon = icons[item.href];
        const selected = active === item.href;
        return (
          <Link key={item.href} href={item.href} aria-label={item.desktop} title={item.desktop}
            aria-current={selected ? "page" : undefined}
            className={cn("inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold transition-colors",
              selected ? "bg-[#123d35] text-[#fff9ed] dark:bg-[#ffcd83] dark:text-[#123d35]" :
              item.href === "/parties/nouvelle" ? "bg-[#ffcd83] text-[#123d35] hover:bg-[#ffdcaa]" : "hover:bg-muted")}>
            <Icon className="size-5" aria-hidden />
            {"mobile" in item && <span className="hidden lg:inline">{item.desktop}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  const active = currentSection(usePathname(), true);
  return (
    <nav aria-label="Navigation principale"
      className="mpg-dock fixed inset-x-0 bottom-0 z-50 border-t bg-card px-1 pt-1 pb-[calc(.25rem+env(safe-area-inset-bottom))] shadow-[0_-5px_24px_#123d3510] md:hidden">
      <div className="grid grid-cols-5 gap-1">
        {sections.map(item => {
          if (!("mobile" in item)) return null;
          const Icon = icons[item.href];
          const selected = active === item.href;
          const add = item.href === "/parties/nouvelle";
          return (
            <Link key={item.href} href={item.href} aria-current={selected ? "page" : undefined}
              className={cn("flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold touch-manipulation motion-safe:transition-[color,background-color,scale] motion-safe:active:scale-95",
                selected ? "bg-[#123d35] text-[#fff9ed] dark:bg-[#ffcd83] dark:text-[#123d35]" :
                add ? "bg-[#ffcd83] text-[#123d35]" : "text-muted-foreground hover:bg-muted")}>
              <Icon aria-hidden className="size-5" strokeWidth={selected || add ? 2.5 : 2} />
              {item.mobile}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
