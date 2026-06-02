// 404 global : affiché pour toute URL inconnue et tout notFound() qui n'a
// pas de not-found.tsx plus proche. Rendu dans le layout racine.

import Link from "next/link";
import { Dices } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/30 px-6 text-center">
      <Dices className="size-12 text-amber-600" />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Page introuvable
        </h1>
        <p className="mt-2 text-muted-foreground">
          Cette page n&apos;existe pas ou a été déplacée.
        </p>
      </div>
      <Link href="/" className={buttonVariants({ variant: "default" })}>
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
