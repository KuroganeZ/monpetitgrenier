// Cadre commun des pages d'un guide des règles : retour à la fiche, titre,
// statut, recherche, navigation secondaire, puis le contenu et, en bas de
// page, les avertissements (brouillon, couverture partielle) et, pour le
// propriétaire, le bouton « Marquer comme validé » / « Repasser en brouillon ».
//
// La recherche est un simple <form method="get"> : elle fonctionne sans
// JavaScript et chaque recherche a son URL (?q=…).

import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2 } from "lucide-react";
import "./forest.css";
import { GuideLookup } from "./guide-lookup";
import type { Shortcut } from "@/lib/rules-guide/lookup";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { incompleteCoverage } from "@/lib/validation/rules-guide-values";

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
  const activeSection = inPlay ? "partie" : guided ? "decouvrir" : section === "fiche" ? "accueil" : section;
  // Les vues à colonnes B exploitent la largeur utile du shell propriétaire.
  // La recherche active et les écrans de lecture conservent une mesure plus courte.
  const wide = section === "fiche" || (!query && !guided && (section === "accueil" || section === "partie" || section === "decouvrir"));
  return (
    <div data-guide-shell={section} className={cn("mx-auto flex w-full min-w-0 flex-col gap-3 py-3 lg:gap-4 lg:py-5", wide ? "max-w-7xl" : "max-w-5xl")}>
      <header className="flex min-w-0 items-start gap-2">
        <Link href={backHref} aria-label={backLabel} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Guide des règles</p>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2">
            <Title className="min-w-0 font-heading text-2xl font-extrabold leading-tight wrap-anywhere md:text-3xl">{gameName}</Title>
            {draft || incomplete.length > 0 ? <Link href={`${base}/sources`} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-muted-foreground underline-offset-2 hover:underline">{draft ? "Brouillon" : "Guide validé"}{incomplete.length > 0 ? " · Couverture partielle" : ""}</Link> : null}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground wrap-anywhere">{[guide.jeu.editionConnue, guide.version ? `v${guide.version}` : null].filter(Boolean).join(" · ") || "Édition non précisée"}</p>
        </div>
      </header>
      <GuideLookup key={query} base={base} items={shortcuts} query={query} inPlay={inPlay} />
      <nav aria-label="Sections du guide" className="grid min-w-0 grid-cols-3 gap-1">
        {nav.filter(item => item.key === "accueil" || item.key === "partie" || item.key === "decouvrir").map(item => (
          <Link key={item.key} href={`${base}${item.path}`} aria-current={activeSection === item.key ? "page" : undefined}
            className={cn("inline-flex min-h-11 min-w-0 items-center justify-center rounded-lg border px-1 text-center text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring sm:px-4", activeSection === item.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground")}>
            {item.label}
          </Link>
        ))}
      </nav>
      {section === "partie" && !query ? <h2 className="font-heading text-xl font-bold">Un doute à table ?</h2> : null}
      {!guided ? contextBar : null}
      {offlineNote}

      {children}
      <footer className="flex flex-col gap-2">

        <nav aria-label="Autres sections du guide" className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {nav.filter((item) => item.key === "lexique" || item.key === "demarrer").map((item) => <Link key={item.key} href={`${base}${item.path}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{item.label}</Link>)}
          <Link href={`${base}#consulter`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Sommaire</Link>
          {guestShareHref ? <Link href={guestShareHref} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Lien invité</Link> : null}
          {manageHref ? <Link href={manageHref} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Remplacer le guide</Link> : null}
        </nav>

      <Link
        href={`${base}/sources`}
        className="inline-flex min-h-11 w-fit items-center text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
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
      </footer>
    </div>
  );
}
