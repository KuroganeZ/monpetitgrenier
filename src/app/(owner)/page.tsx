// Accueil owner — le tableau de bord répond à « il se passe quoi, je fais
// quoi ? » au lieu de dupliquer la navigation :
//   1. Prochaine soirée (jauge RSVP, jeu en tête des votes) — ou CTA en créer
//   2. Raccourci « Ce soir ? » (moteur de décision)
//   3. À (re)sortir : jeux jamais joués / pas sortis depuis longtemps
//   4. Dernière soirée passée (souvenir) + accès rapides discrets

import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Dices,
  Heart,
  MapPin,
  PartyPopper,
  Sparkles,
  Users,
} from "lucide-react";
import { auth } from "@/auth";
import { buttonVariants } from "@/components/ui/button";
import { formatNightDate } from "@/lib/format-date";
import { getHomeData } from "@/server/home";
import { cn } from "@/lib/utils";

export default async function DashboardPage() {
  const [session, data] = await Promise.all([auth(), getHomeData()]);
  const name = session?.user?.name ?? "";
  const { nextNight, lastNight, gamesToRevive, counts } = data;

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Bonjour {name} !
        </h1>
      </div>

      {/* 1. Prochaine soirée — le bloc le plus important de l'accueil. */}
      {nextNight ? (
        <section className="animate-fade-up space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Prochaine soirée
          </h2>
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="space-y-3 p-5">
              <div>
                <p className="text-xl font-semibold tracking-tight">
                  {nextNight.title}
                </p>
                <div className="mt-1 space-y-1 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <Calendar className="size-4 shrink-0" />
                    <span className="capitalize">
                      {formatNightDate(nextNight.date)}
                    </span>
                  </p>
                  {nextNight.location ? (
                    <p className="flex items-center gap-2">
                      <MapPin className="size-4 shrink-0" />
                      {nextNight.location}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-4 text-emerald-600" />
                  <strong>{nextNight.yesCount}</strong> oui
                  {nextNight.maybeCount > 0 ? (
                    <span className="text-muted-foreground">
                      · {nextNight.maybeCount} peut-être
                    </span>
                  ) : null}
                  <span className="text-muted-foreground">
                    / {nextNight.participantCount} inscrit
                    {nextNight.participantCount > 1 ? "s" : ""}
                  </span>
                </span>
                {nextNight.topGame ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className="size-4 fill-rose-500 text-rose-500" />
                    En tête : <strong>{nextNight.topGame.name}</strong>
                    <span className="text-muted-foreground">
                      ({nextNight.topGame.voteCount})
                    </span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    {nextNight.gameCount} jeu
                    {nextNight.gameCount > 1 ? "x" : ""} proposé
                    {nextNight.gameCount > 1 ? "s" : ""} · pas encore de vote
                  </span>
                )}
              </div>
            </div>
            <div className="border-t bg-muted/30 p-3">
              <Link
                href={`/nights/${nextNight.id}`}
                className={buttonVariants({ size: "sm" })}
              >
                Préparer la soirée
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="animate-fade-up">
          <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed bg-card p-5">
            <p className="font-medium">Aucune soirée à venir.</p>
            <p className="-mt-2 text-sm text-muted-foreground">
              C&apos;est le moment d&apos;en lancer une et d&apos;envoyer le
              lien.
            </p>
            <Link href="/nights/new" className={buttonVariants({ size: "sm" })}>
              <PartyPopper className="size-4" />
              Organiser une soirée
            </Link>
          </div>
        </section>
      )}

      {/* 2. Raccourci « Ce soir ? » */}
      <Link
        href="/tonight"
        className={cn(
          "animate-fade-up [animation-delay:60ms] group flex items-center gap-4 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-amber-100/60 p-5 transition",
          "hover:-translate-y-0.5 hover:shadow-md active:translate-y-0",
          "dark:border-amber-900 dark:from-amber-950 dark:to-amber-950/40",
        )}
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
          <Sparkles className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">On joue à quoi ce soir ?</span>
          <span className="block text-sm text-muted-foreground">
            Joueurs, temps, humeur — je te propose le bon jeu.
          </span>
        </span>
        <ArrowRight className="size-5 shrink-0 text-amber-700 transition group-hover:translate-x-1 dark:text-amber-400" />
      </Link>

      {/* 3. À (re)sortir */}
      {gamesToRevive.length > 0 ? (
        <section className="animate-fade-up space-y-3 [animation-delay:120ms]">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            À (re)sortir
          </h2>
          <div className="grid grid-cols-3 gap-3">
            {gamesToRevive.map((g) => (
              <Link
                key={g.id}
                href={`/library/${g.id}`}
                className="group overflow-hidden rounded-xl border bg-card transition hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
              >
                <div className="h-20 bg-muted sm:h-28">
                  {g.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={g.imageUrl}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 dark:from-amber-950 dark:to-amber-900 dark:text-amber-300">
                      <Dices className="size-8 opacity-60" />
                    </div>
                  )}
                </div>
                <div className="space-y-1 p-2.5 sm:p-3">
                  <p className="line-clamp-2 text-sm font-medium leading-tight">
                    {g.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {g.neverPlayed ? "Jamais sorti" : "Pas sorti récemment"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* 4. Dernière soirée + accès rapides */}
      <section className="animate-fade-up space-y-3 [animation-delay:180ms]">
        {lastNight ? (
          <Link
            href={`/nights/${lastNight.id}`}
            className="flex items-center gap-3 rounded-xl border bg-card p-4 transition active:bg-muted/50"
          >
            <Calendar className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                Dernière soirée : {lastNight.title}
              </span>
              <span className="block text-xs capitalize text-muted-foreground">
                {formatNightDate(lastNight.date)}
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        ) : null}
        <p className="text-sm text-muted-foreground">
          <Link href="/library" className="font-medium text-foreground underline-offset-2 hover:underline">
            {counts.collection} jeu{counts.collection > 1 ? "x" : ""}
          </Link>{" "}
          en collection ·{" "}
          <Link
            href="/library?status=wishlist"
            className="underline-offset-2 hover:underline"
          >
            {counts.wishlist} en wishlist
          </Link>{" "}
          ·{" "}
          <Link href="/nights" className="underline-offset-2 hover:underline">
            {counts.past} soirée{counts.past > 1 ? "s" : ""} passée
            {counts.past > 1 ? "s" : ""}
          </Link>
        </p>
      </section>
    </div>
  );
}
