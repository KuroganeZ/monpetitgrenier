// Guide des règles pour un invité de soirée : page « lexique ».

import type { Metadata } from "next";
import { GuideRoute, lexiqueView } from "@/components/rules-guide/guide-route";
import { loadGuestGuide } from "../load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide des règles — Mon Petit Grenier" };

type Props = { params: Promise<{ shareCode: string; gameId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function GuestGuideLexiquePage({ params, searchParams }: Props) {
  const { shareCode, gameId } = await params;
  const loaded = await loadGuestGuide(shareCode, gameId);
  if ("limited" in loaded) return loaded.limited;
  return <GuideRoute frame={loaded.frame} view={lexiqueView(await searchParams)} />;
}
