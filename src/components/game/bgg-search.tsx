// Recherche dans BoardGameGeek + import en un clic.
//
// - Input avec debounce (400ms)
// - Appelle /api/bgg/search?q=... — par nom, par lien de page BGG, ou
//   par numéro (cf. parseBggIdInput)
// - Chaque résultat montre de quoi reconnaître le bon jeu : vignette,
//   année, joueurs, durée, « Extension ». La première version n'affichait
//   qu'un nom et une année : impossible de distinguer le jeu de base de
//   ses vingt variantes.
// - Liste les résultats avec un bouton "Ajouter"
// - Un jeu déjà en base (champ `existing`, posé par la route) affiche un
//   badge « Déjà dans ton grenier » et mène à sa fiche, pas à un import
// - Sur clic : appelle importAction(bggId)
//   - Si déjà importé : toast + bouton pour aller voir le jeu existant
//   - Sinon : toast succès + redirect vers la fiche du nouveau jeu

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Check,
  ChevronRight,
  Clock,
  Dices,
  Link2,
  Loader2,
  Plus,
  Puzzle,
  Search,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { BggSearchResult } from "@/lib/bgg-parse";
import { parseBggIdInput } from "@/lib/bgg-search-rank";
import { formatDuration, formatPlayers } from "@/lib/format-game";

const BGG_REGISTER_URL = "https://boardgamegeek.com/using_the_xml_api";

type ImportResult =
  | { ok: true; id: string; wishlist: boolean }
  | { ok: false; error: string; existingId?: string };

type Props = {
  importAction: (
    bggId: number,
    options?: { wishlist?: boolean; name?: string },
  ) => Promise<ImportResult>;
  /**
   * Si true, le jeu importé sera classé en wishlist et la redirection
   * pointera vers /wishlist/[id]. Utilisé quand on accède à /library/new
   * avec ?wishlist=1.
   */
  addToWishlist?: boolean;
  /** Focus sur le champ à l'arrivée. Par défaut : oui. */
  autoFocus?: boolean;
};

