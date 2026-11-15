// Page de repli du mode hors ligne.
//
// Le service worker (public/sw.js) la garde dès son installation et la
// sert, sans réseau, à la place de toute page jamais ouverte sur
// l'appareil. L'adresse affichée reste celle demandée : « Réessayer »
// recharge donc la bonne page quand le réseau revient.
//
// Rien de privé ici : elle reste en cache même après une déconnexion.

import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = {
  title: "Hors ligne · Mon Petit Grenier",
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ground px-6 text-center">
      <WifiOff className="size-12 text-mustard-600" aria-hidden />
      <div className="max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">
          Pas de réseau
        </h1>
        <p className="mt-2 text-muted-foreground">
          Cette page n&apos;a pas encore été ouverte sur cet appareil. Sans
          réseau, restent consultables la ludothèque, les fiches de jeu
          déjà ouvertes (avec leur aide) et les livrets déjà lus.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/" className={buttonVariants({ variant: "default" })}>
          Ma ludothèque
        </Link>
        <RetryButton />
      </div>
    </main>
  );
}
