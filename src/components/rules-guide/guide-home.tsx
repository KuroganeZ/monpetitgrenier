// Sommaire d'un guide des règles. Deux entrées sur le même contenu :
//   - « Découvrir le jeu » : principe, but, boucle, puis le parcours
//     pédagogique (fiches dans l'ordre, avec Précédent / Suivant) ;
//   - « Consulter une règle » : toutes les fiches par thème.

import Link from "next/link";
import { ChevronRight, Compass, Library } from "lucide-react";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { themesByModule } from "@/lib/rules-guide/navigation";
import { GuideText } from "./guide-content";
import { ficheHref, type GuideLinks } from "./guide-links";

export function GuideHome({ guide, links }: { guide: RulesGuide; links: GuideLinks }) {
  const { jeu } = guide;
  const themes = themesByModule(guide);
  const moduleTitle = (id: string | undefined) =>
    guide.modules.find((m) => m.id === (id ?? "base"))?.titre ?? null;

  // Étapes du parcours regroupées par module (ordre du fichier).
  const parcoursByModule = new Map<string, RulesGuide["parcoursDecouverte"]>();
  for (const step of guide.parcoursDecouverte) {
    const key = step.module ?? "base";
    parcoursByModule.set(key, [...(parcoursByModule.get(key) ?? []), step]);
  }

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="Deux façons de lire le guide" className="grid grid-cols-2 gap-2">
        <a
          href="#decouvrir"
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-card p-3 text-sm font-medium shadow-xs transition hover:bg-muted"
        >
          <Compass className="size-4 text-mustard-600" aria-hidden />
          Découvrir le jeu
        </a>
        <a
          href="#consulter"
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-card p-3 text-sm font-medium shadow-xs transition hover:bg-muted"
        >
          <Library className="size-4 text-mustard-600" aria-hidden />
          Consulter une règle
        </a>
      </nav>

      <section id="decouvrir" aria-labelledby="h-decouvrir" className="flex scroll-mt-4 flex-col gap-4">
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
              {mod?.avert ? (
                <p className="text-sm text-muted-foreground">{mod.avert}</p>
              ) : null}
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

      <section id="consulter" aria-labelledby="h-consulter" className="flex scroll-mt-4 flex-col gap-4">
        <h2 id="h-consulter" className="font-heading text-xl font-semibold">
          Consulter une règle
        </h2>
        {themes.map((group, gi) => (
          <div key={group.module?.id ?? gi} className="flex flex-col gap-3">
            {themes.length > 1 && group.module ? (
              <h3 className="font-heading text-lg font-semibold">{moduleTitle(group.module.id)}</h3>
            ) : null}
            {group.categories.map(({ category, fiches }) => (
              <div key={category.id} className="flex flex-col gap-1">
                <h4 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  {category.titre}
                </h4>
                <ul className="flex flex-col divide-y rounded-lg bg-card shadow-xs">
                  {fiches.map((f) => (
                    <li key={f.id}>
                      <Link
                        href={ficheHref(links, f.id)}
                        className="flex min-h-11 items-center justify-between gap-2 px-3 py-2 hover:bg-muted"
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{f.titre}</span>
                          {f.accroche ? (
                            <span className="block text-xs text-muted-foreground">{f.accroche}</span>
                          ) : null}
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}
