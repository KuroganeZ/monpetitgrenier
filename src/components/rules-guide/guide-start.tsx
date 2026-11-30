// « Bien démarrer » (format v2 : jeu.bienDemarrer) : des conseils pour une
// première partie, À PART des règles.
//
// Tout est badgé « Aide au démarrage — hors règles officielles », avec un
// habillage distinct (liseré pointillé, teinte sapin) : un conseil de
// stratégie ne doit jamais passer pour une règle.

import { Compass, Eye, Footprints, Sparkles, TriangleAlert } from "lucide-react";
import type { GuideBienDemarrer } from "@/lib/validation/rules-guide";
import { GuideText } from "./guide-content";
import type { GuideLinks } from "./guide-links";

export const START_BADGE = "Aide au démarrage — hors règles officielles";

export function StartBadge() {
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-dashed border-sapin-500 bg-sapin-50 px-2.5 py-1 text-xs font-bold text-sapin-900 dark:border-sapin-600 dark:bg-sapin-950 dark:text-sapin-100">
      <Compass className="size-3.5" aria-hidden />
      {START_BADGE}
    </span>
  );
}

export function GuideStart({ start, links }: { start: GuideBienDemarrer; links: GuideLinks }) {
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <StartBadge />
        <h2 className="font-heading text-2xl font-extrabold">Bien démarrer</h2>
        <p className="text-sm text-muted-foreground">
          Des conseils pour une première partie, pas des règles : en cas de doute, la fiche de règle
          et le livret font foi.
        </p>
      </header>

      {start.sourcesPV?.length ? (
        <StartCard icon={<Sparkles className="size-4" aria-hidden />} title="D'où viennent les points">
          <TextList items={start.sourcesPV} links={links} />
        </StartCard>
      ) : null}

      {start.premiersTours?.length ? (
        <StartCard icon={<Footprints className="size-4" aria-hidden />} title="Tes premiers tours">
          <ol className="flex flex-col gap-1.5">
            {start.premiersTours.map((t, i) => (
              <li key={i} className="flex gap-2">
                <span
                  aria-hidden
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sapin-100 text-xs font-bold text-sapin-900 dark:bg-sapin-900 dark:text-sapin-100"
                >
                  {i + 1}
                </span>
                <span>
                  <GuideText text={t} links={links} />
                </span>
              </li>
            ))}
          </ol>
        </StartCard>
      ) : null}

      {start.piegeDebutant ? (
        <StartCard icon={<TriangleAlert className="size-4" aria-hidden />} title="Le piège du débutant">
          <p>
            <GuideText text={start.piegeDebutant} links={links} />
          </p>
        </StartCard>
      ) : null}

      {start.lireAdversaires?.length ? (
        <StartCard icon={<Eye className="size-4" aria-hidden />} title="Lire ses adversaires">
          <TextList items={start.lireAdversaires} links={links} />
        </StartCard>
      ) : null}
    </div>
  );
}

function StartCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2 rounded-2xl border-2 border-dashed border-sapin-300 bg-card p-4 text-[15px] leading-relaxed dark:border-sapin-800">
      <h3 className="flex items-center gap-2 font-heading text-lg font-bold text-sapin-800 dark:text-sapin-200">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function TextList({ items, links }: { items: string[]; links: GuideLinks }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((t, i) => (
        <li key={i}>
          <GuideText text={t} links={links} />
        </li>
      ))}
    </ul>
  );
}
