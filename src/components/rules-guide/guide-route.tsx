// Point d'entrée commun des pages d'un guide des règles.
//
// Les pages propriétaire (/library/[id]/guide/…) et invité
// (/n/[shareCode]/jeux/[gameId]/guide/…) ne diffèrent que par l'accès et les
// liens de retour : elles chargent le guide, puis délèguent ici le rendu.

import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import {
  ficheRequirement,
  CONTEXT_COOKIE,
  PARTY_COOKIE,
  pickContextCookie,
  contextOptions,
  hasContextFilters,
  NO_CONTEXT,
  parseContext,
} from "@/lib/rules-guide/context";
import { FACTIONS_GROUP } from "@/lib/rules-guide/compare";
import type { PartyHint } from "@/lib/rules-guide/party-hint";
import { guideOfflinePages } from "@/lib/rules-guide/offline-pages";
import { GuideOffline, GuideOfflineNote } from "./guide-offline";
import type { KnownRules } from "./guide-chapter";
import { GuideCompare } from "./guide-compare";
import { GuideContextBar } from "./guide-context-bar";
import { GuideStart } from "./guide-start";
import { isRoot } from "@/lib/rules-guide/root";
import { GuideShell, type GuideSection } from "./guide-shell";
import { GuideHome, GuideLearn, GuideTheme } from "./guide-home";
import { GuideIntroductionCard } from "./guide-introduction";
import { GuideChapter } from "./guide-chapter";
import { learningPath } from "@/lib/rules-guide/path";
import { GuidePlay } from "./guide-play";
import { GuideQuickAccess } from "./guide-quick-access";
import { GuideFicheView } from "./guide-fiche";
import { GuideLexicon, GuideSearchResults, GuideSources } from "./guide-pages";
import { ficheHref, lexiconAnchor, cheminKey, makeGuideLinks, type FicheTab } from "./guide-links";

export type GuideView =
  | { kind: "home"; query: string; regler: boolean; guided?: boolean; fromPlay?: boolean }
  | { kind: "fiche"; ficheId: string; parcours: boolean; tab: FicheTab; searchQuery?: string; returnOrigin?: "intro" | "griotte" | "partie" }
  | { kind: "partie" }
  | { kind: "decouvrir" }
  | { kind: "chapitre"; chapterId: string }
  | { kind: "theme"; catId: string }
  | { kind: "lexique"; searchQuery?: string; fromPlay?: boolean }
  | { kind: "sources" }
  | { kind: "comparer"; groupe: string; a: string; b: string }
  | { kind: "demarrer" };

