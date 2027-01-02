"use client";

import { BookOpen, Library, LockKeyhole } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

export function GuestWorkspaceNav({ base }: { base: string }) {
  const path = usePathname();
  useEffect(() => {
    // Navigation documentaire : réautoriser même après un préchargement RSC.
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const a = event.target.closest("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || !(url.pathname === base || url.pathname.startsWith(`${base}/`))) return;
      if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
      event.preventDefault();
      window.location.assign(url.href);
    };
    const pageshow = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    const pop = () => window.location.reload();
    document.addEventListener("click", click, true);
    window.addEventListener("pageshow", pageshow);
    window.addEventListener("popstate", pop);
    return () => { document.removeEventListener("click", click, true); window.removeEventListener("pageshow", pageshow); window.removeEventListener("popstate", pop); };
  }, [base]);
  const griotte = path.startsWith(`${base}/griotte`) || path.includes("/guide");
  return <div className="mx-auto max-w-7xl space-y-2 px-4 pt-3 lg:px-8">
    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><LockKeyhole className="size-3.5" aria-hidden /> Espace invité · Lecture seule</div>
    <nav aria-label="Navigation invitée" className="grid grid-cols-2 gap-1 rounded-xl border bg-card p-1 sm:max-w-md">
      {([{ label: "Ludothèque", href: base, icon: Library, active: !griotte }, { label: "Griotte", href: `${base}/griotte`, icon: BookOpen, active: griotte }]).map(({ label, href, icon: Icon, active }) =>
        <a key={label} href={href} aria-current={active ? "page" : undefined} className={cn("flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-bold focus-visible:ring-2 focus-visible:ring-ring", active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted") }><Icon className="size-4" aria-hidden />{label}</a>)}
    </nav>
  </div>;
}
