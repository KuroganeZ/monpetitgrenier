// Section "Extensions" affichée sur la fiche d'un jeu.
//
// Deux cas d'usage selon le statut du jeu courant :
//
//   1. Le jeu est lui-même une extension (parentGameId ≠ null)
//      → bandeau "Extension de [parent]" + lien vers la fiche parent
//      → bouton "Lier à un autre jeu de base" (change de parent)
//      → bouton "Délier" (devient un jeu standalone)
//
//   2. Le jeu est un jeu de base potentiel (parentGameId = null)
//      → liste des extensions liées (mini-cards)
//      → bouton "Ajouter une extension"
//
// Le sélecteur de jeu (Dialog modal avec recherche) est intégré dans ce
// même composant — pas besoin de Popover/Command externes.

"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Dices,
  Link as LinkIcon,
  Loader2,
  Plus,
  Puzzle,
  Search,
  TriangleAlert,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { breakdownExtensions, statusOf } from "@/lib/extensions";

export type LinkableGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  wishlist: boolean;
};

export type Extension = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  wishlist: boolean;
};

export type LinkExtensionAction = (
  parentId: string,
  extensionId: string,
) => Promise<{ ok: true } | { ok: false; error: string }>;

export type UnlinkExtensionAction = (
  extensionId: string,
) => Promise<{ ok: true } | { ok: false; error: string }>;

type Props = {
  gameId: string;
  parentGame: { id: string; name: string; wishlist: boolean } | null;
  extensions: Extension[];
  /**
   * Ce jeu est-il possédé (pas en wishlist) ? Sert à détecter le cas
   * « j'ai l'extension mais pas le jeu de base », qui la rend injouable.
   */
  isOwned?: boolean;
  /** Liste des jeux candidats pour être ajoutés/changés. Filtrée serveur. */
  linkableGames: LinkableGame[];
  linkAction: LinkExtensionAction;
  unlinkAction: UnlinkExtensionAction;
};

