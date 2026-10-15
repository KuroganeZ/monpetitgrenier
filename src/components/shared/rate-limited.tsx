// Écran affiché quand une page publique dépasse son quota de lectures.
//
// Avant, ces pages appelaient notFound() : six invités qui font des
// allers-retours entre la soirée et la liste des jeux pour se décider
// finissaient par tomber sur « page introuvable ». Le lien avait l'air
// cassé, et c'était faux — le quota est partagé par shareCode (pas d'IP,
// contrainte RGPD), donc c'est le succès de la soirée qui déclenchait
// l'erreur.
//
// Un quota est une attente, pas une absence. On le dit.

import { Hourglass } from "lucide-react";

export function RateLimited({
  retryAfterMs,
  backHref,
  backLabel,
}: {
  retryAfterMs: number;
  backHref?: string;
  backLabel?: string;
}) {
  const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <Hourglass className="size-12 text-muted-foreground" aria-hidden />
      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">
          Beaucoup de monde sur ce lien
        </h1>
        <p className="mx-auto max-w-sm text-muted-foreground">
          Trop de pages ont été ouvertes d&apos;un coup. Réessaie dans{" "}
          {seconds} seconde{seconds > 1 ? "s" : ""} — rien n&apos;est perdu.
        </p>
      </div>
      {backHref ? (
        <a
          href={backHref}
          className="text-sm text-muted-foreground underline underline-offset-4 transition hover:text-foreground"
        >
          {backLabel ?? "Retour"}
        </a>
      ) : null}
    </div>
  );
}
