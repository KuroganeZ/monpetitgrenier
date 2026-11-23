// La rétrospective d'une année : une série de cartes plein écran qu'on
// fait défiler du pouce, comme des stories, chacune partageable en image
// (app/(plein-ecran)/retro/[annee]/carte/[carte]).
//
// Hors du groupe (owner) pour échapper à son en-tête et à sa barre du bas :
// la session se vérifie donc ici. Ce qu'on raconte est décidé par
// lib/retro.ts (cartes sans donnée retirées) ; la page ne fait que poser
// les cartes.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarX2, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { auth } from "@/auth";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { RetroCardView } from "@/components/retro/retro-card";
import { RetroShareButton } from "@/components/retro/retro-share-button";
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
    // Le défilement vit dans ce bloc (et non la page) pour que chaque
    // carte s'aimante en haut de l'écran.
    <div className="h-dvh snap-y snap-mandatory overflow-y-auto overscroll-contain bg-ground">
      <header className="fixed inset-x-0 top-0 z-20 bg-ground/85 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-1 px-2">
          <Link href="/more" className={ICON_LINK} aria-label="Fermer la rétrospective">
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
        cards.map((card, i) => (
          <section
            key={card.id}
            id={card.id}
            className="flex h-dvh snap-start flex-col items-center justify-center gap-3 px-4 pt-[calc(3.75rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            {/* La carte garde son format 9:16 : sa largeur suit la
                hauteur disponible (écran moins en-tête et bouton). */}
            <div className="w-[min(100%,28rem,calc((100dvh-9.5rem)*0.5625))]">
              <RetroCardView card={card} year={year} index={i} total={cards.length} />
            </div>
            <div className="flex items-center gap-2">
              <RetroShareButton
                url={`/retro/${year}/carte/${card.id}`}
                fileName={`retro-${year}-${card.id}.png`}
                text={card.summary}
              />
              {i < cards.length - 1 ? (
                <a
                  href={`#${cards[i + 1]!.id}`}
                  className={ICON_LINK}
                  aria-label="Carte suivante"
                >
                  <ChevronDown />
                </a>
              ) : null}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