export function BggSearch({
  importAction,
  addToWishlist = false,
  autoFocus = true,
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
    if (trimmed.length < 2 && !parseBggIdInput(trimmed)) {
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

  function handleImport(r: BggSearchResult) {
    setImportingId(r.bggId);
    startTransition(async () => {
      // On transmet le nom AFFICHÉ : souvent le titre français trouvé par
      // la recherche. Le serveur ne le garde que s'il est connu de BGG.
      const result = await importAction(r.bggId, {
        wishlist: addToWishlist,
        name: r.name,
      });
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
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nom du jeu ou lien BGG"
          aria-label="Chercher un jeu sur BoardGameGeek"
          // Le champ principal de la page : plus haut que les autres.
          className="h-12 pl-11 pr-10 text-base md:h-12 md:text-base"
          autoFocus={autoFocus}
          // Un lien collé ne doit pas être « corrigé » par le clavier.
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        {searching ? (
          <Loader2 className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        ) : null}
      </div>

      {query.trim().length > 0 &&
      query.trim().length < 2 &&
      !parseBggIdInput(query) ? (
        <p className="text-xs text-muted-foreground">
          Tape au moins 2 caractères.
        </p>
      ) : parseBggIdInput(query)?.kind === "url" ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link2 className="size-3.5" />
          Lien BGG reconnu — jeu n° {parseBggIdInput(query)?.id}
        </p>
      ) : query.trim().length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Astuce : tu peux coller le lien d&apos;une page BGG
          (boardgamegeek.com/boardgame/13/…) ou son numéro.
        </p>
      ) : null}

      {authBlocked ? (
        <div className="space-y-2 rounded-lg border border-mustard-200 bg-mustard-50 p-4 text-sm text-mustard-900">
          <p className="font-medium">
            La recherche BGG n&apos;est pas activée
          </p>
          <p className="text-mustard-800">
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
              className="text-mustard-900 underline underline-offset-2 hover:text-mustard-700"
            >
              Page d&apos;enregistrement BGG →
            </a>
          </p>
          <p className="text-xs text-mustard-800">
            En attendant, tu peux toujours{" "}
            <span className="font-medium">ajouter un jeu manuellement</span>{" "}
            (lien juste en dessous).
          </p>
        </div>
      ) : null}

      {searchError ? (
        <p className="text-sm text-destructive">{searchError}</p>
      ) : null}

      {results.length > 0 ? (
        <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
          {results.map((r) => (
            <BggResultRow
              key={r.bggId}
              result={r}
              importing={importingId === r.bggId}
              disabled={importingId !== null}
              onImport={() => handleImport(r)}
              wishlistMode={addToWishlist}
            />
          ))}
        </ul>
      ) : (query.trim().length >= 2 || parseBggIdInput(query)) &&
        !searching &&
        !searchError ? (
        <p className="py-6 text-center text-sm italic text-muted-foreground">
          {parseBggIdInput(query)?.kind === "url"
            ? "Aucun jeu à ce lien sur BGG."
            : `Aucun résultat sur BGG pour « ${query.trim()} ».`}
        </p>
      ) : null}
    </div>
  );
}

type BggResultRowProps = {
  result: BggSearchResult;
  importing: boolean;
  disabled: boolean;
  onImport: () => void;
  wishlistMode: boolean;
};

/**
 * Une ligne de résultat : de quoi reconnaître LE bon jeu parmi ses
 * homonymes — vignette, année, joueurs, durée, extension ou non, et le
 * nom principal quand on a trouvé le jeu par un autre nom.
 */
function BggResultRow({
  result: r,
  importing,
  disabled,
  onImport,
  wishlistMode,
}: BggResultRowProps) {
  const players =
    r.minPlayers != null && r.maxPlayers != null
      ? formatPlayers(r.minPlayers, r.maxPlayers)
      : null;
  const duration = formatDuration(r.minPlayTime ?? null, r.maxPlayTime ?? null);

  const summary = (
    <>
      {r.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={r.thumbnailUrl}
          alt=""
          loading="lazy"
          className="size-12 shrink-0 rounded-md bg-muted object-cover"
        />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted">
          <Dices className="size-5 text-muted-foreground" />
        </span>
      )}

      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="line-clamp-2 font-medium leading-snug">
          {r.name}
          {r.yearPublished ? (
            <span className="font-normal text-muted-foreground">
              {" "}({r.yearPublished})
            </span>
          ) : null}
        </p>
        {r.primaryName ? (
          <p className="truncate text-xs text-muted-foreground">
            {r.primaryName}
          </p>
        ) : null}
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
          {r.existing ? (
            r.existing.wishlist ? (
              <Badge variant="wish">
                <Bookmark />
                Déjà dans tes envies
              </Badge>
            ) : (
              <Badge variant="owned">
                <Check />
                Déjà dans ton grenier
              </Badge>
            )
          ) : null}
          {r.isExpansion ? (
            <Badge variant="extension">
              <Puzzle />
              Extension
            </Badge>
          ) : null}
          {players ? (
            <span className="inline-flex items-center gap-1">
              <Users className="size-3" />
              {players}
            </span>
          ) : null}
          {duration ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {duration}
            </span>
          ) : null}
        </p>
      </div>
    </>
  );

  // Déjà là : la ligne entière mène à la fiche, pas de second import.
  // /library/[id] renvoie vers /wishlist/[id] si le jeu est une envie.
  if (r.existing) {
    return (
      <li>
        <Link
          href={`/library/${r.existing.id}`}
          className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-muted/50"
        >
          {summary}
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Voir la fiche</span>
        </Link>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      {summary}

      <Button
        type="button"
        onClick={onImport}
        disabled={disabled}
        aria-label={
          wishlistMode ? `Ajouter ${r.name} à mes envies` : `Ajouter ${r.name}`
        }
        className="shrink-0"
      >
        {importing ? <Loader2 className="animate-spin" /> : <Plus />}
        <span className="hidden sm:inline">
          {importing ? "Ajout…" : "Ajouter"}
        </span>
      </Button>
    </li>
  );
}
