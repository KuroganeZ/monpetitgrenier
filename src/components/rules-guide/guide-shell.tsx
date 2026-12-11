// Cadre commun des pages d'un guide des règles : retour à la fiche, titre,
// statut, recherche, navigation secondaire, puis le contenu et, en bas de
// page, les avertissements (brouillon, couverture partielle) et, pour le
// propriétaire, le bouton « Marquer comme validé » / « Repasser en brouillon ».
//
// La recherche est un simple <form method="get"> : elle fonctionne sans
// JavaScript et chaque recherche a son URL (?q=…).

import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { incompleteCoverage } from "@/lib/validation/rules-guide-values";
import { ActivePill } from "@/components/motion/active-pill";

export type GuideSection =
  | "accueil"
  | "partie"
  | "decouvrir"
  | "lexique"
  | "sources"
  | "fiche"
  | "demarrer";

type Props = {
  guide: RulesGuide;
  gameName: string;
  base: string;
  backHref: string;
  backLabel: string;
  /** Lien « Remplacer le guide » (propriétaire seulement). */
  manageHref?: string;
  /** Lien invité de la première partie (propriétaire seulement). */
  guestShareHref?: string;
  /** Validation / retour en brouillon (propriétaire seulement). */
  statutAction?: (formData: FormData) => Promise<void>;
  section: GuideSection;
  query?: string;
  /** La barre de contexte de partie (guides v2 qui ont de quoi filtrer). */
  contextBar?: React.ReactNode;
  /** Hors ligne (propriétaire) : la note sans réseau, et l'état de la copie. */
  offlineNote?: React.ReactNode;
  offlineStatus?: React.ReactNode;
  children: React.ReactNode;
};

const NAV: { key: GuideSection; label: string; path: string }[] = [
  { key: "accueil", label: "Les règles", path: "" },
  { key: "partie", label: "En partie", path: "/partie" },
  { key: "decouvrir", label: "Apprendre", path: "/decouvrir" },
  { key: "lexique", label: "Lexique", path: "/lexique" },
];

export function GuideShell({
  guide,
  gameName,
  base,
  backHref,
  backLabel,
  manageHref,
  guestShareHref,
  statutAction,
  section,
  query = "",
  contextBar = null,
  offlineNote = null,
  offlineStatus = null,
  children,
}: Props) {
  // « Bien démarrer » : un onglet à part, seulement si le guide en a un.
  const nav = guide.jeu.bienDemarrer
    ? [...NAV, { key: "demarrer" as const, label: "Bien démarrer", path: "/demarrer" }]
    : NAV;
  const incomplete = incompleteCoverage(guide);
  const draft = guide.statut !== "valide";
  // Sur une fiche, le titre de la fiche est le h1 de la page.
  const Title = section === "fiche" ? "p" : "h1";
  // Le grand en-tête et la recherche : sur le sommaire seulement. Ailleurs,
  // une ligne, pour que le contenu arrive tout de suite (« En partie » a sa
  // propre recherche, en grand ; une loupe y mène depuis les autres pages).
  const compact = section !== "accueil";

  return (
    <div className="flex flex-col gap-5 py-4 lg:py-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {backLabel}
        </Link>
        {manageHref || guestShareHref ? (
          <span className="flex flex-wrap justify-end gap-x-4">
            {guestShareHref ? (
              <Link
                href={guestShareHref}
                className="text-sm text-muted-foreground underline-offset-2 transition hover:text-foreground hover:underline"
              >
                Lien invité
              </Link>
            ) : null}
            {manageHref ? (
              <Link
                href={manageHref}
                className="text-sm text-muted-foreground underline-offset-2 transition hover:text-foreground hover:underline"
              >
                Remplacer le guide
              </Link>
            ) : null}
          </span>
        ) : null}
      </div>

      {compact ? (
        <header className="flex items-baseline gap-2">
          <p className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Guide des règles
          </p>
          <Title className="min-w-0 truncate font-heading text-lg font-semibold tracking-tight">
            {gameName}
          </Title>
        </header>
      ) : (
        <>
          <header className="flex flex-col gap-1">
            <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Guide des règles
            </p>
            <Title className="font-heading text-2xl font-semibold tracking-tight">{gameName}</Title>
            <p className="text-xs text-muted-foreground">
              {draft ? "Brouillon" : "Validé"}
              {guide.version ? ` · version ${guide.version}` : null}
              {` · ${guide.fiches.length} fiches`}
            </p>
          </header>

          <form action={base} method="get" role="search" className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Une action, un terme, une règle…"
                aria-label="Rechercher dans le guide"
                className="h-11 pl-9"
              />
            </div>
            <Button type="submit" className="h-11">
              Chercher
            </Button>
          </form>
        </>
      )}

      <nav aria-label="Sections du guide" className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {nav.map((item) => {
          const active = item.key === section && !(item.key === "accueil" && query);
          return (
            <Link
              key={item.key}
              href={`${base}${item.path}`}
              data-pin-target={item.key === "partie" ? "" : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative isolate inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "text-mustard-900 dark:text-mustard-100"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {/* Le fond de la section active glisse d'une section à l'autre. */}
              {active ? (
                <ActivePill id="guide-nav" className="bg-mustard-100 dark:bg-mustard-900/40" />
              ) : null}
              {item.label}
            </Link>
          );
        })}
        {compact && section !== "partie" ? (
          <Link
            href={`${base}/partie#chercher`}
            aria-label="Rechercher dans le guide"
            className="ml-auto inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="size-4" aria-hidden />
          </Link>
        ) : null}
      </nav>

      {contextBar}

      {offlineNote}

      {children}

      <Link
        href={`${base}/sources`}
        className="w-fit text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      >
        Sources, périmètre et points à vérifier
      </Link>

      {offlineStatus}

      {/* En bas de page : le contenu passe en premier. */}
      {draft || incomplete.length > 0 ? (
        <div
          role="note"
          className="flex gap-2 rounded-xl border border-mustard-300 bg-mustard-50 p-3 text-sm text-mustard-950 dark:border-mustard-800 dark:bg-mustard-950 dark:text-mustard-100"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            {draft ? "Guide non encore validé : en cas de doute, le livret fait foi. " : null}
            {incomplete.length > 0 ? (
              <>
                Guide partiel — non couvert ou incomplet :{" "}
                {incomplete.map((c) => c.sujet).join(", ")}.{" "}
              </>
            ) : null}
            <Link href={`${base}/sources`} className="underline underline-offset-2">
              Détails
            </Link>
          </p>
        </div>
      ) : null}

      {/* Propriétaire : valider après relecture, ou annuler la validation.
          Un simple <form> : fonctionne sans JavaScript. */}
      {statutAction ? (
        draft ? (
          <form action={statutAction} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Tu as relu ce guide et vérifié ses points à vérifier ?
            </p>
            <input type="hidden" name="statut" value="valide" />
            <Button type="submit" variant="outline">
              <CheckCircle2 aria-hidden />
              Marquer comme validé
            </Button>
          </form>
        ) : (
          <form action={statutAction} className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
            <span>Guide validé.</span>
            <input type="hidden" name="statut" value="brouillon" />
            <button
              type="submit"
              className="min-h-11 underline underline-offset-2 transition hover:text-foreground"
            >
              Repasser en brouillon
            </button>
          </form>
        )
      ) : null}
    </div>
  );
}
