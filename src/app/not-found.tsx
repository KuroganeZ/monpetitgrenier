// 404 global : affiché pour toute URL inconnue et tout notFound() qui n'a
// pas de not-found.tsx plus proche. Rendu dans le layout racine.

import Link from "next/link";
import { Mascot } from "@/components/shared/mascot";
import { buttonVariants } from "@/components/ui/button";
import { DocumentTitle } from "@/components/shared/document-title";
import { pageTitle } from "@/lib/page-title";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ground px-6 text-center">
      <DocumentTitle title={pageTitle("Page introuvable")} />
      <Mascot state="rassurer" size={104} plate />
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
