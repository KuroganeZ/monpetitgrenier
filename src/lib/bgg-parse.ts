// Parsing pur du XML BGG (BoardGameGeek XML API v2) vers nos types.
//
// Séparé de `bgg.ts` (qui fait le réseau + le cache + `server-only`) pour
// deux raisons :
//   1. Testabilité : ces fonctions sont pures (string XML → objet), donc
//      testables sans réseau ni `server-only` (qui throw hors RSC).
//   2. Lisibilité : la logique de mapping XML, la plus piégeuse (tableau
//      vs objet unique, champs manquants, entités HTML), est isolée.
//
// Ne JAMAIS importer `server-only` ici : ce module doit rester importable
// depuis les tests (environnement node).

import { XMLParser } from "fast-xml-parser";

export type BggSearchResult = {
  bggId: number;
  name: string;
  yearPublished: number | null;
};

export type BggGameDetails = {
  bggId: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  minPlayers: number;
  maxPlayers: number;
  minPlayTime: number | null;
  maxPlayTime: number | null;
  minAge: number | null;
  complexity: number | null;
  publisher: string | null;
  designer: string | null;
};

/** Item de la collection d'un utilisateur BGG (endpoint /collection). */
export type BggCollectionItem = {
  bggId: number;
  name: string;
  owned: boolean;
  wishlist: boolean;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseAttributeValue: true,
  trimValues: true,
});

// ─── Helpers ──────────────────────────────────────────────────────────────

