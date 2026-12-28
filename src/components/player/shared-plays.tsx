import Link from "next/link";
import { formatPlayDate } from "@/lib/format-date";
import { comparePlayers, tablemates } from "@/lib/tablemates";
import type { PlayerDetail, PlayerSummary } from "@/server/players";

type Props = {
  player: PlayerDetail;
  everyone: PlayerSummary[];
  selected?: string;
  gameId?: string;
};

export function SharedPlays({ player, everyone, selected, gameId }: Props) {
  const counts = tablemates(player.tables, player.id);
  const partners = everyone.filter(p => counts.has(p.id))
    .sort((a,b) => counts.get(b.id)! - counts.get(a.id)!);
  const partner = partners.find(p => p.id === selected) ?? partners[0];
  if (!partner) return null;
  const all = comparePlayers(player.tables, player.id, partner.id);
  const games = new Map(all.shared.map(p => [p.gameId, p.name + (p.outside ? " · Hors collection" : "")]));
  const filter = gameId && games.has(gameId) ? gameId : "";
  const { totals, shared } = filter
    ? comparePlayers(all.shared.filter(p => p.gameId === filter), player.id, partner.id) : all;
  const base = `/amis/${player.id}`;
  const labels = {
    left: player.name, right: partner.name, both: "Victoire commune",
    other: "Autre vainqueur", unknown: "Aucune victoire enregistrée",
  };

  return (
    <section id="ensemble" aria-label="Parties en commun" className="scroll-mt-20 space-y-4 min-w-0 rounded-xl border bg-card p-3 sm:p-4">
      <h2 className="font-heading text-lg font-extrabold">À la même table</h2>
      <form method="get" action={base + "#ensemble"} className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-medium">Comparer avec
          <select name="avec" defaultValue={partner.id} key={partner.id} className="mt-1 block h-11 w-full rounded-lg border border-field bg-card px-2 text-base">
            {partners.map(p => <option key={p.id} value={p.id}>{p.name} ({counts.get(p.id)})</option>)}
          </select>
        </label>
        <button className="min-h-11 rounded-lg bg-primary px-3 font-semibold text-primary-foreground">Comparer</button>
      </form>
      <form method="get" action={base + "#ensemble"} className="flex items-center gap-2">
        <input type="hidden" name="avec" value={partner.id} />
        <select name="jeu" aria-label="Jeu en commun" defaultValue={filter} key={partner.id + filter} className="h-11 min-w-0 flex-1 rounded-lg border border-field bg-card px-2">
          <option value="">Tous les jeux</option>
          {[...games].map(([id,title]) => <option key={id} value={id}>{title}</option>)}
        </select>
        <button className="min-h-11 rounded-lg border border-field px-3 font-semibold">Filtrer</button>
      </form>
      <div key={partner.id + filter} className="space-y-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1">
        <p className="text-sm text-muted-foreground">{shared.length} partie{shared.length > 1 ? "s" : ""} en commun</p>
        <div className="grid grid-cols-2 gap-3">
          {[player, partner].map((p,i) => (
            <Link key={p.id} href={`/amis/${p.id}?avec=${i ? player.id : partner.id}#ensemble`} className="min-w-0 rounded-lg border bg-secondary p-3 text-foreground hover:bg-accent">
              <span className="block wrap-anywhere">{p.name}</span>
              <strong className="block font-display text-4xl font-bold text-primary tabular-nums">{i ? totals.right : totals.left}</strong>
              <span className="text-xs">Victoires sans l’autre</span>
            </Link>
          ))}
        </div>
        <ul className="text-sm">
          {(["both","other","unknown"] as const).map(key => totals[key] > 0 &&
            <li key={key} className="flex justify-between gap-2 border-b py-2">{labels[key]}<b>{totals[key]}</b></li>)}
        </ul>
        <details>
          <summary className="cursor-pointer py-2 font-semibold">Historique commun</summary>
          {shared.map(p => (
            <Link key={p.id} href={`/history?jeu=${p.gameId}&partie=${p.id}#partie-${p.id}`} className="flex items-center justify-between gap-2 border-t py-3 text-sm hover:underline">
              <span className="min-w-0 wrap-anywhere"><b>{p.name}</b> {p.outside && "· Hors collection"}<br />{formatPlayDate(p.playedAt)}</span>
              <span className="text-right wrap-anywhere">{labels[p.result]}{(p.a !== null || p.b !== null) && <span className="block tabular-nums">{p.a ?? "–"} / {p.b ?? "–"}</span>}</span>
            </Link>
          ))}
        </details>
      </div>
    </section>
  );
}
