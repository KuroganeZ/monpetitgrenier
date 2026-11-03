// Filtres + recherche pour la bibliothèque (et /wishlist par réutilisation).
//
// Mise en page (pensée d'abord pour le téléphone) :
//   - Ligne 1 : recherche (+ tri dès la tablette)
//   - Ligne 2 : pastilles toujours visibles — « Filtres », Joueurs,
//     Durée, Complexité, Ma note, Tags. Une pastille vide ouvre le
//     panneau sur sa section ; une pastille active passe à l'encre, avec
//     une croix pour la retirer d'un geste.
//   - Ligne 3 : Tout / Collection / Wishlist + vue grille / liste /
//     étagère (la page /shelf, qui reçoit les mêmes filtres)
//   - Panneau « Filtres » : joueurs, durée, complexité, note, tags,
//     extensions, tri (téléphone) — monte du bas de l'écran sur mobile.
//     Chaque section s'y replie (<details>) et son titre dit la valeur
//     choisie (« Joueurs · 4 ») : on voit tout le réglage d'un coup d'œil.
//
// State : tout dans l'URL via router.replace (no scroll). Re-render
// Server Component à chaque change → applyLibraryFilters côté serveur.
//
// Sauf DANS le panneau : on y coche dans un brouillon local, qui réagit
// tout de suite, et l'URL n'est mise à jour qu'une fois, à la fermeture.
// Avant, chaque case relançait tout l'accueil côté serveur (9 requêtes)
// et ne paraissait cochée qu'au retour : le panneau semblait lent.
//
// Choix design :
//   - Panneau en Dialog (Base UI) : piège le focus, se ferme à Échap et
//     au toucher du fond — ce qu'un <details> ne faisait pas.
//   - Les choix du panneau s'appliquent à sa fermeture (bouton, Échap ou
//     toucher du fond) ; les pastilles, elles, retirent un filtre aussitôt.
//   - Le bouton du panneau compte les jeux en direct (« Voir 23 jeux ») :
//     le serveur envoie des FilterFacet, et le même applyLibraryFilters
//     que côté serveur tourne sur le brouillon.
//   - Des boutons plutôt que des listes déroulantes : on choisit « 4
//     joueurs » d'un toucher, sans ouvrir de menu.
//   - Sections repliées par défaut, sauf celles déjà réglées et celle de
//     la pastille touchée. Calculé depuis l'état À L'OUVERTURE, pas depuis
//     le brouillon : toucher « Tous » ne referme pas la section sous le doigt.
//   - Logique AND sur les tags : un jeu doit avoir TOUS les tags cochés
//     (cf. lib/library-filters.ts).

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDownWideNarrow,
  ChevronDown,
  LayoutGrid,
  LibraryBig,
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
import {
  applyLibraryFilters,
  DEFAULT_LIBRARY_SORT,
  libraryHref,
  type FilterFacet,
  type LibraryFilterValues,
  type LibrarySort,
} from "@/lib/library-filters";

const PLAYER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20];
const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];
const COMPLEXITY_OPTIONS = [1.5, 2, 2.5, 3, 3.5, 4, 5];
const RATING_OPTIONS = [5, 4, 3, 2, 1];

const STATUS_OPTIONS = [
  { value: "all", label: "Tout" },
  { value: "owned", label: "Collection" },
  { value: "wishlist", label: "Wishlist" },
] as const;

// L'ordre des clés est celui du menu : le tri par défaut en premier.
const SORT_LABELS: Record<LibrarySort, string> = {
  note: "Mes préférés d'abord",
  nom: "Nom (A→Z)",
  dormance: "Les oubliés d'abord",
  bgg: "Mieux notés sur BGG",
  parties: "Plus joués d'abord",
};

type AvailableType = {
  id: string;
  name: string;
  category: GameTypeCategory;
  emoji: string | null;
};

