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
import { MAX_PLAYERS } from "@/lib/validation/game";

/** BGG répond HTTP 200 avec un document <errors> pour un pseudo inconnu
 *  (endpoint /collection). Erreur dédiée pour un message UI clair. */
export class BggInvalidUsernameError extends Error {
  constructor() {
    super("Pseudo BGG introuvable.");
    this.name = "BggInvalidUsernameError";
  }
}

export type BggSearchResult = {
  bggId: number;
  /**
   * Le nom qui correspond à la recherche. Souvent un nom ALTERNATIF :
   * chercher « Les Aventuriers du Rail » renvoie ce nom-là, pas le nom
   * principal anglais « Ticket to Ride ».
   */
  name: string;
  yearPublished: number | null;
  /** BGG classe les extensions à part (type boardgameexpansion). */
  isExpansion: boolean;
  // Champs d'enrichissement, remplis par un second appel /thing groupé
  // (cf. searchGames). Absents si BGG n'a pas répondu à temps : la
  // recherche reste utilisable avec le seul nom.
  /** Nom principal BGG, quand il diffère du nom trouvé. */
  primaryName?: string | null;
  thumbnailUrl?: string | null;
  minPlayers?: number;
  maxPlayers?: number;
  minPlayTime?: number | null;
  maxPlayTime?: number | null;
  /** Nombre de notes BGG : notre mesure de popularité pour trier. */
  usersRated?: number | null;
  /**
   * Le jeu est déjà dans le grenier (ou la wishlist). Rempli par la route
   * /api/bgg/search à chaque requête, jamais mis en cache : la base change
   * plus vite que BGG.
   */
  existing?: { id: string; wishlist: boolean } | null;
};

