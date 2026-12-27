// La première partie d'un guide (guide.premierePartie), à l'écran.
//
//   - PremierePartieRefs : les pages du livret d'où vient une étape ;
//   - GuestPremierePartie : la page d'accueil du lien invité (/g/[code]).
//     Une seule action principale (commencer ou reprendre avec Griotte),
//     l'accès direct aux règles et à la recherche, puis les étapes gardées
//     par l'hôte : chapitre à apprendre ou consigne pour la table.
//
// Server Components ; le texte passe par GuideText (aucun HTML importé).

import Link from "next/link";
import { BookMarked, BookOpenText, ChevronRight, Dices, GraduationCap, Search } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PathChapter } from "@/lib/rules-guide/path";
import type { ShareScope } from "@/lib/rules-guide/premiere-partie";
import type {
  GuideReference,
  PremierePartieEtape,
  RulesGuide,
} from "@/lib/validation/rules-guide";
import { isRoot } from "@/lib/rules-guide/root";
import "./forest.css";
import { GuideText } from "./guide-content";
import { ficheHref, type GuideLinks } from "./guide-links";
import { EtapeDone } from "./premiere-partie-done";
import { PremierePartieNext, type NextChapter } from "./premiere-partie-next";

export function PremierePartieRefs({
  guide,
  refs,
  className,
}: {
  guide: RulesGuide;
  refs: GuideReference[];
  className?: string;
}) {
  if (refs.length === 0) return null;
  const sourceOf = (id: string) => guide.sources.find((s) => s.id === id);
  return (
    <p className={className ?? "flex items-start gap-1.5 text-xs text-muted-foreground"}>
      <BookMarked className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>
        {refs.map((r, i) => {
          const src = sourceOf(r.doc);
          return (
            <span key={i}>
              {i > 0 ? " · " : null}
              {src?.label ?? src?.titre ?? r.doc} — {r.section}
              {r.pages?.length ? ` (p. ${r.pages.join(", ")})` : null}
            </span>
          );
        })}
      </span>
    </p>
  );
}

/** Accès aux règles depuis l'accueil du lien : des boutons, pas des liens de
 * texte (44 px au doigt, plus compacts à la souris). */
const RULE_LINK =
  "inline-flex min-h-9 items-center rounded-xl border bg-card px-3 font-medium shadow-[0_2px_0_color-mix(in_oklab,var(--foreground)_14%,transparent)] transition hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-11";

/** « Laissé de côté » (hôte et invité) : au doigt, un renvoi « Voir … » vers
 * une fiche devient un bloc de 44 px de haut ; sa ligne grandit d'autant,
 * sans empiéter sur les lignes voisines. */
export const OUT_OF_SCOPE_LIST =
  "pointer-coarse:[&_a]:inline-flex pointer-coarse:[&_a]:min-h-11 pointer-coarse:[&_a]:max-w-full pointer-coarse:[&_a]:items-center";

/** Le type d'une étape, en clair. */
export function etapeKind(etape: PremierePartieEtape): { label: string; Icon: typeof Dices } {
  return etape.type === "apprendre"
    ? { label: "À apprendre", Icon: GraduationCap }
    : { label: "À la table", Icon: Dices };
}

