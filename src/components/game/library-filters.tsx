// Filtres + recherche pour la bibliothèque.
//
// Mise en page (pensée d'abord pour le téléphone) : la page sert d'abord
// à parcourir sa collection, alors la barre tient sur UNE ligne.
//   - Ligne 1 : recherche et « Filtres » (nombre de critères actifs).
//     Étagère, tri, vue et envies sont dans le brouillon sur téléphone ; les
//     commandes directes du catalogue restent présentes dès md.
//   - Ligne 2, seulement s'il y en a : les filtres actifs, à l'encre,
//     avec une croix pour les retirer d'un geste ; toucher leur libellé
//     rouvre le panneau sur leur section.
//   - Panneau « Filtres » : joueurs, durée, complexité, note, tags, extensions,
//     et les commandes de parcours sur téléphone — monte du bas de l'écran.
//     Chaque section s'y replie (<details>) et son titre dit la valeur
//     choisie (« Joueurs · 4 ») : on voit tout le réglage d'un coup d'œil.
//
// State : tout dans l'URL via router.replace (no scroll). Re-render
// Server Component à chaque change → applyLibraryFilters côté serveur.
//
// Sauf DANS le panneau : on y coche dans un brouillon local, qui réagit
// tout de suite, et l'URL n'est mise à jour qu'une fois, sur validation.
// Avant, chaque case relançait tout l'accueil côté serveur (9 requêtes)
// et ne paraissait cochée qu'au retour : le panneau semblait lent.
//
// Choix design :
//   - Panneau en Dialog (Base UI) : piège le focus, se ferme à Échap et
//     au toucher du fond — ce qu'un <details> ne faisait pas.
//   - « Voir les jeux » valide le brouillon. Annuler, Échap, la croix et
//     le fond ferment sans appliquer ; les pastilles retirent aussitôt.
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

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  LayoutGrid,
  Rows3,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { GameTypeCategory } from "@prisma/client";
import { Input } from "@/components/ui/input";
import { LIBRARY_TOOLBAR, LIBRARY_CONTROLS } from "@/components/library/library-layout";
import { buildEnvies } from "@/lib/envies";
import { isFocusShelf, SHELVES, type ShelfKey } from "@/lib/library-shelves";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CATEGORY_EMOJIS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
} from "@/lib/default-game-types";
import { cn } from "@/lib/utils";
import { formatRating, RATING_VALUES } from "@/lib/rating";
import {
  createLibrarySearch,
  editLibrarySearch,
  reconcileLibrarySearch,
  restoreLibrarySearch,
  submitLibrarySearch,
  librarySearchTarget,
} from "@/lib/library-search";
import {
  applyLibraryFilters,
  DEFAULT_LIBRARY_SORT,
  parseLibraryFilters,
  parseGuestLibraryFilters,
  isGuestLibrarySort,
  type FilterFacet,
  type LibraryFilterValues,
  type LibrarySort,
} from "@/lib/library-filters";

const PLAYER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20];
const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];
const COMPLEXITY_OPTIONS = [1.5, 2, 2.5, 3, 3.5, 4, 5];
const RATING_OPTIONS = [...RATING_VALUES].reverse();

const SCOPE_OPTIONS = ["collection", "bientot", "disponibles", "decouverte", "prets", "extensions", "ressortir"] as const;
const SELECT_CLASS = "min-h-11 w-full min-w-0 rounded-lg border border-field bg-card px-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring";

// L'ordre des clés est celui du menu : le tri par défaut en premier.
const SORT_LABELS: Record<LibrarySort, string> = {
  note: "Mes préférés d'abord",
  nom: "Nom (A→Z)",
  dormance: "Les oubliés d'abord",
  bgg: "Mieux notés sur BGG",
  parties: "Plus joués d'abord",
  joueurs: "Nombre de joueurs",
  duree: "Les plus courts d'abord",
  complexite: "Les plus légers d'abord",
  age: "Âge minimum",
  prix: "Les plus chers d'abord",
  rangement: "Par rangement",
};

