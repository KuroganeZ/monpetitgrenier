// Actions rapides sur une boîte de la ludothèque : un appui long (ou un
// clic droit à la souris) ouvre un panneau avec les gestes qu'on fait
// vraiment avec un jeu, sans passer par sa fiche.
//
//   - Ma note            → cinq étoiles, enregistrées d'un toucher
//   - J'y ai joué        → la feuille de score de ce jeu
//   - Proposer pour …    → l'ajoute à la prochaine soirée
//   - Mode table         → l'aide de jeu en grand (si le jeu en a une)
//   - Voir la fiche
//
// Un toucher bref, lui, ouvre toujours la fiche : c'est le geste par
// défaut, et il ne doit rien coûter.
//
// Écoute PAR DÉLÉGATION : un seul composant client autour de la grille
// (ou de l'étagère), qui repère la boîte touchée par son data-cover-id.
// Les couvertures restent des Server Components, de simples liens.

"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Check, Dices, Loader2, PartyPopper, PencilLine } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GameRatingInput } from "@/components/game/game-rating-input";
import { cn } from "@/lib/utils";

/** Durée d'appui avant d'ouvrir les actions (ms). */
const LONG_PRESS_MS = 450;
/** Au-delà de ce déplacement, c'est un défilement, pas un appui. */
const MOVE_TOLERANCE_PX = 10;

export type QuickGame = {
  id: string;
  name: string;
  src: string | null;
  /** « 2–4 joueurs · 45 min » */
  meta: string;
  href: string;
  wishlist: boolean;
  hasAid: boolean;
  /** Ma note (1..5), null = pas encore noté. */
  rating: number | null;
};

type ActionResult = { ok: true } | { ok: false; error: string };

type Props = {
  games: Record<string, QuickGame>;
  nextNight: { id: string; title: string; gameIds: string[] } | null;
  proposeAction: (nightId: string, gameId: string) => Promise<ActionResult>;
  children: React.ReactNode;
  className?: string;
};

