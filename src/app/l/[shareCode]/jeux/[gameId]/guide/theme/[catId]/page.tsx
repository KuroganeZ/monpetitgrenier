// Guide des règles pour un ami (ludothèque partagée) : les fiches d'un thème.

import type { Metadata } from "next";
import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadSharedLibraryGuide } from "../../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = { params: Promise<{ shareCode: string; gameId: string; catId: string }> };

export default async function SharedLibraryGuideThemePage({ params }: Props) {
  const { shareCode, gameId, catId } = await params;
  const loaded = await loadSharedLibraryGuide(shareCode, gameId);
  if ("limited" in loaded) return loaded.limited;
  return <GuideRoute frame={loaded.frame} view={{ kind: "theme", catId }} />;
}
