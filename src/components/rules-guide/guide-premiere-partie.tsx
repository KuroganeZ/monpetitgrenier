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
import { BookMarked, BookOpenText, Dices, GraduationCap, Search } from "lucide-react";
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
  const chapterOf = new Map(chapters.map((c) => [c.id, c]));
  const numbered = etapes.map((e, i) => ({ etape: e, number: i + 1, chapter: chapterOf.get(e.id) }));
  const next: NextChapter[] = numbered.flatMap(({ etape, number, chapter }) =>
    chapter
      ? [{ id: etape.id, number, titre: etape.titre, href: `${home}/etape/${etape.id}`, cards: chapter.cards.length, minutes: chapter.minutes }]
      : [],
  );

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <header className="flex items-start gap-3">
        <Mascot mood="cool" size={64} />
        <div className="min-w-0 space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{gameName}</h1>
          <p className="font-heading text-lg font-semibold text-muted-foreground">
            Ta première partie : {pp.titre}
          </p>
        </div>
      </header>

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
              className="h-11 pl-9"
            />
          </div>
          <Button type="submit" variant="outline" className="h-11">
            Chercher
          </Button>
        </form>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link href={links.base} className="underline underline-offset-2">
            Le guide complet
          </Link>
          <Link href={`${links.base}/lexique`} className="underline underline-offset-2">
            Lexique
          </Link>
          <Link href={`${links.base}/sources`} className="underline underline-offset-2">
            Sources et points à vérifier
          </Link>
        </p>
      </section>

      <section aria-labelledby="etapes" className="flex flex-col gap-3">
        <h2 id="etapes" className="font-heading text-lg font-semibold">
          Les étapes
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
                      <Link href={`${home}/etape/${e.id}`} className="underline-offset-2 hover:underline">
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
                    <details className="text-sm">
                      <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">
                        Les fiches de règles ({e.fiches.length})
                      </summary>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {e.fiches.map((id) => (
                          <li key={id}>
                            <Link
                              href={ficheHref(links, id)}
                              className="inline-flex min-h-9 items-center rounded-lg border px-2.5 hover:bg-muted"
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
          <ul className="list-disc space-y-0.5 pl-5">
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
