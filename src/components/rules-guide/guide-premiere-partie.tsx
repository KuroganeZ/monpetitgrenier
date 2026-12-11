// La première partie d'un guide (guide.premierePartie), à l'écran.
//
//   - PremierePartieRefs : les pages du livret d'où vient une étape ;
//   - GuestPremierePartie : la page d'accueil du lien invité (/g/[code]),
//     les étapes gardées par l'hôte, chacune soit un chapitre à apprendre
//     avec Griotte, soit une consigne pour la table ; puis l'accès direct à
//     toutes les règles et à la recherche, pour la consultation en partie.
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
import { GuideText } from "./guide-content";
import { ficheHref, type GuideLinks } from "./guide-links";
import { EtapeDone } from "./premiere-partie-done";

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
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <header className="flex items-start gap-3">
        <Mascot mood="cool" size={64} />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Ta première partie
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{gameName}</h1>
          <p className="font-heading text-lg font-semibold">{pp.titre}</p>
        </div>
      </header>

      {pp.intro ? (
        <p className="text-base">
          <GuideText text={pp.intro} links={links} />
        </p>
      ) : null}
      <PremierePartieRefs guide={guide} refs={pp.refs} />

      <ol className="flex flex-col gap-3" aria-label="Les étapes">
        {etapes.map((e, i) => {
          const { label, Icon } = etapeKind(e);
          const chapter = chapterOf.get(e.id);
          return (
            <li key={e.id} className="rounded-2xl border bg-card p-4 shadow-paper">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <span className="flex size-6 items-center justify-center rounded-full bg-mustard-200 text-mustard-950">
                  {i + 1}
                </span>
                <Icon className="size-4" aria-hidden />
                {label}
                {chapter ? <EtapeDone storageKey={storageKey} etapeId={e.id} /> : null}
              </div>
              <h2 className="mt-2 font-heading text-lg font-semibold">{e.titre}</h2>
              {e.consigne ? (
                <p className="mt-1 text-sm">
                  <GuideText text={e.consigne} links={links} />
                </p>
              ) : null}
              {chapter ? (
                <Link
                  href={`${home}/etape/${e.id}`}
                  className="mt-3 flex items-center gap-3 rounded-xl bg-ink p-3 text-ink-foreground transition hover:-translate-y-0.5"
                >
                  <GraduationCap className="size-5 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Apprendre avec Griotte</span>
                    <span className="block text-xs opacity-80">
                      {chapter.cards.length} cartes
                      {chapter.questions.length ? ` · ${chapter.questions.length} questions` : ""} ·
                      environ {chapter.minutes} min
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
                </Link>
              ) : null}
              {e.fiches.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-2" aria-label="Fiches">
                  {e.fiches.map((id) => (
                    <li key={id}>
                      <Link
                        href={ficheHref(links, id)}
                        className="inline-flex min-h-9 items-center rounded-lg border px-2.5 text-sm hover:bg-muted"
                      >
                        {links.titles[id] ?? id}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              <PremierePartieRefs guide={guide} refs={e.refs} className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground" />
            </li>
          );
        })}
      </ol>

      {pp.horsPerimetre.length > 0 ? (
        <section aria-labelledby="hors-perimetre" className="rounded-2xl bg-muted p-4 text-sm">
          <h2 id="hors-perimetre" className="mb-1 font-semibold">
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

      <section aria-labelledby="regles" className="flex flex-col gap-3 border-t pt-5">
        <h2 id="regles" className="flex items-center gap-2 font-heading text-lg font-semibold">
          <BookOpenText className="size-5" aria-hidden />
          Toutes les règles, pendant la partie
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
              placeholder="Une action, un terme, une règle…"
              aria-label="Rechercher dans le guide"
              className="h-11 pl-9"
            />
          </div>
          <Button type="submit" className="h-11">
            Chercher
          </Button>
        </form>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link href={links.base} className="underline underline-offset-2">
            Le guide complet
          </Link>
          <Link href={`${links.base}/lexique`} className="underline underline-offset-2">
            Lexique
          </Link>
          <Link href={`${links.base}/sources`} className="underline underline-offset-2">
            Sources et points à vérifier
          </Link>
        </div>
      </section>
    </div>
  );
}