export function CoverQuickActions({
  games,
  nextNight,
  proposeAction,
  children,
  className,
}: Props) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [proposed, setProposed] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  // Un appui long se termine par un « click » que le navigateur envoie
  // quand même : on l'avale, sinon la fiche s'ouvrirait derrière le panneau.
  const swallowClick = useRef(false);

  function cancel() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  }

  function coverIdFrom(target: EventTarget | null): string | null {
    const el = (target as HTMLElement | null)?.closest<HTMLElement>("[data-cover-id]");
    return el?.dataset.coverId ?? null;
  }

  function open(id: string) {
    if (!games[id]) return;
    swallowClick.current = true;
    setActiveId(id);
    // Un petit retour haptique là où le téléphone le permet (Android).
    navigator.vibrate?.(12);
  }

  function onPointerDown(e: React.PointerEvent) {
    // Un nouveau geste commence : le « click » d'après l'appui long, s'il
    // devait venir, est passé. Sans ça, après un clic droit (ou un appui
    // long que le téléphone ne termine pas par un click), le premier
    // toucher dans le panneau — une étoile — était avalé. Les touchers
    // dans le panneau arrivent ici aussi : React fait remonter les
    // événements du portail jusqu'à ce composant.
    swallowClick.current = false;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const id = coverIdFrom(e.target);
    if (!id) return;
    cancel();
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = setTimeout(() => {
      timer.current = null;
      open(id);
    }, LONG_PRESS_MS);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!start.current) return;
    const dx = Math.abs(e.clientX - start.current.x);
    const dy = Math.abs(e.clientY - start.current.y);
    if (dx > MOVE_TOLERANCE_PX || dy > MOVE_TOLERANCE_PX) cancel();
  }

  function onClickCapture(e: React.MouseEvent) {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  }

  function onContextMenu(e: React.MouseEvent) {
    const id = coverIdFrom(e.target);
    if (!id) return;
    // Clic droit à la souris, ou appui long sur Android : nos actions
    // plutôt que le menu du navigateur.
    e.preventDefault();
    cancel();
    open(id);
  }

  const game = activeId ? games[activeId] : null;
  const alreadyProposed =
    game != null &&
    nextNight != null &&
    (nextNight.gameIds.includes(game.id) || proposed.includes(game.id));

  function propose() {
    if (!game || !nextNight) return;
    startTransition(async () => {
      const result = await proposeAction(nextNight.id, game.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setProposed((prev) => [...prev, game.id]);
      toast.success(`${game.name} est proposé pour « ${nextNight.title} »`);
      router.refresh();
    });
  }

  return (
    <div
      className={className}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onClickCapture={onClickCapture}
      onContextMenu={onContextMenu}
    >
      {children}

      <Dialog
        open={game != null}
        onOpenChange={(next) => {
          if (!next) setActiveId(null);
        }}
      >
        <DialogContent sheet>
          {game ? (
            <>
              <DialogHeader className="flex-row items-center gap-3 border-b px-4 py-3 text-left">
                <span className="size-14 shrink-0 overflow-hidden rounded-lg bg-muted shadow-sm ring-1 ring-foreground/10">
                  {game.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={game.src} alt="" className="size-full object-cover" />
                  ) : (
                    <span className="flex size-full items-center justify-center">
                      <Dices className="size-5 text-muted-foreground" />
                    </span>
                  )}
                </span>
                <span className="min-w-0 pr-8">
                  <DialogTitle className="truncate text-lg">{game.name}</DialogTitle>
                  <span className="block text-xs text-muted-foreground">{game.meta}</span>
                </span>
              </DialogHeader>

              {/* La note d'abord : c'est elle qui range la ludothèque. Pas
                  pour la wishlist, on ne note pas un jeu jamais joué. */}
              {!game.wishlist ? (
                <div className="flex flex-wrap items-center justify-between gap-x-2 border-b px-4 py-2">
                  <span className="text-sm font-medium">Ma note</span>
                  <GameRatingInput
                    key={game.id}
                    gameId={game.id}
                    rating={game.rating}
                  />
                </div>
              ) : null}

              <div className="flex flex-col gap-2 overflow-y-auto p-4">
                {!game.wishlist ? (
                  <QuickAction
                    href={`/parties/nouvelle?jeu=${game.id}`}
                    icon={PencilLine}
                    title="J'y ai joué"
                    detail="La feuille de score, avec les joueurs de la dernière fois"
                    primary
                  />
                ) : null}

                {nextNight && !game.wishlist ? (
                  alreadyProposed ? (
                    <div className="flex min-h-14 items-center gap-3 rounded-xl border px-3 text-sm text-muted-foreground">
                      <Check className="size-5 shrink-0" />
                      Déjà proposé pour « {nextNight.title} »
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={propose}
                      disabled={isPending}
                      className={actionClass(false)}
                    >
                      {isPending ? (
                        <Loader2 className="size-5 shrink-0 animate-spin" />
                      ) : (
                        <PartyPopper className="size-5 shrink-0" />
                      )}
                      <span className="min-w-0 text-left">
                        <span className="block font-semibold">
                          Proposer pour « {nextNight.title} »
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Les invités pourront voter pour lui
                        </span>
                      </span>
                    </button>
                  )
                ) : null}

                {game.hasAid ? (
                  <QuickAction
                    href={`/library/${game.id}/table`}
                    icon={BookOpen}
                    title="Mode table"
                    detail="L'aide de jeu en grand, pendant la partie"
                  />
                ) : null}

                <QuickAction href={game.href} icon={Dices} title="Voir la fiche" />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function actionClass(primary: boolean): string {
  return cn(
    "flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 transition motion-safe:active:scale-[0.98] disabled:opacity-60",
    primary
      ? "border-ink bg-primary text-primary-foreground dark:border-transparent"
      : "border-border bg-card hover:bg-muted/50",
  );
}

function QuickAction({
  href,
  icon: Icon,
  title,
  detail,
  primary = false,
}: {
  href: string;
  icon: typeof Dices;
  title: string;
  detail?: string;
  primary?: boolean;
}) {
  return (
    <Link href={href} className={actionClass(primary)}>
      <Icon className="size-5 shrink-0" />
      <span className="min-w-0 text-left">
        <span className="block font-semibold">{title}</span>
        {detail ? (
          <span
            className={cn(
              "block text-xs",
              primary ? "text-primary-foreground/85" : "text-muted-foreground",
            )}
          >
            {detail}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
