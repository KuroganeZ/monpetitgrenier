// Garde tout un guide des règles pour le hors ligne : demande au service
// worker (public/sw.js, message « cache-guide ») de copier ses pages, une
// à la fois, en fond — sur la table, le réseau manque souvent.
//
// Dans le guide, une ligne discrète dit où en est la copie : « Copie pour
// le hors ligne… », puis « Disponible hors ligne · 42 pages ». Sur une
// soirée (`quiet`), rien ne s'affiche : la copie se fait sans bruit.
//
// Seulement en production, avec un service worker, et en ligne : sinon le
// composant ne fait rien et n'affiche rien.

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CloudDownload, CloudOff } from "lucide-react";

const ENABLED = process.env.NODE_ENV === "production";

type Status = { state: "idle" } | { state: "copying" } | { state: "done"; count: number };

export function GuideOffline({
  base,
  urls,
  quiet = false,
}: {
  /** L'adresse du guide : identifie la copie. */
  base: string;
  /** Les pages à garder (lib/rules-guide/offline-pages.ts). */
  urls: string[];
  /** Copier sans rien afficher (page d'une soirée). */
  quiet?: boolean;
}) {
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const key = urls.join("\n");

  useEffect(() => {
    if (!ENABLED || !("serviceWorker" in navigator) || !navigator.onLine) return;
    let cancelled = false;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; key?: string; count?: number } | null;
      if (data?.type === "guide-cached" && data.key === base && !cancelled) {
        setStatus({ state: "done", count: data.count ?? 0 });
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    navigator.serviceWorker.ready
      .then((registration) => {
        if (cancelled || !registration.active) return;
        setStatus({ state: "copying" });
        registration.active.postMessage({ type: "cache-guide", key: base, urls: key.split("\n") });
      })
      .catch(() => {
        // Sans service worker : le guide marche comme avant, en ligne.
      });
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [base, key]);

  if (quiet || status.state === "idle") return null;
  return (
    <p
      role="status"
      className="flex items-center gap-1.5 text-xs text-muted-foreground"
    >
      {status.state === "copying" ? (
        <>
          <CloudDownload className="size-3.5 shrink-0" aria-hidden />
          Copie pour le hors ligne…
        </>
      ) : status.count > 0 ? (
        <>
          <CloudOff className="size-3.5 shrink-0" aria-hidden />
          Disponible hors ligne · {status.count} page{status.count > 1 ? "s" : ""}
        </>
      ) : null}
    </p>
  );
}

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Sans réseau, dans le guide : ce qui ne marche pas, et ce qui reste. La
 * recherche et « Ma partie » passent par le serveur ; les pages gardées
 * montrent le réglage du moment où elles ont été copiées.
 */
export function GuideOfflineNote() {
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );
  if (!offline) return null;
  return (
    <p role="note" className="flex gap-2 rounded-xl border border-dashed bg-card p-3 text-sm">
      <CloudOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span>
        Sans réseau, la recherche et les changements de « Ma partie » attendent son retour.
        Les thèmes, les fiches gardées, le lexique et tes fiches de table restent là.
      </span>
    </p>
  );
}
