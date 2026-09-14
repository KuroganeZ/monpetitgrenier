// Mini card pour afficher une stat d'un jeu (joueurs / durée / complexité / âge).
//
// Utilisée à la fois dans GameDetailView (fiche complète) et dans le
// Dialog de GameCard (preview au clic sur une carte) — sortie en
// composant à part pour rester DRY entre les deux usages.

import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  /** Classes Tailwind pour la couleur d'accent de l'icône (fond + couleur). */
  accent: string;
};

export function StatCard({ icon: Icon, label, value, accent }: Props) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-card shadow-xs px-4 py-3">
      <div
        className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${accent}`}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="truncate text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}
