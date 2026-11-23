// Les fiches d'une aide de jeu, dans leur ordre de lecture. Seules celles
// qui ont du contenu existent : un jeu peut très bien n'en avoir que deux.

import {
  BookOpen,
  Boxes,
  HelpCircle,
  Lightbulb,
  ListOrdered,
  Shapes,
  Trophy,
  Zap,
} from "lucide-react";
import {
  explainSteps,
  hasScoringContent,
  type PlayerAid,
} from "@/lib/validation/player-aid";
import type { AidCard } from "./aid-deck";
import { ActionsSection } from "./actions-section";
import { ExplainSection } from "./explain-section";
import { FaqSection } from "./faq-section";
import { IconsSection } from "./icons-section";
import { LexiconSection } from "./lexicon-section";
import { ScoringSection } from "./scoring-section";
import { SetupSection } from "./setup-section";
import { TurnOrderSection } from "./turn-order-section";

const ICON = "size-4";

export function buildAidCards(aid: PlayerAid, expert = false): AidCard[] {
  const cards: (AidCard | false)[] = [
    explainSteps(aid).length > 0 && {
      id: "fiche-expliquer",
      label: "Expliquer",
      icon: <Lightbulb className={ICON} aria-hidden />,
      content: <ExplainSection aid={aid} />,
    },
    aid.setup.length > 0 && {
      id: "fiche-mise-en-place",
      label: "Mise en place",
      icon: <Boxes className={ICON} aria-hidden />,
      content: <SetupSection steps={aid.setup} expert={expert} />,
    },
    aid.turnOrder.length > 0 && {
      id: "fiche-tour",
      label: "Tour",
      icon: <ListOrdered className={ICON} aria-hidden />,
      content: <TurnOrderSection steps={aid.turnOrder} expert={expert} />,
    },
    aid.actions.length > 0 && {
      id: "fiche-actions",
      label: "Actions",
      icon: <Zap className={ICON} aria-hidden />,
      content: <ActionsSection actions={aid.actions} expert={expert} />,
    },
    aid.icons.length > 0 && {
      id: "fiche-icones",
      label: "Icônes",
      icon: <Shapes className={ICON} aria-hidden />,
      content: <IconsSection icons={aid.icons} expert={expert} />,
    },
    hasScoringContent(aid.scoring) &&
      aid.scoring != null && {
        id: "fiche-score",
        label: "Score",
        icon: <Trophy className={ICON} aria-hidden />,
        content: <ScoringSection scoring={aid.scoring} />,
      },
    aid.lexicon.length > 0 && {
      id: "fiche-lexique",
      label: "Lexique",
      icon: <BookOpen className={ICON} aria-hidden />,
      content: <LexiconSection entries={aid.lexicon} expert={expert} />,
    },
    aid.faq.length > 0 && {
      id: "fiche-questions",
      label: "Questions",
      icon: <HelpCircle className={ICON} aria-hidden />,
      content: <FaqSection entries={aid.faq} expert={expert} />,
    },
  ];
  return cards
    .filter((card): card is AidCard => card !== false)
    .map((card) => ({ ...card, page: aid.pages?.[card.id] }));
}
