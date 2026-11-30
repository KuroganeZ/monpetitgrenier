// « En partie » : le guide des règles consulté à la table, sans refaire le
// parcours d'apprentissage. Dans l'ordre de ce qu'on cherche en jouant :
//   1. la recherche, en grand, puis « Mes fiches de table » (épinglées) ;
//   2. mon tour : les étapes de la boucle de jeu, chacune vers sa fiche ;
//   3. ma faction (jeux à factions) : retenue dans le navigateur ;
//   4. l'essentiel : les règles clés ;
//   5. Griotte, quand rien de tout ça ne répond (propriétaire seulement :
//      le bot lui est réservé).

import Link from "next/link";
import { ChevronRight, MessageCircleQuestion, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { plainText } from "@/lib/rules-guide/inline";
import { guideTiles, keyFiches } from "@/lib/rules-guide/themes";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { MASCOT_NAME } from "@/lib/mascot";
import { GuideFactionPicker, type PickerFaction } from "./guide-faction-picker";
import { GuidePins } from "./guide-pins";
import { ficheHref, type GuideLinks } from "./guide-links";

export function GuidePlay({
  guide,
  links,
  botHref,
}: {
  guide: RulesGuide;
  links: GuideLinks;
  /** Où poser une question à Griotte ; absent pour un invité. */
  botHref?: string;
}) {
  const titleOf = (id: string) => links.titles[id];
  const keys = keyFiches(guide, 6);
  const factions: PickerFaction[] = guideTiles(guide).factions.map((f) => ({
    id: f.id,
    titre: f.titre,
    color: f.color.bg,
    module: f.module,
    fiches: guide.fiches
      .filter((fiche) => fiche.cat === f.id)
      .map((fiche) => ({ id: fiche.id, titre: fiche.titre, href: ficheHref(links, fiche.id) })),
  }));

  return (
    <div className="flex flex-col gap-7">
      <form action={links.base} method="get" role="search" className="flex flex-col gap-2">
        <label htmlFor="chercher" className="font-heading text-lg font-bold text-muted-foreground">
          Que cherches-tu ?
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="chercher"
              type="search"
              name="q"
              placeholder="Combat, pioche, fin de partie…"
              className="h-14 rounded-2xl pl-12 text-lg"
            />
          </div>
          <Button type="submit" className="h-14 rounded-2xl px-5">
            Chercher
          </Button>
        </div>
      </form>

      <GuidePins
        base={links.base}
        fiches={Object.fromEntries(
          guide.fiches.map((f) => [f.id, { titre: f.titre, href: ficheHref(links, f.id) }]),
        )}
      />

      {guide.boucle.length > 0 ? (
        <section aria-labelledby="h-tour" className="flex flex-col gap-3">
          <h2 id="h-tour" className="font-heading text-lg font-bold text-muted-foreground">
            Mon tour
          </h2>
          <ol className="flex flex-col gap-2">
            {guide.boucle.map((b, i) => {
              const text = plainText(b.texte, titleOf);
              const inner = (
                <>
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mustard-300 font-heading text-lg font-extrabold text-ink"
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-[15px] leading-snug">{text}</span>
                </>
              );
              return (
                <li key={i}>
                  {b.fiches[0] ? (
                    <Link
                      href={ficheHref(links, b.fiches[0])}
                      className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-paper transition hover:bg-muted"
                    >
                      {inner}
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-paper">{inner}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {factions.length > 0 ? (
        <section aria-labelledby="h-faction" className="flex flex-col gap-3">
          <h2 id="h-faction" className="font-heading text-lg font-bold text-muted-foreground">
            Ma faction
          </h2>
          <GuideFactionPicker factions={factions} storageKey={`mpg-guide-faction:${links.base}`} />
        </section>
      ) : null}

      {keys.length > 0 ? (
        <section aria-labelledby="h-essentiel-tour" className="flex flex-col gap-3">
          <h2 id="h-essentiel-tour" className="font-heading text-lg font-bold text-muted-foreground">
            L&apos;essentiel
          </h2>
          <ul className="flex flex-col divide-y overflow-hidden rounded-2xl bg-card shadow-paper">
            {keys.map((f) => (
              <li key={f.id}>
                <Link
                  href={ficheHref(links, f.id)}
                  className="flex min-h-13 items-center justify-between gap-2 px-4 py-3 text-base font-semibold hover:bg-muted"
                >
                  {f.titre}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {botHref ? (
        <Link
          href={botHref}
          className="flex items-center gap-3 rounded-2xl bg-ink p-3 text-ink-foreground shadow-box transition hover:-translate-y-0.5"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mustard-300 text-ink">
            <MessageCircleQuestion className="size-6" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Pas trouvé ? Demande à {MASCOT_NAME}</span>
            <span className="block text-sm opacity-80">Elle cherche dans le guide, puis dans le livret.</span>
          </span>
          <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