export type BggGameDetails = {
  bggId: number;
  name: string;
  /** Autres noms connus de BGG (éditions étrangères, titres français…). */
  alternateNames: string[];
  yearPublished: number | null;
  isExpansion: boolean;
  usersRated: number | null;
  /** Note moyenne BGG sur 10 (2 décimales), null si personne n'a noté. */
  bggRating: number | null;
  /** Nombres de joueurs idéaux selon le sondage BGG, croissants. */
  bestPlayers: number[];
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
  /** Catégories BGG (« Fantasy », « Economic »…), en anglais. */
  categories: string[];
  /** Mécaniques BGG (« Worker Placement »…), en anglais. */
  mechanics: string[];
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

// Entités nommées rencontrées dans les textes BGG. Les références
// numériques (&#233;, &#x2013;) sont, elles, décodées génériquement.
const NAMED_ENTITIES: Record<string, string> = {
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  laquo: "«",
  raquo: "»",
  bull: "•",
  middot: "·",
  times: "×",
  deg: "°",
  copy: "©",
  reg: "®",
  trade: "™",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  agrave: "à",
  acirc: "â",
  ccedil: "ç",
  icirc: "î",
  ocirc: "ô",
  ucirc: "û",
  auml: "ä",
  ouml: "ö",
  uuml: "ü",
  szlig: "ß",
};

function fromCodePointSafe(code: number, original: string): string {
  return Number.isInteger(code) && code > 0 && code <= 0x10ffff
    ? String.fromCodePoint(code)
    : original;
}

/**
 * Répare un texte UTF-8 qui a été lu comme du Latin-1 : « Ã© » au lieu
 * de « é ». Certaines fiches BGG sont stockées ainsi (double encodage).
 *
 * Prudent par construction : on ne touche au texte que s'il contient le
 * motif typique ET que la réinterprétation en UTF-8 est valide. Un vrai
 * nom en Latin-1 donnerait une séquence invalide, et resterait intact.
 */
function repairMojibake(s: string): string {
  if (!/[\u00C2-\u00F4][\u0080-\u00BF]/.test(s)) return s;
  // Un caractère au-delà de Latin-1 prouve que le texte n'est pas une
  // simple suite d'octets mal lue.
  for (const c of s) if (c.charCodeAt(0) > 0xff) return s;
  try {
    const bytes = Uint8Array.from(s, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return s;
  }
}

/**
 * Décode les entités HTML d'un texte BGG et répare son encodage.
 *
 * Le lecteur XML ne décode que les cinq entités XML (&amp;, &lt;…). Or
 * BGG emploie partout des références numériques — « Pok&#233;mon »,
 * « &#8211; » — que l'app affichait telles quelles. Les descriptions sont
 * même échappées deux fois (&amp;#233;), d'où ce second passage.
 *
 * &amp; est décodé EN DERNIER : « &amp;#233; » doit donner « &#233; »
 * (un texte qui parle d'entités), pas « é ».
 */
export function decodeHtmlEntities(
  s: string | null | undefined,
): string | null {
  if (!s) return null;
  const decoded = String(s)
    .replace(/&#(\d+);/g, (m, d: string) => fromCodePointSafe(Number(d), m))
    .replace(/&#x([0-9a-f]+);/gi, (m, h: string) =>
      fromCodePointSafe(parseInt(h, 16), m),
    )
    .replace(/&([a-z]+);/gi, (m, name: string) =>
      name.toLowerCase() === "amp" ? m : (NAMED_ENTITIES[name] ?? m),
    )
    .replace(/&amp;/g, "&");
  const out = repairMojibake(decoded).trim();
  return out.length > 0 ? out : null;
}

/** decodeHtmlEntities pour un nom : jamais null, chaîne vide au pire. */
function decodeName(v: unknown): string {
  return decodeHtmlEntities(attrText(v)) ?? "";
}

function toArray<T>(v: T | T[] | undefined): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

/** Nombre de joueurs ramené entre 1 et MAX_PLAYERS. */
function clampPlayers(n: number): number {
  return Math.min(MAX_PLAYERS, Math.max(1, Math.round(n)));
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
  if (typeof v === "number") return String(v);
  if (v && typeof v === "object") {
    const t = (v as { "#text"?: unknown })["#text"];
    if (typeof t === "string") return t;
    if (typeof t === "number") return String(t);
  }
  return "";
}

/** Valeur d'attribut en texte. parseAttributeValue:true convertit les
 *  valeurs purement numériques en number (ex : un jeu nommé "1830") — on
 *  les re-normalise en string au lieu de les perdre. */
function attrText(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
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
    const name = (item as { name?: { "@_value"?: unknown } }).name?.["@_value"];
    const year = (item as { yearpublished?: { "@_value"?: unknown } })
      .yearpublished?.["@_value"];
    return {
      bggId: id ?? 0,
      // attrText : les noms purement numériques ("1830") arrivent en number.
      name: decodeName(name),
      yearPublished: toNumberOrNull(year),
      isExpansion:
        (item as Record<string, unknown>)["@_type"] === "boardgameexpansion",
    };
  });

  // Pas de plafond ici : le choix des meilleurs résultats se fait après,
  // une fois connue la popularité de chacun (cf. lib/bgg-search-rank.ts).
  return results.filter((r) => r.bggId > 0 && r.name.length > 0);
}

/**
 * Mappe UN nœud <item> de /thing (déjà parsé) vers BggGameDetails.
 * Partagé par parseDetailsXml (1 jeu) et parseDetailsXmlMany (batch).
 * bggId vient de l'attribut @_id de l'item, avec repli sur `fallbackId`.
 */
/** En dessous, le sondage dit l'avis de quelques personnes, pas un consensus. */
const MIN_POLL_VOTES = 5;

/**
 * Lit le sondage « suggested_numplayers » : un nombre de joueurs est idéal
 * quand « Best » y arrive strictement devant « Recommended » et « Not
 * Recommended ». Les lignes « 4+ » sont ignorées, comme les nombres hors de
 * ce que la boîte permet.
 */
function parseBestPlayers(
  polls: unknown,
  minPlayers: number,
  maxPlayers: number,
): number[] {
  type ResultNode = { "@_value"?: unknown; "@_numvotes"?: unknown };
  type RowNode = {
    "@_numplayers"?: unknown;
    result?: ResultNode | ResultNode[];
  };
  type PollNode = {
    "@_name"?: unknown;
    "@_totalvotes"?: unknown;
    results?: RowNode | RowNode[];
  };

  const poll = toArray<PollNode>(
    polls as PollNode | PollNode[] | undefined,
  ).find((p) => p["@_name"] === "suggested_numplayers");
  if (!poll || (toNumberOrNull(poll["@_totalvotes"]) ?? 0) < MIN_POLL_VOTES) {
    return [];
  }

  return toArray<RowNode>(poll.results)
    .flatMap((row) => {
      const players = Number(row["@_numplayers"]);
      if (!Number.isInteger(players)) return [];
      if (players < minPlayers || players > maxPlayers) return [];

      const votes = (value: string) =>
        toNumberOrNull(
          toArray<ResultNode>(row.result).find((r) => r["@_value"] === value)?.[
            "@_numvotes"
          ],
        ) ?? 0;
      const best = votes("Best");
      return best > votes("Recommended") && best > votes("Not Recommended")
        ? [players]
        : [];
    })
    .sort((a, b) => a - b);
}

function mapDetailsItem(
  item: Record<string, unknown>,
  fallbackId: number,
): BggGameDetails {
  type NameNode = { "@_type"?: string; "@_value"?: unknown };
  type LinkNode = { "@_type"?: string; "@_value"?: unknown };
  type ValueAttr = { "@_value"?: unknown };

  const bggId = toNumberOrNull(item["@_id"]) ?? fallbackId;

  const names = toArray<NameNode>(
    item.name as NameNode | NameNode[] | undefined,
  );
  const primary = names.find((n) => n["@_type"] === "primary") ?? names[0];

  const links = toArray<LinkNode>(
    item.link as LinkNode | LinkNode[] | undefined,
  );
  const designer = decodeName(
    links.find((l) => l["@_type"] === "boardgamedesigner")?.["@_value"],
  );
  const publisher = decodeName(
    links.find((l) => l["@_type"] === "boardgamepublisher")?.["@_value"],
  );
  const linkNames = (type: string) =>
    links
      .filter((l) => l["@_type"] === type)
      .map((l) => decodeName(l["@_value"]))
      .filter((n) => n.length > 0);
  const primaryName = decodeName(primary?.["@_value"]);
  const alternateNames = names
    .filter((n) => n !== primary)
    .map((n) => decodeName(n["@_value"]))
    .filter((n) => n.length > 0 && n !== primaryName);

  const stats = item.statistics as
    | {
        ratings?: {
          average?: ValueAttr;
          averageweight?: ValueAttr;
          usersrated?: ValueAttr;
        };
      }
    | undefined;
  const usersRated = toNumberOrNull(stats?.ratings?.usersrated?.["@_value"]);
  const average = toNumberOrNull(stats?.ratings?.average?.["@_value"]);
  // BGG renvoie 0 pour un jeu que personne n'a noté : ce n'est pas une
  // note, c'est une absence de note.
  const bggRating =
    average && average > 0 ? Math.round(average * 100) / 100 : null;
  const weightRaw = stats?.ratings?.averageweight?.["@_value"];
  const weight = toNumberOrNull(weightRaw);
  const complexity = weight && weight > 0 ? weight : null;

  // Bornés à MAX_PLAYERS : un jeu d'ambiance annoncé « 100 joueurs » sur
  // BGG doit rester importable (le formulaire refuserait sinon de l'éditer).
  const minPlayers = clampPlayers(
    toNumberOrNull((item.minplayers as ValueAttr | undefined)?.["@_value"]) ??
      1,
  );
  const maxPlayers = clampPlayers(
    toNumberOrNull((item.maxplayers as ValueAttr | undefined)?.["@_value"]) ??
      minPlayers,
  );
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
    // decodeName → attrText : noms purement numériques ("1830") gardés.
    name: primaryName,
    alternateNames,
    yearPublished: toNumberOrNull(
      (item.yearpublished as ValueAttr | undefined)?.["@_value"],
    ),
    isExpansion: item["@_type"] === "boardgameexpansion",
    usersRated,
    bggRating,
    bestPlayers: parseBestPlayers(item.poll, minPlayers, maxPlayers),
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
    publisher: publisher.length > 0 ? publisher : null,
    designer: designer.length > 0 ? designer : null,
    categories: linkNames("boardgamecategory"),
    mechanics: linkNames("boardgamemechanic"),
  };
}

