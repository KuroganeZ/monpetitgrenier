// Recherche dans BoardGameGeek + import en un clic.
//
// - Input avec debounce (400ms)
// - Appelle /api/bgg/search?q=...
// - Liste les résultats avec un bouton "Importer"
// - Sur clic : appelle importAction(bggId)
//   - Si déjà importé : toast + bouton pour aller voir le jeu existant
//   - Sinon : toast succès + redirect vers la fiche du nouveau jeu

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const BGG_REGISTER_URL = "https://boardgamegeek.com/using_the_xml_api";

type BggSearchResult = {
  bggId: number;
  name: string;
  yearPublished: number | null;
};

type ImportResult =
  | { ok: true; id: string; wishlist: boolean }
  | { ok: false; error: string; existingId?: string };

type Props = {
  importAction: (
    bggId: number,
    options?: { wishlist?: boolean },
  ) => Promise<ImportResult>;
  /**
   * Si true, le jeu importé sera classé en wishlist et la redirection
   * pointera vers /wishlist/[id]. Utilisé quand on accède à /library/new
   * avec ?wishlist=1.
   */
  addToWishlist?: boolean;
};

export function BggSearch({
  importAction,
  addToWishlist = false,
}: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BggSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [authBlocked, setAuthBlocked] = useState(false);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      // Reset différé via setTimeout(0) : on évite tout setState synchrone
      // dans le corps de l'effet (règle react-hooks/set-state-in-effect,
      // qui prévient les cascades de renders).
      const reset = setTimeout(() => {
        setResults([]);
        setSearchError(null);
        setSearching(false);
        setAuthBlocked(false);
      }, 0);
      return () => clearTimeout(reset);
    }

    // Debounce 400 ms. Tous les setState ont lieu dans ce callback
    // asynchrone (jamais synchroniquement dans l'effet) : le spinner
    // apparaît quand la requête part réellement, pas à chaque frappe.
    const handle = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      setAuthBlocked(false);
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const res = await fetch(
          `/api/bgg/search?q=${encodeURIComponent(trimmed)}`,
          { signal: ctrl.signal },
        );
        const data = (await res.json().catch(() => ({}))) as {
          results?: BggSearchResult[];
          error?: string;
          kind?: string;
        };
        if (!res.ok) {
          if (data.kind === "auth") {
            setAuthBlocked(true);
            setSearchError(null);
            setResults([]);
            return;
          }
          throw new Error(data.error ?? `HTTP ${res.status}`);
        }
        setResults(data.results ?? []);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setSearchError(
          err instanceof Error ? err.message : "Erreur de recherche",
        );
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);

    return () => clearTimeout(handle);
  }, [query]);

  function handleImport(bggId: number) {
    setImportingId(bggId);
    startTransition(async () => {
      const result = await importAction(bggId, { wishlist: addToWishlist });
      setImportingId(null);

      if (!result.ok) {
        if (result.existingId) {
          toast.error(result.error, {
            action: {
              label: "Voir le jeu",
              // Le jeu existant peut être en collection ou en wishlist :
              // /library/[id] redirige automatiquement vers /wishlist/[id]
              // si besoin (cf. cross-redirect dans les pages fiche).
              onClick: () =>
                router.push(`/library/${result.existingId}`),
            },
          });
        } else {
          toast.error(result.error);
        }
        return;
      }

      toast.success(
        result.wishlist
          ? "Jeu ajouté à ta wishlist"
          : "Jeu importé depuis BGG",
      );
      router.push(
        result.wishlist
          ? `/wishlist/${result.id}`
          : `/library/${result.id}`,
      );
    });
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Catan, Codenames, Wingspan..."
          className="pl-9"
          autoFocus
        />
        {searching ? (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        ) : null}
      </div>

      {query.trim().length > 0 && query.trim().length < 2 ? (
        <p className="text-xs text-muted-foreground">
          Tape au moins 2 caractères.
        </p>
      ) : null}

      {authBlocked ? (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">
            La recherche BGG n&apos;est pas activée
          </p>
          <p className="text-amber-800">
            Depuis octobre 2025, BoardGameGeek exige un{" "}
            <span className="font-mono">BGG_TOKEN</span> pour utiliser leur API.
            Enregistre ton app sur leur site pour en obtenir un, puis ajoute-le
            à ton fichier <span className="font-mono">.env</span>.
          </p>
          <p>
            <a
              href={BGG_REGISTER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-900 underline underline-offset-2 hover:text-amber-700"
            >
              Page d&apos;enregistrement BGG →
            </a>
          </p>
          <p className="text-xs text-amber-800">
            En attendant, tu peux toujours{" "}
            <span className="font-medium">ajouter un jeu manuellement</span>{" "}
            (lien en bas de page).
          </p>
        </div>
      ) : null}

      {searchError ? (
        <p className="text-sm text-destructive">{searchError}</p>
      ) : null}

      {results.length > 0 ? (
        <ul className="divide-y rounded-lg bg-card shadow-xs">
          {results.map((r) => (
            <li
              key={r.bggId}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">
                  {r.yearPublished ? `Publié en ${r.yearPublished}` : "Année inconnue"}
                  {" · "}BGG #{r.bggId}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => handleImport(r.bggId)}
                disabled={importingId !== null}
              >
                {importingId === r.bggId ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Plus />
                )}
                {importingId === r.bggId ? "Import..." : "Importer"}
              </Button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 && !searching && !searchError ? (
        <p className="py-6 text-center text-sm italic text-muted-foreground">
          Aucun résultat sur BGG pour « {query.trim()} ».
        </p>
      ) : null}
    </div>
  );
}
