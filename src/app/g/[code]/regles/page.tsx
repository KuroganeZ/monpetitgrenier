// Sommaire du guide des règles pour un invité (lien de première partie) (ou résultats ?q=).

import type { Metadata } from "next";
import { GuideRoute, homeView } from "@/components/rules-guide/guide-route";
import { loadGuestGuide } from "./load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = {
  params: Promise<{ code: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function GuestShareGuidePage({ params, searchParams }: Props) {
  const { code } = await params;
  const loaded = await loadGuestGuide(code);
  if ("fallback" in loaded) return loaded.fallback;
  return <GuideRoute frame={loaded.frame} view={homeView(await searchParams)} />;
}
