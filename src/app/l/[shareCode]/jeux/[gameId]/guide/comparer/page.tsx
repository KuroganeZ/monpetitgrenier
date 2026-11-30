// Guide des règles pour un ami (ludothèque partagée) : « Comparer » deux factions ou deux profils.

import type { Metadata } from "next";
import { compareView, GuideRoute } from "@/components/rules-guide/guide-route";
import { loadSharedLibraryGuide } from "../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = {
  params: Promise<{ shareCode: string; gameId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SharedLibraryGuideComparerPage({ params, searchParams }: Props) {
  const { shareCode, gameId } = await params;
  const loaded = await loadSharedLibraryGuide(shareCode, gameId);
  if ("limited" in loaded) return loaded.limited;
  return <GuideRoute frame={loaded.frame} view={compareView(await searchParams)} />;
}
