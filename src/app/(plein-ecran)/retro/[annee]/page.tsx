// La rétrospective d'une année : une série de cartes plein écran qui
// passent une à une, comme des stories (RetroStory), chacune partageable en image
// (app/(plein-ecran)/retro/[annee]/carte/[carte]).
//
// Hors du groupe (owner) pour échapper à son en-tête et à sa barre du bas :
// la session se vérifie donc ici. Ce qu'on raconte est décidé par
// lib/retro.ts (cartes sans donnée retirées) ; la page ne fait que poser
// les cartes.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarX2, ChevronLeft, ChevronRight, X } from "lucide-react";
import { auth } from "@/auth";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { RetroCardView } from "@/components/retro/retro-card";
import { RetroStory } from "@/components/retro/retro-story";
import { buildRetroCards, parseRetroYear } from "@/lib/retro";
import { getYearRetro } from "@/server/retro";

type Props = { params: Promise<{ annee: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { annee } = await params;
  return { title: `Rétro ${annee} — Mon Petit Grenier` };
}

const ICON_LINK = buttonVariants({ variant: "ghost", size: "icon", className: "size-11" });

export default async function RetroPage({ params }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { annee } = await params;
  // Server Component : rendu par requête, lire l'heure ici est correct.
  const now = new Date();
  const year = parseRetroYear(annee, now);
  if (year === null) notFound();

  const cards = buildRetroCards(await getYearRetro(year, now));
  const hasPrevious = parseRetroYear(String(year - 1), now) !== null;
  const hasNext = year < now.getFullYear();

  return (
    // Plein écran, sans défilement : les cartes passent une à une.
    <div className="h-dvh overflow-hidden bg-ground">
      <header className="fixed inset-x-0 top-0 z-20 bg-ground/85 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-1 px-2">
          <Link href="/history" className={ICON_LINK} aria-label="Fermer la rétrospective">
            <X />
          </Link>
          <h1 className="flex-1 text-center font-heading text-xl font-extrabold tracking-wide uppercase [font-stretch:62.5%]">
            Rétro {year}
          </h1>
          {hasPrevious ? (
            <Link
              href={`/retro/${year - 1}`}
              className={ICON_LINK}
              aria-label={`Rétro ${year - 1}`}
              title={`Rétro ${year - 1}`}
            >
              <ChevronLeft />
            </Link>
          ) : (
            <span className="size-11" aria-hidden />
          )}
          {hasNext ? (
            <Link
              href={`/retro/${year + 1}`}
              className={ICON_LINK}
              aria-label={`Rétro ${year + 1}`}
              title={`Rétro ${year + 1}`}
            >
              <ChevronRight />
            </Link>
          ) : (
            <span className="size-11" aria-hidden />
          )}
        </div>
      </header>

      {/* Le contenu principal : les lecteurs d'écran y sautent
          directement, par-dessus l'en-tête. */}
      <main>
        {cards.length === 0 ? (
          <section className="flex h-dvh items-center justify-center px-4 pt-14">
            <div className="w-full max-w-md">
              <EmptyState
                icon={CalendarX2}
                title={`Rien à raconter sur ${year}`}
                description="Aucune partie au journal ni aucune soirée cette année-là. Note tes parties : elles rempliront la prochaine rétro."
                action={
                  <Link href="/" className={buttonVariants({ variant: "outline" })}>
                    Retour à la ludothèque
                  </Link>
                }
              />
            </div>
          </section>
        ) : (
          // Une carte à la fois, comme une histoire (RetroStory).
          <RetroStory
            year={year}
            cards={cards.map((card, i) => ({
              id: card.id,
              summary: card.summary,
              node: <RetroCardView card={card} year={year} index={i} total={cards.length} />,
            }))}
          />
        )}
      </main>
    </div>
  );
}