export function decodeHtmlEntities(s: string | null | undefined): string | null {
  if (!s) return null;
  return String(s)
    .replace(/&#10;/g, "\n")
    .replace(/&#13;/g, "\r")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function toArray<T>(v: T | T[] | undefined): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function toNumberOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Texte d'un nœud XML, qu'il soit une string nue ou `{ "#text": ... }`
 *  (fast-xml-parser met le texte sous #text quand le nœud a des attributs). */
function nodeText(v: unknown): string {
  if (typeof v === "string") return v;
  if (v && typeof v === "object") {
    const t = (v as { "#text"?: unknown })["#text"];
    if (typeof t === "string") return t;
    if (typeof t === "number") return String(t);
  }
  return "";
}

// ─── Parsing ──────────────────────────────────────────────────────────────

/** Parse la réponse XML de /search en résultats légers (id, nom, année). */
export function parseSearchXml(xml: string): BggSearchResult[] {
  const parsed = parser.parse(xml) as {
    items?: {
      item?: Array<Record<string, unknown>> | Record<string, unknown>;
    };
  };

  const items = toArray(parsed?.items?.item);
  const results: BggSearchResult[] = items.map((item) => {
    const id = toNumberOrNull((item as Record<string, unknown>)["@_id"]);
    const name = (item as { name?: { "@_value"?: string } }).name?.["@_value"];
    const year = (item as { yearpublished?: { "@_value"?: unknown } })
      .yearpublished?.["@_value"];
    return {
      bggId: id ?? 0,
      name: typeof name === "string" ? name : "",
      yearPublished: toNumberOrNull(year),
    };
  });

  return results
    .filter((r) => r.bggId > 0 && r.name.length > 0)
    .slice(0, 15);
}

/**
 * Mappe UN nœud <item> de /thing (déjà parsé) vers BggGameDetails.
 * Partagé par parseDetailsXml (1 jeu) et parseDetailsXmlMany (batch).
 * bggId vient de l'attribut @_id de l'item, avec repli sur `fallbackId`.
 */
function mapDetailsItem(
  item: Record<string, unknown>,
  fallbackId: number,
): BggGameDetails {
  type NameNode = { "@_type"?: string; "@_value"?: string };
  type LinkNode = { "@_type"?: string; "@_value"?: string };
  type ValueAttr = { "@_value"?: unknown };

  const bggId = toNumberOrNull(item["@_id"]) ?? fallbackId;

  const names = toArray<NameNode>(item.name as NameNode | NameNode[] | undefined);
  const primary = names.find((n) => n["@_type"] === "primary") ?? names[0];

  const links = toArray<LinkNode>(item.link as LinkNode | LinkNode[] | undefined);
  const designer =
    links.find((l) => l["@_type"] === "boardgamedesigner")?.["@_value"] ?? null;
  const publisher =
    links.find((l) => l["@_type"] === "boardgamepublisher")?.["@_value"] ??
    null;

  const stats = item.statistics as
    | { ratings?: { averageweight?: ValueAttr } }
    | undefined;
  const weightRaw = stats?.ratings?.averageweight?.["@_value"];
  const weight = toNumberOrNull(weightRaw);
  const complexity = weight && weight > 0 ? weight : null;

  const minPlayers =
    toNumberOrNull((item.minplayers as ValueAttr | undefined)?.["@_value"]) ?? 1;
  const maxPlayers =
    toNumberOrNull((item.maxplayers as ValueAttr | undefined)?.["@_value"]) ??
    minPlayers;
  const minPlayTime = toNumberOrNull(
    (item.minplaytime as ValueAttr | undefined)?.["@_value"],
  );
  const maxPlayTime = toNumberOrNull(
    (item.maxplaytime as ValueAttr | undefined)?.["@_value"],
  );
  const minAge = toNumberOrNull(
    (item.minage as ValueAttr | undefined)?.["@_value"],
  );

  return {
    bggId,
    name: typeof primary?.["@_value"] === "string" ? primary["@_value"] : "",
    description: decodeHtmlEntities(item.description as string | undefined),
    imageUrl: typeof item.image === "string" ? (item.image as string) : null,
    thumbnailUrl:
      typeof item.thumbnail === "string" ? (item.thumbnail as string) : null,
    minPlayers,
    maxPlayers: maxPlayers >= minPlayers ? maxPlayers : minPlayers,
    minPlayTime: minPlayTime && minPlayTime > 0 ? minPlayTime : null,
    maxPlayTime: maxPlayTime && maxPlayTime > 0 ? maxPlayTime : null,
    minAge: minAge && minAge > 0 ? minAge : null,
    complexity,
    publisher:
      typeof publisher === "string" && publisher.length > 0 ? publisher : null,
    designer:
      typeof designer === "string" && designer.length > 0 ? designer : null,
  };
}

/**
 * Parse la réponse XML de /thing pour UN jeu.
 * Retourne null si l'item est absent/malformé.
 */
export function parseDetailsXml(
  xml: string,
  bggId: number,
): BggGameDetails | null {
  const parsed = parser.parse(xml) as {
    items?: { item?: Record<string, unknown> };
  };
  const item = parsed?.items?.item;
  if (!item || typeof item !== "object") return null;
  return mapDetailsItem(item, bggId);
}

/**
 * Parse la réponse XML de /thing pour PLUSIEURS jeux (requête batch
 * `?id=1,2,3`). Écarte les items sans id valide.
 */
export function parseDetailsXmlMany(xml: string): BggGameDetails[] {
  const parsed = parser.parse(xml) as {
    items?: {
      item?: Array<Record<string, unknown>> | Record<string, unknown>;
    };
  };
  return toArray(parsed?.items?.item)
    .map((item) => mapDetailsItem(item, 0))
    .filter((d) => d.bggId > 0);
}

/**
 * Parse la réponse XML de /collection en items (bggId, nom, statuts).
 * Écarte les items sans objectid valide. Les détails complets (joueurs,
 * durée…) ne sont PAS dans /collection → à récupérer via /thing batch.
 */
export function parseCollectionXml(xml: string): BggCollectionItem[] {
  const parsed = parser.parse(xml) as {
    items?: {
      item?: Array<Record<string, unknown>> | Record<string, unknown>;
    };
  };

  return toArray(parsed?.items?.item)
    .map((item) => {
      const bggId = toNumberOrNull(item["@_objectid"]) ?? 0;
      const status = (item.status ?? {}) as Record<string, unknown>;
      return {
        bggId,
        name: nodeText(item.name),
        owned: toNumberOrNull(status["@_own"]) === 1,
        wishlist: toNumberOrNull(status["@_wishlist"]) === 1,
      };
    })
    .filter((c) => c.bggId > 0 && c.name.length > 0);
}
