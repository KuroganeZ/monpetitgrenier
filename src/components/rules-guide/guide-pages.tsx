// Pages secondaires d'un guide des règles : résultats de recherche,
// lexique, sources (avec points à vérifier et couverture).

import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";
import { fold, searchGuide } from "@/lib/rules-guide/search";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { ficheRequirement, NO_CONTEXT, type GuideContext } from "@/lib/rules-guide/context";
import { cn } from "@/lib/utils";
import { Mascot } from "@/components/shared/mascot";
import { mascotForRuleProof } from "@/lib/mascot";
import { GuideText } from "./guide-content";
import { OffContextPill } from "./guide-off-context";
import { ficheHref, lexiconAnchor, searchHref, type GuideLinks } from "./guide-links";
import { OriginPill } from "./guide-origin";
import { GuideSourceNote } from "./guide-source-note";

export function GuideSearchResults({
  guide,
  links,
  query,
  context = NO_CONTEXT,
  botHref,
}: {
  guide: RulesGuide;
  links: GuideLinks;
  query: string;
  /** La partie décrite dans la barre de contexte. */
  context?: GuideContext;
  botHref?: string;
}) {
  const results = searchGuide(guide, query, context);
  const evidence = results[0]?.ruling;
  const leading = results[0];
  const scope = leading?.passages?.[0]?.scope;
  const hasCondition = leading?.passages?.some(p => p.condition);
  const lexiconQuery = new URLSearchParams({ retour: query });
  if (links.returnOrigin === "partie") lexiconQuery.set("depuis", "partie");
  const fichesById = new Map(guide.fiches.map((f) => [f.id, f]));
  /** Ce qu'il faudrait à la fiche pour s'appliquer à la partie, ou null. */
  const offContext = (id: string) => {
    const fiche = fichesById.get(id);
    return fiche ? ficheRequirement(guide, fiche, context) : null;
  };

  return (
    <section aria-labelledby="h-resultats" data-has-answer={evidence || leading?.passages ? "" : undefined} className="flex min-w-0 flex-col gap-3">
      {evidence && (
        <aside className="min-w-0 space-y-3 rounded-lg border border-border border-l-4 border-l-primary bg-card p-4 text-foreground" aria-label="Réponse courte">
          <div className="flex items-center gap-3">
            <Mascot state={mascotForRuleProof("established")} size={64} plate />
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">Réponse du guide</p>
              <h2 className="font-heading text-xl font-bold">Perchoir au Donjon ?</h2>
            </div>
          </div>
          <p><strong>Non, tant que le jeton du Donjon est là.</strong> Construire un perchoir, c’est le placer. Seule la Marquise peut y placer des pièces. On peut en revanche s’y déplacer.</p>
          <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
            <BookOpen className="size-3.5 shrink-0" aria-hidden />Loi de Root · 3 août 2023
            {evidence.map(p => {
              const ref = fichesById.get(p.id)?.refs.find(r => r.section === p.section);
              return <span key={p.id} className="inline-flex flex-wrap items-center gap-1"><Link prefetch={false} href={ficheHref(links, p.id, { detail: true, searchQuery: query })} className="inline-flex min-h-11 min-w-11 items-center justify-center font-semibold text-primary underline">§ {p.article}</Link>{ref?.pages?.length ? `p. ${ref.pages.join(", ")}` : null}</span>;
            })}
          </div>
        </aside>
      )}
      {!evidence && leading?.passages && (
        <aside className="min-w-0 space-y-3 rounded-lg border border-border border-l-4 border-l-primary bg-card p-4 text-foreground" aria-label="Passages du guide">
          <div className="flex items-center gap-3">
            <Mascot state={mascotForRuleProof(leading.confident ? "established" : "insufficient")} size={64} plate />
            <div className="min-w-0">
              {leading.confident && (
                <span className="text-xs font-semibold tracking-wide text-primary uppercase">{scope || (hasCondition ? "Règle et condition" : "Règle du guide")}</span>
              )}
              <h2 className="font-heading text-xl font-bold">{leading.confident ? leading.entry.title : "À vérifier dans le guide"}</h2>
            </div>
          </div>
          {!leading.confident && (
            <>
              <p>Les passages trouvés ne suffisent pas pour trancher.</p>
              {scope && <p className="text-sm">Ce passage s’applique à « {scope} ». Il ne suffit pas à établir une règle générale.</p>}
              <h3 className="font-semibold">{leading.entry.title}</h3>
            </>
          )}
          {leading.passages.map((passage, i, passages) => {
            const next = passages[i + 1];
            const sameReference = next?.id === passage.id && next.source === passage.source && next.article === passage.article;
            return (
              <div key={i}>
                {passage.condition && <strong className="block text-sm">Point de vigilance</strong>}
                <p>{passage.text.replace(/ Dans ce cas, résolvez dans l.ordre :$/, "")}</p>
                {!sameReference && (
                  <div className="mt-1 flex flex-col gap-1">
                    <GuideSourceNote guide={guide} refs={fichesById.get(passage.id)?.refs ?? passage.references ?? []} base={links.base} article={passage.article} />
                    {passage.source && !passage.references?.length ? <span className="text-xs text-muted-foreground">{passage.source}</span> : null}
                    <Link prefetch={false} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline"
                      href={ficheHref(links, passage.id, { detail: passage.detail, searchQuery: query })}>
                      Voir la fiche {passage.source ? "et sa référence" : "correspondante"}<ChevronRight className="size-4" aria-hidden />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </aside>
      )}
      {!evidence && !leading?.passages && !leading?.confident && (
        <p>Le guide ne permet pas de trancher cette question avec certitude.</p>
      )}
      <h2 id="h-resultats" className="font-heading text-xl font-semibold">
        {evidence || leading?.passages ? "Fiches à consulter" : results.length === 0
          ? `Aucun résultat pour « ${query} »`
          : `${results.length} résultat${results.length > 1 ? "s" : ""} pour « ${query} »`}
      </h2>
      {results.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Essaie un autre mot, ou parcours le{" "}
          <Link href={links.base} className="underline underline-offset-2">
            sommaire par thème
          </Link>{" "}
          ou le{" "}
          <Link href={`${links.base}/lexique?${lexiconQuery}`} className="underline underline-offset-2">
            lexique
          </Link>
          .
          {botHref ? <> Tu peux aussi <Link href={botHref} className="font-medium text-primary underline underline-offset-2">demander à Griotte</Link>.</> : null}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {results.map(({ entry, detailOnly, snippet }) => {
            const off = entry.kind === "fiche" ? offContext(entry.id) : null;
            const href =
              entry.kind === "fiche"
                ? ficheHref(links, entry.id, { detail: detailOnly, searchQuery: query })
                : `${links.base}/lexique?${lexiconQuery}#${lexiconAnchor(Number(entry.id))}`;
            return (
              <li key={`${entry.kind}-${entry.id}`}>
                <Link
                  prefetch={false}
                  href={href}
                  className={cn(
                    "flex flex-col gap-1 rounded-lg p-3",
                    off !== null ? "mpg-hors-partie" : "bg-card shadow-xs hover:bg-muted",
                  )}
                >
                  {off !== null ? <OffContextPill reason={off} /> : null}
                  <span className="flex items-center justify-between gap-2">
                    <span className="min-w-0 font-medium break-words">{entry.title}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </span>
                  <span className="flex flex-wrap gap-1 text-xs">
                    <span className={cn("rounded-full px-2 py-0.5", off !== null ? "bg-card" : "bg-muted")}>
                      {entry.kind === "fiche" ? "Fiche" : "Lexique"}
                    </span>
                    {entry.origin ? (
                      <OriginPill origine={entry.origin} className={off !== null ? "bg-card" : undefined} />
                    ) : null}
                    {detailOnly ? (
                      <span className="rounded-full bg-mustard-100 px-2 py-0.5 text-mustard-900 dark:bg-mustard-900/40 dark:text-mustard-100">
                        Trouvé dans le détail
                      </span>
                    ) : null}
                  </span>
                  {entry.kind === "fiche" && (fichesById.get(entry.id)?.refs.length ?? 0) > 0 ? (
                    <span className="flex items-start gap-1 text-xs text-muted-foreground"><BookOpen className="mt-0.5 size-3.5 shrink-0" aria-hidden /><span className="min-w-0 wrap-anywhere">{fichesById.get(entry.id)?.refs.map(ref => [guide.sources.find(s => s.id === ref.doc)?.label ?? guide.sources.find(s => s.id === ref.doc)?.titre ?? ref.doc, ref.section, ref.pages?.length ? `p. ${ref.pages.join(", ")}` : null].filter(Boolean).join(" · ")).join(" ; ")}</span></span>
                  ) : entry.kind === "lexique" && guide.lexique[Number(entry.id)]?.ref ? <span className="text-xs text-muted-foreground">{guide.lexique[Number(entry.id)]?.ref}</span> : null}
                  <span className={cn("text-sm", off !== null ? "text-foreground" : "text-muted-foreground")}>
                    {!evidence && !(entry === leading?.entry && leading.passages) && snippet.map((part, i) =>
                      part.hit ? (
                        <mark key={i} className="rounded bg-mustard-200 px-0.5 text-foreground dark:bg-mustard-800">
                          {part.text}
                        </mark>
                      ) : (
                        <span key={i}>{part.text}</span>
                      ),
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">Cette recherche porte sur les fiches du guide et la partie réglée. Elle ne remplace pas le livret complet.</p>
    </section>
  );
}

export function GuideLexicon({ guide, links }: { guide: RulesGuide; links: GuideLinks }) {
  const entries = guide.lexique
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => fold(a.entry.terme).localeCompare(fold(b.entry.terme), "fr"));

  return (
    <section aria-labelledby="h-lexique" className="flex flex-col gap-3">
      {links.searchQuery ? <Link href={searchHref(links, links.searchQuery)} className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-primary underline underline-offset-2">Retour aux résultats</Link> : links.returnOrigin === "partie" ? <Link href={`${links.base}/partie`} className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-primary underline underline-offset-2">Retour en partie</Link> : null}
      <h2 id="h-lexique" className="font-heading text-xl font-semibold">
        Lexique
      </h2>
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ce guide n&apos;a pas de lexique.</p>
      ) : (
        <dl className="flex flex-col divide-y rounded-lg bg-card shadow-xs">
          {entries.map(({ entry, index }) => (
            <div key={index} id={lexiconAnchor(index)} className="scroll-mt-16 px-4 py-3 target:bg-mustard-50 dark:target:bg-mustard-950">
              <dt className="font-medium">{entry.terme}</dt>
              <dd className="text-sm">
                <GuideText text={entry.def} links={links} />
              </dd>
              {entry.fiches.length > 0 ? (
                <dd className="mt-1 flex flex-wrap gap-x-4 text-xs">
                  {entry.fiches.map((id) => (
                    <Link key={id} href={ficheHref(links, id)} className="inline-flex min-h-11 items-center text-mustard-800 underline underline-offset-2 dark:text-mustard-300">
                      {links.titles[id] ?? id}
                    </Link>
                  ))}
                </dd>
              ) : null}
              {entry.ref ? <dd className="mt-0.5 text-xs text-muted-foreground">{entry.ref}</dd> : null}
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

const ETAT_LABEL = { couvert: "Couvert", partiel: "Partiel", absent: "Non couvert" } as const;

export function GuideSources({ guide, links }: { guide: RulesGuide; links: GuideLinks }) {
  const { jeu } = guide;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="h-sources" className="flex flex-col gap-3">
        <h2 id="h-sources" className="font-heading text-xl font-semibold">
          Sources et périmètre
        </h2>
        {jeu.editionConnue || jeu.perimetre || jeu.choixPerimetre ? (
          <div className="flex flex-col gap-1 rounded-lg bg-card p-4 text-sm shadow-xs">
            {jeu.editionConnue ? <p><strong>Édition : </strong>{jeu.editionConnue}</p> : null}
            {jeu.perimetre ? <p><strong>Périmètre : </strong>{jeu.perimetre}</p> : null}
            {jeu.choixPerimetre ? <p className="text-muted-foreground">{jeu.choixPerimetre}</p> : null}
          </div>
        ) : null}
        <ul className="flex flex-col gap-2">
          {guide.sources.map((s) => (
            <li key={s.id} className="rounded-lg bg-card p-4 text-sm shadow-xs">
              <p className="font-medium">{s.titre}</p>
              <p className="text-xs text-muted-foreground">
                {[s.fichier, s.pages ? `${s.pages} pages` : null, s.statut].filter(Boolean).join(" · ")}
              </p>
              {s.role ? <p className="mt-1">{s.role}</p> : null}
              {s.note ? <p className="mt-1 text-muted-foreground">{s.note}</p> : null}
            </li>
          ))}
        </ul>
      </section>

      {guide.pointsAVerifier.length > 0 ? (
        <section aria-labelledby="h-pv" className="flex flex-col gap-3">
          <h2 id="h-pv" className="font-heading text-lg font-semibold">
            Points à vérifier
          </h2>
          <ul className="flex flex-col gap-2">
            {guide.pointsAVerifier.map((p) => (
              <li key={p.id} id={p.id} className="rounded-lg border border-dashed border-mustard-400 p-3 text-sm">
                <p className="font-medium">{p.titre}</p>
                <p>{p.texte}</p>
                {p.impact ? <p className="mt-1 text-muted-foreground">{p.impact}</p> : null}
                {p.refs || p.sources.length > 0 ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {[
                      ...p.sources.map((id) => {
                        const s = guide.sources.find((src) => src.id === id);
                        return s?.label ?? s?.titre ?? id;
                      }),
                      p.refs,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
                {p.fiches.length > 0 ? (
                  <p className="mt-1 flex flex-wrap gap-x-4 text-xs">
                    {p.fiches.map((id) => (
                      <Link key={id} href={ficheHref(links, id)} className="inline-flex min-h-11 items-center underline underline-offset-2">
                        {links.titles[id] ?? id}
                      </Link>
                    ))}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {guide.couverture.length > 0 ? (
        <section aria-labelledby="h-couverture" className="flex flex-col gap-3">
          <h2 id="h-couverture" className="font-heading text-lg font-semibold">
            Couverture du guide
          </h2>
          <ul className="flex flex-col divide-y rounded-lg bg-card text-sm shadow-xs">
            {guide.couverture.map((c, i) => (
              <li key={i} className="flex flex-col gap-0.5 px-4 py-2">
                <span className="flex items-center justify-between gap-2">
                  <span>{c.sujet}</span>
                  <span
                    className={
                      c.etat === "couvert"
                        ? "text-xs text-emerald-700 dark:text-emerald-400"
                        : "text-xs font-semibold text-mustard-800 dark:text-mustard-300"
                    }
                  >
                    {ETAT_LABEL[c.etat]}
                  </span>
                </span>
                {c.note ? <span className="text-xs text-muted-foreground">{c.note}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
