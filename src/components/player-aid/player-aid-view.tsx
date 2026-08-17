// Vue "Aides de jeu" d'un jeu (slice 1 : Ordre du tour / Actions / FAQ).
// Rend uniquement les sections présentes. Retourne null si aucune aide.
//
// Nav = pills d'ancres sticky (mobile-first, scroll horizontal). Chaque
// section a un id pour l'ancrage.

import {
  BookOpen,
  Boxes,
  HelpCircle,
  ListOrdered,
  Pencil,
  Shapes,
  Tablet,
  Trophy,
  Zap,
} from "lucide-react";
import Link from "next/link";
import {
  hasScoringContent,
  type PlayerAid,
} from "@/lib/validation/player-aid";
import { cn } from "@/lib/utils";
import { TurnOrderSection } from "./turn-order-section";
import { ActionsSection } from "./actions-section";
import { FaqSection } from "./faq-section";
import { LexiconSection } from "./lexicon-section";
import { IconsSection } from "./icons-section";
import { SetupSection } from "./setup-section";
import { ScoringSection } from "./scoring-section";
import { ShareAidButton } from "./share-aid-button";

export function PlayerAidView({
  aid,
  editHref,
  tableHref,
  shareCode,
  regenerateShareAction,
  expert = false,
  modeHrefs,
  stickyTop = "top-0",
}: {
  aid: PlayerAid | null;
  editHref?: string;
  tableHref?: string;
  /** Code de partage public (PlayerAid.shareCode) — bouton absent si null. */
  shareCode?: string | null;
  /** Server Action (déjà bindée au jeu) pour révoquer/régénérer le lien. */
  regenerateShareAction?: () => Promise<
    { ok: true; shareCode: string } | { ok: false; error: string }
  >;
  expert?: boolean;
  /**
   * Liens du toggle Débutant/Expert, construits par l'appelant quand
   * l'URL porte d'autres paramètres à préserver (l'onglet de la fiche).
   * Sans ça, `?aidMode=…` remplacerait toute la query string et ferait
   * sortir de l'onglet. Défaut = comportement historique, pour les pages
   * sans autre paramètre (/aide/[shareCode], mode table).
   */
  modeHrefs?: { beginner: string; expert: string };
  /**
   * Classe d'offset de la nav d'ancres sticky. Défaut « top-0 ». Dans la
   * fiche jeu, la barre d'onglets occupe déjà le haut : deux éléments
   * collés à top-0 se superposeraient.
   */
  stickyTop?: string;
}) {
  if (!aid) return null;

  const hasScoring = hasScoringContent(aid.scoring);

  const sections = [
    {
      id: "aid-setup",
      label: "Setup",
      icon: Boxes,
      show: aid.setup.length > 0,
      node: <SetupSection steps={aid.setup} expert={expert} />,
    },
    {
      id: "aid-turn",
      label: "Tour",
      icon: ListOrdered,
      show: aid.turnOrder.length > 0,
      node: <TurnOrderSection steps={aid.turnOrder} expert={expert} />,
    },
    {
      id: "aid-actions",
      label: "Actions",
      icon: Zap,
      show: aid.actions.length > 0,
      node: <ActionsSection actions={aid.actions} expert={expert} />,
    },
    {
      id: "aid-lexicon",
      label: "Lexique",
      icon: BookOpen,
      show: aid.lexicon.length > 0,
      node: <LexiconSection entries={aid.lexicon} expert={expert} />,
    },
    {
      id: "aid-icons",
      label: "Icônes",
      icon: Shapes,
      show: aid.icons.length > 0,
      node: <IconsSection icons={aid.icons} expert={expert} />,
    },
    {
      id: "aid-scoring",
      label: "Score",
      icon: Trophy,
      show: hasScoring,
      node: aid.scoring ? <ScoringSection scoring={aid.scoring} /> : null,
    },
    {
      id: "aid-faq",
      label: "FAQ",
      icon: HelpCircle,
      show: aid.faq.length > 0,
      node: <FaqSection entries={aid.faq} expert={expert} />,
    },
  ].filter((s) => s.show);

  if (sections.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">Aides de jeu</h2>
          <div className="flex items-center gap-3">
            {shareCode ? (
              <ShareAidButton
                shareCode={shareCode}
                regenerateAction={regenerateShareAction}
              />
            ) : null}
            {tableHref ? (
              <Link
                href={tableHref}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
              >
                <Tablet className="size-3.5" aria-hidden />
                Mode table
              </Link>
            ) : null}
            {editHref ? (
              <Link
                href={editHref}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
              >
                <Pencil className="size-3.5" aria-hidden />
                Éditer
              </Link>
            ) : null}
          </div>
        </div>
        {aid.pitch ? (
          <p className="mt-0.5 text-sm text-muted-foreground">{aid.pitch}</p>
        ) : null}
        {aid.objective ? (
          <p className="mt-1 text-sm">
            <span className="font-medium">But : </span>
            {aid.objective}
          </p>
        ) : null}
      </div>

      {/* Mode d'affichage (URL: ?aidMode=expert). Débutant = plus de détails ;
          expert = compact. */}
      <div className="inline-flex w-fit rounded-lg border p-0.5 text-sm">
        <Link
          href={modeHrefs?.beginner ?? "?aidMode=debutant"}
          scroll={false}
          className={cn(
            "rounded-md px-3 py-1 transition",
            !expert ? "bg-muted font-medium" : "text-muted-foreground",
          )}
        >
          Débutant
        </Link>
        <Link
          href={modeHrefs?.expert ?? "?aidMode=expert"}
          scroll={false}
          className={cn(
            "rounded-md px-3 py-1 transition",
            expert ? "bg-muted font-medium" : "text-muted-foreground",
          )}
        >
          Expert
        </Link>
      </div>

      {/* Nav d'ancres — sticky, scroll horizontal sur mobile */}
      <nav
        className={cn(
          "sticky z-10 -mx-1 flex gap-2 overflow-x-auto bg-background/80 px-1 py-1 backdrop-blur",
          stickyTop,
        )}
      >
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-sm font-medium transition hover:bg-muted"
          >
            <s.icon className="size-3.5" aria-hidden />
            {s.label}
          </a>
        ))}
      </nav>

      {sections.map((s) => (
        <div key={s.id} id={s.id} className="scroll-mt-14 space-y-2">
          <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            {s.label}
          </h3>
          {s.node}
        </div>
      ))}
    </section>
  );
}
