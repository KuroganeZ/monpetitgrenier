// Guide des règles pour un ami (ludothèque partagée) : page « lexique ».

import type { Metadata } from "next";
import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadSharedLibraryGuide } from "../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = { params: Promise<{ shareCode: string; gameId: string }> };

export default async function SharedLibraryGuideLexiquePage({ params }: Props) {
  const { shareCode, gameId } = await params;
  const loaded = await loadSharedLibraryGuide(shareCode, gameId);
  if ("limited" in loaded) return loaded.limited;
  return <GuideRoute frame={loaded.frame} view={{ kind: "lexique" }} />;
}