type AvailableType = {
  id: string;
  name: string;
  category: GameTypeCategory;
  emoji: string | null;
};

/** Sections du panneau qu'une pastille peut ouvrir directement. */
type PanelSection =
  "players" | "duration" | "complexity" | "rating" | "tags" | "type";

/** Complexité BGG à la française : 2,5 et non 2.5. */
function formatComplexity(n: number): string {
  return n.toLocaleString("fr-FR");
}

/** Critères et commandes de parcours éditables dans le brouillon R41. */
type PanelDraft = Pick<
  LibraryFilterValues,
  | "players"
  | "maxDuration"
  | "maxComplexity"
  | "minRating"
  | "typeIds"
  | "hideExtensions"
  | "shelf" | "sort" | "view" | "minComplexity" | "knownOnly" | "incomplete"
>;

const EMPTY_DRAFT: PanelDraft = {
  players: null,
  maxDuration: null,
  maxComplexity: null,
  minRating: null,
  typeIds: [],
  hideExtensions: false,
  shelf: undefined, sort: DEFAULT_LIBRARY_SORT, view: "grid",
  minComplexity: null, knownOnly: false, incomplete: false,
};

function draftFrom(v: LibraryFilterValues): PanelDraft {
  return {
    players: v.players,
    maxDuration: v.maxDuration,
    maxComplexity: v.maxComplexity,
    minRating: v.minRating,
    typeIds: v.typeIds,
    hideExtensions: v.hideExtensions,
    shelf: v.shelf, sort: v.sort, view: v.view,
    minComplexity: v.minComplexity, knownOnly: v.knownOnly, incomplete: v.incomplete,
  };
}

