// Écrit la partie décrite (joueurs, mode, modules) dans le cookie du guide,
// côté navigateur : la barre « Ma partie » et la feuille « Ta partie » s'en
// servent, puis la page se recalcule côté serveur.
//
// Le cookie est écrit même pour « toutes les règles » (aucun filtre) : sa
// seule présence veut dire « la partie a été réglée », et la feuille ne se
// rouvre plus d'elle-même (GuideRoute).
//
// Cookie refusé (navigation privée stricte…) : le choix ne tient pas, mais
// rien ne casse — le guide s'affiche simplement sans filtre.

import { CONTEXT_COOKIE, serializeContext, type GuideContext } from "@/lib/rules-guide/context";

/** Un an : le réglage suit la table d'une soirée à l'autre. */
const MAX_AGE = 60 * 60 * 24 * 365;

export function writeContextCookie(base: string, ctx: GuideContext) {
  try {
    const value = encodeURIComponent(serializeContext(ctx));
    document.cookie = `${CONTEXT_COOKIE}=${value}; path=${base}; max-age=${MAX_AGE}; samesite=lax`;
  } catch {
    // Cookies indisponibles : le guide reste lisible, sans filtre.
  }
}
