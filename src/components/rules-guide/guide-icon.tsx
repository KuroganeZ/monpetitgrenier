// Une icône du guide des règles (cf. GUIDE_ICONS) : d'une catégorie, et en
// format 3 d'un intertitre ou d'un point.

import {
  ArrowLeftRight,
  Ban,
  BookOpen,
  CircleCheck,
  Eye,
  Footprints,
  Hammer,
  Heart,
  Hourglass,
  KeyRound,
  TriangleAlert,
  Users,
  Zap,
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
  joueurs: Users,
  temps: Hourglass,
  deplacement: Footprints,
  construire: Hammer,
  echange: ArrowLeftRight,
  vision: Eye,
  interdit: Ban,
  cle: KeyRound,
  eclair: Zap,
  soin: Heart,
  attention: TriangleAlert,
  valide: CircleCheck,
};

export function GuideIcon({ name, className }: { name: GuideIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden />;
}