function sameDraft(a: PanelDraft, b: PanelDraft): boolean {
  return (
    a.shelf === b.shelf && a.sort === b.sort && a.view === b.view &&
    a.minComplexity === b.minComplexity && a.knownOnly === b.knownOnly && a.incomplete === b.incomplete &&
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
   * Les jeux qui passent la recherche, réduits à ce que
   * lisent les filtres : le panneau les compte en direct.
   */
  facets: Record<ShelfKey, FilterFacet[]>;
  incompleteCount: number;
  /** Résultats confirmés par le serveur, sous le champ et non dans le titre. */
  statusLabel: string;
  guest?: boolean;
};

export function LibraryFilters({
  initial,
  availableTypes,
  facets,
  incompleteCount,
  statusLabel,
  guest = false,
}: Props) {
  const router = useRouter();
  const parse = guest ? parseGuestLibraryFilters : parseLibraryFilters;
  const sorts = Object.entries(SORT_LABELS).filter(([key]) => !guest || isGuestLibrarySort(key as LibrarySort));
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  // Même file de confirmations que pour la saisie, mais pour l'URL entière.
  // Si le filtre F est en vol quand l'utilisateur tape Q, le replace de Q
  // doit partir de F (pas de l'ancienne URL encore affichée par le serveur).
  const [paramsState, setParamsState] = useState(() => createLibrarySearch(queryString));
  const currentParams = reconcileLibrarySearch(paramsState, queryString);
  if (currentParams !== paramsState) setParamsState(currentParams);
  const requestedParams = librarySearchTarget(currentParams);

  // Le serveur peut livrer une recherche intermédiaire après une nouvelle
  // frappe. Un retour de notre propre navigation confirme les résultats,
  // mais ne remplace jamais le brouillon de l'utilisateur.
  const [search, setSearch] = useState(() => createLibrarySearch(initial.q));
  const currentSearch = reconcileLibrarySearch(search, initial.q);
  if (currentSearch !== search) setSearch(currentSearch);
  const q = currentSearch.draft;
  const searchTarget = librarySearchTarget(currentSearch);

  function setQ(value: string) {
    setSearch((state) => editLibrarySearch(state, value));
  }

  // Back/forward reste une navigation explicite, même si sa query est
  // identique à une requête qui était encore en vol.
  useEffect(() => {
    function restoreHistory() {
      const params = new URLSearchParams(window.location.search);
      setParamsState((state) => restoreLibrarySearch(state, params.toString()));
      const query = params.get("q") ?? "";
      setSearch((state) => restoreLibrarySearch(state, query));
    }
    window.addEventListener("popstate", restoreHistory);
    return () => window.removeEventListener("popstate", restoreHistory);
  }, []);
  // La recherche reste sticky, mais les titres des groupes doivent se
  // caler sous sa hauteur RÉELLE (statut, pastilles, encoche, zoom…). Une
  // mesure locale, sans setState ni écoute du scroll : rien ne remonte la
  // recherche ni ne modifie la grille pendant la frappe.
  const toolbarRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const toolbar = toolbarRef.current;
    const page = toolbar?.closest<HTMLElement>("[data-library-page]");
    if (!toolbar || !page) return;
    const measure = () => {
      page.style.setProperty("--library-toolbar-height", `${Math.ceil(toolbar.getBoundingClientRect().height)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(toolbar, { box: "border-box" });
    return () => {
      observer.disconnect();
      page.style.removeProperty("--library-toolbar-height");
    };
  }, []);
  const searchInput = useRef<HTMLInputElement>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const panelTrigger = useRef<HTMLButtonElement | null>(null);
  // Section vers laquelle défiler à l'ouverture (pastille touchée).
  const [focusSection, setFocusSection] = useState<PanelSection | null>(null);
  // Réglage à l'ouverture du panneau : décide des sections dépliées. Le
  // Dialog démonte son contenu à la fermeture, chaque ouverture repart donc
  // de là.
  const [panelStart, setPanelStart] = useState<PanelDraft>(() =>
    draftFrom(initial),
  );
  // Brouillon du panneau : copié depuis l'URL à l'ouverture, appliqué
  // uniquement par l'action explicite de validation.
  const [draft, setDraft] = useState<PanelDraft>(() => draftFrom(initial));
  const draftChanged = !sameDraft(draft, panelStart);
  const searchPending = q !== initial.q || requestedParams !== queryString;
  // Le compte du bouton suit le brouillon. La recherche est déjà
  // appliquée aux facettes : on la neutralise ici.
  const draftValues = { ...initial, ...draft, q: "" };
  const draftFacets = facets[draft.shelf ?? "collection"];
  const draftCount = applyLibraryFilters(draftFacets, draftValues).length;
  const draftEnvies = panelOpen ? buildEnvies(draftFacets, availableTypes, draftValues) : [];
  const resetDraft = { ...EMPTY_DRAFT, shelf: draft.shelf, sort: draft.sort, view: draft.view };

  function openPanel(section: PanelSection | null = null, trigger: HTMLButtonElement | null = null) {
    // Une confirmation de filtre peut encore être en vol : réouvrir son
    // brouillon à la dernière demande, pas à l'ancienne URL serveur.
    const current = new URLSearchParams(requestedParams);
    const values = draftFrom(parse(Object.fromEntries(current)));
    panelTrigger.current = trigger ?? filterTrigger.current;
    setDraft(values);
    setPanelStart(values);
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

  function cancelPanel() {
    setPanelOpen(false);
  }

  function applyPanel() {
    setPanelOpen(false);
    if (draftChanged) {
      // Une pastille peut disparaître quand les nouveaux filtres arrivent.
      // Le bouton Filtres est toujours là : aucun focus perdu dans ce cas.
      panelTrigger.current = filterTrigger.current;
      pushParams({
        players: draft.players,
        maxDuration: draft.maxDuration,
        maxComplexity: draft.maxComplexity,
        minRating: draft.minRating,
        tags: draft.typeIds,
        hideExt: draft.hideExtensions,
        minComplexity: draft.minComplexity,
        knownOnly: draft.knownOnly,
        incomplet: draft.incomplete,
        ...(draft.shelf !== panelStart.shelf ? { shelf: draft.shelf ?? null } : {}),
        ...(draft.sort !== panelStart.sort ? { sort: draft.sort } : {}),
        ...(draft.view !== panelStart.view ? { view: draft.view } : {}),
      }, draft.shelf !== panelStart.shelf ? "push" : "replace");
    }
  }

  function editDraft(next: Partial<PanelDraft>) {
    setDraft((d) => ({ ...d, ...next }));
  }

  /**
   * Pousse de nouveaux query params dans l'URL. Les clés non incluses dans
   * `next` sont préservées. Les valeurs nulles/vides effacent la clé.
   */
  const pushParams = useCallback((
    next: Partial<{
      q: string;
      players: number | null;
      maxDuration: number | null;
      maxComplexity: number | null;
      minComplexity: number | null;
      minRating: number | null;
      tags: string[];
      incomplet: boolean;
      knownOnly: boolean;
      hideExt: boolean;
      view: "grid" | "table";
      sort: LibrarySort;
      shelf: ShelfKey | null;
    }>,
    navigation: "replace" | "push" = "replace",
  ) => {
    const sp = new URLSearchParams(requestedParams);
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
    // Le brouillon de recherche est également emporté si l’utilisateur
    // change de filtre ou de vue avant la fin du debounce.
    const query = next.q ?? q;
    apply("q", query);
    if ("shelf" in next) apply("rayon", next.shelf);
    if ("players" in next) apply("players", next.players);
    if ("maxDuration" in next) apply("maxDuration", next.maxDuration);
    if ("maxComplexity" in next) apply("maxComplexity", next.maxComplexity);
    if ("minComplexity" in next) apply("minComplexity", next.minComplexity);
    if ("minRating" in next) {
      sp.delete("minRating"); // ancien lien sur 5
      apply("minScore", next.minRating);
    }
    if ("tags" in next) apply("tags", next.tags);
    if ("incomplet" in next) apply("incomplet", next.incomplet);
    // « connus » ne précise que la durée max et la complexité max : sans
    // elles, il ne reste pas dans l'adresse (cf. libraryHref).
    if ("knownOnly" in next) apply("connus", next.knownOnly);
    if (!sp.has("maxDuration") && !sp.has("maxComplexity")) sp.delete("connus");
    if ("hideExt" in next) apply("hideExt", next.hideExt);
    // Tri par défaut → param omis, comme pour la vue.
    // Changer de tri repart dans le sens habituel.
    if ("sort" in next) {
      apply("sort", next.sort === DEFAULT_LIBRARY_SORT ? null : next.sort);
      apply("ordre", null);
    }
    // grille = défaut → on omet le param ; le tableau est explicite.
    if ("view" in next) apply("view", next.view === "grid" ? null : next.view);
    const qs = sp.toString();
    setParamsState((state) => submitLibrarySearch(state, qs));
    setSearch((state) => submitLibrarySearch(state, query));
    const href = qs ? `${pathname}?${qs}` : pathname;
    if (guest) { if (navigation === "push") window.location.assign(href); else window.location.replace(href); }
    else if (navigation === "push") router.push(href, { scroll: false });
    else router.replace(href, { scroll: false });
  }, [pathname, q, requestedParams, router, guest]);

  // Le délai suit la dernière frappe et les params courants. Comparer à
  // la dernière recherche demandée (et non seulement au serveur) permet
  // aussi d'annuler une requête en vol en revenant au texte d'origine.
  useEffect(() => {
    if (guest || q === searchTarget) return;
    const timeout = setTimeout(() => pushParams({ q }), 300);
    return () => clearTimeout(timeout);
  }, [q, searchTarget, pushParams, guest]);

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
  // Les pastilles : uniquement les filtres actifs. Les pastilles vides
  // (« Joueurs », « Durée »…) faisaient une deuxième ligne permanente ;
  // leurs réglages sont dans le panneau, à un toucher de « Filtres ».
  type Chip = {
    key: string;
    label: string;
    section: PanelSection | null;
    onRemove: () => void;
    mobileOnly?: boolean;
  };
  const chips: Chip[] = [];
  if (initial.shelf && initial.shelf !== "collection") chips.push({
    key: "shelf", label: SHELVES[initial.shelf], section: null, mobileOnly: true,
    onRemove: () => pushParams({ shelf: null }, "push"),
  });
  if (initial.players != null) {
    chips.push({
      key: "players",
      label: `${initial.players} joueur${initial.players > 1 ? "s" : ""}`,
      section: "players",
      onRemove: () => pushParams({ players: null }),
    });
  }
  if (initial.maxDuration != null) {
    chips.push({
      key: "maxDuration",
      label: `≤ ${initial.maxDuration} min`,
      section: "duration",
      onRemove: () => pushParams({ maxDuration: null }),
    });
  }
  if (initial.maxComplexity != null) {
    chips.push({
      key: "maxComplexity",
      label: `Complexité ≤ ${formatComplexity(initial.maxComplexity)}`,
      section: "complexity",
      onRemove: () => pushParams({ maxComplexity: null }),
    });
  }
  if (initial.minComplexity != null) {
    chips.push({
      key: "minComplexity",
      label: `Complexité ≥ ${formatComplexity(initial.minComplexity)}`,
      section: "complexity",
      onRemove: () => pushParams({ minComplexity: null }),
    });
  }
  if (initial.minRating != null) {
    chips.push({
      key: "minRating",
      label: `${formatRating(initial.minRating)} et +`,
      section: "rating",
      onRemove: () => pushParams({ minRating: null }),
    });
  }
  for (const t of selectedTags) {
    chips.push({
      key: `tag-${t.id}`,
      label: `${t.emoji ? `${t.emoji} ` : ""}${t.name}`,
      section: "tags",
      onRemove: () => removeTag(t.id),
    });
  }
  if (initial.incomplete) {
    chips.push({
      key: "incomplete",
      label: "Fiches à compléter",
      section: null,
      onRemove: () => pushParams({ incomplet: false }),
    });
  }
  if (initial.hideExtensions) {
    chips.push({
      key: "hideExt",
      label: "Sans extensions",
      section: "type",
      onRemove: () => pushParams({ hideExt: false }),
    });
  }
  // L'étagère, le tri et la vue sont des commandes de parcours, pas des
  // filtres : effacer les critères ne les modifie pas.
  function resetFilters() {
    pushParams({ players: null, maxDuration: null, maxComplexity: null, minComplexity: null,
      minRating: null, tags: [], incomplet: false, hideExt: false });
  }

  function changeShelf(shelf: ShelfKey) {
    pushParams({
      shelf: shelf === "collection" ? null : shelf,
      ...(shelf === "extensions" || shelf === "bientot" ? { hideExt: false } : {}),
      ...(shelf === "bientot" ? { view: "grid" as const } : {}),
    }, "push");
  }

  // La dernière demande reste affichée pendant le RSC : changer de vue
  // ou d'étagère puis taper ne ramène pas les anciennes commandes.
  const requested = parse(Object.fromEntries(new URLSearchParams(requestedParams)));
  const scope = isFocusShelf(requested.shelf) ? "bientot" : requested.shelf ?? "collection";

  const filterCount = chips.length;
  const desktopFilterCount = chips.filter(c => !c.mobileOnly).length;

  return (
    <>
    {/* Collée en haut de l'écran : on doit pouvoir chercher ou filtrer sans
    // remonter tout le tableau. Fond plein, pas de flou : sur iPhone, flouter
    // ce qui défile dessous rendait le défilement saccadé. */}
    <div
      ref={toolbarRef}
      data-library-toolbar
      className={LIBRARY_TOOLBAR}
    >
      {/* La recherche principale garde la même boîte : seules les
          données et les filtres changent après les réponses du serveur. */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchInput}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Chercher"
            aria-label={guest ? "Chercher dans la ludothèque" : "Chercher dans ta ludothèque"}
            maxLength={guest ? 100 : undefined}
            onKeyDown={guest ? e => { if(e.key === "Enter" && !e.nativeEvent.isComposing){ e.preventDefault();pushParams({q}); } } : undefined}
            className="h-12 pl-9 pr-12 [&::-webkit-search-cancel-button]:appearance-none"
          />
          <button type="button" aria-label="Effacer la recherche" disabled={!q}
            className={cn("absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted", !q && "invisible")}
            onClick={() => { setQ(""); if(guest) pushParams({q:""}); else searchInput.current?.focus(); }}>
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {guest && <Button type="button" variant="outline" aria-label="Chercher" className="min-h-12" onClick={()=>pushParams({q})}><Search aria-hidden /></Button>}
        <button
          type="button"
          ref={filterTrigger}
          aria-haspopup="dialog"
          aria-expanded={panelOpen}
          onClick={(event) => openPanel(null, event.currentTarget)}
          className={cn(
            CHIP,
            "h-12 rounded-lg border-field bg-card px-2 font-semibold hover:bg-muted",
          )}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Filtres
          {/* Réserver la place du nombre, même à zéro : la recherche ne
              rétrécit pas quand le dernier filtre arrive ou est retiré. */}
          <span aria-hidden={filterCount === 0} className={cn(
            "inline-flex min-w-6 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground tabular-nums",
            filterCount === 0 && "invisible", desktopFilterCount === 0 && "md:invisible",
          )}>
            <span className="md:hidden">{filterCount}<span className="sr-only">{filterCount > 1 ? " actifs" : " actif"}</span></span>
            <span className="hidden md:inline">{desktopFilterCount}<span className="sr-only">{desktopFilterCount > 1 ? " actifs" : " actif"}</span></span>
          </span>
        </button>

      </div>

      {/* Ligne 2, seulement si des filtres sont actifs. Sur téléphone, les
          pastilles défilent du pouce, bord à bord ; dès la tablette, elles
          s'enroulent. */}
      {chips.length > 0 ? (
        <div className={cn("-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden", desktopFilterCount === 0 && "md:hidden")}>
          {chips.map((chip) => (
            <span
              key={chip.key}
              className={cn(
                CHIP,
                "gap-0 border-foreground bg-foreground p-0 text-background",
                chip.mobileOnly && "md:hidden",
              )}
            >
              <button
                type="button"
                onClick={(event) => openPanel(chip.section, event.currentTarget)}
                className="min-h-11 rounded-l-full pl-3 pr-1.5"
              >
                {chip.label}
              </button>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Retirer le filtre ${chip.label}`}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-r-full px-2"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </span>
          ))}

          {chips.length > 1 ? (
            <button
              type="button"
              onClick={resetFilters}
              className={cn("min-h-11 shrink-0 px-2 text-sm text-muted-foreground underline-offset-4 hover:underline", desktopFilterCount <= 1 && "md:hidden")}
            >
              Effacer les filtres
            </button>
          ) : null}
        </div>
      ) : null}

      <p data-library-search-status role="status" className="min-h-5 text-sm leading-5 text-muted-foreground tabular-nums">
        {searchPending ? guest ? "Valide la recherche pour afficher les résultats." : "Recherche en cours…" : statusLabel}
      </p>

    </div>

    <nav aria-label="Rayons de la ludothèque" className={LIBRARY_CONTROLS}>
      <label className="flex min-w-0 items-center gap-2 sm:flex-1 sm:max-w-xs">
        <span className="shrink-0 text-sm font-medium text-muted-foreground">Étagère</span>
        <select aria-label="Étagère" value={scope} onChange={(event) => changeShelf(event.target.value as ShelfKey)} className={SELECT_CLASS}>
          {SCOPE_OPTIONS.filter(key => !guest || key === "collection" || key === "extensions").map(key => <option key={key} value={key}>{key === "ressortir" ? "Jeux oubliés / à ressortir" : SHELVES[key]}</option>)}
        </select>
      </label>
      <div className="flex min-w-0 items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0 text-sm font-medium text-muted-foreground">Tri</span>
          <select aria-label="Trier les jeux" value={requested.sort} onChange={(event) => pushParams({ sort: event.target.value as LibrarySort })} className={SELECT_CLASS}>
            {sorts.map(([key, label]) => <option key={key} value={key}>{guest && key === "note" ? "Préférés de l’hôte" : label}</option>)}
          </select>
        </label>
        <div role="group" aria-label="Affichage" className="flex shrink-0 gap-1">
          {([ ["grid", "Vue grille", LayoutGrid], ["table", "Vue liste", Rows3] ] as const).map(([value, name, Icon]) => (
            <Button key={value} type="button" size="icon" variant="quiet" aria-label={name} title={name}
              aria-pressed={requested.view === value} onClick={() => pushParams({ view: value })}
              className={cn("border border-field bg-card", requested.view === value && "border-primary bg-muted text-primary")}>
              <Icon aria-hidden />
            </Button>
          ))}
        </div>
      </div>
    </nav>

      <Dialog
        open={panelOpen}
        onOpenChange={(open) => (open ? openPanel() : cancelPanel())}
        onOpenChangeComplete={showFocusSection}
      >
        {/* Sur téléphone, le panneau monte du bas de l'écran, sous le
            pouce ; dès sm, il redevient une fenêtre centrée. */}
        <DialogContent
          sheet
          className="h-[min(32rem,85dvh)]"
          finalFocus={() => panelTrigger.current?.isConnected ? panelTrigger.current : filterTrigger.current}
        >
          <DialogHeader className="shrink-0 border-b px-4 py-3">
            <DialogTitle>Filtres<span className="md:hidden"> et affichage</span></DialogTitle>
            <DialogDescription className="sr-only">Modifie les critères puis valide pour voir les jeux. Annuler conserve les filtres actuels.</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain px-4">
            <section className="space-y-3 py-3 md:hidden" aria-label="Affichage du catalogue">
              <label className="block space-y-1">
                <span className="block text-sm font-semibold">Étagère</span>
                <select aria-label="Étagère" value={draft.shelf ?? "collection"} className={SELECT_CLASS}
                  onChange={event => {
                    const shelf = event.target.value as ShelfKey;
                    editDraft({ shelf: shelf === "collection" ? undefined : shelf,
                      ...(shelf === "extensions" || isFocusShelf(shelf) ? { hideExtensions: false } : {}),
                      ...(isFocusShelf(shelf) ? { view: "grid" } : {}) });
                  }}>
                  {Object.entries(SHELVES).filter(([key])=>!guest || key === "collection" || key === "extensions").map(([key,label]) => <option key={key} value={key}>{key === "ressortir" ? "Jeux oubliés / à ressortir" : label}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="block text-sm font-semibold">Tri</span>
                <select aria-label="Trier les jeux" value={draft.sort} className={SELECT_CLASS} onChange={event => editDraft({ sort:event.target.value as LibrarySort })}>
                  {sorts.map(([key,label]) => <option key={key} value={key}>{guest && key === "note" ? "Préférés de l’hôte" : label}</option>)}
                </select>
              </label>
              <div role="group" aria-label="Affichage" className="grid grid-cols-2 gap-2">
                {([["grid","Vue grille",LayoutGrid],["table","Vue liste",Rows3]] as const).map(([value,label,Icon]) => (
                  <Button key={value} type="button" variant="outline" aria-label={label} aria-pressed={draft.view === value}
                    onClick={() => editDraft({ view:value })} className={cn("min-h-11", draft.view === value && "border-primary bg-primary text-primary-foreground")}>
                    <Icon aria-hidden />{value === "grid" ? "Grille" : "Liste"}
                  </Button>
                ))}
              </div>
              {draftEnvies.length > 0 && <div>
                <p className="mb-2 text-sm font-semibold">Une envie ?</p>
                <div role="group" aria-label="Une envie ?" className="flex flex-wrap gap-1.5">
                  {draftEnvies.map(e => <button key={e.key} type="button" aria-pressed={e.active} className={cn(OPTION, e.active ? OPTION_ON : OPTION_OFF)}
                    onClick={() => setDraft(draftFrom(e.target))}>{e.emoji ? `${e.emoji} ` : ""}{e.label}{!e.active && !searchPending ? ` · ${e.count}` : ""}</button>)}
                </div>
              </div>}
              {incompleteCount > 0 && <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={draft.incomplete} className="size-4 accent-primary" onChange={e => editDraft({ incomplete:e.target.checked, ...(e.target.checked ? {hideExtensions:true} : {}) })} />
                Fiches à compléter ({incompleteCount})
              </label>}
            </section>
            {/* Ensuite, ce qu'on règle le plus souvent (combien on est,
                combien de temps). */}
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
              defaultOpen={startsOpen(
                "duration",
                panelStart.maxDuration != null,
              )}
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
            <FilterSection
              id="filtre-rating"
              title={guest ? "Note de l’hôte" : "Ma note"}
              defaultOpen={startsOpen("rating", panelStart.minRating != null)}
              value={draft.minRating == null ? null : `${formatRating(draft.minRating)} et +`}
            >
              <select
                aria-label={guest ? "Note minimale de l’hôte" : "Ma note minimale"}
                value={draft.minRating ?? ""}
                onChange={(event) => editDraft({
                  minRating: event.target.value === "" ? null : Number(event.target.value),
                })}
                className="min-h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Tous</option>
                {RATING_OPTIONS.map((n) => (
                  <option key={n} value={n}>{formatRating(n)} et +</option>
                ))}
              </select>
            </FilterSection>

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
                            className="ml-auto size-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-open/cat:rotate-180"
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
                                className={cn(
                                  OPTION,
                                  isChecked ? OPTION_ON : OPTION_OFF,
                                )}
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
                d'autres flags binaires. */}
            <FilterSection
              id="filtre-type"
              title="Type"
              value={draft.hideExtensions ? "Sans extensions" : null}
              defaultOpen={startsOpen("type", panelStart.hideExtensions)}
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

          </div>

          <div className="shrink-0 border-t px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDraft(resetDraft)}
                disabled={sameDraft(draft, resetDraft)}
                className="hidden text-muted-foreground md:inline-flex"
              >
                Tout effacer
              </Button>
              <Button type="button" variant="ghost" onClick={() => setDraft(EMPTY_DRAFT)} disabled={sameDraft(draft, EMPTY_DRAFT)} className="min-h-11 text-muted-foreground md:hidden">Tout effacer</Button>
              <Button type="button" variant="ghost" onClick={cancelPanel}>
                Annuler
              </Button>
            </div>
            {/* Les facettes suivent la dernière recherche confirmée. Ne
                pas annoncer un nombre périmé pendant une requête en vol. */}
            <Button className="mt-2 w-full" type="button" onClick={applyPanel} aria-live="polite">
              {searchPending
                ? "Appliquer les filtres"
                : draftCount === 0
                  ? "Aucun jeu"
                  : `Voir ${draftCount} jeu${draftCount > 1 ? "x" : ""}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Une pastille de la ligne des filtres : 36 px, ronde, sans retour à la ligne. */
const CHIP =
  "inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-medium transition motion-safe:active:scale-97";

/** Titre d'une section repliable du panneau (et d'une catégorie de tags). */
const SUMMARY =
  "flex cursor-pointer list-none items-center gap-1.5 select-none [&::-webkit-details-marker]:hidden";

/** Une option du panneau (nombre ou tag) : 40 px de haut, pour le pouce. */
const OPTION =
  "min-h-11 min-w-11 rounded-lg border px-3 text-sm tabular-nums transition motion-safe:active:scale-97";
const OPTION_ON =
  "border-foreground bg-foreground font-semibold text-background";
const OPTION_OFF = "border-input bg-card hover:bg-muted";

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
          className="ml-auto size-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-open/section:rotate-180"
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
