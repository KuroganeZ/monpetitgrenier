// Lien invité d'un guide inconnu, coupé, renouvelé, ou sans étape gardée.
// Rendu directement par le serveur (cf. app/g/[code]/regles/load-guide.tsx) :
// un notFound() lancé dans ce segment ne donnerait qu'une coquille vide
// avant l'exécution du JavaScript.

import { BookOpenText } from "lucide-react";
import { DocumentTitle } from "@/components/shared/document-title";
import { pageTitle } from "@/lib/page-title";

export function GuestGuideUnavailable() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <DocumentTitle title={pageTitle("Guide indisponible")} />
      <BookOpenText className="size-12 text-muted-foreground" aria-hidden />
      <h1 className="text-title">Ce guide n&apos;est pas disponible</h1>
      <p className="max-w-sm text-muted-foreground">
        Le lien a peut-être été coupé ou renouvelé. Demande le nouveau lien à qui te
        l&apos;a envoyé.
      </p>
    </div>
  );
}
