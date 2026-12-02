// Choisir les joueurs sans taper : les tablées récentes à reprendre d'un
// coup, et les amis du carnet à ajouter d'un toucher. Le champ « Prénom »
// des lignes reste là pour un nouveau venu, avec la liste du carnet en
// suggestion (`PlayerNameOptions`, à relier par l'attribut `list`).
//
// Partagé par « C'est déjà fini » et « Compter en direct » : les deux
// formulaires gardent leurs lignes, ce composant ne fait que proposer.

"use client";

import { History, UserPlus } from "lucide-react";
import { AnimatedList } from "@/components/motion/animated-list";
import { PlayerAvatar, PlayerAvatarStack } from "@/components/player/player-avatar";
import { distinctTables, remainingNames, type PlayerTable } from "@/lib/player-picks";

/** Au-delà, le carnet se cherche en tapant (suggestions du champ). */
const MAX_CHIPS = 12;

export function PlayerPicker({
  known,
  tables,
  current,
  onAdd,
  onUseTable,
}: {
  /** Les amis du carnet, les plus fréquents d'abord. */
  known: string[];
  tables: PlayerTable[];
  /** Les prénoms déjà saisis. */
  current: string[];
  onAdd: (name: string) => void;
  onUseTable: (names: string[]) => void;
}) {
  const chips = remainingNames(known, current).slice(0, MAX_CHIPS);
  const offered = distinctTables(tables, current);
  if (chips.length === 0 && offered.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      {offered.length > 0 ? (
        <section aria-labelledby="h-tablees" className="flex flex-col gap-2">
          <h3 id="h-tablees" className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <History className="size-4" aria-hidden />
            Reprendre une tablée
          </h3>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {offered.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => onUseTable(t.names)}
                aria-label={`Jouer avec la tablée « ${t.label} » : ${t.names.join(", ")}`}
                className="flex min-h-14 shrink-0 items-center gap-2.5 rounded-2xl border-2 border-paper-edge bg-paper px-3 py-2 text-left text-paper-foreground shadow-[0_3px_0_var(--paper-shadow)] transition active:translate-y-0.5 active:shadow-none"
              >
                <PlayerAvatarStack names={t.names} size={28} />
                <span className="flex flex-col">
                  <span className="max-w-44 truncate text-sm font-semibold">{t.label}</span>
                  <span className="text-xs text-muted-foreground">{t.names.length} joueurs</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {chips.length > 0 ? (
        <section aria-labelledby="h-carnet" className="flex flex-col gap-2">
          <h3 id="h-carnet" className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <UserPlus className="size-4" aria-hidden />
            Tes joueurs
          </h3>
          <AnimatedList className="flex flex-wrap gap-2">
            {chips.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onAdd(name)}
                aria-label={`Ajouter ${name}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-card py-1 pr-3.5 pl-1 text-sm font-medium shadow-xs transition hover:bg-muted active:scale-95"
              >
                <PlayerAvatar name={name} size={30} plain />
                {name}
              </button>
            ))}
          </AnimatedList>
        </section>
      ) : null}
    </div>
  );
}

/** Les prénoms du carnet en suggestion des champs « Prénom » (attribut list). */
export function PlayerNameOptions({ id, known }: { id: string; known: string[] }) {
  return (
    <datalist id={id}>
      {known.map((name) => (
        <option key={name} value={name} />
      ))}
    </datalist>
  );
}
