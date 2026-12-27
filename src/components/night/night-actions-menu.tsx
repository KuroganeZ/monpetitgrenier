// Menu « ⋯ » du billet de soirée : éditer / refaire / supprimer.
//
// Ces trois boutons alignés sous le titre (dont une corbeille rouge)
// passaient avant tout le reste de la page. Ils servent rarement : ils
// rejoignent un menu, comme sur la fiche jeu.
//
// Même <details> natif que GameDetailActionsMenu (DismissibleDetails :
// Échap, un clic ou un focus en dehors le referment). Pas d'attribut
// `open` conditionnel : ce serait un mismatch d'hydratation.

import Link from "next/link";
import { Edit, MoreHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DismissibleDetails } from "@/components/shared/dismissible-details";
import {
  CloneNightDialog,
  type CloneNightAction,
} from "@/components/night/clone-night-dialog";
import {
  DeleteNightDialog,
  type DeleteNightAction,
} from "@/components/night/delete-night-dialog";

type Props = {
  nightId: string;
  title: string;
  date: Date;
  cloneAction: CloneNightAction;
  deleteAction: DeleteNightAction;
};

export function NightActionsMenu({
  nightId,
  title,
  date,
  cloneAction,
  deleteAction,
}: Props) {
  return (
    <DismissibleDetails className="absolute right-3 top-3 z-20">
      <summary
        aria-label="Plus d'actions sur la soirée"
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-ink/20 bg-background/80 text-foreground backdrop-blur transition hover:bg-background [&::-webkit-details-marker]:hidden"
      >
        <MoreHorizontal className="size-4" />
      </summary>
      <div className="animate-fade-up absolute right-0 mt-2 flex w-60 flex-col items-stretch gap-1.5 rounded-xl bg-card p-2 text-foreground shadow-lg">
        <Link
          href={`/nights/${nightId}/edit`}
          className={buttonVariants({ variant: "outline" })}
        >
          <Edit />
          Éditer
        </Link>
        <CloneNightDialog
          sourceNightId={nightId}
          sourceTitle={title}
          sourceDate={date}
          action={cloneAction}
        />
        <DeleteNightDialog
          nightId={nightId}
          nightTitle={title}
          action={deleteAction}
        />
      </div>
    </DismissibleDetails>
  );
}
