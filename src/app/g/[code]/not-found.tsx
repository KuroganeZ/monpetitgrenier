// Lien de guide inconnu, coupé, renouvelé, ou guide sans première partie.

import { BookOpenText } from "lucide-react";
import { DocumentTitle } from "@/components/shared/document-title";
import { pageTitle } from "@/lib/page-title";

export default function GuestGuideNotFound() {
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