/** Sections du panneau qu'une pastille peut ouvrir directement. */
type PanelSection =
  | "players"
  | "duration"
  | "complexity"
  | "rating"
  | "tags"
  | "sort";

/** Complexité BGG à la française : 2,5 et non 2.5. */
function formatComplexity(n: number): string {
  return n.toLocaleString("fr-FR");
}

/** Ce que le panneau modifie (tout sauf la recherche, la vue, le statut). */
type PanelDraft = Pick<
  LibraryFilterValues,
  | "sort"
  | "players"
  | "maxDuration"
  | "maxComplexity"
  | "minRating"
  | "typeIds"
  | "hideExtensions"
>;

const EMPTY_DRAFT: PanelDraft = {
  sort: DEFAULT_LIBRARY_SORT,
  players: null,
  maxDuration: null,
  maxComplexity: null,
  minRating: null,
  typeIds: [],
  hideExtensions: false,
};

function draftFrom(v: LibraryFilterValues): PanelDraft {
  return {
    sort: v.sort,
    players: v.players,
    maxDuration: v.maxDuration,
    maxComplexity: v.maxComplexity,
    minRating: v.minRating,
    typeIds: v.typeIds,
    hideExtensions: v.hideExtensions,
  };
}

function sameDraft(a: PanelDraft, b: PanelDraft): boolean {
  return (
    a.sort === b.sort &&
    a.players === b.players &&
    a.maxDuration === b.maxDuration &&
    a.maxComplexity === b.maxComplexity &&
    a.minRating === b.minRating &&
    a.hideExtensions === b.hideExtensions &&
    a.typeIds.length === b.typeIds.length &&
    a.typeIds.every((id) => b.typeIds.includes(id))
  );
}

type Props = {
  initial: LibraryFilterValues;
  availableTypes: AvailableType[];
  /**
   * Cache le toggle Tout/Collection/Wishlist. Utile sur les pages où le
   * statut est implicite (par exemple /wishlist : forcément wishlist).
   */
  hideStatusToggle?: boolean;
  /**
   * Les jeux qui passent la recherche et le statut, réduits à ce que
   * lisent les filtres : le panneau les compte en direct.
   */
  facets: FilterFacet[];
};

