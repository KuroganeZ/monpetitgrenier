// Guide des règles (propriétaire) : les fiches d'un thème.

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
  return { title: pageTitle("Thème", "Guide des règles", name) };
}

type Props = { params: Promise<{ id: string; catId: string }> };

export default async function OwnerGuideThemePage({ params }: Props) {
  const { id, catId } = await params;
  const loaded = await loadOwnerGuide(id);
  if ("missing" in loaded) return loaded.missing;
  return <GuideRoute frame={loaded.frame} view={{ kind: "theme", catId }} />;
}
