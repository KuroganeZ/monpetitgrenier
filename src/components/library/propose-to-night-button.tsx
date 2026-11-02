// « Proposer » pour la prochaine soirée, depuis les résultats de « Ce
// soir ? » : on vient de trouver le bon jeu, on l'ajoute à la soirée sans
// passer par sa page.
//
// Même action serveur que l'appui long sur une boîte (CoverQuickActions).
// Une fois proposé, le bouton le dit et ne se rappuie pas : retirer un jeu
// se fait depuis la soirée.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, CalendarPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type ActionResult = { ok: true } | { ok: false; error: string };

type Props = {
  night: { id: string; title: string };
  gameId: string;
  gameName: string;
  /** Déjà dans la soirée au chargement de la page. */
  alreadyProposed: boolean;
  proposeAction: (nightId: string, gameId: string) => Promise<ActionResult>;
};

export function ProposeToNightButton({
  night,
  gameId,
  gameName,
  alreadyProposed,
  proposeAction,
}: Props) {
  const router = useRouter();
  const [proposed, setProposed] = useState(alreadyProposed);
  const [isPending, startTransition] = useTransition();

  function propose() {
    startTransition(async () => {
      const result = await proposeAction(night.id, gameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setProposed(true);
      toast.success(`${gameName} est proposé pour « ${night.title} »`);
      router.refresh();
    });
  }

  if (proposed) {
    return (
      <span
        className="inline-flex h-8 shrink-0 items-center gap-1 px-2 text-xs font-semibold text-sapin-700 dark:text-sapin-300"
        title={`Déjà proposé pour « ${night.title} »`}
      >
        <CalendarCheck className="size-4" aria-hidden />
        Proposé
      </span>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={propose}
      disabled={isPending}
      aria-label={`Proposer ${gameName} pour « ${night.title} »`}
      className="shrink-0"
    >
      {isPending ? <Loader2 className="animate-spin" /> : <CalendarPlus />}
      Proposer
    </Button>
  );
}