export function LibraryFilters({
  initial,
  availableTypes,
  hideStatusToggle = false,
  facets,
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
  // Section vers laquelle défiler à l'ouverture (pastille touchée).
  const [focusSection, setFocusSection] = useState<PanelSection | null>(null);
  // Réglage à l'ouverture du panneau : décide des sections dépliées. Le
  // Dialog démonte son contenu à la fermeture, chaque ouverture repart donc
  // de là.
  const [panelStart, setPanelStart] = useState<PanelDraft>(() =>
    draftFrom(initial),
  );
  // Brouillon du panneau : copié depuis l'URL à l'ouverture, appliqué à la
  // fermeture (cf. en-tête).
  const [draft, setDraft] = useState<PanelDraft>(() => draftFrom(initial));
  const draftChanged = !sameDraft(draft, draftFrom(initial));
  // Le compte du bouton suit le brouillon. Recherche et statut sont déjà
  // appliqués aux facettes : on les neutralise ici.
  const draftCount = applyLibraryFilters(facets, {
    ...initial,
    ...draft,
    q: "",
    status: "all",
  }).length;

  function openPanel(section: PanelSection | null = null) {
    setDraft(draftFrom(initial));
    setPanelStart(draftFrom(initial));
    setFocusSection(section);
    setPanelOpen(true);
  }

  /** Section dépliée à l'ouverture : déjà réglée, ou visée par la pastille. */
  function startsOpen(section: PanelSection, isSet: boolean): boolean {
    return isSet || focusSection === section;
  }

  // Le panneau s'ouvre sur la section de la pastille touchée, dépliée.
  // D'autres sections réglées peuvent l'être au-dessus : on y défile. On
  // attend la fin de l'ouverture : défiler plus tôt ne servait à rien, le
  // Dialog remontait en haut en posant son propre focus. Le titre de la
  // section prend alors le focus, utile aussi au clavier.
  function showFocusSection(open: boolean) {
    if (!open || !focusSection) return;
    const section = document.getElementById(`filtre-${focusSection}`);
    if (!section) return;
    section.scrollIntoView({ block: "start" });
    section.querySelector("summary")?.focus({ preventScroll: true });
  }

  function closePanel() {
    setPanelOpen(false);
    if (draftChanged) {
      pushParams({
        sort: draft.sort,
        players: draft.players,
        maxDuration: draft.maxDuration,
        maxComplexity: draft.maxComplexity,
        minRating: draft.minRating,
        tags: draft.typeIds,
        hideExt: draft.hideExtensions,
      });
    }
  }

  function editDraft(next: Partial<PanelDraft>) {
    setDraft((d) => ({ ...d, ...next }));
  }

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
    // Tri par défaut → param omis, comme pour la vue.
    if ("sort" in next)
      apply("sort", next.sort === DEFAULT_LIBRARY_SORT ? null : next.sort);
    // grille = défaut → on omet le param ; la liste est explicite.
    if ("view" in next) apply("view", next.view === "grid" ? null : next.view);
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
    setDraft((d) => ({
      ...d,
      typeIds: d.typeIds.includes(id)
        ? d.typeIds.filter((t) => t !== id)
        : [...d.typeIds, id],
    }));
  }

  function removeTag(id: string) {
    pushParams({ tags: initial.typeIds.filter((t) => t !== id) });
  }

  const selectedTags = availableTypes.filter((t) =>
    initial.typeIds.includes(t.id),
  );


  // Pastilles toujours visibles, dans l'ordre du panneau. Vide : le nom
  // du filtre, qui ouvre le panneau sur sa section. Active : la valeur,
  // à l'encre, avec une croix qui retire le filtre aussitôt.
  type Chip = {
    key: string;
    label: string;
    section: PanelSection | null;
    onRemove: (() => void) | null;
    /** Pastille vide masquée dès la tablette (le tri y est en barre). */
    mobileOnly?: boolean;
  };
  const chips: Chip[] = [];
  chips.push(
    initial.players != null
      ? {
          key: "players",
          label: `${initial.players} joueur${initial.players > 1 ? "s" : ""}`,
          section: "players",
          onRemove: () => pushParams({ players: null }),
        }
      : { key: "players", label: "Joueurs", section: "players", onRemove: null },
  );
  chips.push(
    initial.maxDuration != null
      ? {
          key: "maxDuration",
          label: `≤ ${initial.maxDuration} min`,
          section: "duration",
          onRemove: () => pushParams({ maxDuration: null }),
        }
      : { key: "maxDuration", label: "Durée", section: "duration", onRemove: null },
  );
  chips.push(
    initial.maxComplexity != null
      ? {
          key: "maxComplexity",
          label: `Complexité ≤ ${formatComplexity(initial.maxComplexity)}`,
          section: "complexity",
          onRemove: () => pushParams({ maxComplexity: null }),
        }
      : {
          key: "maxComplexity",
          label: "Complexité",
          section: "complexity",
          onRemove: null,
        },
  );
  chips.push(
    initial.minRating != null
      ? {
          key: "minRating",
          label: `${"★".repeat(initial.minRating)} et +`,
          section: "rating",
          onRemove: () => pushParams({ minRating: null }),
        }
      : { key: "minRating", label: "Ma note", section: "rating", onRemove: null },
  );
  if (selectedTags.length > 0) {
    for (const t of selectedTags) {
      chips.push({
        key: `tag-${t.id}`,
        label: `${t.emoji ? `${t.emoji} ` : ""}${t.name}`,
        section: "tags",
        onRemove: () => removeTag(t.id),
      });
    }
  } else if (availableTypes.length > 0) {
    chips.push({ key: "tags", label: "Tags", section: "tags", onRemove: null });
  }
  if (initial.hideExtensions) {
    chips.push({
      key: "hideExt",
      label: "Sans extensions",
      section: null,
      onRemove: () => pushParams({ hideExt: false }),
    });
  }
  chips.push(
    initial.sort !== DEFAULT_LIBRARY_SORT
      ? {
          key: "sort",
          label: SORT_LABELS[initial.sort],
          section: "sort",
          onRemove: () => pushParams({ sort: DEFAULT_LIBRARY_SORT }),
        }
      : {
          key: "sort",
          label: "Trier",
          section: "sort",
          onRemove: null,
          mobileOnly: true,
        },
  );

  function resetAll() {
    setQ("");
    // On préserve la vue et le statut : ce sont des choix d'affichage
    // visibles en permanence, pas des filtres cachés. Le tri, lui,
    // repart à « Nom » : il figure dans les pastilles, l'effacer avec le
    // reste est ce qu'on attend.
    const sp = new URLSearchParams();
    if (initial.view === "table") sp.set("view", "table");
    if (!hideStatusToggle && initial.status !== "all") {
      sp.set("status", initial.status);
    }
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Le tri vit à deux endroits : dans la barre dès la tablette (appliqué
  // aussitôt) et dans le panneau sur téléphone (dans le brouillon).
  const sortSelect = (value: LibrarySort, onChange: (s: LibrarySort) => void) => (
    <Select
      value={value}
      onValueChange={(v) => onChange(v as LibrarySort)}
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

  const filterCount = chips.filter((c) => c.onRemove).length;

  return (
    <div className="space-y-3">
      {/* Ligne 1 : la recherche. Sur téléphone, l'ancienne barre empilait
          recherche, tri, vue, statut et un volet replié avant le premier
          jeu : sur un iPhone, deux jeux visibles sans défiler. */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Chercher un jeu"
            aria-label="Chercher dans ta ludothèque"
            className="pl-9"
          />
        </div>

        {/* Dès la tablette, le tri reste à portée de clic : on change
            d'ordre plus souvent qu'on n'affine un filtre. */}
        <div className="hidden md:block">
          {sortSelect(initial.sort, (sort) => pushParams({ sort }))}
        </div>
      </div>

      {/* Ligne 2 : les pastilles. Sur téléphone elles défilent du pouce,
          bord à bord ; dès la tablette, elles s'enroulent. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => openPanel()}
          aria-label={
            filterCount > 0
              ? `Filtres, ${filterCount} actif${filterCount > 1 ? "s" : ""}`
              : "Filtres"
          }
          className={cn(CHIP, "border-field bg-card font-semibold hover:bg-muted")}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Filtres
          {filterCount > 0 ? (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
              {filterCount}
            </span>
          ) : null}
        </button>

        {chips.map((chip) =>
          chip.onRemove ? (
            <span
              key={chip.key}
              className={cn(CHIP, "gap-0 border-foreground bg-foreground p-0 text-background")}
            >
              <button
                type="button"
                onClick={() => openPanel(chip.section)}
                className="h-full rounded-l-full pl-3 pr-1.5"
              >
                {chip.label}
              </button>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Retirer le filtre ${chip.label}`}
                className="flex h-full items-center rounded-r-full pl-1 pr-2.5"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </span>
          ) : (
            <button
              key={chip.key}
              type="button"
              onClick={() => openPanel(chip.section)}
              className={cn(
                CHIP,
                "border-input bg-card text-foreground hover:bg-muted",
                chip.mobileOnly && "md:hidden",
              )}
            >
              {chip.label}
              <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
            </button>
          ),
        )}

        {filterCount > 1 ? (
          <button
            type="button"
            onClick={resetAll}
            className="h-9 shrink-0 px-2 text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            Tout effacer
          </button>
        ) : null}
      </div>

      {/* Ligne 3 : quoi afficher, et comment. */}
      <div className="flex items-center gap-2">
        {hideStatusToggle ? (
          <div className="flex-1" />
        ) : (
          <ChoiceGroup
            label="Afficher"
            value={initial.status}
            options={STATUS_OPTIONS}
            onChange={(status) => pushParams({ status })}
            // À 375 px, trois parts égales laissaient « Collection » coller
            // aux bords : chaque bouton prend la largeur de son libellé.
            className="flex min-w-0 flex-1 gap-1"
            itemClassName="w-auto flex-auto px-1.5"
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
          {/* L'étagère est une page plein écran : un lien, qui emporte la
              recherche et les filtres (l'étagère ne range que la
              collection, d'où le statut remis à « tout »). */}
          <Link
            href={libraryHref(
              { ...initial, q, view: "grid", status: "all" },
              "/shelf",
            )}
            aria-label="Vue étagère"
            title="Vue étagère"
            className={cn(VIEW_BUTTON, VIEW_BUTTON_OFF)}
          >
            <LibraryBig className="size-4" />
          </Link>
        </div>
      </div>

      <Dialog
        open={panelOpen}
        onOpenChange={(open) => (open ? openPanel() : closePanel())}
        onOpenChangeComplete={showFocusSection}
      >
        {/* Sur téléphone, le panneau monte du bas de l'écran, sous le
            pouce ; dès sm, il redevient une fenêtre centrée. */}
        <DialogContent sheet>
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>Filtres</DialogTitle>
          </DialogHeader>

          <div className="divide-y overflow-y-auto px-4">
            {/* Dans l'ordre des pastilles : ce qu'on règle le plus
                souvent (combien on est, combien de temps) d'abord. */}
            <NumberChoice
              id="filtre-players"
              title="Joueurs"
              legend="Nombre de joueurs"
              defaultOpen={startsOpen("players", panelStart.players != null)}
              value={draft.players}
              options={PLAYER_OPTIONS}
              format={(n) => String(n)}
              describe={(n) => `${n} joueur${n > 1 ? "s" : ""}`}
              onChange={(v) => editDraft({ players: v })}
            />
            <NumberChoice
              id="filtre-duration"
              title="Durée"
              legend="Durée maximale"
              defaultOpen={startsOpen("duration", panelStart.maxDuration != null)}
              value={draft.maxDuration}
              options={DURATION_OPTIONS}
              format={(n) => `≤ ${n} min`}
              onChange={(v) => editDraft({ maxDuration: v })}
            />
            <NumberChoice
              id="filtre-complexity"
              title="Complexité"
              legend="Complexité maximale"
              hint="Échelle BGG, de 1 (léger) à 5 (expert)."
              defaultOpen={startsOpen(
                "complexity",
                panelStart.maxComplexity != null,
              )}
              value={draft.maxComplexity}
              options={COMPLEXITY_OPTIONS}
              format={(n) => `≤ ${formatComplexity(n)}`}
              onChange={(v) => editDraft({ maxComplexity: v })}
            />
            <NumberChoice
              id="filtre-rating"
              title="Ma note"
              legend="Ma note minimale"
              defaultOpen={startsOpen("rating", panelStart.minRating != null)}
              value={draft.minRating}
              options={RATING_OPTIONS}
              format={(n) => `${"★".repeat(n)} et +`}
              describe={(n) => `${n} étoile${n > 1 ? "s" : ""} et plus`}
              onChange={(v) => editDraft({ minRating: v })}
            />

            {/* Tags groupés par catégorie, chacune repliable à son tour :
                ouverte d'office si elle a un tag coché. */}
            {availableTypes.length > 0 ? (
              <FilterSection
                id="filtre-tags"
                title="Tags"
                value={
                  draft.typeIds.length > 0 ? String(draft.typeIds.length) : null
                }
                defaultOpen={startsOpen("tags", panelStart.typeIds.length > 0)}
              >
                <p className="text-xs text-muted-foreground">
                  Un jeu doit avoir tous les tags cochés.
                </p>
                {/* Un filet à gauche : les catégories sont DANS « Tags ». */}
                <div className="border-l pl-3">
                  {CATEGORY_ORDER.map((cat) => {
                    const tagsInCat = availableTypes.filter(
                      (t) => t.category === cat,
                    );
                    if (tagsInCat.length === 0) return null;
                    const checked = tagsInCat.filter((t) =>
                      draft.typeIds.includes(t.id),
                    ).length;
                    return (
                      <details
                        key={cat}
                        open={tagsInCat.some((t) =>
                          panelStart.typeIds.includes(t.id),
                        )}
                        className="group/cat"
                      >
                        <summary className={cn(SUMMARY, "min-h-10 text-sm")}>
                          <span>
                            {CATEGORY_EMOJIS[cat]} {CATEGORY_LABELS[cat]}
                          </span>
                          {checked > 0 ? (
                            <span className="text-muted-foreground tabular-nums">
                              · {checked}
                            </span>
                          ) : null}
                          <ChevronDown
                            className="ml-auto size-4 shrink-0 text-muted-foreground transition group-open/cat:rotate-180"
                            aria-hidden
                          />
                        </summary>
                        <div
                          role="group"
                          aria-label={CATEGORY_LABELS[cat]}
                          className="flex flex-wrap gap-1.5 pb-2"
                        >
                          {tagsInCat.map((t) => {
                            const isChecked = draft.typeIds.includes(t.id);
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => toggleTag(t.id)}
                                aria-pressed={isChecked}
                                className={cn(OPTION, isChecked ? OPTION_ON : OPTION_OFF)}
                              >
                                {t.emoji ? `${t.emoji} ` : ""}
                                {t.name}
                              </button>
                            );
                          })}
                        </div>
                      </details>
                    );
                  })}
                </div>
              </FilterSection>
            ) : null}

            {/* Section "Type" : extensions ou non. Au futur on pourra y ajouter
                d'autres flags binaires (wishlist mixte, expansions, etc.). */}
            <FilterSection
              title="Type"
              value={draft.hideExtensions ? "Sans extensions" : null}
              defaultOpen={panelStart.hideExtensions}
            >
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.hideExtensions}
                  onChange={(e) =>
                    editDraft({ hideExtensions: e.target.checked })
                  }
                  className="size-4 rounded border-input accent-primary"
                />
                <span>Masquer les extensions</span>
              </label>
            </FilterSection>

            <FilterSection
              id="filtre-sort"
              title="Trier"
              value={
                draft.sort !== DEFAULT_LIBRARY_SORT ? SORT_LABELS[draft.sort] : null
              }
              defaultOpen={startsOpen(
                "sort",
                panelStart.sort !== DEFAULT_LIBRARY_SORT,
              )}
              className="md:hidden"
            >
              {sortSelect(draft.sort, (sort) => editDraft({ sort }))}
            </FilterSection>
          </div>

          <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDraft(EMPTY_DRAFT)}
              disabled={sameDraft(draft, EMPTY_DRAFT)}
              className="text-muted-foreground"
            >
              Tout effacer
            </Button>
            {/* Compté en direct sur le brouillon : on sait avant de
                fermer si le réglage laisse encore des jeux. */}
            <Button type="button" onClick={closePanel} aria-live="polite">
              {draftCount === 0
                ? "Aucun jeu"
                : `Voir ${draftCount} jeu${draftCount > 1 ? "x" : ""}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Une pastille de la ligne des filtres : 36 px, ronde, sans retour à la ligne. */
const CHIP =
  "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-medium transition motion-safe:active:scale-97";

/** Titre d'une section repliable du panneau (et d'une catégorie de tags). */
const SUMMARY =
  "flex cursor-pointer list-none items-center gap-1.5 select-none [&::-webkit-details-marker]:hidden";

/** Une option du panneau (nombre ou tag) : 40 px de haut, pour le pouce. */
const OPTION =
  "min-h-10 min-w-11 rounded-lg border px-3 text-sm tabular-nums transition motion-safe:active:scale-97";
const OPTION_ON = "border-foreground bg-foreground font-semibold text-background";
const OPTION_OFF = "border-input bg-card hover:bg-muted";

const VIEW_BUTTON =
  "inline-flex size-10 items-center justify-center rounded-md transition md:size-8";
const VIEW_BUTTON_ON = "bg-background text-foreground shadow-sm";
const VIEW_BUTTON_OFF = "text-muted-foreground hover:text-foreground";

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
      className={cn(VIEW_BUTTON, active ? VIEW_BUTTON_ON : VIEW_BUTTON_OFF)}
    >
      {children}
    </button>
  );
}

type FilterSectionProps = {
  /** Ancre visée par la pastille correspondante. */
  id?: string;
  title: string;
  /** Valeur choisie, affichée après le titre (« Joueurs · 4 »). */
  value: string | null;
  defaultOpen: boolean;
  className?: string;
  children: React.ReactNode;
};

/**
 * Une section du panneau, repliable : <details> natif, sans état. `open`
 * ne change pas tant que le panneau reste ouvert (cf. panelStart), React
 * ne vient donc jamais contredire le toucher.
 */
function FilterSection({
  id,
  title,
  value,
  defaultOpen,
  className,
  children,
}: FilterSectionProps) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className={cn("group/section scroll-mt-4", className)}
    >
      <summary className={cn(SUMMARY, "min-h-12 font-medium")}>
        <span>{title}</span>
        {value ? (
          <span className="min-w-0 truncate font-normal text-muted-foreground tabular-nums">
            · {value}
          </span>
        ) : null}
        <ChevronDown
          className="ml-auto size-4 shrink-0 text-muted-foreground transition group-open/section:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="space-y-2 pb-4">{children}</div>
    </details>
  );
}

type NumberChoiceProps<T extends number> = {
  id: string;
  /** Titre court de la section (« Joueurs »). */
  title: string;
  /** Nom du groupe de boutons, lu par les lecteurs d'écran. */
  legend: string;
  /** Précision sous le titre, quand l'échelle ne va pas de soi. */
  hint?: string;
  defaultOpen: boolean;
  value: T | null;
  options: T[];
  /** Texte du bouton (et de la valeur dans le titre). */
  format: (v: T) => string;
  /** Texte lu par les lecteurs d'écran, quand le bouton est trop court. */
  describe?: (v: T) => string;
  onChange: (v: T | null) => void;
};

/**
 * Un choix parmi des valeurs, en boutons : « Tous » puis chaque valeur.
 * Toucher la valeur déjà choisie revient à « Tous ».
 */
function NumberChoice<T extends number>({
  id,
  title,
  legend,
  hint,
  defaultOpen,
  value,
  options,
  format,
  describe,
  onChange,
}: NumberChoiceProps<T>) {
  return (
    <FilterSection
      id={id}
      title={title}
      value={value == null ? null : format(value)}
      defaultOpen={defaultOpen}
    >
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <div role="group" aria-label={legend} className="flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-pressed={value == null}
          onClick={() => onChange(null)}
          className={cn(OPTION, value == null ? OPTION_ON : OPTION_OFF)}
        >
          Tous
        </button>
        {options.map((opt) => {
          const on = value === opt;
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={on}
              aria-label={describe?.(opt)}
              onClick={() => onChange(on ? null : opt)}
              className={cn(OPTION, on ? OPTION_ON : OPTION_OFF)}
            >
              {format(opt)}
            </button>
          );
        })}
      </div>
    </FilterSection>
  );
}
