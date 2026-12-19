// « Comparer » : l'essentiel de deux factions ou de deux profils, côte à
// côte (en colonne au téléphone, en deux colonnes dès la tablette).
//
// Server Component : le choix des deux rôles est un simple formulaire GET
// (?groupe=…&a=…&b=…), sans JavaScript, et chaque comparaison a son URL.

import Link from "next/link";
import { ArrowLeft, ArrowLeftRight, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  compareCandidates,
  compareGroups,
  pickPair,
  type CompareCandidate,
} from "@/lib/rules-guide/compare";
import { ficheMismatch, type GuideContext } from "@/lib/rules-guide/context";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { GuideBlocks, OffContextBadge } from "./guide-content";
import { ficheHref, type GuideLinks } from "./guide-links";
import { OriginPill } from "./guide-origin";

/** Lien vers la comparaison d'une famille (et d'un premier rôle). */
export function compareHref(links: GuideLinks, groupe: string, a?: string): string {
  const sp = new URLSearchParams({ groupe });
  if (a) sp.set("a", a);
  return `${links.base}/comparer?${sp}`;
}

const SELECT =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function GuideCompare({
  guide,
  links,
  groupe,
  a,
  b,
  context,
}: {
  guide: RulesGuide;
  links: GuideLinks;
  groupe: string;
  a: string;
  b: string;
  context: GuideContext;
}) {
  const groups = compareGroups(guide);
  const current = groups.find((g) => g.id === groupe) ?? groups[0];
  const candidates = current ? compareCandidates(guide, current.id) : [];
  const pair = pickPair(candidates, a, b);

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`${links.base}#consulter`}
        className="inline-flex min-h-9 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground guest-touch:min-h-11"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Toutes les règles
      </Link>
      <h2 className="flex items-center gap-2 font-heading text-2xl font-extrabold">
        <ArrowLeftRight className="size-5" aria-hidden />
        Comparer
      </h2>

      {!current || !pair ? (
        <p className="rounded-xl bg-card p-4 text-sm text-muted-foreground shadow-paper">
          Ce guide n&apos;a pas deux factions ou deux profils à comparer.
        </p>
      ) : (
        <>
          {groups.length > 1 ? (
            <nav aria-label="Que comparer ?" className="flex flex-wrap gap-1.5">
              {groups.map((g) => (
                <Link
                  key={g.id}
                  href={compareHref(links, g.id)}
                  aria-current={g.id === current.id ? "page" : undefined}
                  className={
                    g.id === current.id
                      ? "inline-flex min-h-10 guest-touch:min-h-11 items-center rounded-full bg-ink px-3 text-sm font-semibold text-ink-foreground"
                      : "inline-flex min-h-10 guest-touch:min-h-11 items-center rounded-full border bg-card px-3 text-sm font-medium hover:bg-muted"
                  }
                >
                  {g.titre}
                </Link>
              ))}
            </nav>
          ) : null}

          <form
            action={`${links.base}/comparer`}
            method="get"
            className="grid gap-2 rounded-2xl bg-card p-3 shadow-paper sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
          >
            <input type="hidden" name="groupe" value={current.id} />
            <RoleSelect name="a" label="Premier rôle" candidates={candidates} value={pair[0].id} />
            <RoleSelect name="b" label="Second rôle" candidates={candidates} value={pair[1].id} />
            <Button type="submit" className="h-11">
              Comparer
            </Button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2">
            {pair.map((c) => (
              <RoleColumn key={c.id} guide={guide} links={links} candidate={c} context={context} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function RoleSelect({
  name,
  label,
  candidates,
  value,
}: {
  name: string;
  label: string;
  candidates: CompareCandidate[];
  value: string;
}) {
  const id = `comparer-${name}`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </label>
      <select id={id} name={name} defaultValue={value} className={SELECT}>
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function RoleColumn({
  guide,
  links,
  candidate,
  context,
}: {
  guide: RulesGuide;
  links: GuideLinks;
  candidate: CompareCandidate;
  context: GuideContext;
}) {
  const { fiche } = candidate;
  const reasons = ficheMismatch(guide, fiche, context);
  return (
    <section aria-label={candidate.label} className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-paper">
      <header className="flex flex-col gap-1">
        <h3 className="font-heading text-xl leading-tight font-extrabold">{candidate.label}</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <OriginPill origine={fiche.origine} />
          {reasons.length > 0 ? <OffContextBadge reasons={reasons} /> : null}
        </div>
        {fiche.accroche ? <p className="text-sm text-muted-foreground">{fiche.accroche}</p> : null}
      </header>
      <GuideBlocks blocks={fiche.essentiel} links={links} context={context} />
      <Link
        href={ficheHref(links, fiche.id)}
        className="mt-auto inline-flex min-h-11 items-center gap-1 text-sm font-medium underline-offset-2 hover:underline"
      >
        Toute la fiche
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}
