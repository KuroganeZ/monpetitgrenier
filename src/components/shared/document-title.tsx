"use client";

// Titre de l'onglet pour les pages 404. Une page introuvable reçoit
// toujours les métadonnées du layout racine (« Mon Petit Grenier ») :
// not-found.tsx ne peut pas en déclarer d'autres, et Next réécrit le titre
// après l'affichage. On le repose donc à chaque réécriture, tant que la
// page est à l'écran.

import { useEffect } from "react";

export function DocumentTitle({ title }: { title: string }) {
  useEffect(() => {
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
  return null;
}
