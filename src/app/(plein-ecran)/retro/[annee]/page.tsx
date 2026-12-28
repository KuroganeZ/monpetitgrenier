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
    // Sans barre de navigation propriétaire. Le récit reste lisible sur
    // une petite hauteur d'écran : on peut faire défiler la page, et
    // aucune commande ne recouvre la carte ou son titre.
    <div className="min-h-dvh bg-ground pb-[env(safe-area-inset-bottom)]">
      <header className="border-b bg-card pt-[env(safe-area-inset-top)]">
        <div className="mx-auto grid max-w-5xl min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          <Link href="/history" className={ICON_LINK} aria-label="Fermer la rétrospective">
            <X aria-hidden />
          </Link>
          <div className="min-w-0">
            <h1 className="font-display wrap-anywhere text-4xl leading-none font-bold uppercase text-primary sm:text-5xl">Rétro {year}</h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Un récit à feuilleter à ton rythme.</p>
          </div>
          <nav aria-label="Année de la rétrospective" className="col-span-2 flex items-center justify-center gap-2 sm:col-span-1">
            {hasPrevious ? (
              <Link href={`/retro/${year - 1}`} className={ICON_LINK} aria-label={`Rétro ${year - 1}`} title={`Rétro ${year - 1}`}><ChevronLeft aria-hidden /></Link>
            ) : <span className="size-11" aria-hidden />}
            <span className="text-sm font-bold tabular-nums">{year}</span>
            {hasNext ? (
              <Link href={`/retro/${year + 1}`} className={ICON_LINK} aria-label={`Rétro ${year + 1}`} title={`Rétro ${year + 1}`}><ChevronRight aria-hidden /></Link>
            ) : <span className="size-11" aria-hidden />}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-3 py-4 sm:px-5">
        {cards.length === 0 ? (
          <section className="mx-auto max-w-md py-10">
            <EmptyState icon={CalendarX2} title={`Rien à raconter sur ${year}`}
              description="Aucune partie au journal ni aucune soirée cette année-là. Note tes parties : elles rempliront la prochaine rétro."
              action={<Link href="/" className={buttonVariants({ variant: "outline" })}>Retour à la ludothèque</Link>} />
          </section>
        ) : (
          <RetroStory
            key={year}
            year={year}
            cards={cards.map((card, i) => ({
              id: card.id, summary: card.summary,
              node: <RetroCardView card={card} year={year} index={i} total={cards.length} />,
            }))}
          />
        )}
      </main>
    </div>
  );
}
