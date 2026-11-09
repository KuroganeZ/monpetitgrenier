// « Il est revenu » : le jeu reprend sa place dans la ludothèque. Sans
// confirmation : rien ne se perd, et le geste inverse existe.

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { PartedAction } from "@/components/game/part-game-dialog";

type Props = {
  gameId: string;
  gameName: string;
  action: PartedAction;
};

export function BringGameBackButton({ gameId, gameName, action }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await action(gameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${gameName} est de retour dans le grenier`);
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={isPending}
      aria-label={`Il est revenu : ${gameName}`}
      className="shrink-0"
    >
      {isPending ? <Loader2 className="animate-spin" /> : <Undo2 />}
      Il est revenu
    </Button>
  );
}
