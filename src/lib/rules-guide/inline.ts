// Texte « en ligne » du guide des règles → segments typés.
//
// Deux syntaxes seulement : **gras** et [[id-de-fiche|libellé]]. On produit
// des segments, que le composant React transforme en éléments : aucun HTML
// n'est jamais construit à partir du contenu (pas de dangerouslySetInnerHTML).

export type InlineSegment =
  | { kind: "text"; text: string; bold: boolean }
  | { kind: "link"; id: string; label: string | null; bold: boolean };

const BOLD_RE = /\*\*(.+?)\*\*/g;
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

export function parseInline(text: string): InlineSegment[] {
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

/** Texte brut (sans syntaxe), les liens remplacés par leur libellé. */
export function plainText(
  text: string,
  titleOf: (id: string) => string | undefined = () => undefined,
): string {
  return parseInline(text)
    .map((s) => (s.kind === "text" ? s.text : (s.label ?? titleOf(s.id) ?? s.id)))
    .join("");
}
