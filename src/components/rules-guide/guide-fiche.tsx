// Une fiche du guide des règles, en deux niveaux :
//   - L'essentiel : toujours visible (principe, conditions, coûts, limites) ;
//   - Le détail : dans un <details> natif — clavier et lecteur d'écran
//     gérés par le navigateur, aucun JavaScript. Ouvert d'office quand on
//     arrive d'une recherche trouvée dans le détail (?detail=1).
//
// Lue depuis le parcours (?parcours=1), la fiche affiche sa progression et
// des boutons Précédent / Suivant. Le contenu est strictement le même.

import Link from "next/link";
import { ArrowLeft, ArrowRight, BookMarked, HelpCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { discoveryPosition, moduleOfFiche } from "@/lib/rules-guide/navigation";
import type { GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";
import { GuideBlocks } from "./guide-content";
import { ficheHref, themeHref, type GuideLinks } from "./guide-links";

type Props = {
  guide: RulesGuide;
  fiche: GuideFiche;
  links: GuideLinks;
  inParcours: boolean;
  openDetail: boolean;
};

export function GuideFicheView({ guide, fiche, links, inParcours, openDetail }: Props) {
  const category = guide.categories.find((c) => c.id === fiche.cat);
  const mod = moduleOfFiche(guide, fiche);
  const position = inParcours ? discoveryPosition(guide, fiche.id) : null;
  const sourceOf = (id: string) => guide.sources.find((s) => s.id === id);
  // Les points à vérifier qui concernent la fiche : ceux qu'elle cite
  // (fiche.pv) et ceux qui la citent (point.fiches).
  const points = guide.pointsAVerifier.filter(
    (p) => fiche.pv.includes(p.id) || p.fiches.includes(fiche.id),
  );

  return (
    <article className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Link
          href={
            position
              ? `${links.base}/decouvrir`
              : category
                ? themeHref(links, category.id)
                : `${links.base}#consulter`
          }
          className="inline-flex min-h-9 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {position ? "Retour au parcours" : (category?.titre ?? "Toutes les règles")}
        </Link>
        {mod && mod.id !== "base" ? (
          <span className="rounded-full bg-muted px-2 py-0.5">Module : {mod.titre}</span>
        ) : null}
        {category ? <span className="rounded-full bg-muted px-2 py-0.5">{category.titre}</span> : null}
        {position ? (
          <span className="rounded-full bg-mustard-100 px-2 py-0.5 text-mustard-900 dark:bg-mustard-900/40 dark:text-mustard-100">
            Étape {position.index + 1} sur {position.total}
          </span>
        ) : null}
      </div>

      {position ? (
        <div
          role="img"
          aria-label={`Progression : étape ${position.index + 1} sur ${position.total}`}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-mustard-500"
            style={{ width: `${Math.round(((position.index + 1) / position.total) * 100)}%` }}
          />
        </div>
      ) : null}

      <header>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">{fiche.titre}</h1>
        {fiche.accroche ? <p className="mt-1 text-muted-foreground">{fiche.accroche}</p> : null}
      </header>

      {mod?.avert ? (
        <p role="note" className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          {mod.avert}
        </p>
      ) : null}

      <section aria-labelledby="essentiel" className="rounded-xl bg-card p-5 shadow-xs">
        <h2 id="essentiel" className="mb-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
          L&apos;essentiel
        </h2>
        <GuideBlocks blocks={fiche.essentiel} links={links} />
      </section>

      {points.map((p) => (
        <div
          key={p.id}
          role="note"
          className="flex gap-2 rounded-lg border border-dashed border-mustard-400 p-3 text-sm"
        >
          <HelpCircle className="mt-0.5 size-4 shrink-0 text-mustard-700" aria-hidden />
          <p>
            <strong>Point à vérifier — {p.titre}. </strong>
            {p.texte}
            {p.impact ? <span className="mt-1 block text-muted-foreground">{p.impact}</span> : null}
          </p>
        </div>
      ))}

      {fiche.detail.length > 0 ? (
        <details open={openDetail} className="group rounded-xl bg-card shadow-xs">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-5 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <span>Le détail : résolution, timing, exceptions</span>
            <span aria-hidden className="text-muted-foreground transition group-open:rotate-90">
              ›
            </span>
          </summary>
          <div className="border-t px-5 py-4">
            <GuideBlocks blocks={fiche.detail} links={links} />
          </div>
        </details>
      ) : null}

      {fiche.liens.length > 0 ? (
        <section aria-labelledby="voir-aussi" className="text-sm">
          <h2 id="voir-aussi" className="mb-1 font-semibold">
            Voir aussi
          </h2>
          <ul className="flex flex-wrap gap-2">
            {fiche.liens.map((id) => (
              <li key={id}>
                <Link
                  href={ficheHref(links, id)}
                  className="inline-flex min-h-9 items-center rounded-full bg-card px-3 shadow-xs hover:bg-muted"
                >
                  {links.titles[id] ?? id}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {fiche.refs.length > 0 ? (
        <section aria-labelledby="refs" className="text-sm text-muted-foreground">
          <h2 id="refs" className="mb-1 flex items-center gap-1.5 font-semibold text-foreground">
            <BookMarked className="size-4" aria-hidden />
            Références
          </h2>
          <ul className="list-disc space-y-0.5 pl-5">
            {fiche.refs.map((r, i) => {
              const src = sourceOf(r.doc);
              return (
                <li key={i}>
                  {src?.label ?? src?.titre ?? r.doc} — {r.section}
                  {r.pages?.length ? ` (p. ${r.pages.join(", ")})` : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {position ? (
        <nav aria-label="Parcours" className="flex flex-wrap justify-between gap-2 border-t pt-4">
          {position.prev ? (
            <Link
              href={ficheHref(links, position.prev, { parcours: true })}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              <ArrowLeft aria-hidden />
              {links.titles[position.prev]}
            </Link>
          ) : (
            <span />
          )}
          {position.next ? (
            <Link
              href={ficheHref(links, position.next, { parcours: true })}
              className={cn(buttonVariants(), "min-h-11")}
            >
              {links.titles[position.next]}
              <ArrowRight aria-hidden />
            </Link>
          ) : (
            <Link href={`${links.base}#consulter`} className={cn(buttonVariants(), "min-h-11")}>
              Parcours terminé — consulter les règles
              <ArrowRight aria-hidden />
            </Link>
          )}
        </nav>
      ) : null}
    </article>
  );
}
