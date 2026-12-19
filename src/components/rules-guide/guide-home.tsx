// Les pages d'entrée d'un guide des règles :
//   - GuideHome, le sommaire « boîte de jeu » : on trouve une règle à
//     l'œil — une tuile colorée par thème (rangées en grands thèmes quand
//     le guide donne `groupe`), une carte par faction, les règles clés —
//     et un accès « Apprendre le jeu ». Format v2 : la « mécanique
//     signature » en raccourci, et l'encart « À ne pas confondre » ;
//   - GuideTheme, les fiches d'un thème ;
//   - GuideLearn, « Apprendre » : le chemin de Griotte, puis le jeu en bref.
// Les couleurs et icônes viennent de lib/rules-guide/themes.ts.

import Link from "next/link";
import { ArrowLeft, ArrowLeftRight, ChevronRight, Compass, Star } from "lucide-react";
import { FACTIONS_GROUP } from "@/lib/rules-guide/compare";
import {
  categoryFit,
  ficheRequirement,
  NO_CONTEXT,
  type CategoryFit,
  type GuideContext,
} from "@/lib/rules-guide/context";
import { compareHref } from "./guide-compare";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import {
  GROUP_INFO,
  guideTiles,
  keyFiches,
  themeSections,
  type GuideTile,
  type ThemeSection,
} from "@/lib/rules-guide/themes";
import { categoryPoints, splitProfiles } from "@/lib/rules-guide/profils";
import { learningPath } from "@/lib/rules-guide/path";
import { cn } from "@/lib/utils";
import { GuideChemin, type CheminChapter } from "./guide-chemin";
import { GuideText } from "./guide-content";
import { GuideFicheList, type FicheItem } from "./guide-fiche-list";
import { GuideIcon } from "./guide-icon";
import { OffContextPill } from "./guide-off-context";
import { GuidePointNote } from "./guide-point";
import { chapterHref, ficheHref, themeHref, type GuideLinks } from "./guide-links";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
/** Au-delà, au téléphone, les factions défilent de côté. */
const FACTIONS_IN_VIEW = 6;
/** Le filtre local d'une catégorie ordinaire apparaît à partir de ce nombre de fiches. */
const FILTER_FROM = 6;

