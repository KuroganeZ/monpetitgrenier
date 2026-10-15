// Glossaire d'icônes du jeu. glyph = emoji/symbole saisi par l'owner.
// Tap/clic sur une icône → sens (via <details> natif, accessible, zéro JS).
// ponytail: icônes par jeu dans le Json, pas de table centrale (extraire une
// table Icon seulement si un partage cross-jeux devient nécessaire).

import type { IconEntry } from "@/lib/validation/player-aid";

export function IconsSection({
  icons,
  expert = false,
}: {
  icons: IconEntry[];
  expert?: boolean;
}) {
  if (icons.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {icons.map((ic, i) => (
        <details
          key={i}
          open={!expert}
          className="rounded-lg bg-card shadow-xs p-2"
        >
          <summary className="flex cursor-pointer items-center gap-2">
            <span className="text-xl leading-none" aria-hidden>
              {ic.glyph}
            </span>
            <span className="text-sm font-medium">{ic.label}</span>
          </summary>
          <p className="mt-1 text-xs text-muted-foreground">{ic.meaning}</p>
          {ic.category ? (
            <span className="mt-1.5 inline-block rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {ic.category}
            </span>
          ) : null}
        </details>
      ))}
    </div>
  );
}
