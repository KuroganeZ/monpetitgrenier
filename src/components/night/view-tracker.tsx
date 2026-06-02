// Beacon de comptage des ouvertures du lien invité.
//
// Rendu dans le layout /n/[shareCode]. Au montage (= chargement réel de
// la page), envoie un POST /n/[shareCode]/track qui incrémente le
// compteur. Ne rend rien.
//
// Pourquoi un composant client plutôt qu'un appel dans le Server
// Component : le LivePoller fait un router.refresh() toutes les 8 s. Ce
// refresh ré-exécute les Server Components mais NE remonte PAS les
// composants client déjà montés → le beacon ne part qu'une fois par
// vraie ouverture, pas à chaque cycle de polling.

"use client";

import { useEffect, useRef } from "react";

export function ViewTracker({ shareCode }: { shareCode: string }) {
  // Garde anti double-envoi : en dev, React StrictMode invoque l'effet
  // deux fois sur la même instance. Le ref persiste entre les deux et
  // évite de compter l'ouverture en double.
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    // keepalive : le POST aboutit même si l'utilisateur navigue tout de
    // suite après. Silent fail : un compteur raté ne doit rien casser.
    fetch(`/n/${shareCode}/track`, {
      method: "POST",
      keepalive: true,
    }).catch(() => {});
  }, [shareCode]);

  return null;
}
