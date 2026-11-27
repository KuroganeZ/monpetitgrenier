// Sélection multiple dans la ludothèque : « Sélectionner », cocher des
// boîtes (ou des lignes du tableau), puis appliquer un même geste à toutes
// — déjà joué, jamais joué, proposer pour la soirée, wishlist, collection.
//
// Écoute PAR DÉLÉGATION, comme CoverQuickActions : un seul composant client
// autour des résultats, qui repère l'élément touché par son data-cover-id.
// Les couvertures et les lignes restent rendues par le serveur.
//
// En mode sélection :
//   - un toucher coche au lieu d'ouvrir la fiche (le clic est intercepté
//     en phase de capture, avant le lien) ;
//   - l'appui long ne déclenche plus les actions rapides (pointerdown et
//     menu contextuel arrêtés en capture eux aussi) ;
//   - la coche et le cadre des jeux choisis sont dessinés par une petite
//     feuille de style générée ici (sélecteurs [data-cover-id="…"]) : les
//     couvertures n'ont pas besoin de connaître l'état.
//
// La sélection vit dans ce composant (pas dans l'URL) : elle se perd en
// quittant la page, et c'est voulu.
//
// On n'agit que sur ce qu'on voit : les jeux d'une section repliée (cf.
// library-fold) sortent de « Tout » et des actions. Cochés avant le
// repli, ils le redeviennent au dépliage.

"use client";

import { formatStars } from "@/lib/rating";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookmarkPlus,
  CalendarPlus,
  CheckCheck,
  Dices,
  Library,
  ListChecks,
  Loader2,
  MapPin,
  Star,
  Tag,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BulkDeleteDialog } from "@/components/library/bulk-delete-dialog";
import { BulkRatingDialog } from "@/components/library/bulk-rating-dialog";
import { BulkStorageDialog } from "@/components/library/bulk-storage-dialog";
import {
  BulkTagDialog,
  type BulkTag,
} from "@/components/library/bulk-tag-dialog";
import { useLibraryFold } from "@/components/library/library-fold";
import { countGames, describeBulkResult, plural } from "@/lib/bulk";
import { cn } from "@/lib/utils";

type BulkResult =
  { ok: true; updated: number; skipped: number } | { ok: false; error: string };

type Props = {
  /** Les jeux affichés, dans l'ordre : « Tout sélectionner » les prend tous. */
  gameIds: string[];
  nextNight: { id: string; title: string } | null;
  setPlayedBeforeAction: (ids: string[], value: boolean) => Promise<BulkResult>;
  setWishlistAction: (ids: string[], value: boolean) => Promise<BulkResult>;
  proposeAction: (nightId: string, ids: string[]) => Promise<BulkResult>;
  /** Tags existants, pour « Tag ». */
  tags: BulkTag[];
  /** Rangements déjà utilisés, suggérés dans « Rangement ». */
  places: string[];
  setTagAction: (
    ids: string[],
    typeId: string,
    add: boolean,
  ) => Promise<BulkResult>;
  setStorageAction: (ids: string[], place: string) => Promise<BulkResult>;
  setRatingAction: (
    ids: string[],
    rating: number | null,
  ) => Promise<BulkResult>;
  deleteAction: (ids: string[]) => Promise<BulkResult>;
  /** Posé à gauche du bandeau hors sélection (« Tout replier »). */
  toolbarStart?: React.ReactNode;
  /** Juste avant « Sélectionner » (ex. « Colonnes » du tableau). */
  toolbarEnd?: React.ReactNode;
  children: React.ReactNode;
};

/** Un cuid n'a que des lettres et des chiffres : sûr dans un sélecteur. */
const SAFE_ID = /^[a-z0-9]+$/i;

