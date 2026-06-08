// Polling live d'une page soirée. Au lieu de rafraîchir les Server
// Components en aveugle toutes les N ms (coûteux : refetch + re-render
// complet), on interroge un endpoint léger /n/[shareCode]/revision qui
// renvoie une empreinte de l'état mutable. On ne déclenche router.refresh()
// (le re-render complet) QUE si la révision a changé.
//
// Comportement :
//   - setInterval qui poll la révision.
//   - Pause quand l'onglet est en arrière-plan (Page Visibility API).
//   - Au retour au premier plan : poll immédiat (refresh si changement).
//   - Le tout premier poll établit la référence (pas de refresh).
//   - Erreurs réseau ignorées silencieusement (on retentera au tick suivant).
//   - Cleanup propre au démontage.

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  /** Code de partage de la soirée (pour interroger l'endpoint révision). */
  shareCode: string;
  /** Intervalle en millisecondes (défaut : 8 000). */
  intervalMs?: number;
};

export function LivePoller({ shareCode, intervalMs = 8000 }: Props) {
  const router = useRouter();
  // Dernière révision connue. null tant qu'on n'a pas fait le 1er poll.
  const lastRev = useRef<string | null>(null);
  // Message annoncé aux lecteurs d'écran quand la page se met à jour toute
  // seule (changement détecté via le polling). Sans ça, le contenu change
  // silencieusement pour un utilisateur non-voyant.
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch(`/n/${shareCode}/revision`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const { rev } = (await res.json()) as { rev: string };
        if (cancelled) return;

        if (lastRev.current === null) {
          // Premier poll : on mémorise l'état courant sans rafraîchir.
          lastRev.current = rev;
        } else if (rev !== lastRev.current) {
          lastRev.current = rev;
          setAnnouncement("La soirée a été mise à jour.");
          router.refresh();
        }
      } catch {
        // Réseau indisponible : on ignore et on retentera au prochain tick.
      }
    }

    function start() {
      if (intervalId !== null) return;
      intervalId = setInterval(poll, intervalMs);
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
        poll();
        start();
      }
    }

    if (!document.hidden) {
      poll();
      start();
    }
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [shareCode, intervalMs, router]);

  // Région live discrète (visible uniquement des lecteurs d'écran). aria-live
  // "polite" : l'annonce attend une pause dans la lecture, sans interrompre.
  return (
    <p className="sr-only" role="status" aria-live="polite">
      {announcement}
    </p>
  );
}
