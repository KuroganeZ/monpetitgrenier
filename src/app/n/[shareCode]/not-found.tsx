// 404 de l'espace invité : déclenché par notFound() quand le shareCode ne
// correspond à aucune soirée. Message adapté à un invité (pas de lien
// vers l'espace propriétaire).

import { CalendarX } from "lucide-react";
import { DocumentTitle } from "@/components/shared/document-title";
import { pageTitle } from "@/lib/page-title";

export default function GuestNotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      <DocumentTitle title={pageTitle("Soirée introuvable")} />
      <CalendarX className="size-12 text-mustard-600" />
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Soirée introuvable
        </h1>
        <p className="mt-2 text-muted-foreground">
          Ce lien d&apos;invitation n&apos;est plus valide. Demande à
          l&apos;organisateur de te le renvoyer.
        </p>
      </div>
    </div>
  );
}
