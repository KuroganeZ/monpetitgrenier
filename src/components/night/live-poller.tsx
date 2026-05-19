// Polling silencieux pour rafraîchir les Server Components d'une page
// soirée toutes les N millisecondes. Aucun rendu : le composant ne sert
// qu'à orchestrer router.refresh().
//
// Comportement :
//   - Lance un setInterval à l'enregistrement.
//   - Pause quand l'onglet est en arrière-plan (Page Visibility API)
//     pour éviter le polling inutile sur un onglet inactif.
//   - Refresh immédiat au retour au premier plan, pour ne pas attendre
//     un cycle complet d'intervalle.
//   - Cleanup propre au démontage.

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

type Props = {
  /** Intervalle en millisecondes (défaut : 8 000). */
  intervalMs?: number;
};

export function LivePoller({ intervalMs = 8000 }: Props) {
  const router = useRouter();

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    function start() {
      if (intervalId !== null) return;
      intervalId = setInterval(() => {
        router.refresh();
      }, intervalMs);
    }

    function stop() {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }

    function handleVisibility() {
      if (document.hidden) {
        stop();
      } else {
        // Au retour au premier plan, on refresh tout de suite (l'utilisateur
        // veut voir les changements survenus pendant son absence), puis on
        // reprend le cycle normal.
        router.refresh();
        start();
      }
    }

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [intervalMs, router]);

  return null;
}
