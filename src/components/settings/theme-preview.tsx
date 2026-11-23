// Miniature d'un thème, posée dans son bouton du choix Auto / Clair /
// Sombre : un sol, une carte, une ligne de texte et une pastille vermillon.
//
// Les couleurs sont RECOPIÉES de globals.css (--ground, --card,
// --foreground, --muted-foreground, --primary des deux palettes) : les
// variables du thème ne sont définies que sur <html>, on ne peut donc pas
// montrer un bout de thème sombre dans une page claire en les réutilisant.
// À retoucher ici si la palette change.

import type { Theme } from "@/lib/validation/theme";

const PALETTES = {
  light: {
    ground: "#f3ebdb",
    card: "#fffdf8",
    text: "#2a211b",
    muted: "#6e6157",
    primary: "#b8402f",
  },
  dark: {
    ground: "#264865",
    card: "#1f3c57",
    text: "#f3ebdb",
    muted: "#c9d8e6",
    primary: "#fbc65e",
  },
};

// Des <span> plutôt que des <div> : la miniature vit dans un <button>,
// qui n'accepte que du contenu « en ligne ».
function Scene({ palette }: { palette: (typeof PALETTES)["light"] }) {
  return (
    <span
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
        <Scene palette={PALETTES.dark} />
      ) : (
        <Scene palette={PALETTES.light} />
      )}
      {/* Auto : moitié claire, moitié sombre, coupées en diagonale. */}
      {theme === "system" && (
        <span
          className="absolute inset-0"
          style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}
        >
          <Scene palette={PALETTES.dark} />
        </span>
      )}
    </span>
  );
}
