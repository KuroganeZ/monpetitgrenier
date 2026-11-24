// L'icône d'une catégorie du guide des règles (cf. GUIDE_ICONS).

import {
  BookOpen,
  Coins,
  Dices,
  Flag,
  Hand,
  Layers,
  LayoutGrid,
  Map,
  RefreshCw,
  Shield,
  Shuffle,
  Star,
  Swords,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { GuideIcon as GuideIconName } from "@/lib/validation/rules-guide";

const ICONS: Record<GuideIconName, LucideIcon> = {
  but: Trophy,
  tour: RefreshCw,
  "mise-en-place": LayoutGrid,
  actions: Hand,
  combat: Swords,
  cartes: Layers,
  plateau: Map,
  ressources: Coins,
  des: Dices,
  score: Star,
  fin: Flag,
  faction: Shield,
  variante: Shuffle,
  regles: BookOpen,
};

export function GuideIcon({ name, className }: { name: GuideIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden />;
}
