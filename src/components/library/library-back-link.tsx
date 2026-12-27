"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, type ReactNode } from "react";
import { libraryHref, parseLibraryFilters } from "@/lib/library-filters";

const KEY = "mpg-catalogue-return-v1";
type RememberedPosition = { catalogue: string; detail: string; top: number; restore: boolean };

function canonicalCatalogue(href: string) {
  const url = new URL(href, window.location.origin);
  return url.origin === window.location.origin && url.pathname === "/"
    ? libraryHref(parseLibraryFilters(Object.fromEntries(url.searchParams))) : null;
}

function readPosition(): RememberedPosition | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as RememberedPosition | null;
    return value && typeof value.catalogue === "string" && typeof value.detail === "string" &&
      Number.isFinite(value.top) && value.top >= 0 ? value : null;
  } catch { return null; }
}

function writePosition(value: RememberedPosition) {
  try { sessionStorage.setItem(KEY, JSON.stringify(value)); } catch { /* historique natif toujours disponible */ }
}

/** Le catalogue enregistre sa position uniquement lorsqu'une fiche est
 * effectivement visée. Le bouton retour explicite peut la demander ; le
 * bouton navigateur reste géré par l'historique normal de Next. */
export function LibraryReturnPosition() {
  useLayoutEffect(() => {
    const saved = readPosition();
    const current = canonicalCatalogue(location.href);
    let frame = 0;
    if (saved?.restore && saved.catalogue === current) {
      writePosition({ ...saved, restore: false });
      // Après le rendu de la grille, sans défilement doux ni animation.
      frame = requestAnimationFrame(() => window.scrollTo({ top: saved.top, behavior: "instant" }));
    }
    function remember(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      const link = target?.closest<HTMLAnchorElement>("a[href]");
      const row = target?.closest<HTMLElement>("tr[data-cover-id]");
      const detail = link ? new URL(link.href, location.origin).pathname
        : row && !target?.closest("button, summary, details") ? `/library/${row.dataset.coverId}` : "";
      if (!/^\/library\/[a-zA-Z0-9_-]+$/.test(detail) || detail === "/library/new") return;
      const catalogue = canonicalCatalogue(location.href);
      if (catalogue && !new URLSearchParams(location.search).has("soir")) {
        writePosition({ catalogue, detail, top: window.scrollY, restore: false });
      }
    }
    document.addEventListener("click", remember, true);
    return () => { document.removeEventListener("click", remember, true); cancelAnimationFrame(frame); };
  }, []);
  return null;
}

/** Le lien normal reste valide lors d'une entrée directe, d'un autre
 * onglet ou d'un lien invité ; aucun historique externe n'est supposé. */
export function LibraryBackLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const router = useRouter();
  return <Link href={href} className={className} onClick={(event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const saved = readPosition();
    const catalogue = canonicalCatalogue(href);
    if (!saved || !catalogue || saved.catalogue !== catalogue || saved.detail !== location.pathname) return;
    writePosition({ ...saved, restore: true });
    event.preventDefault();
    router.push(href, { scroll: false });
  }}>{children}</Link>;
}
