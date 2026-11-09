// Vue "Aides de jeu" d'un jeu : les fiches, avec le partage, le mode table
// et le niveau de détail. Retourne null si aucune aide.

import { Pencil, Tablet } from "lucide-react";
import Link from "next/link";
import type { PlayerAid } from "@/lib/validation/player-aid";
import { cn } from "@/lib/utils";
import { AidDeck } from "./aid-deck";
import { buildAidCards } from "./aid-cards";
import { ShareAidButton } from "./share-aid-button";

export function PlayerAidView({
  aid,
  editHref,
  tableHref,
  shareCode,
  regenerateShareAction,
  expert = false,
  modeHrefs,
  stickyTop = "top-0",
}: {
  aid: PlayerAid | null;
  editHref?: string;
  tableHref?: string;
  /** Code de partage public (PlayerAid.shareCode) — bouton absent si null. */
  shareCode?: string | null;
  /** Server Action (déjà bindée au jeu) pour révoquer/régénérer le lien. */
  regenerateShareAction?: () => Promise<
    { ok: true; shareCode: string } | { ok: false; error: string }
  >;
  expert?: boolean;
  /**
   * Liens du toggle Débutant/Expert, construits par l'appelant quand
   * l'URL porte d'autres paramètres à préserver (l'onglet de la fiche).
   * Sans ça, `?aidMode=…` remplacerait toute la query string et ferait
   * sortir de l'onglet. Défaut = comportement historique, pour les pages
   * sans autre paramètre (/aide/[shareCode], mode table).
   */
  modeHrefs?: { beginner: string; expert: string };
  /**
   * Classe d'offset des pastilles collantes. Défaut « top-0 ». Dans la
   * fiche jeu, la barre d'onglets occupe déjà le haut : deux éléments
   * collés à top-0 se superposeraient.
   */
  stickyTop?: string;
}) {
  if (!aid) return null;

  const cards = buildAidCards(aid, expert);

  if (cards.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">Aides de jeu</h2>
          <div className="flex items-center gap-3">
            {shareCode ? (
              <ShareAidButton
                shareCode={shareCode}
                regenerateAction={regenerateShareAction}
              />
            ) : null}
            {tableHref ? (
              <Link
                href={tableHref}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
              >
                <Tablet className="size-3.5" aria-hidden />
                Mode table
              </Link>
            ) : null}
            {editHref ? (
              <Link
                href={editHref}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
              >
                <Pencil className="size-3.5" aria-hidden />
                Éditer
              </Link>
            ) : null}
          </div>
        </div>
        {aid.pitch ? (
          <p className="mt-0.5 text-sm text-muted-foreground">{aid.pitch}</p>
        ) : null}
        {aid.objective ? (
          <p className="mt-1 text-sm">
            <span className="font-medium">But : </span>
            {aid.objective}
          </p>
        ) : null}
      </div>

      {/* Mode d'affichage (URL: ?aidMode=expert). Débutant = plus de détails ;
          expert = compact. */}
      <div className="inline-flex w-fit rounded-lg border p-0.5 text-sm">
        <Link
          href={modeHrefs?.beginner ?? "?aidMode=debutant"}
          scroll={false}
          className={cn(
            "rounded-md px-3 py-1 transition",
            !expert ? "bg-muted font-medium" : "text-muted-foreground",
          )}
        >
          Débutant
        </Link>
        <Link
          href={modeHrefs?.expert ?? "?aidMode=expert"}
          scroll={false}
          className={cn(
            "rounded-md px-3 py-1 transition",
            expert ? "bg-muted font-medium" : "text-muted-foreground",
          )}
        >
          Expert
        </Link>
      </div>

      <AidDeck cards={cards} stickyTop={stickyTop} />
    </section>
  );
}
