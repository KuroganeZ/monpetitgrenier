// Le chemin de Griotte : les chapitres du parcours, la progression de
// chacun, et ce qu'il reste à revoir.
//
// Client Component : la progression est lue dans le navigateur
// (chemin-progress.ts). Avant lecture (rendu serveur), rien n'est commencé :
// le chemin s'affiche tel quel, puis se met à jour.
//
// Au retour d'un chapitre terminé (`?fini=<id>`), le chemin avance : la
// coche se dessine, le trait se remplit jusqu'au chapitre suivant, qui
// s'allume, et sa carte remonte.

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, ChevronRight } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
import { MASCOT_NAME } from "@/lib/mascot";
import { cn } from "@/lib/utils";
import { updateCheminProgress, useCheminProgress } from "./chemin-progress";
import { cheminKey } from "./guide-links";

export type CheminChapter = {
  id: string;
  number: number;
  titre: string;
  module: string | null;
  main: boolean;
  fiches: number;
  cards: number;
  questions: number;
  href: string;
};

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export function GuideChemin({
  gameName,
  base,
  chapters,
  fiches,
}: {
  gameName: string;
  base: string;
  chapters: CheminChapter[];
  /** Titre et adresse de chaque fiche (pour la liste « À revoir »). */
  fiches: Record<string, { titre: string; href: string }>;
}) {
  const key = cheminKey(base);
  const progress = useCheminProgress(key);
  const main = chapters.filter((c) => c.main);
  const extensions = chapters.filter((c) => !c.main);
  const isDone = (id: string) => progress.chapters[id]?.done === true;
  const doneCount = main.filter((c) => isDone(c.id)).length;
  const current = main.find((c) => !isDone(c.id)) ?? null;
  const review = progress.review.filter((id) => fiches[id]);
  const percent = main.length ? Math.round((doneCount / main.length) * 100) : 0;
  const fini = useSearchParams().get("fini");
  const justDone = fini && isDone(fini) ? fini : null;

  // L'animation ne se joue qu'une fois : on retire `?fini` de l'adresse.
  useEffect(() => {
    if (!justDone) return;
    const t = setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.delete("fini");
      window.history.replaceState(window.history.state, "", url);
    }, 2200);
    return () => clearTimeout(t);
  }, [justDone]);

  // Extensions regroupées par module, dans l'ordre du parcours.
  const byModule = new Map<string, CheminChapter[]>();
  for (const c of extensions) {
    const k = c.module ?? "";
    byModule.set(k, [...(byModule.get(k) ?? []), c]);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-4xl leading-none font-black [font-stretch:62.5%]">
            Le chemin
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Apprendre {gameName} avec {MASCOT_NAME}, une idée à la fois.
          </p>
        </div>
        <div
          role="img"
          aria-label={`${doneCount} chapitre${doneCount > 1 ? "s" : ""} terminé${doneCount > 1 ? "s" : ""} sur ${main.length}`}
          className="flex size-18 shrink-0 items-center justify-center rounded-full"
          style={{
            background: `conic-gradient(var(--teal) 0 ${percent}%, var(--muted) ${percent}% 100%)`,
          }}
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-background font-heading text-lg font-extrabold">
            {doneCount}/{main.length}
          </span>
        </div>
      </div>

      {main.length > 0 && !current ? (
        <div className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-paper">
          <Mascot state="reussir" size={64} />
          <p className="text-sm">
            <strong className="block font-heading text-lg">Chemin terminé, bravo !</strong>
            Tu connais l&apos;essentiel. Les fiches restent là pour la table.
          </p>
        </div>
      ) : null}

      <ol className="flex flex-col">
        {main.map((c, i) => {
          const state = progress.chapters[c.id];
          const done = isDone(c.id);
          const isCurrent = current?.id === c.id;
          const last = i === main.length - 1;
          const animated = justDone === c.id;
          const lit = isCurrent && justDone !== null && main[i - 1]?.id === justDone;
          return (
            <li key={c.id} className="relative flex gap-3.5 pb-4">
              {!last ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-10 bottom-0 left-[19px] w-[3px] rounded-full",
                    done && !animated ? "bg-teal" : "bg-[repeating-linear-gradient(var(--border)_0_6px,transparent_6px_12px)]",
                  )}
                >
                  {animated ? <span className="chemin-grow absolute inset-0 rounded-full bg-teal" /> : null}
                </span>
              ) : null}
              <span
                aria-hidden
                className={cn(
                  "relative flex size-10 shrink-0 items-center justify-center rounded-full font-heading text-lg font-extrabold",
                  lit && "chemin-light",
                  done && "bg-teal text-teal-foreground",
                  isCurrent && "bg-primary text-primary-foreground ring-[5px] ring-primary/20",
                  !done && !isCurrent && "border-[3px] border-border bg-background text-muted-foreground",
                )}
              >
                {lit ? <span className="chemin-ring absolute inset-0 rounded-full border-[3px] border-primary" /> : null}
                {animated ? (
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
                    <path className="chemin-draw" d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                ) : done ? (
                  <Check className="size-5" strokeWidth={3} />
                ) : (
                  c.number
                )}
              </span>

              {isCurrent ? (
                <div className={cn("flex min-w-0 flex-1 flex-col gap-3 rounded-2xl bg-card p-4 shadow-box", lit && "chemin-rise")}>
                  <div className="flex items-center gap-3">
                    <Mascot state="chercher" size={64} />
                    <div className="min-w-0">
                      <h3 className="font-heading text-xl leading-none font-extrabold">{c.titre}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {plural(c.fiches, "fiche")} · {plural(c.cards, "carte")}
                        {c.questions ? ` · ${plural(c.questions, "question")}` : null}
                      </p>
                    </div>
                  </div>
                  {state && state.card > 0 ? (
                    <div
                      role="img"
                      aria-label={`Carte ${state.card + 1} sur ${c.cards}`}
                      className="h-1.5 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-mustard-500"
                        style={{ width: `${Math.round((state.card / Math.max(1, c.cards)) * 100)}%` }}
                      />
                    </div>
                  ) : null}
                  <Link
                    href={c.href}
                    className="flex min-h-12 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground shadow-[0_4px_0_color-mix(in_oklab,var(--primary)_60%,black)] transition-[transform,box-shadow,opacity] duration-75 hover:opacity-90 active:translate-y-[4px] active:shadow-none"
                  >
                    {state && state.card > 0 && state.card < c.cards
                      ? `Reprendre · carte ${state.card + 1}`
                      : "Commencer le chapitre"}
                  </Link>
                </div>
              ) : (
                <Link href={c.href} className="min-w-0 flex-1 rounded-lg pt-1 hover:underline">
                  <span className={cn("block font-semibold", done && "text-muted-foreground")}>{c.titre}</span>
                  <span className={cn("text-xs", done ? "font-bold text-teal" : "text-muted-foreground")}>
                    {done
                      ? `Terminé${state?.asked ? ` · ${state.right}/${state.asked} juste${state.right > 1 ? "s" : ""}` : ""}`
                      : plural(c.fiches, "fiche")}
                  </span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>

      {review.length > 0 ? (
        <section aria-labelledby="h-revoir" className="flex flex-col gap-2 rounded-2xl border-2 border-dashed border-mustard-300 p-4">
          <div className="flex items-center gap-3">
            <Mascot state="verifier" size={44} />
            <h3 id="h-revoir" className="font-heading text-lg font-bold">
              À revoir
            </h3>
          </div>
          <ul className="flex flex-col">
            {review.map((id) => (
              <li key={id}>
                <Link
                  href={fiches[id].href}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-1 font-medium hover:bg-muted"
                >
                  {fiches[id].titre}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => updateCheminProgress(key, (p) => ({ ...p, review: [] }))}
            className="min-h-11 self-start rounded-lg px-1 text-sm font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            C&apos;est revu, vider la liste
          </button>
        </section>
      ) : null}

      {byModule.size > 0 ? (
        <section aria-labelledby="h-extensions" className="flex flex-col gap-3 border-t border-dashed pt-4">
          <h3 id="h-extensions" className="font-heading text-base font-bold text-muted-foreground">
            Pour aller plus loin
          </h3>
          {[...byModule].map(([module, list]) => (
            <div key={module} className="flex flex-col gap-1.5">
              {module ? <p className="text-xs font-semibold text-teal">{module}</p> : null}
              <ul className="flex flex-wrap gap-2">
                {list.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={c.href}
                      className="inline-flex min-h-10 guest-touch:min-h-11 items-center gap-1.5 rounded-full border bg-card px-3.5 text-sm font-medium shadow-paper hover:bg-muted"
                    >
                      {isDone(c.id) ? <Check className="size-4 text-teal" aria-label="Terminé" /> : null}
                      {c.titre}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