export function GuideHome({
  guide,
  links,
  context = NO_CONTEXT,
}: {
  guide: RulesGuide;
  links: GuideLinks;
  /** La partie réglée dans « Ma partie » : les thèmes hors partie sont grisés. */
  context?: GuideContext;
}) {
  const { themes, factions } = guideTiles(guide);
  const fitOf = (catId: string) => categoryFit(guide, catId, context);
  const keys = keyFiches(guide);
  const extensions = new Set(factions.map((f) => f.module).filter(Boolean)).size;
  // Grands thèmes (champ `groupe`) : une section par thème. Sinon, la grille.
  const sections = themeSections(themes);
  const factionWord = sections ? "camp" : "faction";
  // Format v2 : la mécanique qui fait le jeu, et les notions qu'on confond.
  const signature = guide.jeu.mecaniqueSignature
    ? guide.fiches.find((f) => f.id === guide.jeu.mecaniqueSignature)
    : undefined;
  const confusions = guide.jeu.aNePasConfondre ?? [];

  return (
    <div className="flex flex-col gap-7">
      <Link
        href={`${links.base}/decouvrir`}
        className="flex items-center gap-4 rounded-2xl bg-ink p-4 text-ink-foreground shadow-box transition hover:-translate-y-0.5 hover:shadow-lift"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mustard-300 text-ink">
          <Compass className="size-6" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-heading text-xl font-extrabold">Apprendre le jeu</span>
          <span className="block text-sm opacity-80">Le but, le tour, puis pas à pas.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
      </Link>

      {signature ? (
        <Link
          href={ficheHref(links, signature.id)}
          className="flex items-center gap-4 rounded-2xl border-2 border-mustard-400 bg-card p-4 shadow-paper transition hover:-translate-y-0.5 hover:bg-muted dark:border-mustard-700"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mustard-200 text-mustard-950">
            <Star className="size-6" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold tracking-wide text-muted-foreground uppercase">
              La mécanique signature
            </span>
            <span className="block font-heading text-xl leading-tight font-extrabold">{signature.titre}</span>
            {signature.accroche ? (
              <span className="block text-sm text-muted-foreground">{signature.accroche}</span>
            ) : null}
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}

      {confusions.length > 0 ? (
        <section aria-labelledby="h-confondre" className="flex flex-col gap-3">
          <h2 id="h-confondre" className="font-heading text-lg font-bold text-muted-foreground">
            À ne pas confondre
          </h2>
          <ul className="flex flex-col gap-2">
            {confusions.map((pair, i) => (
              <li key={i} className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-paper">
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                  <span className="rounded-xl bg-muted px-3 py-2 text-center font-semibold">
                    <GuideText text={pair.notionA} links={links} />
                  </span>
                  <span aria-label="différent de" className="font-heading text-xl font-extrabold text-primary">
                    ≠
                  </span>
                  <span className="rounded-xl bg-muted px-3 py-2 text-center font-semibold">
                    <GuideText text={pair.notionB} links={links} />
                  </span>
                </div>
                <p className="text-sm leading-relaxed">
                  <GuideText text={pair.explication} links={links} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section id="consulter" aria-labelledby="h-themes" className="flex scroll-mt-4 flex-col gap-3">
        <h2 id="h-themes" className="font-heading text-lg font-bold text-muted-foreground">
          Les thèmes
        </h2>
        {sections ? (
          <>
            <ColorLegend sections={sections} />
            {sections.map((s) => {
              const key = s.groupe ?? "autres";
              return (
                <section key={key} aria-labelledby={`h-groupe-${key}`} className="flex flex-col gap-2">
                  <h3
                    id={`h-groupe-${key}`}
                    className="flex items-center gap-2 text-sm font-bold tracking-wide text-muted-foreground uppercase"
                  >
                    {s.groupe ? <Swatch color={GROUP_INFO[s.groupe].bg} /> : null}
                    {s.label}
                  </h3>
                  <TileGrid tiles={s.tiles} links={links} fitOf={fitOf} />
                </section>
              );
            })}
          </>
        ) : (
          <TileGrid tiles={themes} links={links} fitOf={fitOf} />
        )}
      </section>

      {factions.length > 0 ? (
        <section aria-labelledby="h-factions" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="h-factions" className="font-heading text-lg font-bold text-muted-foreground">
              {sections ? "Les camps" : "Les factions"}
            </h2>
            <span className="text-xs text-muted-foreground">
              {plural(factions.length, factionWord)}
              {extensions > 0 ? ` · ${plural(extensions, "extension")}` : null}
            </span>
          </div>
          {/* Aucune limite de nombre : au-delà de six, au téléphone, les
              cartes défilent de côté sur deux rangées pour garder le
              sommaire court ; à partir de la tablette, la grille entière. */}
          <ul
            className={cn(
              "grid gap-2 sm:grid-cols-3",
              factions.length > FACTIONS_IN_VIEW
                ? "auto-cols-[minmax(9.5rem,44%)] grid-flow-col grid-rows-2 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:thin] snap-x snap-mandatory sm:auto-cols-auto sm:grid-flow-row sm:grid-rows-none sm:overflow-visible sm:pb-0"
                : "grid-cols-2",
            )}
          >
            {factions.map((tile) => (
              <li key={tile.id} className="snap-start">
                <FactionCard tile={tile} href={themeHref(links, tile.id)} fit={fitOf(tile.id)} />
              </li>
            ))}
          </ul>
          {factions.length >= 2 ? (
            <Link
              href={compareHref(links, FACTIONS_GROUP)}
              className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border bg-card px-4 text-sm font-semibold shadow-paper transition hover:bg-muted"
            >
              <ArrowLeftRight className="size-4" aria-hidden />
              Comparer deux {sections ? "camps" : "factions"}
            </Link>
          ) : null}
        </section>
      ) : null}

      {keys.length > 0 ? (
        <section aria-labelledby="h-cles" className="flex flex-col gap-3">
          <h2 id="h-cles" className="font-heading text-lg font-bold text-muted-foreground">
            Les règles clés
          </h2>
          <ul className="flex flex-wrap gap-2">
            {keys.map((f) => (
              <li key={f.id}>
                <Link
                  href={ficheHref(links, f.id)}
                  className="inline-flex min-h-10 items-center rounded-full border bg-card px-4 text-sm font-medium shadow-paper transition hover:bg-muted guest-touch:min-h-11"
                >
                  {f.titre}
                </Link>
              </li>
            ))}
            {guide.lexique.length > 0 ? (
              <li>
                <Link
                  href={`${links.base}/lexique`}
                  className="inline-flex min-h-10 items-center rounded-full border bg-card px-4 text-sm font-medium shadow-paper transition hover:bg-muted guest-touch:min-h-11"
                >
                  Lexique ({guide.lexique.length})
                </Link>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function TileGrid({
  tiles,
  links,
  fitOf,
}: {
  tiles: GuideTile[];
  links: GuideLinks;
  fitOf: (catId: string) => CategoryFit | null;
}) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {tiles.map((tile) => (
        <li key={tile.id}>
          <ThemeTile tile={tile} href={themeHref(links, tile.id)} fit={fitOf(tile.id)} />
        </li>
      ))}
    </ul>
  );
}

/** La pastille de couleur d'un grand thème (bordée : le crème se voit). */
function Swatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="size-3.5 shrink-0 rounded-[4px] border border-foreground/20"
      style={{ backgroundColor: color }}
    />
  );
}

/** « Que veulent dire les couleurs ? » : les grands thèmes présents. */
function ColorLegend({ sections }: { sections: ThemeSection[] }) {
  return (
    <details className="group text-sm">
      <summary className="inline-flex min-h-9 guest-touch:min-h-11 cursor-pointer list-none items-center gap-1 rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-3.5 transition group-open:rotate-90" aria-hidden />
        Que veulent dire les couleurs ?
      </summary>
      <ul className="mt-1 flex flex-col gap-1.5 rounded-xl bg-card p-3 shadow-paper">
        {sections.map((s) =>
          s.groupe ? (
            <li key={s.groupe} className="flex items-center gap-2">
              <Swatch color={GROUP_INFO[s.groupe].bg} />
              {s.label}
            </li>
          ) : null,
        )}
        <li className="text-xs text-muted-foreground">
          Les camps ont chacun leur couleur, sur le liseré de leur carte.
        </li>
      </ul>
    </details>
  );
}

/** « Module Haute Mer non sorti » : la raison, en début de phrase. */
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Aucune fiche du thème ne concerne la partie réglée. */
const isOffTile = (fit: CategoryFit | null) => fit !== null && fit.fit === 0;

function ThemeTile({ tile, href, fit }: { tile: GuideTile; href: string; fit: CategoryFit | null }) {
  const count = tile.profils != null ? plural(tile.profils, "profil") : plural(tile.fiches, "fiche");
  // Hors partie : grisée par son fond (mpg-hors-partie), toujours cliquable,
  // et ce qu'il lui faudrait écrit dedans.
  if (fit && isOffTile(fit)) {
    return (
      <Link
        href={href}
        className="mpg-hors-partie flex h-full min-h-28 flex-col justify-between gap-3 rounded-2xl p-3 transition hover:-translate-y-0.5"
      >
        <span className="flex items-start justify-between gap-2">
          <GuideIcon name={tile.icon} className="size-6 shrink-0 text-muted-foreground" />
          <OffContextPill />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="font-heading text-lg leading-none font-extrabold">{tile.titre}</span>
          <span className="line-clamp-2 text-xs font-semibold">
            {fit.reason ? sentence(fit.reason) : "Aucune fiche pour ta partie"}
          </span>
        </span>
      </Link>
    );
  }
  const partial = fit !== null && fit.fit < fit.total;
  return (
    <Link
      href={href}
      style={{ backgroundColor: tile.color.bg, color: tile.color.fg }}
      className="flex h-full min-h-28 flex-col justify-between gap-4 rounded-2xl p-3.5 shadow-paper transition hover:-translate-y-0.5 hover:shadow-box"
    >
      <GuideIcon name={tile.icon} className="size-6" />
      <span className="flex flex-col gap-1">
        <span className="font-heading text-lg leading-none font-extrabold">{tile.titre}</span>
        {partial ? (
          // Une partie seulement du thème concerne la partie : on le dit,
          // en couleurs inversées (même contraste que la tuile).
          <span
            className="w-fit rounded-full px-2 py-0.5 text-xs font-semibold"
            style={{ backgroundColor: tile.color.fg, color: tile.color.bg }}
          >
            {fit.fit} {fit.fit > 1 ? "fiches" : "fiche"} sur {fit.total} pour toi
          </span>
        ) : (
          <span className="line-clamp-2 text-xs font-medium">
            {count}
            {tile.module ? ` · ${tile.module}` : null}
          </span>
        )}
      </span>
    </Link>
  );
}

function FactionCard({ tile, href, fit }: { tile: GuideTile; href: string; fit: CategoryFit | null }) {
  const off = isOffTile(fit);
  return (
    <Link
      href={href}
      className={cn(
        "flex h-full min-h-16 items-stretch gap-3 rounded-xl p-2.5 transition",
        off ? "mpg-hors-partie" : "bg-card shadow-paper hover:bg-muted",
      )}
    >
      <span
        aria-hidden
        className="w-2 shrink-0 rounded-full"
        style={{ backgroundColor: off ? "var(--field)" : tile.color.bg }}
      />
      <span className="flex min-w-0 flex-col justify-center gap-1">
        <span className="text-sm leading-tight font-semibold">{tile.titre}</span>
        {off ? (
          <OffContextPill reason={fit?.reason} className="whitespace-normal" />
        ) : tile.module ? (
          <span className="line-clamp-1 text-xs font-medium text-teal">{tile.module}</span>
        ) : null}
      </span>
    </Link>
  );
}

/** Les fiches d'un thème (ou d'une faction). */
export function GuideTheme({
  guide,
  links,
  catId,
  context = NO_CONTEXT,
}: {
  guide: RulesGuide;
  links: GuideLinks;
  catId: string;
  /** La partie décrite dans la barre de contexte. */
  context?: GuideContext;
}) {
  const { themes, factions } = guideTiles(guide);
  const tile = [...themes, ...factions].find((t) => t.id === catId);
  const category = guide.categories.find((c) => c.id === catId);
  const fiches = guide.fiches.filter((f) => f.cat === catId);
  if (!tile || !category) return null;
  // Partie réglée : combien de ces fiches la concernent.
  const fit = categoryFit(guide, catId, context);

  // Catégorie de profils : la synthèse épinglée, les règles communes (sans
  // origine) dessous, les profils en grille (lib/rules-guide/profils.ts).
  // Sinon, la liste.
  const profiles = category.profils === true;
  const split = profiles ? splitProfiles(fiches) : null;
  // Les points à vérifier communs à beaucoup de fiches : une fois, ici.
  const shared = categoryPoints(guide, catId);
  const toItem = (f: (typeof fiches)[number]): FicheItem => ({
    id: f.id,
    titre: f.titre,
    accroche: f.accroche ?? null,
    origine: f.origine ?? null,
    href: ficheHref(links, f.id),
    offContext: ficheRequirement(guide, f, context),
  });
  const pinned = split?.pinned ? toItem(split.pinned) : null;
  const others = (split?.others ?? []).map(toItem);
  const items = (split ? split.profiles : fiches).map(toItem);
  // « Comparer » : deux profils de cette famille, ou cette faction et une autre.
  const compareLink = profiles
    ? items.length >= 2
      ? { href: compareHref(links, catId), label: "Comparer deux profils" }
      : null
    : category.faction && guide.categories.filter((c) => c.faction).length >= 2
      ? { href: compareHref(links, FACTIONS_GROUP, fiches[0]?.id), label: "Comparer avec une autre faction" }
      : null;

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`${links.base}#consulter`}
        className="inline-flex min-h-9 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground guest-touch:min-h-11"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Toutes les règles
      </Link>
      <header
        style={{ backgroundColor: tile.color.bg, color: tile.color.fg }}
        className="flex items-center gap-3 rounded-2xl p-4 shadow-box"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
          <GuideIcon name={tile.icon} className="size-6" />
        </span>
        <div className="min-w-0">
          <h2 className="font-heading text-2xl leading-none font-extrabold">{tile.titre}</h2>
          <p className="mt-1 text-sm">
            {profiles
              ? [tile.description, plural(items.length, "profil")].filter(Boolean).join(" · ")
              : (tile.description ?? plural(fiches.length, "fiche"))}
            {tile.module ? ` · ${tile.module}` : null}
          </p>
          {fit && fit.fit < fit.total ? (
            <p className="mt-1 text-sm font-semibold">
              {fit.fit === 0
                ? "Aucune fiche pour ta partie"
                : `${fit.fit} ${fit.fit > 1 ? "fiches" : "fiche"} sur ${fit.total} pour ta partie`}
            </p>
          ) : null}
        </div>
      </header>
      {shared.map((p) => (
        <GuidePointNote key={p.id} point={p} shared />
      ))}
      {compareLink ? (
        <Link
          href={compareLink.href}
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border bg-card px-4 text-sm font-semibold shadow-paper transition hover:bg-muted"
        >
          <ArrowLeftRight className="size-4" aria-hidden />
          {compareLink.label}
        </Link>
      ) : null}
      <GuideFicheList
        items={items}
        layout={profiles ? "grid" : "list"}
        pinned={pinned}
        others={others}
        unit={profiles ? "profil" : "fiche"}
        filter={profiles || items.length >= FILTER_FROM}
      />
    </div>
  );
}

/**
 * « Apprendre » : le chemin de Griotte (chapitres, progression, à revoir),
 * puis « Le jeu en bref » — principe, but, déroulement — replié.
 */
export function GuideLearn({
  guide,
  links,
  gameName,
}: {
  guide: RulesGuide;
  links: GuideLinks;
  gameName: string;
}) {
  const { jeu } = guide;
  const chapters: CheminChapter[] = learningPath(guide).map((c) => ({
    id: c.id,
    number: c.number,
    titre: c.titre,
    module: c.module,
    main: c.main,
    fiches: c.fiches.length,
    cards: c.cards.length,
    questions: c.questions.length,
    href: chapterHref(links, c.id),
  }));
  const fiches = Object.fromEntries(
    guide.fiches.map((f) => [f.id, { titre: f.titre, href: ficheHref(links, f.id) }]),
  );

  return (
    <div className="flex flex-col gap-6">
      {chapters.length > 0 ? (
        <GuideChemin gameName={gameName} base={links.base} chapters={chapters} fiches={fiches} />
      ) : null}

      <details open={chapters.length === 0} className="group rounded-2xl bg-card shadow-paper">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 font-heading text-lg font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          Le jeu en bref
          <ChevronRight className="size-4 text-muted-foreground transition group-open:rotate-90" aria-hidden />
        </summary>
        <div className="flex flex-col gap-3 border-t px-4 py-4 text-[15px] leading-relaxed">
          {jeu.principe.map((p, i) => (
            <p key={i}>
              <GuideText text={p} links={links} />
            </p>
          ))}
          {jeu.objectif ? (
            <p>
              <strong>But : </strong>
              <GuideText text={jeu.objectif} links={links} />
            </p>
          ) : null}
          {jeu.commentGagner ? (
            <p>
              <strong>Comment gagner : </strong>
              <GuideText text={jeu.commentGagner} links={links} />
            </p>
          ) : null}
          {jeu.joueurs || jeu.duree ? (
            <p className="text-sm text-muted-foreground">
              {jeu.joueurs ? `${jeu.joueurs} joueurs` : null}
              {jeu.joueurs && jeu.duree ? " · " : null}
              {jeu.duree}
            </p>
          ) : null}
          {guide.boucle.length > 0 ? (
            <ol className="flex flex-col gap-2">
              {guide.boucle.map((b, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span
                    aria-hidden
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-mustard-100 text-xs font-semibold text-mustard-900 dark:bg-mustard-900/50 dark:text-mustard-100"
                  >
                    {i + 1}
                  </span>
                  <span>
                    <GuideText text={b.texte} links={links} />
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      </details>
    </div>
  );
}
