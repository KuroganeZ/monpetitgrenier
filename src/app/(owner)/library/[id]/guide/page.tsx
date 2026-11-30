// Sommaire du guide des règles d'un jeu (propriétaire), ou résultats de
// recherche avec ?q=.

import { GuideRoute, homeView } from "@/components/rules-guide/guide-route";
import { loadOwnerGuide } from "./load-guide";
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
  return { title: pageTitle("Guide des règles", name) };
}

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OwnerGuidePage({ params, searchParams }: Props) {
  const { id } = await params;
  const loaded = await loadOwnerGuide(id);
  if ("missing" in loaded) return loaded.missing;
  return <GuideRoute frame={loaded.frame} view={homeView(await searchParams)} />;
}
