// Une fiche du guide des règles, en onglets :
//   - L'essentiel : principe, conditions, coûts, limites (par défaut) ;
//   - Le détail : résolution complète, timing, exceptions ;
//   - Exemple : les exemples du détail, à part.
// Un onglet sans contenu n'est pas proposé ; une fiche sans détail ni
// exemple n'a pas d'onglets du tout. L'onglet est dans l'adresse (?vue=…) :
// des liens, aucun JavaScript, et une recherche trouvée dans le détail
// ouvre la fiche sur le détail.
//
// Lue depuis le parcours (?parcours=1), la fiche affiche sa progression et
// une barre Précédent / Suivant toujours visible en bas de l'écran.
//
// Format v2 :
//   - fiche « spoiler » : le détail et l'exemple sont voilés jusqu'à ce
//     qu'on les révèle (l'essentiel reste visible) ;
//   - barre de contexte : une fiche ou un bloc hors de la partie est
//     signalé et atténué, jamais caché ;
//   - « Épingler » ajoute la fiche à « Mes fiches de table ».

import Link from "next/link";
import { GuideLookup } from "./guide-lookup";
import type { Shortcut } from "@/lib/rules-guide/lookup";
import { ArrowLeft, ArrowRight, BookMarked, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { discoveryPosition, moduleOfFiche } from "@/lib/rules-guide/navigation";
import { categoryTile } from "@/lib/rules-guide/themes";
import { GuideIcon } from "./guide-icon";
import { fichePoints } from "@/lib/rules-guide/profils";
import { incompleteCoverage } from "@/lib/validation/rules-guide-values";
import type { GuideFiche, RulesGuide } from "@/lib/validation/rules-guide";
import { ficheMismatch, NO_CONTEXT, type GuideContext } from "@/lib/rules-guide/context";
import { GuideBlocks, OffContextBadge } from "./guide-content";
import { searchGuide } from "@/lib/rules-guide/search";
import { GuidePinButton } from "./guide-pins";
import { GuideSpoiler } from "./guide-spoiler";
import { ficheHref, searchHref, themeHref, type FicheTab, type GuideLinks } from "./guide-links";
import { OriginPill } from "./guide-origin";
import { GuidePointNote } from "./guide-point";

type Props = {
  guide: RulesGuide;
  fiche: GuideFiche;
  links: GuideLinks;
  inParcours: boolean;
  tab: FicheTab;
  searchQuery?: string;
  /** La barre de l'app occupe le bas de l'écran (mobile, propriétaire). */
  hasBottomNav: boolean;
  tools?: { contextBar: React.ReactNode; shortcuts: Shortcut[]; name: string };
  /** La partie décrite dans la barre de contexte. */
  context?: GuideContext;
};

const TAB_LABEL: Record<FicheTab, string> = {
  essentiel: "L'essentiel",
  detail: "Le détail",
  exemple: "Exemple",
};

export function GuideFicheView({
  guide,
  fiche,
  links,
  inParcours,
  tab,
  searchQuery,
  hasBottomNav,
  tools,
  context = NO_CONTEXT,
}: Props) {
  const offContext = ficheMismatch(guide, fiche, context);
  const category = guide.categories.find((c) => c.id === fiche.cat);
  // La couleur et l'icône de la catégorie, celles de sa tuile au sommaire.
  const tile = categoryTile(guide, fiche.cat);
  const mod = moduleOfFiche(guide, fiche);
  const discovery = inParcours ? discoveryPosition(guide, fiche.id) : null;
  const results = !discovery && searchQuery
    ? searchGuide(guide, searchQuery, context).filter(r => r.entry.kind === "fiche")
    : [];
  const match = results.find(r => r.entry.id === fiche.id);
  const focused = match?.detailOnly && (match.ruling || match.confident);
  const article = match?.ruling?.find(p => p.id === fiche.id)?.article
    ?? match?.passages?.find(p => p.id === fiche.id)?.article;
  const ids = results.length > 1 && results.some(r => r.entry.id === fiche.id)
    ? results.map(r => r.entry.id)
    : guide.fiches.filter(f => f.cat === fiche.cat && (f.id === fiche.id || !ficheMismatch(guide, f, context).length)).map(f => f.id);
  const index = ids.indexOf(fiche.id);
  const position = discovery ?? (ids.length > 1 && index >= 0
    ? { index, total: ids.length, prev: ids[index - 1], next: ids[index + 1] }
    : null);
  const adjacent = (id: string) => ficheHref(links, id, {
    parcours: !!discovery,
    detail: results.find(r => r.entry.id === id)?.detailOnly,
  });
  const sourceOf = (id: string) => guide.sources.find((s) => s.id === id);
  // Les points à vérifier qui concernent la fiche : ceux qu'elle cite
  // (fiche.pv) et ceux qui la citent (point.fiches). Un point lié à plus de
  // 4 fiches s'affiche une fois en tête de catégorie, pas ici.
  const points = fichePoints(guide, fiche);

  // Les exemples du détail ont leur onglet ; le reste du détail, le sien.
  const examples = fiche.detail.filter((b) => b.t === "ex");
  const detail = fiche.detail.filter((b) => b.t !== "ex");
  const tabs: FicheTab[] = [
    "essentiel",
    ...(detail.length > 0 ? (["detail"] as const) : []),
    ...(examples.length > 0 ? (["exemple"] as const) : []),
  ];
  // Un onglet demandé mais vide (adresse ancienne) : l'essentiel.
  const current: FicheTab = tabs.includes(tab) ? tab : "essentiel";
  const blocks =
    current === "detail" ? detail : current === "exemple" ? examples : fiche.essentiel;
  const inPlay = links.returnOrigin === "partie";
  const back = searchQuery ? { href: searchHref(links, searchQuery), label: "Retour aux résultats" }
    : inPlay ? { href: `${links.base}/partie`, label: "Retour en partie" }
    : links.returnOrigin === "griotte" ? { href: `${links.base}?griotte=1`, label: "Retour à Griotte" }
    : links.returnOrigin === "intro" ? { href: links.base, label: "Retour au jeu en bref" }
    : discovery ? { href: `${links.base}/decouvrir`, label: "Retour au parcours" }
    : { href: category ? themeHref(links, category.id) : `${links.base}#consulter`, label: category?.titre ?? "Toutes les règles" };

  const references = fiche.refs.length > 0 ? (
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
              {src?.label ?? src?.titre ?? r.doc} — {article ? "§ " + article : r.section}
              {r.pages?.length ? ` (p. ${r.pages.join(", ")})` : null}
            </li>
          );
        })}
      </ul>
    </section>
  ) : null;

  return (
    <article className="mx-auto flex min-w-0 w-full max-w-3xl flex-col gap-3">
      {tools ? (
        <>
          <nav className="reading-bar" aria-label="Sections du guide">
            <Link href={back.href} aria-label={back.label} title={back.label}>
              <ArrowLeft size={20} aria-hidden />{searchQuery && <span>Résultats</span>}
            </Link>
            <Link href={links.base} className="reading-game">{tools.name}</Link>
            <details>
              <summary aria-label="Rechercher dans le guide"><Search size={20} aria-hidden /></summary>
              <GuideLookup notebook key={fiche.id} base={links.base} items={tools.shortcuts} query={searchQuery ?? ""} inPlay={inPlay} />
            </details>
            {tools.contextBar}
            <Link href={links.base + "/partie"}>En partie</Link>
          </nav>
          <div className="folio-label reading-folio">
            Fiche {position && `· ${position.index + 1} / ${position.total}`}
          </div>
          <header className="reading-title">
            <h1>{fiche.titre}</h1>
            <GuidePinButton base={links.base} ficheId={fiche.id} compact />
          </header>
        </>
      ) : (
      <>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Link
          href={back.href}
          className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {back.label}
        </Link>
        {mod && mod.id !== "base" && mod.id !== guide.categories[0]?.module ? (
          <span className="rounded-full bg-muted px-2 py-0.5">Module : {mod.titre}</span>
        ) : null}
        {discovery && category ? (
          <span className="rounded-full bg-muted px-2 py-0.5">{category.titre}</span>
        ) : null}
        <div className="ml-auto">
          <GuidePinButton base={links.base} ficheId={fiche.id} compact />
        </div>
      </div>

      <header>
        {/* Le bandeau aux couleurs de la catégorie : on sait d'un coup d'œil
            dans quel thème du guide on se trouve. */}
        <div
          className={cn(
            "flex items-center gap-2 rounded-xl px-3 py-2.5",
            !tile && "bg-card shadow-paper",
          )}
          style={tile ? { backgroundColor: tile.color.bg, color: tile.color.fg } : undefined}
        >
          {tile ? (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-black/10 dark:bg-black/15">
              <GuideIcon name={tile.icon} className="size-5" />
            </span>
          ) : null}
          <div className="min-w-0">
            <h1 className="font-heading text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
              {fiche.titre}
            </h1>
            {category && !inPlay ? <p className="mt-1 text-sm opacity-85">{category.titre}</p> : null}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <OriginPill origine={fiche.origine} className="text-xs" />
          {inPlay && category ? <span className="text-xs font-medium text-muted-foreground">{category.titre}</span> : null}
          {guide.statut !== "valide" || incompleteCoverage(guide).length > 0 ? <Link href={`${links.base}/sources`} className="text-xs font-medium text-muted-foreground underline underline-offset-2">{guide.statut !== "valide" ? "Guide en brouillon" : "Guide partiel"}</Link> : null}
          {fiche.spoiler ? (
            <span className="rounded-full bg-prune-100 px-2 py-0.5 text-xs font-semibold text-prune-900 dark:bg-prune-900/50 dark:text-prune-100">
              Scénario / campagne
            </span>
          ) : null}
        </div>
        {fiche.accroche ? <p className="mt-2 text-muted-foreground">{fiche.accroche}</p> : null}
      </header>
      </>
      )}

      {offContext.length > 0 ? (
        <div role="note" className="flex flex-col gap-1.5 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          <OffContextBadge reasons={offContext} />
          <p>Cette fiche ne concerne pas la partie réglée dans « Ma partie » : garde-la en tête si la configuration change.</p>
        </div>
      ) : null}

      {mod?.avert ? (
        <p role="note" className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          {mod.avert}
        </p>
      ) : null}

      {(!tools || fiche.spoiler) && tabs.length > 1 ? (
        <nav aria-label="Niveau de lecture" className="-mt-1 grid grid-flow-col auto-cols-fr gap-1 border-b-2 border-border sm:flex">
          {tabs.map((t) => {
            const active = t === current;
            return (
              <Link
                key={t}
                href={ficheHref(links, fiche.id, { parcours: inParcours, vue: t, searchQuery })}
                aria-current={active ? "page" : undefined}
                // L'onglet ne fait pas défiler : on reste à hauteur de lecture.
                scroll={false}
                className={cn(
                  "-mb-0.5 inline-flex min-h-11 min-w-0 items-center justify-center border-b-[3px] px-1 text-center text-sm transition sm:px-2.5",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary font-bold text-foreground"
                    : "border-transparent font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                {TAB_LABEL[t]}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {tools && !fiche.spoiler ? (
        <div className="reading-text">
          {focused && match && (
            <p className="reading-extract">{match.snippet.map(s => s.text).join("")}</p>
          )}
          {focused && references}
          {focused ? (
            <details>
              <summary>Principes de la fiche</summary>
              <GuideBlocks blocks={fiche.essentiel} links={links} context={context} />
            </details>
          ) : (
            <section aria-label="L’essentiel">
              <GuideBlocks blocks={fiche.essentiel} links={links} context={context} />
            </section>
          )}
          {detail.length > 0 && (
            <details key={fiche.id + current} open={current === "detail" && !focused}>
              <summary>Détails et exceptions</summary>
              <GuideBlocks blocks={detail} links={links} context={context} />
            </details>
          )}
          {examples.length > 0 && (
            <details open={current === "exemple"}>
              <summary>Exemples</summary>
              <GuideBlocks blocks={examples} links={links} context={context} />
            </details>
          )}
        </div>
      ) : (
      <section aria-label={TAB_LABEL[current]}>
        {fiche.spoiler && current !== "essentiel" ? (
          <GuideSpoiler>
            <GuideBlocks blocks={blocks} links={links} context={context} accent={tile?.color} />
          </GuideSpoiler>
        ) : (
          <GuideBlocks blocks={blocks} links={links} context={context} accent={tile?.color} />
        )}
      </section>
      )}

      {points.map((p) => (
        <GuidePointNote key={p.id} point={p} />
      ))}

      {!focused && references}

      {position ? (
        <nav
          aria-label={discovery ? "Parcours" : "Fiches voisines"}
          className={tools ? "reading-next" : cn(
            // Collée en bas de l'écran pendant la lecture, au-dessus de la
            // barre de l'app quand il y en a une (mobile).
            "sticky z-40 -mx-4 flex items-center justify-between gap-2 border-t bg-card/95 px-4 py-2.5 shadow-lift backdrop-blur md:mx-0 md:rounded-xl md:border",
            hasBottomNav
              ? "bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-4"
              : "bottom-[env(safe-area-inset-bottom)] md:bottom-4",
          )}
        >
          {position.prev ? (
            <Link
              href={adjacent(position.prev)}
              aria-label={`Précédent : ${links.titles[position.prev]}`}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              <ArrowLeft aria-hidden />
              <span className="hidden sm:inline">Précédent</span>
            </Link>
          ) : (
            <span />
          )}
          <span className="text-center text-xs text-muted-foreground">
            {discovery ? "Étape " : ""}{position.index + 1} sur {position.total}
          </span>
          {position.next ? (
            <Link
              href={adjacent(position.next)}
              aria-label={`Suivant : ${links.titles[position.next]}`}
              className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground"
            >
              <span className="wrap-anywhere"><small className="block">Suivant : </small>{links.titles[position.next]}</span>
              <ArrowRight aria-hidden />
            </Link>
          ) : !discovery ? <Link className="inline-flex min-h-11 items-center text-sm underline" href={back.href}>{searchQuery ? "Résultats" : "Retour"}</Link> : (
            <Link href={`${links.base}/decouvrir`} className={cn(buttonVariants(), "min-h-11")}>
              Terminé
              <ArrowRight aria-hidden />
            </Link>
          )}
        </nav>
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
                  className="inline-flex min-h-11 items-center rounded-full bg-card px-3 shadow-xs hover:bg-muted"
                >
                  {links.titles[id] ?? id}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

    </article>
  );
}
