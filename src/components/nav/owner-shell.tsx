"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { LayoutPanelLeft, PanelTop, ListChecks, LockKeyhole } from "lucide-react";
import { cn } from "@/lib/utils";
import { contextLinks, currentSection } from "@/lib/owner-nav";
import { libraryUsageOf } from "@/lib/library-usage";
import { GUIDE_RECENTS_KEY, guideIdFromPath, parseGuideRecents, rememberGuide } from "@/lib/guide-recents";
import { useDesktopNavigation, setDesktopNavigation } from "@/components/nav/desktop-navigation";
import { GuestWorkspaceGuard } from "@/components/nav/guest-workspace-nav";
import { BottomNav, MenuLink, PrimaryLinks } from "@/components/nav/bottom-nav";

// Le rail est une hypothèse de recette. La variante en haut compare les
// mêmes destinations, et le choix reste stable pendant la navigation.
// La grille ne dépend que de la route, jamais du DOM du skeleton/chargement.
export function OwnerShell({ brand, children, guestBase }: { brand: ReactNode; children: ReactNode; guestBase?: string }) {
  const path = usePathname();
  const usage = libraryUsageOf(path, useSearchParams());
  const relative = guestBase ? path.slice(guestBase.length) : "";
  const active = guestBase ? (relative.startsWith("/griotte") || relative.includes("/guide") ? "/griotte" : "/") : currentSection(path, usage);
  const rail = useDesktopNavigation(!!guestBase) === "rail";
  const collection = guestBase ? relative === "" || relative === "/" : path === "/" || path === "/library";
  const gameDetail = guestBase ? /^\/jeux\/[^/]+\/?$/.test(relative) : path !== "/library/new" && /^\/library\/[^/]+\/?$/.test(path);
  useEffect(() => {
    if (guestBase) return;
    const id = guideIdFromPath(path);
    if (!id) return;
    try {
      const current = parseGuideRecents(window.localStorage.getItem(GUIDE_RECENTS_KEY));
      window.localStorage.setItem(GUIDE_RECENTS_KEY, JSON.stringify(rememberGuide(id, current)));
    } catch { /* Stockage privé désactivé : le catalogue reste fonctionnel. */ }
  }, [path, guestBase]);
  return (
    <div data-guide-host={guestBase ? "" : undefined} data-desktop-nav={rail ? "rail" : "top"} className={cn("mpg-owner min-h-dvh bg-ground text-foreground", rail && "lg:flex lg:flex-col")}>
      {guestBase && <GuestWorkspaceGuard base={guestBase} />}
      <a href="#contenu"
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-3 focus-visible:top-[calc(0.75rem+env(safe-area-inset-top))] focus-visible:z-[60] focus-visible:rounded-lg focus-visible:bg-primary focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-primary-foreground focus-visible:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        Aller au contenu
      </a>
      <header className="shrink-0 border-b bg-card">
        <div className={cn("mx-auto flex min-h-14 max-w-[144rem] items-center justify-between gap-2 px-4 py-2 lg:px-8",
          rail && "lg:w-full lg:max-w-none")}>
          {brand}
          <div className="flex shrink-0 items-center gap-2">
            {!guestBase && collection && <Link href="/listes" title="Mes listes" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:bg-muted whitespace-nowrap max-sm:size-11 max-sm:p-0 lg:hidden">
              <ListChecks className="size-5 shrink-0" aria-hidden /><span className="sr-only sm:not-sr-only">Mes listes</span>
            </Link>}
            <button type="button" aria-pressed={!rail} title="Comparer le rail et la barre haute"
              onClick={() => setDesktopNavigation(rail ? "top" : "rail",!!guestBase)}
              className="hidden min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium hover:bg-muted lg:flex">
              {rail ? <PanelTop className="size-5" aria-hidden /> : <LayoutPanelLeft className="size-5" aria-hidden />}
              Navigation PC : {rail ? "en haut" : "rail"}
            </button>
            {guestBase ? <span className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold text-muted-foreground"><LockKeyhole className="size-3.5" aria-hidden/>Lecture seule</span> : <div className={cn(rail && "lg:hidden")}><MenuLink /></div>}
          </div>
        </div>
      </header>

      <div className={cn("mx-auto max-w-[144rem] md:px-4 lg:px-8",
        // Le rail et son en-tête partent du bord de la fenêtre, même en ultralarge.
        // Les limites de lecture de chaque route restent portées par main.
        rail && "lg:grid lg:w-full lg:max-w-none lg:flex-1 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6 lg:pl-0 xl:grid-cols-[14rem_minmax(0,1fr)]",
        // Sans rail, les marges du catalogue laissent au bureau une piste
        // de plus sans réduire la taille minimale des boîtes.
        !rail && collection && "lg:px-6")}>
        <aside className={cn("hidden min-w-0 border-b md:block md:py-2",
          rail && "lg:self-stretch lg:border-b-0 lg:border-r lg:border-border lg:bg-card lg:py-0")} data-owner-rail={rail ? "true" : undefined}>
          <div className={cn(rail && "lg:sticky lg:top-0 lg:max-h-dvh lg:overflow-y-auto lg:px-3 lg:py-5")}>
            {rail && <p className="mb-2 hidden px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase lg:block">Activité</p>}
            <PrimaryLinks active={active} rail={rail} guestBase={guestBase} />
            {!guestBase && rail && <div className="mt-4 hidden border-t pt-4 lg:block"><MenuLink rail /></div>}

            {!guestBase && rail && contextLinks[active].length > 0 && (
              <nav aria-label="Navigation contextuelle" className="mt-4 hidden border-t pt-4 lg:block">
                <p className="mb-2 px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Dans {active === "/more" ? "le menu" : active === "/" ? "la ludothèque" : active === "/jouer" ? "Jouer" : "le journal"}</p>
                {contextLinks[active].map(item => (
                  <Link href={item.href} key={item.href}
                    className={cn("flex min-h-11 items-center rounded-lg px-3 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                      ((!item.href.includes("?") && !item.href.includes("#") && path === item.href)
                      || (item.href === "/tonight" && usage === "ce-soir")
                      || (item.href === "/oublies" && usage === "oublies")) && "font-bold text-foreground underline underline-offset-4")}>
                    {item.label}
                  </Link>
                ))}
              </nav>
            )}
            {!guestBase && !rail && active === "/" && <nav aria-label="Navigation contextuelle" className="mt-2 hidden flex-wrap items-center gap-2 border-t pt-2 lg:flex">
              {contextLinks["/"].map(item => <Link className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground" href={item.href} key={item.href}>{item.label}</Link>)}
            </nav>}
          </div>
        </aside>

        <main id="contenu" tabIndex={-1}
          className={cn("min-w-0 mx-auto w-full max-w-7xl px-4 pt-1 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none md:py-6 lg:px-0",
            collection && "max-w-none",
            gameDetail && "max-w-[90rem] min-[1920px]:max-w-[100rem]")}>
          {children}
        </main>
      </div>
      <BottomNav active={active} guestBase={guestBase} />
    </div>
  );
}
