// Guide des règles pour un invité de soirée : un chapitre du chemin de Griotte.

import type { Metadata } from "next";
import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadGuestGuide } from "../../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = { params: Promise<{ shareCode: string; gameId: string; chapitre: string }> };

export default async function GuestGuideChapitrePage({ params }: Props) {
  const { shareCode, gameId, chapitre } = await params;
  const loaded = await loadGuestGuide(shareCode, gameId);
  if ("limited" in loaded) return loaded.limited;
  return <GuideRoute frame={loaded.frame} view={{ kind: "chapitre", chapterId: chapitre }} />;
}
