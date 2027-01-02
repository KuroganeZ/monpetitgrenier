// Sections repliables de la ludothèque : toucher un intertitre (« ★★★★
// On adore », « B »…) replie ou déplie sa section, en grille comme en
// liste. Un bouton « Tout replier / Tout déplier » agit sur toutes.
//
// L'état vit dans un contexte LOCAL à ce bloc (pas de state global) :
//   - LibraryFold enveloppe les résultats et connaît les sections ;
//   - FoldToggle est le bouton de l'intertitre ;
//   - FoldBody rend ses enfants, ou rien quand la section est repliée. Il
//     n'ajoute aucun élément autour : il marche aussi dans un <tbody> ;
//   - FoldAllButton replie ou déplie tout.
// Les intertitres et les jeux restent rendus par le serveur.
//
// Le navigateur retient les sections repliées, par tri (cf.
// lib/folded-sections.ts). Par défaut, tout est ouvert. Le serveur n'en
// sait rien : après un rechargement complet, les sections retenues se
// replient juste après le premier affichage.

"use client";

import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  foldedSectionsKey,
  parseFoldedSections,
  toggleFolded,
} from "@/lib/folded-sections";
import type { LibrarySort } from "@/lib/library-filters";
import { cn } from "@/lib/utils";

type FoldGroup = { key: string; gameIds: string[] };

type FoldState = {
  isFolded: (key: string) => boolean;
  toggle: (key: string, from: HTMLElement) => void;
  groupCount: number;
  allFolded: boolean;
  setAll: (folded: boolean) => void;
  /** Jeux des sections repliées : la sélection multiple les ignore. */
  hiddenGameIds: Set<string>;
};

const FoldContext = createContext<FoldState | null>(null);

/** null hors d'un LibraryFold : tout reste ouvert. */
export function useLibraryFold(): FoldState | null {
  return useContext(FoldContext);
}

function readStored(sort: LibrarySort): string | null {
  try {
    return window.localStorage.getItem(foldedSectionsKey(sort));
  } catch {
    return null;
  }
}

function writeStored(sort: LibrarySort, keys: string[]) {
  try {
    window.localStorage.setItem(foldedSectionsKey(sort), JSON.stringify(keys));
  } catch {
    // Navigation privée ou stockage plein : le repli marche quand même,
    // le navigateur ne s'en souviendra simplement pas.
  }
}

/**
 * Le localStorage est un état externe : useSyncExternalStore le lit sans
 * casser l'hydratation (instantané serveur = rien de replié). On n'écoute
 * que les AUTRES onglets ; dans celui-ci, l'état local prend le relais.
 */
function subscribeToStorage(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

type Props = {
  sort: LibrarySort;
  /** Les sections affichées, dans l'ordre, avec leurs jeux. */
  groups: FoldGroup[];
  children: React.ReactNode;
  persist?: boolean;
};

export function LibraryFold({ sort, groups, children, persist = true }: Props) {
  const stored = useSyncExternalStore(
    subscribeToStorage,
    () => persist ? readStored(sort) : null,
    () => null,
  );
  // Ce qu'on vient de toucher dans cet onglet. Il vaut pour son tri
  // seulement, et sert aussi quand le stockage est indisponible.
  const [touched, setTouched] = useState<{
    sort: LibrarySort;
    keys: string[];
  } | null>(null);
  const folded =
    touched?.sort === sort ? touched.keys : parseFoldedSections(stored);

  function save(keys: string[]) {
    setTouched({ sort, keys });
    if (persist) writeStored(sort, keys);
  }

  // Recalculé à chaque rendu : LibraryFold ne se redessine que quand le
  // repli ou les résultats changent, ce qui est le moment de le faire.
  const foldedSet = new Set(folded);
  const value: FoldState = {
    isFolded: (key) => foldedSet.has(key),
    toggle: (key, from) => {
      // Replier une section dont l'intertitre est collé en haut : sans
      // ce coup de pouce, on se retrouverait au milieu de la suivante.
      const section = from.closest<HTMLElement>("[data-fold-section]");
      const heading = from.closest("h3");
      const stuck =
        !foldedSet.has(key) && section != null &&
        (heading
          // Le titre de la grille reste collé plus bas que la recherche :
          // comparer leurs positions, pas seulement top < 0.
          ? getComputedStyle(heading).position === "sticky" &&
            section.getBoundingClientRect().top < heading.getBoundingClientRect().top
          // Le tableau conserve son comportement antérieur.
          : section.getBoundingClientRect().top < 0);
      save(toggleFolded(folded, key));
      if (stuck) {
        requestAnimationFrame(() => section.scrollIntoView({ block: "start" }));
      }
    },
    groupCount: groups.length,
    allFolded: groups.length > 0 && groups.every((g) => foldedSet.has(g.key)),
    setAll: (all) =>
      save(all ? [...new Set([...folded, ...groups.map((g) => g.key)])] : []),
    hiddenGameIds: new Set(
      groups.flatMap((g) => (foldedSet.has(g.key) ? g.gameIds : [])),
    ),
  };

  return <FoldContext value={value}>{children}</FoldContext>;
}

type ToggleProps = {
  groupKey: string;
  className?: string;
  /** L'intitulé de la section et son nombre de jeux. */
  children: React.ReactNode;
};

/** Le bouton d'un intertitre : replie ou déplie sa section. */
export function FoldToggle({ groupKey, className, children }: ToggleProps) {
  const fold = useLibraryFold();
  const open = !fold?.isFolded(groupKey);
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={(e) => fold?.toggle(groupKey, e.currentTarget)}
      className={cn("cursor-pointer text-left", className)}
    >
      {children}
      <ChevronDown
        aria-hidden
        className={cn(
          "ml-auto size-4 shrink-0 self-center text-muted-foreground transition",
          !open && "-rotate-90",
        )}
      />
    </button>
  );
}

/** Le contenu d'une section : rien quand elle est repliée. */
export function FoldBody({
  groupKey,
  children,
}: {
  groupKey: string;
  children: React.ReactNode;
}) {
  const fold = useLibraryFold();
  return fold?.isFolded(groupKey) ? null : children;
}

/** « Tout replier » / « Tout déplier », dès deux sections. */
export function FoldAllButton() {
  const fold = useLibraryFold();
  if (!fold || fold.groupCount < 2) return null;
  const Icon = fold.allFolded ? ChevronsUpDown : ChevronsDownUp;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="min-h-11 min-w-11"
      onClick={() => fold.setAll(!fold.allFolded)}
    >
      <Icon />
      {/* Icône seule au téléphone : le titre de la collection partage
          cette ligne. */}
      <span className="sr-only sm:not-sr-only">
        {fold.allFolded ? "Tout déplier" : "Tout replier"}
      </span>
    </Button>
  );
}
