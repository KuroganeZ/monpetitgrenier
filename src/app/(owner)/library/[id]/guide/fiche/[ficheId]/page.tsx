// Une fiche du guide des règles (propriétaire).

import { GuideRoute, ficheView } from "@/components/rules-guide/guide-route";
import { loadOwnerGuide } from "../../load-guide";

type Props = {
  params: Promise<{ id: string; ficheId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OwnerGuideFichePage({ params, searchParams }: Props) {
  const { id, ficheId } = await params;
  const loaded = await loadOwnerGuide(id);
  if ("missing" in loaded) return loaded.missing;
  return <GuideRoute frame={loaded.frame} view={ficheView(ficheId, await searchParams)} />;
}
