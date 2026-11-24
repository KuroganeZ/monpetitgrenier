// Guide des règles pour un invité de soirée : les fiches d'un thème.

import type { Metadata } from "next";
import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadGuestGuide } from "../../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = { params: Promise<{ shareCode: string; gameId: string; catId: string }> };

export default async function GuestGuideThemePage({ params }: Props) {
  const { shareCode, gameId, catId } = await params;
  const loaded = await loadGuestGuide(shareCode, gameId);
  if ("limited" in loaded) return loaded.limited;
  return <GuideRoute frame={loaded.frame} view={{ kind: "theme", catId }} />;
}
