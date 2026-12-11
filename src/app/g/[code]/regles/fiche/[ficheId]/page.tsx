// Une fiche du guide des règles pour un invité (lien de première partie).

import type { Metadata } from "next";
import { GuideRoute, ficheView } from "@/components/rules-guide/guide-route";
import { loadGuestGuide } from "../../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = {
  params: Promise<{ code: string; ficheId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function GuestShareGuideFichePage({ params, searchParams }: Props) {
  const { code, ficheId } = await params;
  const loaded = await loadGuestGuide(code);
  if ("fallback" in loaded) return loaded.fallback;
  return <GuideRoute frame={loaded.frame} view={ficheView(ficheId, await searchParams)} />;
}
