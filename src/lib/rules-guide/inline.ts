// Texte « en ligne » du guide des règles → segments typés.
//
// Trois syntaxes seulement : **gras**, ==surligné== (format 3) et
// [[id-de-fiche|libellé]]. On produit
// des segments, que le composant React transforme en éléments : aucun HTML
// n'est jamais construit à partir du contenu (pas de dangerouslySetInnerHTML).

/** Minuscule, sans accents, apostrophes typographiques normalisées. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’‘]/g, "'");
}

export type InlineSegment =
  | { kind: "text"; text: string; bold: boolean; mark?: boolean }
  | { kind: "link"; id: string; label: string | null; bold: boolean; mark?: boolean };

const BOLD_RE = /\*\*(.+?)\*\*/g;
const MARK_RE = /==(.+?)==/g;
const LINK_RE = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

function splitLinks(text: string, bold: boolean): InlineSegment[] {
  const out: InlineSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    const start = m.index ?? 0;
    if (start > last) out.push({ kind: "text", text: text.slice(last, start), bold });
    out.push({ kind: "link", id: m[1], label: m[2] ?? null, bold });
    last = start + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last), bold });
  return out;
}

/** Le gras et les liens d'un texte (sans surligné). */
function parseBold(text: string): InlineSegment[] {
  const out: InlineSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(BOLD_RE)) {
    const start = m.index ?? 0;
    if (start > last) out.push(...splitLinks(text.slice(last, start), false));
    out.push(...splitLinks(m[1], true));
    last = start + m[0].length;
  }
  if (last < text.length) out.push(...splitLinks(text.slice(last), false));
  return out;
}

/**
 * Le texte en segments. Le surligné ==…== englobe gras et liens ; un
 * segment surligné porte `mark: true`.
 */
export function parseInline(text: string): InlineSegment[] {
  const out: InlineSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(MARK_RE)) {
    const start = m.index ?? 0;
    if (start > last) out.push(...parseBold(text.slice(last, start)));
    out.push(...parseBold(m[1]).map((s) => ({ ...s, mark: true })));
    last = start + m[0].length;
  }
  if (last < text.length) out.push(...parseBold(text.slice(last)));
  return out;
}

/**
 * Un paragraphe qui s'ouvre sur un terme en gras suivi de « : » ou « . »
 * (« **Croissance.** Chaque tour… », « **Dogme** : … ») : le terme et la
 * suite, pour l'afficher comme une ligne « terme → explication ». null
 * sinon, ou si le terme est trop long pour en être un (60 caractères).
 * La suite prend une majuscule : affichée sous le terme, elle commence
 * une phrase (« **Dogme** : les Dogmes… » → « Les Dogmes… »).
 */
export function splitLead(text: string): { term: string; rest: string } | null {
  const m = /^\*\*([^*]{1,60}?)([.:])?\*\*\s*([.:])?\s+(\S[\s\S]*)$/.exec(text.trim());
  if (!m || (!m[2] && !m[3])) return null;
  const rest = m[4];
  return { term: m[1].trim(), rest: rest.charAt(0).toLocaleUpperCase("fr") + rest.slice(1) };
}

/** Un terme de tête qui annonce un conseil (« Conseil du livret », « Astuce »). */
export function isTipTerm(term: string): boolean {
  return /^(conseils?|astuces?)\b/i.test(term);
}

/** Texte brut (sans syntaxe), les liens remplacés par leur libellé. */
export function plainText(
  text: string,
  titleOf: (id: string) => string | undefined = () => undefined,
): string {
  return parseInline(text)
    .map((s) => (s.kind === "text" ? s.text : (s.label ?? titleOf(s.id) ?? s.id)))
    .join("");
}