export function ExtensionsSection({
  gameId,
  parentGame,
  extensions,
  isOwned = true,
  linkableGames,
  linkAction,
  unlinkAction,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const isExtension = parentGame !== null;
  // Extension possédée dont le jeu de base ne l'est pas : injouable en
  // l'état. Le seul cas qui mérite une alerte (cf. lib/extensions.ts).
  const orphan =
    isExtension && isOwned && statusOf(
      { id: gameId, name: "", wishlist: !isOwned, parentGameId: parentGame.id },
      { id: parentGame.id, name: parentGame.name, wishlist: parentGame.wishlist, parentGameId: null },
    ) === "orpheline";
  const breakdown = breakdownExtensions(extensions);

  // Filtre simple en JS (volume faible : la collection complète).
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (needle === "") return linkableGames;
    return linkableGames.filter((g) =>
      g.name.toLowerCase().includes(needle),
    );
  }, [search, linkableGames]);

  function handleSelect(targetId: string) {
    setPendingId(targetId);
    startTransition(async () => {
      const result = isExtension
        ? // Sur la fiche d'une extension, "targetId" = nouveau parent.
          await linkAction(targetId, gameId)
        : // Sur la fiche d'un jeu de base, "targetId" = nouvelle extension.
          await linkAction(gameId, targetId);
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        isExtension
          ? "Lien vers le jeu de base mis à jour"
          : "Extension ajoutée",
      );
      setDialogOpen(false);
      setSearch("");
      router.refresh();
    });
  }

  function handleUnlink() {
    if (!isExtension) return;
    setPendingId("unlink");
    startTransition(async () => {
      const result = await unlinkAction(gameId);
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Lien retiré");
      router.refresh();
    });
  }

  // Section toujours visible : même sans extensions liées et sans
  // candidats, on affiche la zone pour que l'utilisateur comprenne où
  // gérer les extensions sur la fiche.

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
        <Puzzle className="size-4" />
        {isExtension ? "Jeu de base" : "Extensions"}
        {!isExtension && breakdown.total > 0 ? (
          <span className="font-normal normal-case tracking-normal">
            · {breakdown.owned} possédée{breakdown.owned > 1 ? "s" : ""}
            {breakdown.wishlist > 0
              ? `, ${breakdown.wishlist} souhaitée${breakdown.wishlist > 1 ? "s" : ""}`
              : ""}
          </span>
        ) : null}
      </h2>

      {/* Extension possédée sans son jeu de base : injouable en l'état. */}
      {orphan ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-mustard-300 bg-mustard-50 p-3 text-sm dark:border-mustard-800 dark:bg-mustard-950/50">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-mustard-600 dark:text-mustard-400" />
          <p className="text-mustard-900 dark:text-mustard-200">
            <span className="font-medium">Injouable en l&apos;état.</span>{" "}
            {parentGame?.wishlist
              ? `Tu possèdes cette extension mais « ${parentGame.name} » est encore en wishlist.`
              : "Le jeu de base n'est plus dans ta collection."}
          </p>
        </div>
      ) : null}

      {isExtension && parentGame ? (
        // Cas "ce jeu est une extension" — bandeau parent + actions.
        <div className="rounded-xl bg-card shadow-xs p-4">
          <div className="flex flex-wrap items-center gap-3">
            <LinkIcon className="size-4 shrink-0 text-muted-foreground" />
            <p className="flex-1 text-sm">
              Extension de{" "}
              <Link
                href={
                  parentGame.wishlist
                    ? `/wishlist/${parentGame.id}`
                    : `/library/${parentGame.id}`
                }
                className="font-medium text-foreground underline underline-offset-2 hover:text-mustard-700 dark:hover:text-mustard-400"
              >
                {parentGame.name}
              </Link>
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDialogOpen(true)}
                disabled={isPending || linkableGames.length === 0}
              >
                <LinkIcon className="size-3.5" />
                Changer
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleUnlink}
                disabled={isPending}
              >
                {pendingId === "unlink" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Unlink className="size-3.5" />
                )}
                Délier
              </Button>
            </div>
          </div>
        </div>
      ) : (
        // Cas "ce jeu est un jeu de base potentiel" — liste des extensions
        // liées + bouton d'ajout.
        <div className="space-y-2">
          {extensions.length > 0 ? (
            // Vignettes horizontales scrollables : plus visuel qu'une liste
            // texte, et compact quel que soit le nombre d'extensions.
            <ul className="flex gap-3 overflow-x-auto pb-1">
              {extensions.map((ext) => (
                <li key={ext.id} className="w-36 shrink-0">
                  <Link
                    href={
                      ext.wishlist
                        ? `/wishlist/${ext.id}`
                        : `/library/${ext.id}`
                    }
                    className="block h-full overflow-hidden rounded-xl bg-card shadow-xs transition hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
                  >
                    {ext.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ext.thumbnailUrl ?? ext.imageUrl}
                        alt=""
                        loading="lazy"
                        className="h-20 w-full object-cover"
                      />
                    ) : (
                      <GamePlaceholder
                        name={ext.name}
                        size="sm"
                        className="h-20 w-full"
                      />
                    )}
                    <span className="flex items-start gap-1.5 p-2.5">
                      <span className="line-clamp-2 flex-1 text-xs font-medium leading-tight">
                        {ext.name}
                      </span>
                      {ext.wishlist ? (
                        <Bookmark
                          className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400"
                          aria-label="En wishlist"
                        />
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed bg-muted/30 p-4 text-center text-sm italic text-muted-foreground">
              Aucune extension liée à ce jeu.
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => setDialogOpen(true)}
            disabled={isPending || linkableGames.length === 0}
            className="w-full"
          >
            <Plus />
            Ajouter une extension
          </Button>
        </div>
      )}

      {/* Dialog de sélection — affiche la liste linkable + recherche */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[80vh] gap-4 overflow-hidden sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isExtension
                ? "Lier à un jeu de base"
                : "Ajouter une extension"}
            </DialogTitle>
          </DialogHeader>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un jeu..."
              className="pl-9"
              autoFocus
            />
          </div>

          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm italic text-muted-foreground">
              Aucun jeu ne correspond.
            </p>
          ) : (
            <ul className="-mx-2 max-h-96 overflow-y-auto">
              {filtered.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(g.id)}
                    disabled={isPending}
                    className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition hover:bg-muted disabled:opacity-50"
                  >
                    {g.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={g.thumbnailUrl ?? g.imageUrl}
                        alt=""
                        loading="lazy"
                        className="size-10 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                        <Dices className="size-4" />
                      </div>
                    )}
                    <span className="flex flex-1 items-center gap-2 truncate font-medium">
                      {g.name}
                      {g.wishlist ? (
                        <Bookmark
                          className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400"
                          aria-label="En wishlist"
                        />
                      ) : null}
                    </span>
                    {pendingId === g.id ? (
                      <Loader2 className="size-4 animate-spin text-muted-foreground" />
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
