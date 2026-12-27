// « En partie » : le guide des règles consulté à la table, sans refaire le
// parcours d'apprentissage. Dans l'ordre de ce qu'on cherche en jouant :
//   1. la recherche, en grand, puis « Mes fiches de table » (épinglées) ;
//   2. mon tour : les étapes de la boucle de jeu, chacune vers sa fiche ;
//   3. ma faction (jeux à factions) : retenue dans le navigateur ;
//   4. l'essentiel : les règles clés ;
//   5. Griotte, quand rien de tout ça ne répond (propriétaire seulement :
//      le bot lui est réservé).

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { plainText } from "@/lib/rules-guide/inline";
import { guideTiles, keyFiches } from "@/lib/rules-guide/themes";
import { ficheRequirement, NO_CONTEXT, type GuideContext } from "@/lib/rules-guide/context";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { GuideFactionPicker, type PickerFaction } from "./guide-faction-picker";
import { GuideQuickAccess } from "./guide-quick-access";
import { ficheHref, type GuideLinks } from "./guide-links";

export function GuidePlay({
  guide,
  links,
  botHref,
  context = NO_CONTEXT,
}: {
  guide: RulesGuide;
  links: GuideLinks;
  /** Où poser une question à Griotte ; absent pour un invité. */
  botHref?: string;
  context?: GuideContext;
}) {
  const titleOf = (id: string) => links.titles[id];
  const factionIds = new Set(guide.categories.filter((cat) => cat.faction).map((cat) => cat.id));
  const ficheById = new Map(guide.fiches.map((fiche) => [fiche.id, fiche]));
  const ranked = keyFiches(guide, guide.fiches.length).filter(({ id }) => {
    const fiche = ficheById.get(id);
    return fiche && ficheRequirement(guide, fiche, context) === null;
  });
  const common = ranked.filter(({ id }) => !factionIds.has(ficheById.get(id)!.cat));
  const keys = (common.length > 0 ? common : ranked).slice(0, 4);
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
    <div className="grid min-w-0 gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
      <aside className="lg:col-start-1 lg:row-start-1"><GuideQuickAccess guide={guide} base={links.base} inPlay botHref={botHref} /></aside>
      <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1">

      {factions.length > 0 ? (
        <section aria-label="Ma faction">
          <GuideFactionPicker factions={factions} storageKey={`mpg-guide-faction:${links.base}`} />
        </section>
      ) : null}

      {keys.length > 0 ? (
        <section aria-labelledby="h-essentiel-tour" className="flex flex-col gap-2">
          <h2 id="h-essentiel-tour" className="font-heading text-lg font-bold text-muted-foreground">
            L&apos;essentiel
          </h2>
          <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {keys.map((f) => (
              <li key={f.id} className="min-w-0">
                <Link
                  href={ficheHref(links, f.id)}
                  className="flex h-full min-h-12 items-center justify-between gap-1.5 rounded-xl bg-card px-2.5 py-2.5 text-[15px] leading-snug font-semibold shadow-paper hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 break-words">{f.titre}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {guide.boucle.length > 0 ? (
        <section aria-labelledby="h-tour" className="flex flex-col gap-3">
          <h2 id="h-tour" className="scroll-mt-20 font-heading text-lg font-bold text-muted-foreground">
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
                  <span className="min-w-0 flex-1 text-base leading-snug break-words">{text}</span>
                </>
              );
              return (
                <li key={i}>
                  {b.fiches[0] ? (
                    <Link
                      href={ficheHref(links, b.fiches[0])}
                      className="flex min-h-12 items-center gap-3 rounded-xl bg-card p-3 shadow-paper transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {inner}
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-paper">{inner}</div>
                  )}
                  {b.fiches.length > 1 ? (
                    <ul className="mt-1 flex flex-wrap gap-2 pl-3">
                      {b.fiches.slice(1).map((id) => (
                        <li key={id}>
                          <Link href={ficheHref(links, id)} className="inline-flex min-h-11 items-center rounded-lg bg-card px-3 text-sm font-medium hover:bg-muted">
                            {titleOf(id) ?? id}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      <Link href={`${links.base}#consulter`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">Toutes les règles <ChevronRight className="size-4" aria-hidden /></Link>
      </div>
    </div>
  );
}