export type GuideFrame = {
  guide: RulesGuide;
  gameName: string;
  base: string;
  backHref: string;
  backLabel: string;
  manageHref?: string;
  /** Lien invité de la première partie (propriétaire, guide qui en a une). */
  guestShareHref?: string;
  /** Validation / retour en brouillon (propriétaire seulement). */
  statutAction?: (formData: FormData) => Promise<void>;
  /** La barre de navigation de l'app est en bas de l'écran (mobile). */
  hasBottomNav?: boolean;
  /** Où poser une question à Griotte (propriétaire, bot configuré). */
  botHref?: string;
  /** « Ta partie » : le nombre de joueurs suggéré par la soirée. */
  partyHint?: PartyHint | null;
  /** Le jeu, pour lire une partie en cours sur ce téléphone (propriétaire). */
  liveGameId?: string;
  /** Garder tout le guide pour le hors ligne (propriétaire, app installée). */
  keepOffline?: boolean;
  /** Invité d'une soirée : dire à l'hôte qu'il connaît les règles, à la fin du chemin. */
  knownRules?: KnownRules | null;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

/** Vue « sommaire » ou « résultats » selon ?q= ; ?regler=1 ouvre « Ta partie ». */
export function homeView(sp: SearchParams): GuideView {
  const query = first(sp.q).trim().slice(0, 100);
  const fromPlay = first(sp.depuis) === "partie";
  if (fromPlay && !query) return { kind: "partie" };
  return {
    kind: "home",
    query,
    regler: first(sp.regler) === "1",
    guided: first(sp.griotte) === "1",
    fromPlay,
  };
}

export function ficheView(ficheId: string, sp: SearchParams): GuideView {
  const origin = first(sp.depuis);
  return {
    kind: "fiche",
    ficheId,
    parcours: first(sp.parcours) === "1",
    searchQuery: first(sp.retour).trim().slice(0, 100),
    returnOrigin: origin === "intro" || origin === "griotte" || origin === "partie" ? origin : undefined,
    // ?detail=1 : l'ancienne adresse (avant les onglets) reste valable.
    tab:
      first(sp.vue) === "detail" || first(sp.detail) === "1"
        ? "detail"
        : first(sp.vue) === "exemple"
          ? "exemple"
          : "essentiel",
  };
}

export function lexiqueView(sp: SearchParams): GuideView {
  return { kind: "lexique", searchQuery: first(sp.retour).trim().slice(0, 100), fromPlay: first(sp.depuis) === "partie" };
}

/** « Comparer » : la famille (?groupe=) et les deux rôles (?a=, ?b=). */
export function compareView(sp: SearchParams): GuideView {
  return {
    kind: "comparer",
    groupe: first(sp.groupe) || FACTIONS_GROUP,
    a: first(sp.a),
    b: first(sp.b),
  };
}

export async function GuideRoute({ frame, view }: { frame: GuideFrame; view: GuideView }) {
  const { guide } = frame;
  const links = makeGuideLinks(frame.base, guide, view.kind === "fiche" || view.kind === "lexique" ? view.searchQuery : undefined);
  if (view.kind === "fiche") links.returnOrigin = view.returnOrigin;
  if (view.kind === "partie" || ((view.kind === "home" || view.kind === "lexique") && view.fromPlay)) links.returnOrigin = "partie";
  // La partie décrite dans la barre de contexte : un cookie propre à ce
  // guide (son chemin). Un guide sans rien à filtrer n'a pas de barre.
  const filterable = hasContextFilters(guide);
  const options = contextOptions(guide);
  const store = filterable ? await cookies() : null;
  const raw = store
    ? pickContextCookie(store.get(PARTY_COOKIE)?.value, store.get(CONTEXT_COOKIE)?.value)
    : undefined;
  const context = filterable ? parseContext(raw, options) : NO_CONTEXT;
  // Pas de cookie : la partie n'a jamais été réglée, « Ta partie » s'ouvre.
  const neverSet = filterable && raw === undefined;

  // Un chapitre du chemin : en plein écran, sans le cadre du guide.
  if (view.kind === "chapitre") {
    const path = learningPath(guide);
    const i = path.findIndex((c) => c.id === view.chapterId);
    if (i < 0) notFound();
    const chapter = path[i];
    const following = path.slice(i + 1).find((c) => c.main === chapter.main) ?? null;
    return (
      <div data-forest={isRoot(guide.jeu) ? "chapter" : undefined}>
      <GuideChapter notebook={isRoot(guide.jeu)}
        chapter={chapter}
        mainCount={path.filter((c) => c.main).length}
        next={
          following
            ? {
                titre: following.titre,
                href: `${frame.base}/chemin/${following.id}`,
                fiches: following.fiches.length,
                questions: following.questions.length,
              }
            : null
        }
        links={links}
        cheminHref={`${frame.base}/decouvrir`}
        storageKey={cheminKey(frame.base)}
        knownRules={frame.knownRules ?? null}
      />
      </div>
    );
  }

  const shortcuts = [
    ...guide.fiches.map(f => ({
      title: f.titre,
      href: ficheHref(links, f.id),
      label: "Fiche",
      outside: ficheRequirement(guide, f, context) !== null,
    })),
    ...guide.lexique.map((term, i) => ({
      title: term.terme,
      href: `${links.base}/lexique${links.returnOrigin === "partie" ? "?depuis=partie" : ""}#${lexiconAnchor(i)}`,
      label: "Lexique",
    })),
  ];

  let section: GuideSection = "accueil";
  let content: React.ReactNode;
  const guided = view.kind === "home" && view.guided && !view.query && !!guide.jeu.introduction;
  const contextBar = filterable ? (
    <GuideContextBar
      base={frame.base}
      options={options}
      initial={context}
      neverSet={neverSet}
      askSetup={view.kind === "home" && view.regler}
      compact={links.returnOrigin === "partie" || view.kind === "fiche"}
      partyHint={frame.partyHint ?? null}
      liveGameId={frame.liveGameId}
    />
  ) : null;
  switch (view.kind) {
    case "home":
      content = view.query ? (
        <div className="flex min-w-0 flex-col gap-4">
          <GuideSearchResults guide={guide} links={links} query={view.query} context={context} botHref={frame.botHref} />
          <GuideQuickAccess guide={guide} base={links.base} botHref={frame.botHref} />
        </div>
      ) : guided ? (
        <GuideIntroductionCard jeu={guide.jeu} links={{ ...links, returnOrigin: "griotte" }} guided />
      ) : (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1">
            <GuideIntroductionCard jeu={guide.jeu} links={{ ...links, returnOrigin: "intro" }} />
            <GuideHome guide={guide} links={links} context={context} />
          </div>
          <aside className="order-first lg:col-start-1 lg:row-start-1"><GuideQuickAccess guide={guide} base={links.base} botHref={frame.botHref} /></aside>
        </div>
      );
      break;
    case "fiche": {
      const fiche = guide.fiches.find((f) => f.id === view.ficheId);
      if (!fiche) notFound();
      section = "fiche";
      content = (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="min-w-0 lg:col-start-2 lg:row-start-1">
        <GuideFicheView
          guide={guide}
          fiche={fiche}
          links={links}
          inParcours={view.parcours}
          tab={view.tab}
          searchQuery={view.searchQuery}
          hasBottomNav={frame.hasBottomNav ?? false}
          context={context}
        />
          </div>
          <aside className="min-w-0 lg:col-start-1 lg:row-start-1"><GuideQuickAccess guide={guide} base={links.base} botHref={frame.botHref} inPlay={false} /></aside>
        </div>
      );
      break;
    }
    case "partie":
      section = "partie";
      content = <GuidePlay guide={guide} links={links} context={context} botHref={frame.botHref} />;
      break;
    case "decouvrir":
      section = "decouvrir";
      content = <GuideLearn guide={guide} links={links} gameName={frame.gameName} initialContext={context} knownRules={frame.knownRules ?? null} />;
      break;
    case "theme": {
      if (!guide.categories.some((c) => c.id === view.catId)) notFound();
      content = <GuideTheme guide={guide} links={links} catId={view.catId} context={context} />;
      break;
    }
    case "lexique":
      section = "lexique";
      content = <GuideLexicon guide={guide} links={links} />;
      break;
    case "sources":
      section = "sources";
      content = <GuideSources guide={guide} links={links} />;
      break;
    case "comparer":
      content = (
        <GuideCompare
          guide={guide}
          links={links}
          groupe={view.groupe}
          a={view.a}
          b={view.b}
          context={context}
        />
      );
      break;
    case "demarrer": {
      const start = guide.jeu.bienDemarrer;
      if (!start) notFound();
      section = "demarrer";
      content = <GuideStart start={start} links={links} />;
      break;
    }
  }

  return (
    <GuideShell
      shortcuts={shortcuts}
      guide={guide}
      gameName={frame.gameName}
      base={frame.base}
      backHref={frame.backHref}
      backLabel={frame.backLabel}
      manageHref={frame.manageHref}
      guestShareHref={frame.guestShareHref}
      statutAction={frame.statutAction}
      section={section}
      guided={guided}
      inPlay={links.returnOrigin === "partie"}
      query={view.kind === "home" ? view.query : view.kind === "fiche" || view.kind === "lexique" ? view.searchQuery : ""}
      offlineNote={frame.keepOffline ? <GuideOfflineNote /> : null}
      offlineStatus={
        frame.keepOffline ? (
          <GuideOffline base={frame.base} urls={guideOfflinePages(frame.base, guide)} />
        ) : null
      }
      contextBar={view.kind === "decouvrir" && guide.apprentissageV1 ? null : contextBar}
    >
      {content}
    </GuideShell>
  );
}
