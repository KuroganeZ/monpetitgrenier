import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RateLimited } from "@/components/shared/rate-limited";
import { checkRateLimit } from "@/lib/rate-limit";
import { listWorkspaceGuestGuides } from "@/server/rules-guide";
import { resolveLibraryAccess } from "@/server/library-share";
import { GriotteHome } from "@/components/rules-guide/griotte-unified-nav";
import { GuidePicker } from "@/components/nav/guide-picker";
import { parseGriotteMode } from "@/lib/griotte/unified-navigation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Griotte · Espace invité" };
export default async function GuestGriottePage({ params, searchParams }: {
  params: Promise<{ shareCode: string }>; searchParams: Promise<{ q?: string | string[]; mode?: string | string[] }>;
}) {
  const { shareCode } = await params;
  const sp = await searchParams;
  const query = (typeof sp.q === "string" ? sp.q : sp.q?.[0] ?? "").trim().slice(0,100);
  const intent = parseGriotteMode(sp.mode);
  const base = `/l/${shareCode}`;
  const limited = checkRateLimit(`guest-griotte:${shareCode}`, { limit: 90, windowMs: 60_000 });
  if (!limited.allowed) return <RateLimited retryAfterMs={limited.retryAfterMs} backHref={base} backLabel="La ludothèque" />;
  const guides = await listWorkspaceGuestGuides(shareCode,query);
  if (!guides || !(await resolveLibraryAccess(shareCode))?.workspace) notFound();
  const choices = guides.map(g=>{
    const route=`${base}/griotte/jeu/${encodeURIComponent(g.id)}`;
    const href=intent&&intent!=="arbitrer"?route+"?mode="+intent:route;
    return {id:g.id,name:g.name,imageUrl:g.imageUrl,thumbnailUrl:g.thumbnailUrl,updatedAt:g.updatedAt,matches:g.hits,href,searchHref:route+"?mode="+(intent&&intent!=="arbitrer"?intent:"consulter")};
  });
  return <GriotteHome guestBase={base} intent={intent==="arbitrer"?null:intent} parties={null}>
    <GuidePicker guides={choices} guestBase={base} initialQuery={query} guestMode={intent==="arbitrer"?null:intent}/>
  </GriotteHome>;
}
