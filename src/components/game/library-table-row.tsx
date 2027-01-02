// Une ligne du tableau de la ludothèque, cliquable en entier.
//
// Le nom du jeu reste un vrai lien (clavier, lecteur d'écran, clic du
// milieu pour un nouvel onglet). Ce composant ajoute seulement qu'un clic
// ailleurs sur la ligne ouvre aussi la fiche. Un lien étiré en CSS
// (::after) ne pouvait pas couvrir toute la ligne : la colonne du nom
// reste collée à gauche quand le tableau défile, et elle devient alors le
// cadre du lien étiré.
//
// Les cellules sont rendues par le serveur et passées en children.

"use client";

import { useRouter } from "next/navigation";

type Props = {
  href: string;
  /** Repères de la sélection multiple (cf. LibrarySelection). */
  gameId: string;
  gameName: string;
  className?: string;
  children: React.ReactNode;
};

export function LibraryTableRow({
  href,
  gameId,
  gameName,
  className,
  children,
}: Props) {
  const router = useRouter();

  return (
    <tr
      data-cover-id={gameId}
      data-cover-name={gameName}
      className={className}
      onClick={(e) => {
        // Un lien ou le dépliant des extensions gère son propre clic.
        const target = e.target as HTMLElement;
        if (target.closest("a, button, summary, details")) return;
        // Une sélection de texte n'est pas un clic.
        if (window.getSelection()?.toString()) return;
        if (href.startsWith("/l/")) window.location.assign(href);
        else router.push(href);
      }}
    >
      {children}
    </tr>
  );
}
