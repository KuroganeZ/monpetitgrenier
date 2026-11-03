// Images de l'app installée, en PNG : icônes du manifeste (192, 512, et
// la version à marge de sécurité d'Android) et écrans de lancement de
// l'iPhone, en clair et en sombre.
//
// Toutes générées au build (generateStaticParams), servies ensuite comme
// des fichiers : aucun calcul à la demande. Toute autre adresse sous
// /pwa/ répond 404 (dynamicParams = false).
//
// Les icônes PNG ne sont pas des conventions de fichier de Next
// (app/icon.tsx ajouterait des <link rel="icon"> à chaque page) : le
// manifeste seul les référence.

import { ImageResponse } from "next/og";
import {
  DieOnBackground,
  IPHONE_SCREENS,
  PWA_COLORS,
  splashFile,
} from "@/lib/pwa-art";

export const dynamicParams = false;

type Spec = { width: number; height: number; render: () => React.ReactElement };

const FILES: Record<string, Spec> = {
  // Icône « any » : le dé seul, sur fond transparent (onglet, bureau).
  "icon-192.png": {
    width: 192,
    height: 192,
    render: () => <DieOnBackground width={192} height={192} dieSize={176} />,
  },
  "icon-512.png": {
    width: 512,
    height: 512,
    render: () => <DieOnBackground width={512} height={512} dieSize={468} />,
  },
  // Android découpe l'icône (cercle, goutte…) dans un disque de 80 % du
  // côté : fond papier jusqu'aux bords, dé réduit dans la zone sûre.
  "icon-maskable-512.png": {
    width: 512,
    height: 512,
    render: () => (
      <DieOnBackground
        width={512}
        height={512}
        dieSize={270}
        background={PWA_COLORS.paper}
      />
    ),
  },
};

for (const screen of IPHONE_SCREENS) {
  const width = screen.width * screen.ratio;
  const height = screen.height * screen.ratio;
  // Le dé fait 96 points de côté, quel que soit l'écran.
  const dieSize = 96 * screen.ratio;
  FILES[splashFile(screen, "light")] = {
    width,
    height,
    render: () => (
      <DieOnBackground
        width={width}
        height={height}
        dieSize={dieSize}
        background={PWA_COLORS.paper}
      />
    ),
  };
  FILES[splashFile(screen, "dark")] = {
    width,
    height,
    render: () => (
      <DieOnBackground
        width={width}
        height={height}
        dieSize={dieSize}
        background={PWA_COLORS.ink}
        color={PWA_COLORS.vermillonDark}
      />
    ),
  };
}

export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ file }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  // dynamicParams = false : seuls les noms de FILES arrivent ici.
  const spec = FILES[file];
  return new ImageResponse(spec.render(), {
    width: spec.width,
    height: spec.height,
  });
}
