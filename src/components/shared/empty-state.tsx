// État vide générique : icône + titre + description optionnelle + CTA optionnel.
// Utilisé partout où on a une liste vide (bibliothèque, soirées, jeux proposés...).
//
// Une carte blanche sans contour, comme toutes les autres cartes posées
// sur le sol gris chaud. L'ancienne version (bordure pointillée grise,
// fond gris, icône grise) était la seule surface « maquette fil de fer »
// de l'app : sur /leaderboard, trois blocs pointillés empilés donnaient
// l'impression d'un écran pas fini plutôt que d'un carnet qui attend sa
// première page.
//
// L'icône prend l'ambre de la marque et le titre la Fraunces des titres :
// un état vide est un moment d'accueil, pas une erreur. Passer `action`
// dès qu'il existe un geste évident pour remplir la liste — un état vide
// sans issue laisse l'utilisateur deviner où aller.

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Mascot } from "@/components/shared/mascot";
import type { MascotState } from "@/lib/mascot";
import { cn } from "@/lib/utils";

type Props = {
  icon: LucideIcon;
  /**
   * Griotte, à la place de l'icône : pour les états vides qui comptent
   * (grenier vide, recherche sans résultat). Posée sur sa pastille de
   * papier, lisible dans les deux thèmes.
   */
  mascot?: MascotState;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ icon: Icon, mascot, title, description, action, className }: Props) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-border bg-card px-5 py-8 text-center", className)}>
      {mascot ? (
        <Mascot state={mascot} size={88} plate className="mb-4" />
      ) : (
        <div className="mb-4 flex size-14 items-center justify-center rounded-xl bg-mustard-50 text-mustard-700 dark:bg-muted dark:text-mustard-300">
          <Icon className="size-7" aria-hidden />
        </div>
      )}
      <p className="font-serif text-2xl leading-tight text-balance">{title}</p>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm text-pretty text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5 max-w-full">{action}</div> : null}
    </div>
  );
}
