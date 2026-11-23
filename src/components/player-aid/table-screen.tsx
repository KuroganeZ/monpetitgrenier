// Ce qui tient l'écran pendant le mode table : le garder allumé, et sur
// ordinateur, passer en vrai plein écran.

"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Maximize, Minimize } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Garde l'écran allumé tant que la page est ouverte. Le navigateur rend ce
 * verrou dès qu'on change d'onglet ou d'application : on le reprend au retour.
 */
export function KeepScreenAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let left = false;

    async function acquire() {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (left) await next?.release();
        else lock = next;
      } catch {
        // Refusé (batterie faible, navigateur) : la page reste utilisable,
        // l'écran s'éteindra simplement comme d'habitude.
      }
    }

    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      left = true;
      document.removeEventListener("visibilitychange", acquire);
      lock?.release().catch(() => {});
    };
  }, []);

  return null;
}

function subscribeToFullscreen(onChange: () => void): () => void {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

/** Masqué au téléphone : la page y occupe déjà tout l'écran. */
export function FullscreenToggle() {
  const fullscreen = useSyncExternalStore(
    subscribeToFullscreen,
    () => document.fullscreenElement != null,
    () => false,
  );

  // En quittant le mode table, on ne laisse pas le reste du site en plein écran.
  useEffect(() => {
    return () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  const label = fullscreen ? "Quitter le plein écran" : "Plein écran";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="hidden size-11 lg:inline-flex"
      aria-label={label}
      title={label}
      onClick={() => {
        const change = fullscreen
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen();
        change.catch(() => {});
      }}
    >
      {fullscreen ? <Minimize /> : <Maximize />}
    </Button>
  );
}
