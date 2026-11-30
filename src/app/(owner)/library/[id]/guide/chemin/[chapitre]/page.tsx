// Guide des règles (propriétaire) : un chapitre du chemin de Griotte.

import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadOwnerGuide } from "../../load-guide";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerGameName } from "@/server/page-titles";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerGameName(id);
  return { title: pageTitle("Chemin d'apprentissage", "Guide des règles", name) };
}

type Props = { params: Promise<{ id: string; chapitre: string }> };

export default async function OwnerGuideChapitrePage({ params }: Props) {
  const { id, chapitre } = await params;
  const loaded = await loadOwnerGuide(id);
  if ("missing" in loaded) return loaded.missing;
  return <GuideRoute frame={loaded.frame} view={{ kind: "chapitre", chapterId: chapitre }} />;
}
