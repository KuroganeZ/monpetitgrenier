// Onglet « Prêts » de Mes listes : les jeux qui ne sont pas sur l'étagère,
// les plus anciens d'abord. Au-delà de 30 jours, la durée passe en ocre :
// c'est peut-être le moment de le réclamer. « Rendu » le remet en place.

import Link from "next/link";
import { Handshake } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/player/player-avatar";
import {
  ReturnLoanButton,
  type ReturnLoanAction,
} from "@/components/game/return-loan-button";
import { BoxThumb } from "@/components/lists/box-thumb";
import { gameHref } from "@/lib/lists";
import { formatLoanAge, loanAge } from "@/lib/loans";
import { cn } from "@/lib/utils";
import type { ActiveLoan } from "@/server/loans";

type Props = {
  loans: ActiveLoan[];
  returnAction: ReturnLoanAction;
};

export function LoanList({ loans, returnAction }: Props) {
  if (loans.length === 0) {
    return (
      <EmptyState
        icon={Handshake}
        mascot="rassurer"
        title="Aucun jeu prêté"
        description="Tout est sur l'étagère. Pour prêter un jeu : sur sa fiche, menu ⋯ → Prêter…"
      />
    );
  }

  // Lue une fois par rendu : toutes les lignes comptent depuis le même
  // instant (Server Component, rendu ponctuel par requête).
  const now = new Date();

  return (
    <ul className="grid gap-2">
      {loans.map((loan) => {
        const { days, overdue } = loanAge(loan.lentAt, now);
        return (
          <li key={loan.id} className="grid min-w-0 items-center gap-2 rounded-lg border bg-background p-2 min-[360px]:grid-cols-[minmax(0,1fr)_auto] sm:p-3">
            {/* Le lien couvre le jeu ; « Rendu » reste à côté, hors du lien
                (un bouton dans un lien égare les lecteurs d'écran). */}
            <Link
              href={gameHref(loan.game)}
              className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-md py-1 hover:bg-muted"
            >
              <BoxThumb game={loan.game} px={56} />
              <span className="min-w-0 flex-1 space-y-1">
                <span className="block font-semibold wrap-anywhere">
                  {loan.game.name}
                </span>
                <span className="flex items-center gap-1.5 text-sm">
                  <PlayerAvatar name={loan.player.name} size={22} />
                  <span className="min-w-0 wrap-anywhere">{loan.player.name}</span>
                </span>
                <span
                  className={cn(
                    "block text-xs tabular-nums",
                    overdue
                      ? "font-semibold text-mustard-800 dark:text-mustard-300"
                      : "text-muted-foreground",
                  )}
                >
                  {/* Majuscule en tête de ligne : « Depuis 47 j ». */}
                  {formatLoanAge(days).replace(/^d/, "D")}
                </span>
              </span>
            </Link>
            <ReturnLoanButton
              loanId={loan.id}
              gameName={loan.game.name}
              action={returnAction}
            />
          </li>
        );
      })}
    </ul>
  );
}
