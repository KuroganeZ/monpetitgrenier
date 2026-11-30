// Lien de liste de cadeaux coupé, renouvelé ou mal recopié.

import { Gift } from "lucide-react";
import { DocumentTitle } from "@/components/shared/document-title";
import { pageTitle } from "@/lib/page-title";

export default function GiftListNotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <DocumentTitle title={pageTitle("Liste de cadeaux introuvable")} />
      <Gift className="size-12 text-muted-foreground" aria-hidden />
      <h1 className="text-title">Liste de cadeaux introuvable</h1>
      <p className="max-w-sm text-muted-foreground">
        Ce lien ne mène plus nulle part : il a peut-être été coupé ou
        renouvelé. Demande le nouveau lien à qui te l&apos;a envoyé.
      </p>
    </div>
  );
}
