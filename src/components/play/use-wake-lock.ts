// Garder l'écran allumé pendant une partie (API Screen Wake Lock).
//
// Le téléphone est posé sur la table : qu'il s'éteigne au milieu d'un tour
// oblige à le déverrouiller pour compter un point. Le navigateur relâche le
// verrou quand on quitte l'app ; on le redemande au retour, tant que
// l'option est cochée. Sans l'API (ancien navigateur), `supported` est faux
// et l'écran ne propose pas l'option.

"use client";

import { useEffect, useSyncExternalStore } from "react";

type Sentinel = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & {
  wakeLock?: { request: (type: "screen") => Promise<Sentinel> };
};

const noop = () => () => {};

export function useWakeLock(enabled: boolean): { supported: boolean } {
  const supported = useSyncExternalStore(
    noop,
    () => "wakeLock" in navigator,
    () => false,
  );

  useEffect(() => {
    if (!enabled || !supported) return;
    let sentinel: Sentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        const lock = await (navigator as WakeLockNavigator).wakeLock?.request("screen");
        if (cancelled) void lock?.release();
        else sentinel = lock ?? null;
      } catch {
        // Refusé (économie d'énergie, onglet caché) : l'écran s'éteindra
        // comme d'habitude, rien d'autre ne change.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void request();
    };
    void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => {});
    };
  }, [enabled, supported]);

  return { supported };
}
