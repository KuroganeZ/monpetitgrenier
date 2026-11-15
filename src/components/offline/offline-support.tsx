// Mode hors ligne, côté page : enregistre le service worker, lui signale
// chaque page visitée, et affiche le bandeau « Hors ligne, données du
// JJ/MM » quand l'appareil n'a plus de réseau.
//
// Posé dans le layout du propriétaire et dans le mode table : les pages
// gardées hors ligne sont les siennes. Le service worker lui-même est
// décrit dans public/sw.js.

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { WifiOff } from "lucide-react";
import {
  CACHED_AT_HEADER,
  OFFLINE_CACHE_PREFIX,
  offlineBannerText,
} from "@/lib/offline";

// Numéro de build, fixé par next.config.ts : un déploiement = un nouveau
// service worker, qui purge les caches de l'ancien.
const SW_URL = `/sw.js?v=${process.env.NEXT_PUBLIC_SW_VERSION ?? "dev"}`;

// Seulement en production : en dev, un cache ferait servir des pages
// périmées à chaque modification du code.
const ENABLED = process.env.NODE_ENV === "production";

export function OfflineSupport() {
  const pathname = usePathname();

  useEffect(() => {
    if (!ENABLED || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    navigator.serviceWorker
      .register(SW_URL, { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        if (cancelled) return;
        // Une navigation douce de Next ne passe pas par le service worker
        // comme une page : on lui donne l'adresse pour qu'il la garde.
        registration.active?.postMessage({
          type: "cache-page",
          url: window.location.href,
        });
      })
      .catch(() => {
        // Sans service worker, l'app marche comme avant, en ligne.
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return <OfflineBanner />;
}

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

function OfflineBanner() {
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );
  const pathname = usePathname();
  const [cachedAt, setCachedAt] = useState<string | null>(null);

  // La date de la copie gardée de cette page, s'il y en a une.
  useEffect(() => {
    if (!offline || !("caches" in window)) return;
    let cancelled = false;
    findCachedAt(window.location.href).then((value) => {
      if (!cancelled) setCachedAt(value);
    });
    return () => {
      cancelled = true;
    };
  }, [offline, pathname]);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-[env(safe-area-inset-top)]"
    >
      <p className="inline-flex items-center gap-1.5 rounded-b-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow">
        <WifiOff className="size-3.5" aria-hidden />
        {offlineBannerText(cachedAt)}
      </p>
    </div>
  );
}

async function findCachedAt(url: string): Promise<string | null> {
  try {
    const names = await caches.keys();
    const pages = names.find((n) => n.startsWith(`${OFFLINE_CACHE_PREFIX}pages-`));
    if (!pages) return null;
    const cache = await caches.open(pages);
    const match =
      (await cache.match(url)) ?? (await cache.match(url, { ignoreSearch: true }));
    return match?.headers.get(CACHED_AT_HEADER) ?? null;
  } catch {
    return null;
  }
}
