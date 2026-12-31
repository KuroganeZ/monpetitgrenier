// « Compter pendant qu'on joue » — la porte 1.
//
// Même socle serveur que /parties/nouvelle (mêmes suggestions de joueurs,
// même record, même action d'enregistrement) : seule la façon de saisir
// change. Le téléphone est posé sur la table au lieu d'être dans la main
// à 1h du matin.

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { LivePlayForm } from "@/components/play/live-play-form";
import { getGameById } from "@/server/games";
import { getGameRecord, getPlayerPicks, suggestPlayersForGame } from "@/server/players";
import { logFinishedPlayAction } from "../nouvelle/actions";
import { getRulesGuide } from "@/server/rules-guide";
import { plainText } from "@/lib/rules-guide/inline";
import { RULES } from "@/lib/griotte/arbiter-engine";

export const metadata = {
  title: "Partie en cours — Mon Petit Grenier",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LivePlayPage({ searchParams }: Props) {
  const sp = await searchParams;
  const raw = sp.jeu;
  const gameId = Array.isArray(raw) ? raw[0] : raw;

  // Sans jeu choisi, on renvoie au sélecteur plutôt que d'afficher une
  // page vide : c'est le même point d'entrée pour les deux portes.
  if (!gameId) redirect("/parties/nouvelle");

  const game = await getGameById(gameId);
  if (!game) notFound();

  const [suggested, picks, record, stored] = await Promise.all([
    suggestPlayersForGame(gameId),
    getPlayerPicks(gameId),
    getGameRecord(gameId, game.scoreDirection),
    getRulesGuide(gameId),
  ]);
  // Le guide du jeu, s'il y en a un : sa feuille de score (décompte) et les
  // règles sous la main pendant la partie.
  const guide = stored?.guide ?? null;
  const base = `/library/${gameId}/guide`;
  const titles = new Map(guide?.fiches.map((f) => [f.id, f.titre]) ?? []);
  const rules = guide
    ? {
        base,
        fiches: Object.fromEntries(
          guide.fiches.map((f) => [f.id, { titre: f.titre, href: `${base}/fiche/${f.id}` }]),
        ),
        tour: guide.boucle.map((b) => ({
          texte: plainText(b.texte, (id) => titles.get(id)),
          href: b.fiches[0] ? `${base}/fiche/${b.fiches[0]}` : null,
        })),
      }
    : null;

  return (
    <div className="flex flex-col gap-6 py-2">
      <Link
        href="/parties/nouvelle"
        className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Changer de jeu
      </Link>

      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Partie en direct</p>
        <h1 className="text-title">{game.name}</h1>
        <p className="text-sm text-muted-foreground">
          Le chrono, les tours et les scores au même endroit. Le brouillon reste sur cet appareil.
        </p>
      </header>

      <LivePlayForm
        resumeRequested={(Array.isArray(sp.reprendre) ? sp.reprendre[0] : sp.reprendre) === "1"}
        gameId={game.id}
        gameName={game.name}
        initialDirection={game.scoreDirection}
        suggestedNames={suggested.map((p) => p.name)}
        picks={picks}
        record={
          record ? { playerName: record.playerName, score: record.score } : null
        }
        action={logFinishedPlayAction}
        scoreSheet={guide?.jeu.decompte ?? null}
        rules={rules}
        griotteEligible={process.env.MPG_GRIOTTE_PILOT==="1"&&!!guide&&RULES.some(r=>r.bggId===game.bggId)}
      />
    </div>
  );
}
