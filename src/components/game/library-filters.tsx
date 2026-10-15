// Filtres + recherche pour la bibliothèque (et /wishlist par réutilisation).
//
// Mise en page (pensée d'abord pour le téléphone) :
//   - Ligne 1 : recherche + bouton « Filtres » (avec le nombre d'actifs)
//   - Ligne 2 : Tout / Collection / Wishlist + vue grille / liste
//   - Pastilles des filtres actifs, retirables d'un geste
//   - Panneau « Filtres » : tri (téléphone), tags, joueurs, durée,
//     complexité, note, extensions — monte du bas de l'écran sur mobile
//
// State : tout dans l'URL via router.replace (no scroll). Re-render
// Server Component à chaque change → applyLibraryFilters côté serveur.
//
// Choix design :
//   - Panneau en Dialog (Base UI) : piège le focus, se ferme à Échap et
//     au toucher du fond — ce qu'un <details> ne faisait pas.
//   - Les filtres s'appliquent en direct ; « Voir N jeux » ne fait que
//     refermer le panneau, en annonçant le résultat.
//   - Logique AND sur les tags : un jeu doit avoir TOUS les tags cochés
//     (cf. lib/library-filters.ts).

"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDownWideNarrow,
  LayoutGrid,
  Rows3,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { GameTypeCategory } from "@prisma/client";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChoiceGroup } from "@/components/shared/choice-group";
import {
  CATEGORY_EMOJIS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
} from "@/lib/default-game-types";
import { cn } from "@/lib/utils";
import type {
  LibraryFilterValues,
  LibrarySort,
} from "@/lib/library-filters";

const PLAYER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12];
const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];
const COMPLEXITY_OPTIONS = [1.5, 2, 2.5, 3, 3.5, 4, 5];
const RATING_OPTIONS = [5, 4, 3, 2, 1];

const STATUS_OPTIONS = [
  { value: "all", label: "Tout" },
  { value: "owned", label: "Collection" },
  { value: "wishlist", label: "Wishlist" },
] as const;

const SORT_LABELS: Record<LibrarySort, string> = {
  nom: "Nom (A→Z)",
  dormance: "Les oubliés d'abord",
  note: "Mieux notés d'abord",
  parties: "Plus joués d'abord",
};

type AvailableType = {
  id: string;
  name: string;
  category: GameTypeCategory;
  emoji: string | null;
};

type Props = {
  initial: LibraryFilterValues;
  availableTypes: AvailableType[];
  /**
   * Cache le toggle Tout/Collection/Wishlist. Utile sur les pages où le
   * statut est implicite (par exemple /wishlist : forcément wishlist).
   */
  hideStatusToggle?: boolean;
  /** Nombre de jeux affichés avec les filtres courants (bouton du panneau). */
  resultCount?: number;
};

