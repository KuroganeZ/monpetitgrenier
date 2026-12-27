// Dessin des images de l'app installée et de l'image de partage d'une
// soirée : le dé « Grenier éclairé » (vermillon, points papier), la
// palette en clair et la liste des écrans d'iPhone.
//
// Servi par ImageResponse (satori) : seulement des <div> en flex et des
// styles en ligne. Mêmes proportions que src/app/icon.svg.
//
// Utilisé par app/apple-icon.tsx, app/pwa/[file]/route.tsx et
// app/n/[shareCode]/opengraph-image.tsx ; la palette aussi par
// app/global-error.tsx (qui n'a pas globals.css).

/** Les couleurs Club 57 pour satori, le manifeste et les métadonnées :
 * ces rendus ne peuvent pas résoudre les variables CSS. Le test
 * club57-tokens vérifie leur égalité aux jetons de globals.css. */
export const PWA_COLORS = {
  paper: "#f8edda", // --background clair
  card: "#fff9ed", // --card clair, --primary-foreground
  accent: "#f0d8b9", // --accent clair
  text: "#29231e", // --foreground clair
  muted: "#625349", // --muted-foreground clair
  ink: "#221b18", // --background sombre
  vermillon: "#ab382a", // --primary clair
  vermillonDark: "#ff9b80", // --primary sombre
} as const;

// Les cinq points du dé, en fraction de son côté.
const PIPS = [
  [0.27, 0.27],
  [0.73, 0.27],
  [0.5, 0.5],
  [0.27, 0.73],
  [0.73, 0.73],
] as const;

/** Le dé seul, de `size` px de côté. */
export function Die({
  size,
  color = PWA_COLORS.vermillon,
  pip = PWA_COLORS.paper,
}: {
  size: number;
  color?: string;
  pip?: string;
}) {
  const r = size * 0.092;
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        width: size,
        height: size,
        borderRadius: size * 0.23,
        background: color,
      }}
    >
      {PIPS.map(([x, y]) => (
        <div
          key={`${x}-${y}`}
          style={{
            position: "absolute",
            left: size * x - r,
            top: size * y - r,
            width: r * 2,
            height: r * 2,
            borderRadius: "50%",
            background: pip,
          }}
        />
      ))}
    </div>
  );
}

/** Le dé centré sur un fond plein : icônes et écrans de lancement. */
export function DieOnBackground({
  width,
  height,
  dieSize,
  background,
  color,
}: {
  width: number;
  height: number;
  dieSize: number;
  background?: string;
  color?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width,
        height,
        background: background ?? "transparent",
      }}
    >
      <Die size={dieSize} color={color} />
    </div>
  );
}

/**
 * Écrans d'iPhone en portrait : taille en points CSS et densité. iOS
 * n'affiche une image de lancement que si elle correspond exactement à
 * l'écran (media query), d'où une image par modèle.
 */
export const IPHONE_SCREENS = [
  { width: 375, height: 667, ratio: 2 }, // SE 2e/3e gén., 8
  { width: 375, height: 812, ratio: 3 }, // X, XS, 11 Pro, 12/13 mini
  { width: 414, height: 896, ratio: 2 }, // XR, 11
  { width: 414, height: 896, ratio: 3 }, // XS Max, 11 Pro Max
  { width: 390, height: 844, ratio: 3 }, // 12, 13, 14, 16e
  { width: 428, height: 926, ratio: 3 }, // 12/13 Pro Max, 14 Plus
  { width: 393, height: 852, ratio: 3 }, // 14 Pro, 15, 15 Pro, 16
  { width: 430, height: 932, ratio: 3 }, // 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  { width: 402, height: 874, ratio: 3 }, // 16 Pro, 17, 17 Pro
  { width: 420, height: 912, ratio: 3 }, // Air
  { width: 440, height: 956, ratio: 3 }, // 16 Pro Max, 17 Pro Max
] as const;

export type SplashTheme = "light" | "dark";

/** Nom de fichier d'un écran de lancement, servi sous /pwa/. */
export function splashFile(
  screen: (typeof IPHONE_SCREENS)[number],
  theme: SplashTheme,
) {
  const w = screen.width * screen.ratio;
  const h = screen.height * screen.ratio;
  return `splash-${w}x${h}-${theme}.png`;
}
