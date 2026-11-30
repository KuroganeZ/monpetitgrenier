// Mode table d'un jeu : l'aide de jeu seule à l'écran, pendant la partie.
//
// Hors du groupe (owner) pour échapper à son en-tête et à sa barre du bas :
// l'URL ne change pas, mais la session se vérifie donc ici.

import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { BookMarked, NotebookPen, Pencil, X } from "lucide-react";
import { auth } from "@/auth";
import { getGameById } from "@/server/games";
import { getPlayerAid } from "@/server/player-aid";
import { listRulebooks } from "@/server/rulebooks";
import { isPlayerAidEmpty } from "@/lib/validation/player-aid";
import { buttonVariants } from "@/components/ui/button";
import { TableModeView } from "@/components/player-aid/table-mode-view";
import {
  FullscreenToggle,
  KeepScreenAwake,
} from "@/components/player-aid/table-screen";
import { WhoStarts } from "@/components/play/who-starts";
import { EmptyState } from "@/components/shared/empty-state";
import { OfflineSupport } from "@/components/offline/offline-support";
import { PLAYER_AID_ENABLED } from "@/lib/features";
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
  return { title: pageTitle("Mode table", name) };
}

type Props = { params: Promise<{ id: string }> };

const ICON_LINK = buttonVariants({
  variant: "ghost",
  size: "icon",
  className: "size-11",
});

export default async function PlayerAidTablePage({ params }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  // Aide de jeu masquée (lib/features) : un ancien lien mène aux règles.
  if (!PLAYER_AID_ENABLED) redirect(`/library/${id}?onglet=regles`);
  const game = await getGameById(id);
  if (!game) notFound();

  const [result, rulebooks] = await Promise.all([
    getPlayerAid(id),
    listRulebooks(id),
  ]);
  const rulebook = rulebooks[0];
  const aid =
    result !== null && !isPlayerAidEmpty(result.aid) ? result.aid : null;

  return (
    <div className="min-h-dvh bg-ground">
      <KeepScreenAwake />
      <OfflineSupport />

      <header className="sticky top-0 z-20 border-b bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-12 max-w-7xl items-center gap-1 pr-1 pl-4 lg:pr-4 lg:pl-8">
          <h1 className="min-w-0 flex-1 truncate font-heading text-lg font-bold">
            {game.name}
          </h1>
          <WhoStarts variant="ghost" size="sm" />
          <FullscreenToggle />
          {rulebook ? (
            <a
              href={`/livrets/${rulebook.id}`}
              target="_blank"
              rel="noreferrer"
              className={ICON_LINK}
              aria-label={`Ouvrir le livret : ${rulebook.title}`}
              title={rulebook.title}
            >
              <BookMarked />
            </a>
          ) : null}
          <Link
            href={`/library/${id}/aid/edit`}
            className={ICON_LINK}
            aria-label="Modifier l'aide de jeu"
            title="Modifier l'aide de jeu"
          >
            <Pencil />
          </Link>
          <Link
            href={`/library/${id}`}
            className={ICON_LINK}
            aria-label="Quitter le mode table"
            title="Quitter le mode table"
          >
            <X />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:px-8 lg:pt-6">
        {aid ? (
          <TableModeView
            aid={aid}
            rulebook={
              rulebook
                ? { href: `/livrets/${rulebook.id}`, title: rulebook.title }
                : undefined
            }
            stickyTop="top-[calc(3rem+env(safe-area-inset-top))]"
          />
        ) : (
          <EmptyState
            icon={NotebookPen}
            title="Aucune aide de jeu"
            description="Ajoute une aide (ordre du tour, actions, rappels) pour l'avoir sous la main à table."
          />
        )}
      </main>
    </div>
  );
}
