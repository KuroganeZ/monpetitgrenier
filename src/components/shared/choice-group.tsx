// Choix unique parmi deux à quatre options, en boutons côte à côte.
//
// Le motif existait en quatre exemplaires recopiés (sens de victoire et
// contexte, dans les deux formulaires de partie) : même grille, même ambre
// sur l'option retenue, mêmes 44 px — et quatre endroits à corriger pour
// chaque détail. La règle du projet autorise à factoriser à partir de la
// troisième occurrence.
//
// Construit sur ToggleGroup (Base UI) plutôt que sur des <button> à la
// main : on hérite du clavier (flèches entre les options, Home/Fin) et du
// rôle ARIA de groupe, qui manquaient.

"use client";

import type { ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

type Option<T extends string> = {
  value: T;
  /** Le plus souvent un mot ; peut porter une miniature (choix du thème). */
  label: ReactNode;
};

type Props<T extends string> = {
  /** Annoncé aux lecteurs d'écran comme nom du groupe. */
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
  /** Ajouts aux boutons (ex. largeur selon le libellé plutôt qu'égale). */
  itemClassName?: string;
};

export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
  itemClassName,
}: Props<T>) {
  return (
    <ToggleGroup
      aria-label={label}
      // Base UI raisonne en liste de valeurs pressées ; ici il n'y en a
      // qu'une. Un clic sur l'option déjà choisie renvoie une liste vide :
      // on garde alors la valeur courante plutôt que de laisser le groupe
      // sans réponse, car ces choix n'ont pas d'état « rien ».
      value={[value]}
      onValueChange={(next) => {
        const chosen = (next as T[])[0];
        if (chosen) onChange(chosen);
      }}
      disabled={disabled}
      className={cn("grid w-full grid-cols-3 gap-2", className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          variant="outline"
          className={cn(
            "w-full bg-card",
            // L'ambre de la marque sur l'option retenue : la couleur seule
            // ne suffit pas, aria-pressed (posé par ToggleGroup) porte
            // l'information pour les lecteurs d'écran.
            "aria-pressed:border-mustard-500 aria-pressed:bg-mustard-100 aria-pressed:font-medium aria-pressed:text-mustard-900",
            "dark:aria-pressed:bg-mustard-900/40 dark:aria-pressed:text-mustard-100",
            itemClassName,
          )}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
