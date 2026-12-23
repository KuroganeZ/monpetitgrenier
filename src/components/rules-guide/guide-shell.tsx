// Cadre commun des pages d'un guide des règles : retour à la fiche, titre,
// statut, recherche, navigation secondaire, puis le contenu et, en bas de
// page, les avertissements (brouillon, couverture partielle) et, pour le
// propriétaire, le bouton « Marquer comme validé » / « Repasser en brouillon ».
//
// La recherche est un simple <form method="get"> : elle fonctionne sans
// JavaScript et chaque recherche a son URL (?q=…).

import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { isRoot } from "@/lib/rules-guide/root";
import "./forest.css";
import { GuideLookup } from "./guide-lookup";
import type { Shortcut } from "@/lib/rules-guide/lookup";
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
  shortcuts: Shortcut[];
  exampleHref?: string;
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
  guided?: boolean;
  inPlay?: boolean;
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
  shortcuts,
  exampleHref,
  guide,
  gameName,
  base,
  backHref,
  backLabel,
  manageHref,
  guestShareHref,
  statutAction,
  section,
  guided = false,
  inPlay = false,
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
  // Un en-tête compact sur les pages de lecture. La recherche reste
  // disponible au même endroit dans toutes les sections du guide.
  const quick = section === "accueil" || section === "fiche" || section === "partie" || guided || inPlay;

  return (
    <div data-forest={isRoot(guide.jeu) ? "clairiere" : undefined} className="flex min-w-0 flex-col gap-3 py-3 lg:gap-4 lg:py-5">
      {quick ? (
        <nav aria-label="Sections du guide" className="flex min-w-0 items-center gap-2">
          <Link href={backHref} aria-label={backLabel} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <Title className="truncate font-heading text-xl font-extrabold">{gameName}</Title>
            {inPlay && section !== "fiche" && (draft || incomplete.length > 0) ? (
              <Link href={`${base}/sources`} className="block w-fit text-xs leading-tight text-muted-foreground underline-offset-2 hover:underline">{draft ? "Brouillon" : "Partiel"}</Link>
            ) : null}
          </div>
          <Link href={`${base}#consulter`} className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-1.5 text-sm font-medium hover:bg-muted">Sommaire</Link>
          <Link href={`${base}/partie`} data-pin-target="" aria-current={section === "partie" ? "page" : inPlay ? "location" : undefined} className={cn("inline-flex min-h-11 shrink-0 items-center rounded-lg px-1.5 text-sm font-medium hover:bg-muted", inPlay && "bg-mustard-100 text-mustard-900 dark:bg-mustard-900/40 dark:text-mustard-100")}>En partie</Link>
        </nav>
      ) : (
      <>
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

        <header className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <Title className="min-w-0 font-heading text-lg font-semibold break-words tracking-tight">{gameName}</Title>
          <p className="text-xs text-muted-foreground">Guide des règles</p>
          {draft || incomplete.length > 0 ? (
            <Link href={`${base}/sources`} className="text-xs font-medium text-mustard-800 underline-offset-2 hover:underline dark:text-mustard-300">
              {draft ? "Brouillon" : ""}{draft && incomplete.length > 0 ? " · " : ""}{incomplete.length > 0 ? "Couverture partielle" : ""}
            </Link>
          ) : null}
        </header>
      </>
      )}

      {isRoot(guide.jeu) && section === "partie" && (
        <header className="forest-answer">
          <h2>Un doute à table ?</h2>
          <p>Pose ta question ou cherche quelques mots.</p>
          {exampleHref && <Link className="inline-flex min-h-11 items-center gap-2 font-semibold underline" href={exampleHref}>La Canopée peut-elle bâtir au Donjon ?</Link>}
        </header>
      )}
      <GuideLookup key={query} base={base} items={shortcuts} query={query} inPlay={inPlay} />
      {!quick ? <nav aria-label="Sections du guide" className="flex flex-wrap gap-1">
        {nav.map((item) => {
          const active = item.key === section;
          return (
            <Link
              key={item.key}
              href={`${base}${item.path}`}
              data-pin-target={item.key === "partie" ? "" : undefined}
              aria-current={active ? (item.key === section ? "page" : "location") : undefined}
              className={cn(
                "relative isolate inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-medium transition-colors sm:px-3",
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
      </nav> : null}

      {!guided ? contextBar : null}

      {quick && !inPlay && section !== "fiche" && (draft || incomplete.length > 0) ? (
        <Link href={`${base}/sources`} className="w-fit text-xs font-medium text-muted-foreground underline-offset-2 hover:underline">
          {draft ? "Guide en brouillon" : "Guide validé"}{incomplete.length > 0 ? " · Couverture partielle" : ""}
        </Link>
      ) : null}

      {offlineNote}

      {children}

      {quick ? (
        <nav aria-label="Autres sections du guide" className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {nav.filter((item) => item.key !== "accueil" && item.key !== "partie").map((item) => <Link key={item.key} href={`${base}${item.path}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{item.label}</Link>)}
          {guestShareHref ? <Link href={guestShareHref} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Lien invité</Link> : null}
          {manageHref ? <Link href={manageHref} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Remplacer le guide</Link> : null}
        </nav>
      ) : null}

      <Link
        href={`${base}/sources`}
        className="w-fit text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline guest-touch:inline-flex guest-touch:min-h-11 guest-touch:items-center"
      >
        Sources, périmètre et points à vérifier
      </Link>
      <p className="text-xs text-muted-foreground">
        {guide.version ? `Version ${guide.version} · ` : ""}{guide.fiches.length} fiches
      </p>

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
            {/* Au doigt (invité), 44 px de zone tactile sans espacer les
                lignes de la phrase : les marges négatives rendent la place. */}
            <Link
              href={`${base}/sources`}
              className="underline underline-offset-2 guest-touch:-my-3.5 guest-touch:inline-flex guest-touch:min-h-11 guest-touch:min-w-11 guest-touch:items-center guest-touch:justify-center"
            >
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