export function LibrarySelection({
  gameIds,
  nextNight,
  setPlayedBeforeAction,
  setWishlistAction,
  proposeAction,
  tags,
  places,
  setTagAction,
  setStorageAction,
  setRatingAction,
  deleteAction,
  toolbarStart,
  toolbarEnd,
  children,
}: Props) {
  const router = useRouter();
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  // Fenêtre ouverte depuis la barre (tag ou rangement). La barre se cache
  // pendant ce temps : elle passerait sinon par-dessus le panneau.
  const [dialog, setDialog] = useState<
    "tag" | "storage" | "rating" | "delete" | null
  >(null);
  const [isPending, startTransition] = useTransition();
  // Annonce aux lecteurs d'écran (la coche, elle, n'est que visuelle).
  const [announce, setAnnounce] = useState("");

  // Après une action, un jeu peut quitter l'affichage (passé en wishlist
  // avec le filtre Collection, par exemple), ou sa section se replier : on
  // ne garde que les jeux encore visibles.
  const fold = useLibraryFold();
  const shownIds = fold
    ? gameIds.filter((id) => !fold.hiddenGameIds.has(id))
    : gameIds;
  const visible = new Set(shownIds);
  const selected = picked.filter((id) => visible.has(id));
  const allSelected = selected.length > 0 && selected.length === shownIds.length;

  function exit() {
    setSelecting(false);
    setPicked([]);
    setAnnounce("Sélection terminée");
  }

  function coverFrom(target: EventTarget | null): HTMLElement | null {
    return (
      (target as HTMLElement | null)?.closest<HTMLElement>("[data-cover-id]") ??
      null
    );
  }

  function onClickCapture(e: React.MouseEvent) {
    if (!selecting) return;
    const cover = coverFrom(e.target);
    const id = cover?.dataset.coverId;
    if (!id || !visible.has(id)) return;
    e.preventDefault();
    e.stopPropagation();
    const name = cover.dataset.coverName ?? "Jeu";
    const isPicked = picked.includes(id);
    setPicked((prev) =>
      isPicked ? prev.filter((x) => x !== id) : [...prev, id],
    );
    setAnnounce(`${name} ${isPicked ? "retiré de" : "ajouté à"} la sélection`);
  }

  // L'appui long et le clic droit ouvrent d'habitude les actions rapides :
  // pas pendant une sélection.
  function stopInsideCover(e: React.SyntheticEvent) {
    if (!selecting || !coverFrom(e.target)) return;
    e.stopPropagation();
    if (e.type === "contextmenu") e.preventDefault();
  }

  function run(
    action: () => Promise<BulkResult>,
    done: (n: number) => string,
    skipped: (n: number) => string,
  ) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const message = describeBulkResult(result, done, skipped);
      if (result.updated > 0) toast.success(message);
      else toast.info(message);
      setAnnounce(message);
      router.refresh();
    });
  }

  const marks = selected.filter((id) => SAFE_ID.test(id));
  const selectionCss = [
    // En mode sélection, chaque boîte montre sa pastille, vide.
    selecting ? "[data-selection-root] [data-select-mark]{display:flex}" : "",
    ...marks.map(
      (id) =>
        `[data-selection-root] [data-cover-id="${id}"] [data-select-mark]{background:var(--primary);border-color:var(--primary);color:var(--primary-foreground)}` +
        `[data-selection-root] [data-cover-id="${id}"] [data-select-mark] svg{opacity:1}` +
        `[data-selection-root] [data-cover-id="${id}"] [data-select-box]{outline:3px solid var(--primary);outline-offset:2px}` +
        `[data-selection-root] tr[data-cover-id="${id}"]{background:var(--accent)}`,
    ),
  ].join("");

  const n = selected.length;

  return (
    <div
      // Borne des styles de sélection : l'étagère « À tester », hors de
      // ce bloc, ne montre pas de pastilles.
      data-selection-root
      onClickCapture={onClickCapture}
      onPointerDownCapture={stopInsideCover}
      onContextMenuCapture={stopInsideCover}
      className={cn(selecting && "pb-28 md:pb-24")}
    >
      <style>{selectionCss}</style>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {/* Bandeau : le bouton d'entrée, puis le compte et « Tout ». */}
      <div className="mb-3 flex min-h-9 items-center justify-end gap-2">
        {selecting ? (
          <>
            <span className="mr-auto text-sm font-semibold tabular-nums">
              {n === 0
                ? "Touche des jeux"
                : `${countGames(n)} ${plural(n, "sélectionné")}`}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPicked(allSelected ? [] : shownIds);
                setAnnounce(
                  allSelected
                    ? "Sélection vidée"
                    : `${countGames(shownIds.length)} sélectionnés`,
                );
              }}
            >
              <CheckCheck />
              {allSelected ? "Aucun" : `Tout (${shownIds.length})`}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={exit}>
              <X />
              Terminé
            </Button>
          </>
        ) : (
          <>
            {toolbarStart ? <div className="mr-auto">{toolbarStart}</div> : null}
            {toolbarEnd ? <div className="contents">{toolbarEnd}</div> : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelecting(true);
                setAnnounce("Mode sélection : touche les jeux à choisir");
              }}
            >
              <ListChecks />
              Sélectionner
            </Button>
          </>
        )}
      </div>

      {children}

      {/* Barre d'actions : par-dessus la barre de navigation du bas, comme
          les Photos de l'iPhone. Les boutons défilent du pouce s'ils ne
          tiennent pas. */}
      {selecting && dialog === null ? (
        <div
          role="toolbar"
          aria-label="Actions sur la sélection"
          className="fixed inset-x-0 bottom-0 z-[60] border-t bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-lift backdrop-blur"
        >
          <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-3 lg:px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <ActionButton
              icon={Dices}
              label="Déjà joué"
              disabled={n === 0 || isPending}
              onClick={() =>
                run(
                  () => setPlayedBeforeAction(selected, true),
                  (k) =>
                    `${countGames(k)} ${plural(k, "marqué")} ${plural(k, "déjà joué")}`,
                  (k) =>
                    `${countGames(k)} en wishlist, ${plural(k, "laissé")} de côté`,
                )
              }
            />
            <ActionButton
              icon={Undo2}
              label="Jamais joué"
              disabled={n === 0 || isPending}
              onClick={() =>
                run(
                  () => setPlayedBeforeAction(selected, false),
                  (k) =>
                    `${countGames(k)} ${plural(k, "remis")} à « jamais joué »`,
                  (k) => `${countGames(k)} ${plural(k, "inchangé")}`,
                )
              }
            />
            {nextNight ? (
              <ActionButton
                icon={CalendarPlus}
                label={`Proposer pour « ${nextNight.title} »`}
                disabled={n === 0 || isPending}
                onClick={() =>
                  run(
                    () => proposeAction(nextNight.id, selected),
                    (k) =>
                      `${countGames(k)} ${plural(k, "proposé")} pour « ${nextNight.title} »`,
                    (k) =>
                      `${countGames(k)} ${plural(k, "laissé")} de côté (déjà ${plural(k, "proposé")}, en wishlist ou ${plural(k, "prêté")})`,
                  )
                }
              />
            ) : null}
            <ActionButton
              icon={BookmarkPlus}
              label="En wishlist"
              disabled={n === 0 || isPending}
              onClick={() =>
                run(
                  () => setWishlistAction(selected, true),
                  (k) => `${countGames(k)} ${plural(k, "passé")} en wishlist`,
                  (k) =>
                    `${countGames(k)} ${plural(k, "laissé")} de côté (déjà en wishlist ou ${plural(k, "prêté")})`,
                )
              }
            />
            <ActionButton
              icon={Library}
              label="En collection"
              disabled={n === 0 || isPending}
              onClick={() =>
                run(
                  () => setWishlistAction(selected, false),
                  (k) =>
                    `${countGames(k)} ${plural(k, "rangé")} dans la collection`,
                  (k) => `${countGames(k)} déjà dans la collection`,
                )
              }
            />
            <ActionButton
              icon={Tag}
              label="Tag"
              disabled={n === 0 || isPending}
              onClick={() => setDialog("tag")}
            />
            <ActionButton
              icon={MapPin}
              label="Rangement"
              disabled={n === 0 || isPending}
              onClick={() => setDialog("storage")}
            />
            <ActionButton
              icon={Star}
              label="Noter"
              disabled={n === 0 || isPending}
              onClick={() => setDialog("rating")}
            />
            <ActionButton
              icon={Trash2}
              label="Supprimer"
              disabled={n === 0 || isPending}
              onClick={() => setDialog("delete")}
            />
            {isPending ? (
              <Loader2
                className="size-5 shrink-0 animate-spin self-center text-muted-foreground"
                aria-label="En cours"
              />
            ) : null}
          </div>
        </div>
      ) : null}

      <BulkTagDialog
        open={dialog === "tag"}
        onOpenChange={(open) => setDialog(open ? "tag" : null)}
        tags={tags}
        count={n}
        onApply={(typeId, add) => {
          const name = tags.find((t) => t.id === typeId)?.name ?? "le tag";
          run(
            () => setTagAction(selected, typeId, add),
            (k) =>
              add
                ? `« ${name} » ajouté à ${countGames(k)}`
                : `« ${name} » retiré de ${countGames(k)}`,
            (k) =>
              add
                ? `${countGames(k)} ${k > 1 ? "l'avaient" : "l'avait"} déjà`
                : `${countGames(k)} ne ${k > 1 ? "l'avaient" : "l'avait"} pas`,
          );
        }}
      />
      <BulkStorageDialog
        open={dialog === "storage"}
        onOpenChange={(open) => setDialog(open ? "storage" : null)}
        places={places}
        count={n}
        onApply={(place) =>
          run(
            () => setStorageAction(selected, place),
            (k) =>
              place.trim()
                ? `${countGames(k)} ${plural(k, "rangé")} : ${place.trim()}`
                : `Rangement retiré de ${countGames(k)}`,
            (k) => `${countGames(k)} ${plural(k, "inchangé")}`,
          )
        }
      />
      <BulkRatingDialog
        open={dialog === "rating"}
        onOpenChange={(open) => setDialog(open ? "rating" : null)}
        count={n}
        onApply={(rating) =>
          run(
            () => setRatingAction(selected, rating),
            (k) =>
              rating == null
                ? `Note effacée sur ${countGames(k)}`
                : `${countGames(k)} ${plural(k, "noté")} ${formatStars(rating)} sur 5`,
            (k) =>
              `${countGames(k)} ${k > 1 ? "avaient" : "avait"} déjà cette note`,
          )
        }
      />
      <BulkDeleteDialog
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        count={n}
        onConfirm={() =>
          run(
            () => deleteAction(selected),
            (k) => `${countGames(k)} ${plural(k, "supprimé")}`,
            (k) => `${countGames(k)} ${plural(k, "gardé")} (dans une soirée)`,
          )
        }
      />
    </div>
  );
}

function ActionButton({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      disabled={disabled}
      className="shrink-0 bg-background"
    >
      <Icon />
      {label}
    </Button>
  );
}