export function GuestPremierePartie({
  guide,
  gameName,
  scope: pp,
  etapes,
  chapters,
  links,
  home,
  storageKey,
}: {
  guide: RulesGuide;
  gameName: string;
  scope: ShareScope;
  etapes: PremierePartieEtape[];
  chapters: PathChapter[];
  links: GuideLinks;
  home: string;
  storageKey: string;
}) {
  const intro = isRoot(guide.jeu) && pp.source === "decouverte" ? guide.jeu.introduction : undefined;
  const chapterOf = new Map(chapters.map((c) => [c.id, c]));
  const numbered = etapes.map((e, i) => ({ etape: e, number: i + 1, chapter: chapterOf.get(e.id) }));
  const next: NextChapter[] = numbered.flatMap(({ etape, number, chapter }) =>
    chapter
      ? [{ id: etape.id, number, titre: etape.titre, href: `${home}/etape/${etape.id}`, cards: chapter.cards.length, minutes: chapter.minutes }]
      : [],
  );

  return (
    <div className="mx-auto flex max-w-3xl min-w-0 flex-col gap-5 [@media(max-height:30rem)]:gap-4">
      {intro ? (
        <>
          <header className="flex items-center gap-3">
            <Mascot mood="joie" size={48} />
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Guide de jeu</p>
              <h1 className="font-heading text-3xl font-extrabold wrap-anywhere">{gameName}</h1>
              {guide.jeu.editionConnue ? <p className="text-xs text-muted-foreground">{guide.jeu.editionConnue}</p> : null}
            </div>
          </header>
          <section className="space-y-2 rounded-lg border bg-card p-4">
            <h2 className="font-heading text-xl font-bold">{intro.titre}</h2>
            <p><GuideText text={intro.objectif} links={links} /></p>
            <p><GuideText text={intro.principe} links={links} /></p>
          </section>
          <div className="grid gap-2 sm:grid-cols-2 [&>a]:inline-flex [&>a]:min-h-12 [&>a]:items-center [&>a]:justify-center [&>a]:gap-2 [&>a]:rounded-lg [&>a]:border [&>a]:px-3 [&>a]:text-sm [&>a]:font-semibold [&>a]:bg-card [&>a:first-child]:bg-primary [&>a:first-child]:text-primary-foreground [&>a:focus-visible]:ring-2 [&>a:focus-visible]:ring-ring">
            <PremierePartieNext storageKey={storageKey} chapters={next} direct />
            <Link href={links.base + "/partie"}><Search className="size-5" aria-hidden />Trouver une règle</Link>
          </div>
          <section className="space-y-2 rounded-lg border bg-card p-4">
            <h2 className="font-heading text-xl font-bold">Les règles essentielles</h2>
            <p><GuideText text={guide.jeu.principe[1] ?? intro.exemple.texte} links={links} /></p>
            <p><GuideText text={guide.jeu.principe[2] ?? intro.exemple.texte} links={links} /></p>
            <Link href={links.base} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-2 hover:underline">Voir tous les thèmes →</Link>
          </section>
        </>
      ) : (
      <>
      <header className="flex items-start gap-3">
        <Mascot
          mood="cool"
          size={64}
          imageClassName="[@media(max-height:30rem)]:!size-10"
        />
        <div className="min-w-0 space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{gameName}</h1>
          <p className="font-heading text-lg font-semibold text-muted-foreground">
            Ta première partie : {pp.titre}
          </p>
        </div>
      </header>

      {/* Commencer et chercher : côte à côte dès qu'il y a la place (téléphone
          en paysage compris), l'un sous l'autre sinon. Seul, l'un ou l'autre
          prend toute la largeur. */}
      <div className="grid items-start gap-8 sm:grid-cols-[repeat(auto-fit,minmax(17rem,1fr))] sm:gap-6">
        <PremierePartieNext storageKey={storageKey} chapters={next} />

        <section aria-labelledby="regles" className="flex flex-col gap-2">
          <h2 id="regles" className="flex items-center gap-2 font-heading text-lg font-semibold">
            <BookOpenText className="size-5" aria-hidden />
            Les règles, pendant la partie
          </h2>
          <form action={links.base} method="get" role="search" className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                name="q"
                placeholder="Une action, un terme…"
                aria-label="Rechercher dans le guide"
                className="h-11 pl-9 md:h-11"
              />
            </div>
            <Button type="submit" variant="outline" className="h-11 md:h-11">
              Chercher
            </Button>
          </form>
          <ul className="flex flex-wrap gap-2 text-sm">
            {[
              { href: links.base, label: "Le guide complet" },
              { href: `${links.base}/lexique`, label: "Lexique" },
              { href: `${links.base}/sources`, label: "Sources et points à vérifier" },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={RULE_LINK}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      </>
      )}
      <section aria-labelledby="etapes" className="flex flex-col gap-3">
        <h2 id="etapes" className="font-heading text-lg font-semibold">
          {intro ? "Les chapitres choisis par ton hôte" : "Les étapes"}
        </h2>
        {pp.intro ? (
          <p className="text-sm text-muted-foreground">
            <GuideText text={pp.intro} links={links} />
          </p>
        ) : null}
        <PremierePartieRefs guide={guide} refs={pp.refs} />

        <ol className="flex flex-col divide-y border-y">
          {numbered.map(({ etape: e, number, chapter }) => {
            const { label, Icon } = etapeKind(e);
            return (
              <li key={e.id} className="flex gap-3 py-4">
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-mustard-200 text-sm font-semibold text-mustard-950"
                  aria-hidden
                >
                  {number}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h3 className="font-heading text-base font-semibold leading-snug">
                    <span className="sr-only">Étape {number} : </span>
                    {chapter ? (
                      // Zone de toucher agrandie (44 px) sans changer la mise en page.
                      <Link
                        href={`${home}/etape/${e.id}`}
                        className="-my-3.5 block rounded-md py-3.5 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        {e.titre}
                      </Link>
                    ) : (
                      e.titre
                    )}
                  </h3>
                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
                    <Icon className="size-3.5" aria-hidden />
                    {label}
                    {chapter
                      ? ` · ${chapter.cards.length} carte${chapter.cards.length > 1 ? "s" : ""} · environ ${chapter.minutes} min`
                      : null}
                    {chapter ? <EtapeDone storageKey={storageKey} etapeId={e.id} /> : null}
                  </p>
                  {e.consigne ? (
                    <p className="text-sm">
                      <GuideText text={e.consigne} links={links} />
                    </p>
                  ) : null}
                  {e.fiches.length > 0 ? (
                    <details className="group/fiches text-sm">
                      <summary className="flex min-h-8 w-fit cursor-pointer items-center gap-1 text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
                        <ChevronRight className="size-3.5 motion-safe:transition-transform group-open/fiches:rotate-90" aria-hidden />
                        Les fiches de règles ({e.fiches.length})
                      </summary>
                      <ul className="mt-1 flex flex-wrap gap-2">
                        {e.fiches.map((id) => (
                          <li key={id}>
                            <Link
                              href={ficheHref(links, id)}
                              className="inline-flex min-h-9 items-center rounded-lg border px-2.5 hover:bg-muted pointer-coarse:min-h-11"
                            >
                              {links.titles[id] ?? id}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                  <PremierePartieRefs guide={guide} refs={e.refs} />
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {pp.horsPerimetre.length > 0 ? (
        <section aria-labelledby="hors-perimetre" className="text-sm text-muted-foreground">
          <h2 id="hors-perimetre" className="mb-1 font-semibold text-foreground">
            Laissé de côté pour cette première partie
          </h2>
          <ul className={`list-disc space-y-0.5 pl-5 ${OUT_OF_SCOPE_LIST}`}>
            {pp.horsPerimetre.map((t, i) => (
              <li key={i}>
                <GuideText text={t} links={links} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
