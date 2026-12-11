// Guide des règles pour un invité (lien de première partie) : les fiches d'un thème.

import type { Metadata } from "next";
import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadGuestGuide } from "../../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = { params: Promise<{ code: string; catId: string }> };

export default async function GuestShareGuideThemePage({ params }: Props) {
  const { code, catId } = await params;
  const loaded = await loadGuestGuide(code);
  if ("fallback" in loaded) return loaded.fallback;
  return <GuideRoute frame={loaded.frame} view={{ kind: "theme", catId }} />;
}
