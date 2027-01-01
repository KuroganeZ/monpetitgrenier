// Guide des règles (propriétaire) : « Découvrir le jeu ».

import {auth} from "@/auth";
import {notFound,redirect} from "next/navigation";
import {rawRulesQuarantined} from "@/server/griotte-raw-quarantine";
import {getSafeBaseLearning} from "@/server/griotte-safe-store";
import {SafeGriotteLearning} from "@/components/rules-guide/safe-griotte-learning";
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

export const dynamic="force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function OwnerGuideDecouvrirPage({ params }: Props) {
  const { id } = await params;
  if(await rawRulesQuarantined(id)){
    const who=(await auth())?.user?.id;if(!who)redirect("/login");
    if(!await getSafeBaseLearning(who,id))notFound();
    return <SafeGriotteLearning gameId={id}/>;
  }
  const loaded = await loadOwnerGuide(id);
  if ("missing" in loaded) return loaded.missing;
  return <GuideRoute frame={loaded.frame} view={{ kind: "decouvrir" }} />;
}
