// Les pages d'entrée d'un guide des règles :
//   - GuideHome, le sommaire « boîte de jeu » : on trouve une règle à
//     l'œil — une tuile colorée par thème, une carte par faction, les
//     règles clés — et un accès « Apprendre le jeu » ;
//   - GuideTheme, les fiches d'un thème ;
//   - GuideDiscover, « Découvrir le jeu » : principe, but, boucle, puis le
//     parcours pédagogique (fiches dans l'ordre, avec Précédent / Suivant).
// Les couleurs et icônes viennent de lib/rules-guide/themes.ts.

import Link from "next/link";
import { ArrowLeft, ChevronRight, Compass } from "lucide-react";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { guideTiles, keyFiches, type GuideTile } from "@/lib/rules-guide/themes";
import { GuideText } from "./guide-content";
import { GuideIcon } from "./guide-icon";
import { ficheHref, themeHref, type GuideLinks } from "./guide-links";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export function GuideHome({ guide, links }: { guide: RulesGuide; links: GuideLinks }) {
  const { themes, factions } = guideTiles(guide);
  const keys = keyFiches(guide);
  const extensions = new Set(factions.map((f) => f.module).filter(Boolean)).size;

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

      <section id="consulter" aria-labelledby="h-themes" className="flex scroll-mt-4 flex-col gap-3">
        <h2 id="h-themes" className="font-heading text-lg font-bold text-muted-foreground">
          Les thèmes
        </h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {themes.map((tile) => (
            <li key={tile.id}>
              <ThemeTile tile={tile} href={themeHref(links, tile.id)} />
            </li>
          ))}
        </ul>
      </section>

      {factions.length > 0 ? (
        <section aria-labelledby="h-factions" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="h-factions" className="font-heading text-lg font-bold text-muted-foreground">
              Les factions
            </h2>
            <span className="text-xs text-muted-foreground">
              {plural(factions.length, "faction")}
              {extensions > 0 ? ` · ${plural(extensions, "extension")}` : null}
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {factions.map((tile) => (
              <li key={tile.id}>
                <FactionCard tile={tile} href={themeHref(links, tile.id)} />
              </li>
            ))}
          </ul>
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
                  className="inline-flex min-h-10 items-center rounded-full border bg-card px-4 text-sm font-medium shadow-paper transition hover:bg-muted"
                >
                  {f.titre}
                </Link>
              </li>
            ))}
            {guide.lexique.length > 0 ? (
              <li>
                <Link
                  href={`${links.base}/lexique`}
                  className="inline-flex min-h-10 items-center rounded-full border bg-card px-4 text-sm font-medium shadow-paper transition hover:bg-muted"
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

function ThemeTile({ tile, href }: { tile: GuideTile; href: string }) {
  return (
    <Link
      href={href}
      style={{ backgroundColor: tile.color.bg, color: tile.color.fg }}
      className="flex h-full min-h-28 flex-col justify-between gap-4 rounded-2xl p-3.5 shadow-paper transition hover:-translate-y-0.5 hover:shadow-box"
    >
      <GuideIcon name={tile.icon} className="size-6" />
      <span className="flex flex-col gap-0.5">
        <span className="font-heading text-lg leading-none font-extrabold">{tile.titre}</span>
        <span className="line-clamp-2 text-xs opacity-80">
          {plural(tile.fiches, "fiche")}
          {tile.module ? ` · ${tile.module}` : null}
        </span>
      </span>
    </Link>
  );
}

function FactionCard({ tile, href }: { tile: GuideTile; href: string }) {
  return (
    <Link
      href={href}
      className="flex h-full min-h-16 items-stretch gap-3 rounded-xl bg-card p-2.5 shadow-paper transition hover:bg-muted"
    >
      <span aria-hidden className="w-2 shrink-0 rounded-full" style={{ backgroundColor: tile.color.bg }} />
      <span className="flex min-w-0 flex-col justify-center">
        <span className="text-sm leading-tight font-semibold">{tile.titre}</span>
        {tile.module ? (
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
}: {
  guide: RulesGuide;
  links: GuideLinks;
  catId: string;
}) {
  const { themes, factions } = guideTiles(guide);
  const tile = [...themes, ...factions].find((t) => t.id === catId);
  const fiches = guide.fiches.filter((f) => f.cat === catId);
  if (!tile) return null;

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`${links.base}#consulter`}
        className="inline-flex min-h-9 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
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
          <p className="mt-1 text-sm opacity-85">
            {tile.description ?? plural(fiches.length, "fiche")}
            {tile.module ? ` · ${tile.module}` : null}
          </p>
        </div>
      </header>
      <ul className="flex flex-col divide-y rounded-xl bg-card shadow-paper">
        {fiches.map((f) => (
          <li key={f.id}>
            <Link
              href={ficheHref(links, f.id)}
              className="flex min-h-14 items-center justify-between gap-2 px-4 py-2.5 hover:bg-muted"
            >
              <span className="min-w-0">
                <span className="block font-medium">{f.titre}</span>
                {f.accroche ? (
                  <span className="block text-sm text-muted-foreground">{f.accroche}</span>
                ) : null}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** « Découvrir le jeu » : principe, but, boucle, puis le parcours. */
export function GuideDiscover({ guide, links }: { guide: RulesGuide; links: GuideLinks }) {
  const { jeu } = guide;

  // Étapes du parcours regroupées par module (ordre du fichier).
  const parcoursByModule = new Map<string, RulesGuide["parcoursDecouverte"]>();
  for (const step of guide.parcoursDecouverte) {
    const key = step.module ?? "base";
    parcoursByModule.set(key, [...(parcoursByModule.get(key) ?? []), step]);
  }

  return (
    <section aria-labelledby="h-decouvrir" className="flex flex-col gap-4">
      <h2 id="h-decouvrir" className="font-heading text-xl font-semibold">
        Découvrir le jeu
      </h2>

      <div className="flex flex-col gap-3 rounded-xl bg-card p-5 text-[15px] leading-relaxed shadow-xs">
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
      </div>

      {guide.boucle.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Le déroulement en bref
          </h3>
          <ol className="flex flex-col gap-2">
            {guide.boucle.map((b, i) => (
              <li key={i} className="flex gap-3 rounded-lg bg-card p-3 text-sm shadow-xs">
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
        </div>
      ) : null}

      {[...parcoursByModule].map(([moduleId, steps]) => {
        const mod = guide.modules.find((m) => m.id === moduleId);
        return (
          <div key={moduleId} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Parcours{mod && parcoursByModule.size > 1 ? ` — ${mod.titre}` : null}
            </h3>
            {mod?.avert ? <p className="text-sm text-muted-foreground">{mod.avert}</p> : null}
            <ol className="flex flex-col gap-2">
              {steps.map((step, i) => (
                <li key={i} className="rounded-lg bg-card p-3 shadow-xs">
                  <p className="text-sm font-semibold">{step.titre}</p>
                  <ul className="mt-1 flex flex-col">
                    {step.fiches.map((id) => (
                      <li key={id}>
                        <Link
                          href={ficheHref(links, id, { parcours: true })}
                          className="flex min-h-10 items-center justify-between gap-2 rounded-md px-1 text-sm text-mustard-800 hover:bg-muted dark:text-mustard-300"
                        >
                          {links.titles[id] ?? id}
                          <ChevronRight className="size-4 shrink-0" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
