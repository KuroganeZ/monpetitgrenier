// Une fiche du guide des règles pour un ami (ludothèque partagée).

import type { Metadata } from "next";
import { GuideRoute, ficheView } from "@/components/rules-guide/guide-route";
import { loadSharedLibraryGuide } from "../../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = {
  params: Promise<{ shareCode: string; gameId: string; ficheId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SharedLibraryGuideFichePage({ params, searchParams }: Props) {
  const { shareCode, gameId, ficheId } = await params;
  const loaded = await loadSharedLibraryGuide(shareCode, gameId);
  if ("limited" in loaded) return loaded.limited;
  return <GuideRoute frame={loaded.frame} view={ficheView(ficheId, await searchParams)} />;
}
