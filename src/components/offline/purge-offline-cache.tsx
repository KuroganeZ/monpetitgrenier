// Posé sur la page de connexion : arriver ici, c'est ne plus avoir de
// session (déconnexion, session expirée). Les pages du propriétaire
// gardées pour le hors ligne sont alors effacées de l'appareil.

"use client";

import { useEffect } from "react";
import { OFFLINE_CACHE_PREFIX } from "@/lib/offline";

export function PurgeOfflineCache() {
  useEffect(() => {
    // Le service worker efface et remet la page de repli, qui n'a rien
    // de privé. Sans lui, on efface nous-mêmes.
    const worker = navigator.serviceWorker?.controller;
    if (worker) {
      worker.postMessage({ type: "purge" });
      return;
    }
    if (!("caches" in window)) return;
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(OFFLINE_CACHE_PREFIX))
            .map((name) => caches.delete(name)),
        ),
      )
      .catch(() => {});
  }, []);
  return null;
}
