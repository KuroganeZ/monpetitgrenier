// Filtres + recherche pour la bibliothèque (et /wishlist par réutilisation).
//
// Mise en page :
//   - Ligne principale : recherche + (status toggle) + toggle vue grid/table
//   - Chips des tags sélectionnés (cliquer pour retirer)
//   - Panel <details> "Filtres avancés" repliable : multi-tags, joueurs,
//     durée, complexité, masquer extensions, reset
//
// State : tout dans l'URL via router.replace (no scroll). Re-render
// Server Component à chaque change → applyLibraryFilters côté serveur.
//
// Choix design :
//   - <details> natif (pas de dep externe, déjà utilisé dans game-form)
//   - tags multi : checkboxes par catégorie en grille — explicite et
//     accessible. Pas de Popover (pas installé) — on garde tout dans
//     le panel pliable, l'utilisateur l'ouvre quand il veut affiner.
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
import { TagBadge } from "@/components/game/tag-badge";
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
};

export function LibraryFilters({
  initial,
  availableTypes,
  hideStatusToggle = false,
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

  const hasAnyFilter =
    q !== "" ||
    initial.players != null ||
    initial.maxDuration != null ||
    initial.maxComplexity != null ||
    initial.minRating != null ||
    initial.typeIds.length > 0 ||
    initial.hideExtensions ||
    (!hideStatusToggle && initial.status !== "all");

  // Compteur affiché dans le label du panel pliable (uniquement filtres
  // avancés, pas la recherche qui est déjà visible).
  const advancedFilterCount =
    (initial.players != null ? 1 : 0) +
    (initial.maxDuration != null ? 1 : 0) +
    (initial.maxComplexity != null ? 1 : 0) +
    (initial.minRating != null ? 1 : 0) +
    (initial.typeIds.length > 0 ? 1 : 0) +
    (initial.hideExtensions ? 1 : 0);

  return (
    <div className="space-y-3">
      {/* Ligne 1 : recherche + toggle vue */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher dans ta bibliothèque..."
            className="pl-9"
          />
        </div>

        {/* Tri : dans la ligne principale (pas dans le panel avancé) — on
            change d'ordre bien plus souvent qu'on n'affine un filtre. */}
        <label className="inline-flex items-center gap-2 text-sm">
          <ArrowDownWideNarrow className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Trier par</span>
          <Select
            value={initial.sort}
            onValueChange={(v) => pushParams({ sort: v as LibrarySort })}
            items={(Object.keys(SORT_LABELS) as LibrarySort[]).map((s) => ({
              value: s,
              label: SORT_LABELS[s],
            }))}
          >
            <SelectTrigger aria-label="Trier les jeux">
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
        </label>

        {/* Toggle vue grid/table. Boutons icon, plus compact qu'un select. */}
        <div className="inline-flex items-center gap-0.5 rounded-lg border bg-muted/30 p-0.5">
          <ViewButton
            active={initial.view === "grid"}
            label="Vue grille"
            onClick={() => pushParams({ view: "grid" })}
          >
            <LayoutGrid className="size-4" />
          </ViewButton>
          <ViewButton
            active={initial.view === "table"}
            label="Vue tableau"
            onClick={() => pushParams({ view: "table" })}
          >
            <Rows3 className="size-4" />
          </ViewButton>
        </div>
      </div>

      {/* Toggle status (uniquement quand pas caché) */}
      {hideStatusToggle ? null : (
        <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/30 p-1">
          {(["all", "owned", "wishlist"] as const).map((s) => {
            const labels = {
              all: "Tout",
              owned: "Collection",
              wishlist: "Wishlist",
            };
            const isActive = initial.status === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => pushParams({ status: s })}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition",
                  isActive
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {labels[s]}
              </button>
            );
          })}
        </div>
      )}

      {/* Chips des tags sélectionnés (cliquer = retire). Toujours visible
          quand au moins un tag est coché, même quand le panel est replié,
          pour montrer le filtre actif. */}
      {selectedTags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Tags :</span>
          {selectedTags.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => removeTag(t.id)}
              aria-label={`Retirer le tag ${t.name}`}
              className="group inline-flex items-center gap-1 rounded-md"
            >
              <TagBadge tag={t} size="sm" />
              <X className="size-3 text-muted-foreground group-hover:text-foreground" />
            </button>
          ))}
        </div>
      ) : null}

      {/* Panel "Filtres avancés" pliable. Open par défaut quand au moins
          un filtre avancé est actif, pour donner du contexte au refresh. */}
      <details
        open={advancedFilterCount > 0}
        className="group rounded-lg bg-card shadow-xs"
      >
        <summary className="flex cursor-pointer select-none items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium hover:bg-muted/30">
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="size-4" />
            Filtres avancés
            {advancedFilterCount > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">
                {advancedFilterCount}
              </span>
            ) : null}
          </span>
          <span className="text-xs text-muted-foreground group-open:hidden">
            Afficher
          </span>
          <span className="hidden text-xs text-muted-foreground group-open:inline">
            Masquer
          </span>
        </summary>

        <div className="space-y-5 border-t px-4 py-4">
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
                              "rounded-md border px-2 py-1 text-xs transition",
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
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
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

          {hasAnyFilter ? (
            <div className="border-t pt-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setQ("");
                  // On préserve la vue ET le tri — ce sont des préférences
                  // d'affichage, pas des filtres à reset. Les valeurs par
                  // défaut (table / nom) n'ont pas besoin d'être persistées.
                  const sp = new URLSearchParams();
                  if (initial.view === "grid") sp.set("view", "grid");
                  if (initial.sort !== "nom") sp.set("sort", initial.sort);
                  const qs = sp.toString();
                  router.replace(
                    qs ? `${pathname}?${qs}` : pathname,
                    { scroll: false },
                  );
                }}
                className="text-muted-foreground"
              >
                <X />
                Réinitialiser tous les filtres
              </Button>
            </div>
          ) : null}
        </div>
      </details>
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
        "inline-flex size-8 items-center justify-center rounded-md transition",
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
