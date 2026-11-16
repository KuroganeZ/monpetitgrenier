// Les pages plein écran du propriétaire (mode table, rétrospective) vivent
// hors de son layout, pour échapper à l'en-tête et à la barre du bas.
// Elles gardent pourtant les jetons de ses amis : ce layout ne fait que
// les poser, pour un propriétaire connecté. Chaque page garde sa propre
// garde d'accès.

import { auth } from "@/auth";
import { PlayerLooksProvider } from "@/components/player/player-looks";
import { getPlayerLooks } from "@/server/players";

export default async function FullScreenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) return children;
  // Server Component : rendu par requête, lire l'heure ici est correct.
  const looks = await getPlayerLooks(new Date());
  return <PlayerLooksProvider looks={looks}>{children}</PlayerLooksProvider>;
}