export function LibraryFilters({
  initial,
  availableTypes,
  hideStatusToggle = false,
  resultCount,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Champ texte avec état local pour debounce.
  const [q, setQ] = useState(initial.q);
  // Resync si on revient en arrière (back) ou si les params changent
  // autrement. Pattern "deriving state from props" recommandé par React
  // (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes)
  // — plus performant qu'un useEffect qui déclencherait un render cascade.
  const [lastInitialQ, setLastInitialQ] = useState(initial.q);
  if (initial.q !== lastInitialQ) {
    setLastInitialQ(initial.q);
    setQ(initial.q);
  }
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  /**
   * Pousse de nouveaux query params dans l'URL. Les clés non incluses dans
   * `next` sont préservées. Les valeurs nulles/vides effacent la clé.
   */
  function pushParams(
    next: Partial<{
      q: string;
      players: number | null;
      maxDuration: number | null;
      maxComplexity: number | null;
      minRating: number | null;
      tags: string[];
      hideExt: boolean;
      view: "grid" | "table";
      sort: LibrarySort;
      status: "all" | "owned" | "wishlist";
    }>,
  ) {
    const sp = new URLSearchParams(searchParams.toString());
    const apply = (
      key: string,
      value: string | number | boolean | string[] | null | undefined,
    ) => {
      if (
        value == null ||
        value === "" ||
        value === false ||
        (Array.isArray(value) && value.length === 0)
      ) {
        sp.delete(key);
      } else if (Array.isArray(value)) {
        sp.set(key, value.join(","));
      } else if (typeof value === "boolean") {
        sp.set(key, "1");
      } else {
        sp.set(key, String(value));
      }
    };
    if ("q" in next) apply("q", next.q ?? "");
    if ("players" in next) apply("players", next.players);
    if ("maxDuration" in next) apply("maxDuration", next.maxDuration);
    if ("maxComplexity" in next) apply("maxComplexity", next.maxComplexity);
    if ("minRating" in next) apply("minRating", next.minRating);
    if ("tags" in next) apply("tags", next.tags);
    if ("hideExt" in next) apply("hideExt", next.hideExt);
    // nom = défaut → param omis, comme pour la vue.
    if ("sort" in next) apply("sort", next.sort === "nom" ? null : next.sort);
    // table = défaut → on omet le param ; grid = explicite → on le persiste
    if ("view" in next) apply("view", next.view === "table" ? null : next.view);
    if ("status" in next)
      apply("status", next.status === "all" ? null : next.status);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Debounce la recherche : on attend 300ms après la dernière frappe.
  useEffect(() => {
    if (q === initial.q) return; // pas de changement
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      pushParams({ q });
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function toggleTag(id: string) {
    const next = initial.typeIds.includes(id)
      ? initial.typeIds.filter((t) => t !== id)
      : [...initial.typeIds, id];
    pushParams({ tags: next });
  }

  function removeTag(id: string) {
    pushParams({ tags: initial.typeIds.filter((t) => t !== id) });
  }

  const selectedTags = availableTypes.filter((t) =>
    initial.typeIds.includes(t.id),
  );


  // Pastilles des filtres actifs : on voit d'un coup d'œil ce qui réduit
  // la liste, et on retire un filtre sans rouvrir le panneau.
  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  if (initial.sort !== "nom") {
    chips.push({
      key: "sort",
      label: SORT_LABELS[initial.sort],
      onRemove: () => pushParams({ sort: "nom" }),
    });
  }
  if (initial.players != null) {
    chips.push({
      key: "players",
      label: `${initial.players} joueur${initial.players > 1 ? "s" : ""}`,
      onRemove: () => pushParams({ players: null }),
    });
  }
  if (initial.maxDuration != null) {
    chips.push({
      key: "maxDuration",
      label: `≤ ${initial.maxDuration} min`,
      onRemove: () => pushParams({ maxDuration: null }),
    });
  }
  if (initial.maxComplexity != null) {
    chips.push({
      key: "maxComplexity",
      label: `Complexité ≤ ${initial.maxComplexity}`,
      onRemove: () => pushParams({ maxComplexity: null }),
    });
  }
  if (initial.minRating != null) {
    chips.push({
      key: "minRating",
      label: `${"★".repeat(initial.minRating)} et +`,
      onRemove: () => pushParams({ minRating: null }),
    });
  }
  for (const t of selectedTags) {
    chips.push({
      key: `tag-${t.id}`,
      label: `${t.emoji ? `${t.emoji} ` : ""}${t.name}`,
      onRemove: () => removeTag(t.id),
    });
  }
  if (initial.hideExtensions) {
    chips.push({
      key: "hideExt",
      label: "Sans extensions",
      onRemove: () => pushParams({ hideExt: false }),
    });
  }

  function resetAll() {
    setQ("");
    // On préserve la vue et le statut : ce sont des choix d'affichage
    // visibles en permanence, pas des filtres cachés. Le tri, lui,
    // repart à « Nom » : il figure dans les pastilles, l'effacer avec le
    // reste est ce qu'on attend.
    const sp = new URLSearchParams();
    if (initial.view === "grid") sp.set("view", "grid");
    if (!hideStatusToggle && initial.status !== "all") {
      sp.set("status", initial.status);
    }
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const sortSelect = (
    <Select
      value={initial.sort}
      onValueChange={(v) => pushParams({ sort: v as LibrarySort })}
      items={(Object.keys(SORT_LABELS) as LibrarySort[]).map((s) => ({
        value: s,
        label: SORT_LABELS[s],
      }))}
    >
      <SelectTrigger aria-label="Trier les jeux" className="w-full md:w-auto">
        <ArrowDownWideNarrow className="text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(SORT_LABELS) as LibrarySort[]).map((s) => (
          <SelectItem key={s} value={s}>
            {SORT_LABELS[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const filterCount = chips.length;

  return (
    <div className="space-y-3">
      {/* Ligne 1 : recherche + filtres. Sur téléphone, l'ancienne barre
          empilait recherche, tri, vue, statut et un volet replié avant le
          premier jeu : sur un iPhone, deux jeux visibles sans défiler.
          Tout ce qui sert moins souvent que chercher passe dans le
          panneau « Filtres ». */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Chercher un jeu"
            aria-label="Chercher dans ta bibliothèque"
            className="pl-9"
          />
        </div>

        {/* Dès la tablette, le tri reste à portée de clic : on change
            d'ordre plus souvent qu'on n'affine un filtre. */}
        <div className="hidden md:block">{sortSelect}</div>

        <Button
          type="button"
          variant="outline"
          onClick={() => setPanelOpen(true)}
          className="shrink-0"
          aria-label={
            filterCount > 0
              ? `Filtres, ${filterCount} actif${filterCount > 1 ? "s" : ""}`
              : "Filtres"
          }
        >
          <SlidersHorizontal />
          <span>Filtres</span>
          {filterCount > 0 ? (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-mustard-600 px-1.5 text-xs font-semibold text-white">
              {filterCount}
            </span>
          ) : null}
        </Button>
      </div>

      {/* Ligne 2 : quoi afficher, et comment. */}
      <div className="flex items-center gap-2">
        {hideStatusToggle ? (
          <div className="flex-1" />
        ) : (
          <ChoiceGroup
            label="Afficher"
            value={initial.status}
            options={STATUS_OPTIONS}
            onChange={(status) => pushParams({ status })}
            className="flex-1"
          />
        )}
        <div className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border bg-card p-0.5">
          <ViewButton
            active={initial.view === "grid"}
            label="Vue grille"
            onClick={() => pushParams({ view: "grid" })}
          >
            <LayoutGrid className="size-4" />
          </ViewButton>
          <ViewButton
            active={initial.view === "table"}
            label="Vue liste"
            onClick={() => pushParams({ view: "table" })}
          >
            <Rows3 className="size-4" />
          </ViewButton>
        </div>
      </div>

      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`Retirer le filtre ${chip.label}`}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border bg-card px-3 text-sm shadow-xs transition motion-safe:active:scale-97"
            >
              {chip.label}
              <X className="size-3.5 text-muted-foreground" />
            </button>
          ))}
          {chips.length > 1 ? (
            <button
              type="button"
              onClick={resetAll}
              className="min-h-9 px-2 text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              Tout effacer
            </button>
          ) : null}
        </div>
      ) : null}

      <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
        {/* Sur téléphone, le panneau monte du bas de l'écran, sous le
            pouce ; dès sm, il redevient une fenêtre centrée. */}
        <DialogContent
          className={cn(
            "flex max-h-[85dvh] flex-col gap-0 p-0",
            "top-auto bottom-0 left-0 max-w-full translate-x-0 translate-y-0 rounded-b-none pb-[env(safe-area-inset-bottom)]",
            "data-open:slide-in-from-bottom-8",
            "sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:pb-0",
          )}
        >
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>Filtres</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 overflow-y-auto px-4 py-4">
            <fieldset className="space-y-2 md:hidden">
              <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Trier par
              </legend>
              {sortSelect}
            </fieldset>

          {/* Section Tags : checkboxes groupées par catégorie */}
          {availableTypes.length > 0 ? (
            <fieldset className="space-y-3">
              <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Tags (un jeu doit avoir tous les tags cochés)
              </legend>
              {CATEGORY_ORDER.map((cat) => {
                const tagsInCat = availableTypes.filter(
                  (t) => t.category === cat,
                );
                if (tagsInCat.length === 0) return null;
                return (
                  <div key={cat} className="space-y-1.5">
                    <p className="text-xs text-muted-foreground">
                      {CATEGORY_EMOJIS[cat]} {CATEGORY_LABELS[cat]}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {tagsInCat.map((t) => {
                        const isChecked = initial.typeIds.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTag(t.id)}
                            aria-pressed={isChecked}
                            className={cn(
                              "min-h-9 rounded-md border px-3 text-sm transition",
                              isChecked
                                ? "border-foreground/30 bg-foreground/5"
                                : "border-input bg-background hover:bg-muted",
                            )}
                          >
                            {t.emoji ? `${t.emoji} ` : ""}
                            {t.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </fieldset>
          ) : null}

          {/* Section "Compatibilité" : joueurs / durée / complexité */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Compatibilité
            </legend>
            {/* Grille plutôt qu'un flex qui s'enroule : à 375 px, les
                quatre filtres se plaçaient en escalier, avec des largeurs
                inégales et des libellés coupés sur deux lignes. */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <FilterSelect
                label="Pour"
                value={initial.players}
                options={PLAYER_OPTIONS}
                formatOption={(n) => `${n} joueur${n > 1 ? "s" : ""}`}
                onChange={(v) => pushParams({ players: v })}
              />
              <FilterSelect
                label="Durée max"
                value={initial.maxDuration}
                options={DURATION_OPTIONS}
                formatOption={(n) => `≤ ${n} min`}
                onChange={(v) => pushParams({ maxDuration: v })}
              />
              <FilterSelect
                label="Complexité max"
                value={initial.maxComplexity}
                options={COMPLEXITY_OPTIONS}
                formatOption={(n) => `≤ ${n}`}
                onChange={(v) => pushParams({ maxComplexity: v })}
              />
              <FilterSelect
                label="Ma note"
                value={initial.minRating}
                options={RATING_OPTIONS}
                formatOption={(n) => `${"★".repeat(n)} et +`}
                onChange={(v) => pushParams({ minRating: v })}
              />
            </div>
          </fieldset>

          {/* Section "Type" : extensions ou non. Au futur on pourra y ajouter
              d'autres flags binaires (wishlist mixte, expansions, etc.). */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Type
            </legend>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={initial.hideExtensions}
                onChange={(e) =>
                  pushParams({ hideExt: e.target.checked })
                }
                className="size-4 rounded border-input"
              />
              <span>Masquer les extensions</span>
            </label>
          </fieldset>

          </div>

          <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
            <Button
              type="button"
              variant="ghost"
              onClick={resetAll}
              disabled={filterCount === 0}
              className="text-muted-foreground"
            >
              Tout effacer
            </Button>
            <Button type="button" onClick={() => setPanelOpen(false)}>
              {resultCount == null
                ? "Voir les jeux"
                : resultCount === 0
                  ? "Aucun jeu"
                  : `Voir ${resultCount} jeu${resultCount > 1 ? "x" : ""}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type ViewButtonProps = {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
};

function ViewButton({ active, label, onClick, children }: ViewButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-md transition md:size-8",
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

type FilterSelectProps<T extends number> = {
  label: string;
  value: T | null;
  options: T[];
  formatOption: (v: T) => string;
  onChange: (v: T | null) => void;
};

function FilterSelect<T extends number>({
  label,
  value,
  options,
  formatOption,
  onChange,
}: FilterSelectProps<T>) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="text-xs text-muted-foreground">{label}</span>
      {/* « Aucun filtre » se représente par null, pas par une chaîne vide :
          Base UI n'affiche le libellé d'une option que si sa valeur
          correspond, et "" n'en est pas une — le bouton restait muet. */}
      <Select
        value={value == null ? null : String(value)}
        onValueChange={(v) =>
          onChange(v == null || v === "" ? null : (Number(v) as T))
        }
        items={[
          { value: null, label: "Tous" },
          ...options.map((opt) => ({
            value: String(opt),
            label: formatOption(opt),
          })),
        ]}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Tous" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={null}>Tous</SelectItem>
          {options.map((opt) => (
            <SelectItem key={opt} value={String(opt)}>
              {formatOption(opt)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
