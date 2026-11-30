// Guide des règles (propriétaire) : « Découvrir le jeu ».

import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadOwnerGuide } from "../load-guide";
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
  return { title: pageTitle("Apprendre", "Guide des règles", name) };
}

type Props = { params: Promise<{ id: string }> };

export default async function OwnerGuideDecouvrirPage({ params }: Props) {
  const { id } = await params;
  const loaded = await loadOwnerGuide(id);
  if ("missing" in loaded) return loaded.missing;
  return <GuideRoute frame={loaded.frame} view={{ kind: "decouvrir" }} />;
}
