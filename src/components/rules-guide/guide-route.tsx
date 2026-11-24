// Point d'entrée commun des pages d'un guide des règles.
//
// Les pages propriétaire (/library/[id]/guide/…) et invité
// (/n/[shareCode]/jeux/[gameId]/guide/…) ne diffèrent que par l'accès et les
// liens de retour : elles chargent le guide, puis délèguent ici le rendu.

import { notFound } from "next/navigation";
import type { RulesGuide } from "@/lib/validation/rules-guide";
import { GuideShell, type GuideSection } from "./guide-shell";
import { GuideHome, GuideLearn, GuideTheme } from "./guide-home";
import { GuideChapter } from "./guide-chapter";
import { learningPath } from "@/lib/rules-guide/path";
import { GuidePlay } from "./guide-play";
import { GuideFicheView } from "./guide-fiche";
import { GuideLexicon, GuideSearchResults, GuideSources } from "./guide-pages";
import { cheminKey, makeGuideLinks, type FicheTab } from "./guide-links";

export type GuideView =
  | { kind: "home"; query: string }
  | { kind: "fiche"; ficheId: string; parcours: boolean; tab: FicheTab }
  | { kind: "partie" }
  | { kind: "decouvrir" }
  | { kind: "chapitre"; chapterId: string }
  | { kind: "theme"; catId: string }
  | { kind: "lexique" }
  | { kind: "sources" };

export type GuideFrame = {
  guide: RulesGuide;
  gameName: string;
  base: string;
  backHref: string;
  backLabel: string;
  manageHref?: string;
  /** Validation / retour en brouillon (propriétaire seulement). */
  statutAction?: (formData: FormData) => Promise<void>;
  /** La barre de navigation de l'app est en bas de l'écran (mobile). */
  hasBottomNav?: boolean;
  /** Où poser une question à Griotte (propriétaire, bot configuré). */
  botHref?: string;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

/** Vue « sommaire » ou « résultats » selon ?q=. */
export function homeView(sp: SearchParams): GuideView {
  return { kind: "home", query: first(sp.q).trim().slice(0, 100) };
}

export function ficheView(ficheId: string, sp: SearchParams): GuideView {
  return {
    kind: "fiche",
    ficheId,
    parcours: first(sp.parcours) === "1",
    // ?detail=1 : l'ancienne adresse (avant les onglets) reste valable.
    tab:
      first(sp.vue) === "detail" || first(sp.detail) === "1"
        ? "detail"
        : first(sp.vue) === "exemple"
          ? "exemple"
          : "essentiel",
  };
}

export function GuideRoute({ frame, view }: { frame: GuideFrame; view: GuideView }) {
  const { guide } = frame;
  const links = makeGuideLinks(frame.base, guide);

  // Un chapitre du chemin : en plein écran, sans le cadre du guide.
  if (view.kind === "chapitre") {
    const path = learningPath(guide);
    const i = path.findIndex((c) => c.id === view.chapterId);
    if (i < 0) notFound();
    const chapter = path[i];
    const following = path.slice(i + 1).find((c) => c.main === chapter.main) ?? null;
    return (
      <GuideChapter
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
      />
    );
  }

  let section: GuideSection = "accueil";
  let content: React.ReactNode;
  switch (view.kind) {
    case "home":
      content = view.query ? (
        <GuideSearchResults guide={guide} links={links} query={view.query} />
      ) : (
        <GuideHome guide={guide} links={links} />
      );
      break;
    case "fiche": {
      const fiche = guide.fiches.find((f) => f.id === view.ficheId);
      if (!fiche) notFound();
      section = "fiche";
      content = (
        <GuideFicheView
          guide={guide}
          fiche={fiche}
          links={links}
          inParcours={view.parcours}
          tab={view.tab}
          hasBottomNav={frame.hasBottomNav ?? false}
        />
      );
      break;
    }
    case "partie":
      section = "partie";
      content = <GuidePlay guide={guide} links={links} botHref={frame.botHref} />;
      break;
    case "decouvrir":
      section = "decouvrir";
      content = <GuideLearn guide={guide} links={links} gameName={frame.gameName} />;
      break;
    case "theme": {
      if (!guide.categories.some((c) => c.id === view.catId)) notFound();
      content = <GuideTheme guide={guide} links={links} catId={view.catId} />;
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
  }

  return (
    <GuideShell
      guide={guide}
      gameName={frame.gameName}
      base={frame.base}
      backHref={frame.backHref}
      backLabel={frame.backLabel}
      manageHref={frame.manageHref}
      statutAction={frame.statutAction}
      section={section}
      query={view.kind === "home" ? view.query : ""}
    >
      {content}
    </GuideShell>
  );
}