/**
 * Parse la réponse XML de /thing pour UN jeu.
 * Retourne null si l'item est absent/malformé.
 *
 * Le bggId retourné est TOUJOURS l'id demandé (pas le @_id de la réponse) :
 * l'appelant cache/raisonne sur l'id qu'il a demandé — si BGG répond avec un
 * id canonique différent (alias/fusion), on reste cohérent avec la requête.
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
  return { ...mapDetailsItem(item, bggId), bggId };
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
 *
 * - Throw BggInvalidUsernameError si BGG répond un document <errors>
 *   (pseudo inconnu — HTTP 200 quand même, quirk de l'API).
 * - Déduplique par bggId : une collection peut contenir plusieurs entrées
 *   pour le même jeu (une par collid, ex : deux exemplaires possédés) —
 *   les statuts owned/wishlist sont fusionnés par OU logique.
 */
export function parseCollectionXml(xml: string): BggCollectionItem[] {
  const parsed = parser.parse(xml) as {
    errors?: unknown;
    items?: {
      item?: Array<Record<string, unknown>> | Record<string, unknown>;
    };
  };

  if (parsed?.errors !== undefined) {
    throw new BggInvalidUsernameError();
  }

  const byId = new Map<number, BggCollectionItem>();
  for (const item of toArray(parsed?.items?.item)) {
    const bggId = toNumberOrNull(item["@_objectid"]) ?? 0;
    const name = decodeHtmlEntities(nodeText(item.name)) ?? "";
    if (bggId <= 0 || name.length === 0) continue;

    const status = (item.status ?? {}) as Record<string, unknown>;
    const owned = toNumberOrNull(status["@_own"]) === 1;
    const wishlist = toNumberOrNull(status["@_wishlist"]) === 1;

    const existing = byId.get(bggId);
    if (existing) {
      existing.owned = existing.owned || owned;
      existing.wishlist = existing.wishlist || wishlist;
    } else {
      byId.set(bggId, { bggId, name, owned, wishlist });
    }
  }
  return [...byId.values()];
}
