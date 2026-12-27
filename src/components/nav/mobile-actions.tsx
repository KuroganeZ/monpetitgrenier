"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarPlus, ChevronRight, ClipboardCheck, House, Timer, X, Zap } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";

const actions = [
  { href: "/parties/nouvelle?mode=direct", icon: Timer, title: "Lancer une partie", hint: "Chrono et tours de jeu" },
  { href: "/parties/nouvelle?mode=fini", icon: ClipboardCheck, title: "Saisir un résultat", hint: "La partie est déjà terminée" },
  { href: "/parties/nouvelle?hors=1", icon: House, title: "Jeu hors collection", hint: "Chez des amis, sans ajouter la boîte" },
  { href: "/nights/new", icon: CalendarPlus, title: "Organiser une soirée", hint: "Choisir une date et inviter" },
];

function greeting(path: string) {
  if (path.startsWith("/nights")) return { mood: "fete", text: "On réunit la bande ?" } as const;
  if (path.startsWith("/history")) return { mood: "loupe", text: "Une partie à retrouver ?" } as const;
  if (path.startsWith("/parties") || path.startsWith("/jouer")) return { mood: "course", text: "On enchaîne ?" } as const;
  return { mood: "joie", text: "On joue ?" } as const;
}

export function MobileActions() {
  const sheet = useRef<HTMLDialogElement>(null);
  const { mood, text } = greeting(usePathname());
  const close = () => sheet.current?.close();

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 48rem)");
    desktop.addEventListener("change", close);
    window.addEventListener("popstate", close);
    return () => {
      desktop.removeEventListener("change", close);
      window.removeEventListener("popstate", close);
    };
  }, []);

  return (
    <>
      <button type="button" aria-label="Actions rapides" aria-haspopup="dialog"
        className="grid size-11 touch-manipulation place-items-center rounded-2xl bg-griotte text-griotte-foreground motion-safe:transition-transform motion-safe:active:scale-95"
        onClick={() => sheet.current?.showModal()}>
        <Zap className="size-5" aria-hidden />
      </button>
      <dialog ref={sheet} aria-labelledby="mpg-actions-title"
        onClick={event => { if (event.target === event.currentTarget) close(); }}
        className="mpg-actions fixed inset-x-0 top-auto bottom-0 mx-auto mb-0 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-card p-0 text-foreground shadow-2xl backdrop:bg-[#061c19]/55">
        <div className="px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <div className="mb-4 flex items-center gap-3">
            <Mascot mood={mood} size={48} plate imageClassName="mpg-greeting" />
            <div className="flex-1">
              <h2 id="mpg-actions-title" className="text-sm font-semibold text-muted-foreground">Actions rapides</h2>
              <p className="font-serif text-2xl leading-tight">{text}</p>
            </div>
            <button type="button" aria-label="Fermer" onClick={close}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-muted">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="grid gap-2">
            {actions.map(({ href, icon: Icon, title, hint }) => (
              <Link key={href} href={href} onNavigate={close} aria-label={title}
                className="flex min-h-16 touch-manipulation items-center gap-3 rounded-2xl border p-3 hover:bg-muted active:bg-muted motion-safe:transition-transform motion-safe:active:scale-[.98]">
                <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="flex-1">
                  <strong className="block">{title}</strong>
                  <span className="block text-sm text-muted-foreground">{hint}</span>
                </span>
                <ChevronRight className="size-4 shrink-0" aria-hidden />
              </Link>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}
