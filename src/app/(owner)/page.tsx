// Tableau de bord — route /, accueil du propriétaire.
// La protection auth est faite par le layout (owner) parent.

import Link from "next/link";
import { ArrowRight, Bookmark, Library, PartyPopper } from "lucide-react";
import { auth } from "@/auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { db } from "@/lib/db";

export default async function DashboardPage() {
  const session = await auth();
  const name = session?.user?.name ?? "";

  // Stats minimales en parallèle pour ne pas bloquer l'affichage.
  // Le compteur "bibliothèque" exclut la wishlist (qui a sa propre carte).
  const now = new Date();
  const [collectionCount, wishlistCount, upcomingCount, pastCount] =
    await Promise.all([
      db.game.count({ where: { wishlist: false } }),
      db.game.count({ where: { wishlist: true } }),
      db.night.count({ where: { date: { gte: now } } }),
      db.night.count({ where: { date: { lt: now } } }),
    ]);

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Bonjour {name} !
        </h1>
        <p className="mt-1 text-muted-foreground">
          Que veux-tu faire aujourd&apos;hui ?
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href="/library"
          className="group rounded-xl [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card className="h-full min-h-[220px] py-6 transition group-hover:ring-2 group-hover:ring-amber-400 group-active:ring-2 group-active:ring-amber-400">
            <CardHeader className="px-6">
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                <Library className="size-6" />
              </div>
              <CardTitle className="text-xl">Ma bibliothèque</CardTitle>
              <CardDescription>
                {collectionCount === 0
                  ? "Aucun jeu pour l'instant — ajoute-en un."
                  : `${collectionCount} jeu${collectionCount > 1 ? "x" : ""} dans ta collection.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6">
              <span className="inline-flex items-center gap-1 text-sm font-medium text-amber-700 transition group-hover:gap-2 dark:text-amber-300">
                Explorer
                <ArrowRight className="size-4" />
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/wishlist"
          className="group rounded-xl [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card className="h-full min-h-[220px] py-6 transition group-hover:ring-2 group-hover:ring-violet-400 group-active:ring-2 group-active:ring-violet-400">
            <CardHeader className="px-6">
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                <Bookmark className="size-6" />
              </div>
              <CardTitle className="text-xl">Ma wishlist</CardTitle>
              <CardDescription>
                {wishlistCount === 0
                  ? "Pas encore de jeu à suivre."
                  : `${wishlistCount} jeu${wishlistCount > 1 ? "x" : ""} à suivre.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6">
              <span className="inline-flex items-center gap-1 text-sm font-medium text-violet-700 transition group-hover:gap-2 dark:text-violet-300">
                Découvrir
                <ArrowRight className="size-4" />
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/nights"
          className="group rounded-xl [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card className="h-full min-h-[220px] py-6 transition group-hover:ring-2 group-hover:ring-emerald-500 group-active:ring-2 group-active:ring-emerald-500">
            <CardHeader className="px-6">
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <PartyPopper className="size-6" />
              </div>
              <CardTitle className="text-xl">Mes soirées</CardTitle>
              <CardDescription>
                {upcomingCount === 0 && pastCount === 0
                  ? "Pas encore de soirée organisée."
                  : `${upcomingCount} à venir · ${pastCount} passée${pastCount > 1 ? "s" : ""}.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6">
              <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 transition group-hover:gap-2 dark:text-emerald-300">
                Organiser
                <ArrowRight className="size-4" />
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
