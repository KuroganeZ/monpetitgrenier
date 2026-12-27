// Miniature d'un thème, posée dans son bouton du choix Auto / Clair /
// Sombre : un sol, une carte, une ligne de texte et une pastille vermillon.
//
// Les deux palettes Club 57 sont toujours disponibles sur <html>.
// Les miniatures consomment les mêmes variables que l'interface, même
// lorsque la miniature et l'interface affichent des thèmes différents.

import type { Theme } from "@/lib/validation/theme";

const paletteFor = (theme: "light" | "dark") => ({
  ground: `var(--club57-${theme}-bg)`,
  card: `var(--club57-${theme}-card)`,
  text: `var(--club57-${theme}-text)`,
  muted: `var(--club57-${theme}-muted)`,
  primary: `var(--club57-${theme}-action)`,
});
const PALETTES = { light: paletteFor("light"), dark: paletteFor("dark") };

// Des <span> plutôt que des <div> : la miniature vit dans un <button>,
// qui n'accepte que du contenu « en ligne ».
function Scene({ theme }: { theme: "light" | "dark" }) {
  const palette = PALETTES[theme];
  return (
    <span
      data-theme-preview={theme}
      className="absolute inset-0 p-1.5"
      style={{ backgroundColor: palette.ground }}
    >
      <span
        className="flex h-full flex-col justify-between rounded-[4px] p-1.5"
        style={{ backgroundColor: palette.card }}
      >
        <span className="block space-y-1">
          <span
            className="block h-1 w-3/4 rounded-full"
            style={{ backgroundColor: palette.text }}
          />
          <span
            className="block h-1 w-1/2 rounded-full"
            style={{ backgroundColor: palette.muted }}
          />
        </span>
        <span
          className="block h-1.5 w-1/3 self-end rounded-full"
          style={{ backgroundColor: palette.primary }}
        />
      </span>
    </span>
  );
}

export function ThemePreview({ theme }: { theme: Theme }) {
  return (
    <span
      aria-hidden
      className="relative block aspect-[4/3] w-full overflow-hidden rounded-md ring-1 ring-foreground/15"
    >
      {theme === "dark" ? (
        <Scene theme="dark" />
      ) : (
        <Scene theme="light" />
      )}
      {/* Auto : moitié claire, moitié sombre, coupées en diagonale. */}
      {theme === "system" && (
        <span
          className="absolute inset-0"
          style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}
        >
          <Scene theme="dark" />
        </span>
      )}
    </span>
  );
}
