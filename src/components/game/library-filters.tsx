// Filtres + recherche pour la bibliothèque. Met à jour les query params de
// l'URL via router.replace (no scroll), ce qui re-render la page Server
// Component avec les nouvelles valeurs sans navigation.

"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import type { GameTypeCategory } from "@prisma/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_EMOJIS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
} from "@/lib/default-game-types";

const PLAYER_OPTIONS = [2, 3, 4, 5, 6, 7, 8];
const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];
const COMPLEXITY_OPTIONS = [1.5, 2, 2.5, 3, 3.5, 4, 5];

export type LibraryFilterValues = {
  q: string;
  players: number | null;
  maxDuration: number | null;
  maxComplexity: number | null;
  typeId: string | null;
  /** "all" (defaut), "owned" (en collection), "wishlist" (souhaite). */
  status: "all" | "owned" | "wishlist";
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
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function pushParams(next: Partial<LibraryFilterValues>) {
    const sp = new URLSearchParams(searchParams.toString());
    const apply = (
      key: string,
      value: string | number | null | undefined,
    ) => {
      if (value == null || value === "") sp.delete(key);
      else sp.set(key, String(value));
    };
    if ("q" in next) apply("q", next.q ?? "");
    if ("players" in next) apply("players", next.players);
    if ("maxDuration" in next) apply("maxDuration", next.maxDuration);
    if ("maxComplexity" in next) apply("maxComplexity", next.maxComplexity);
    if ("typeId" in next) apply("typeId", next.typeId);
    if ("status" in next) apply("status", next.status === "all" ? null : next.status);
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

  // Resync si on revient en arrière (back) ou si les params changent autrement.
  useEffect(() => {
    setQ(initial.q);
  }, [initial.q]);

  const hasAnyFilter =
    q !== "" ||
    initial.players != null ||
    initial.maxDuration != null ||
    initial.maxComplexity != null ||
    initial.typeId != null ||
    (!hideStatusToggle && initial.status !== "all");

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher dans ta bibliothèque..."
          className="pl-9"
        />
      </div>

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
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {labels[s]}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {availableTypes.length > 0 ? (
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Tag</span>
            <select
              value={initial.typeId ?? ""}
              onChange={(e) =>
                pushParams({ typeId: e.target.value || null })
              }
              className="rounded-md border border-input bg-background px-2 py-1.5 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Tous</option>
              {/* Grouper par catégorie via <optgroup>. Les navigateurs
                  affichent le label en gras et indentent les options. */}
              {CATEGORY_ORDER.map((cat) => {
                const tagsInCat = availableTypes.filter(
                  (t) => t.category === cat,
                );
                if (tagsInCat.length === 0) return null;
                return (
                  <optgroup
                    key={cat}
                    label={`${CATEGORY_EMOJIS[cat]} ${CATEGORY_LABELS[cat]}`}
                  >
                    {tagsInCat.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.emoji ? `${t.emoji} ` : ""}
                        {t.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </label>
        ) : null}
        <FilterSelect
          label="Joueurs"
          value={initial.players}
          options={PLAYER_OPTIONS}
          formatOption={(n) => `${n} joueurs`}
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

        {hasAnyFilter ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("");
              router.replace(pathname, { scroll: false });
            }}
            className="text-muted-foreground"
          >
            <X />
            Réinitialiser
          </Button>
        ) : null}
      </div>
    </div>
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
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <select
        value={value ?? ""}
        onChange={(e) =>
          onChange(e.target.value === "" ? null : (Number(e.target.value) as T))
        }
        className="rounded-md border border-input bg-background px-2 py-1.5 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">Tous</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {formatOption(opt)}
          </option>
        ))}
      </select>
    </label>
  );
}
