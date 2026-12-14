"use client";

import Link from "next/link";
import { useState } from "react";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { formatTicketDate } from "@/lib/format-date";
import { tablePicks, type TableGame } from "@/lib/game-table";
import type { NextNightSummary } from "@/server/home";
import styles from "./game-table.module.css";

type Props = {
  games: TableGame[];
  typicalPlayers: number | null;
  night: NextNightSummary | null;
};

function Cover({ game }: { game: TableGame }) {
  return game.imageUrl ? (
    <GameImage imageUrl={game.imageUrl} thumbnailUrl={null}
      sizes="(max-width: 640px) 112px, 210px" fit="contain" />
  ) : <GamePlaceholder name={game.name} className="size-full" />;
}

export function GameTable({ games, typicalPlayers, night }: Props) {
  const [planned, setPlanned] = useState(Boolean(night));
  const [size, setSize] = useState(typicalPlayers ?? 4);
  const [budget, setBudget] = useState(120);
  const [known, setKnown] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const event = planned ? night : null;
  const confirmed = event?.yesCount ?? 0;
  const players = confirmed || size;
  const possible = confirmed + (event?.maybeCount ?? 0);
  const picks = tablePicks(games, players, budget, known, event?.votesByGame);
  const announced = event?.announced;
  const pin = selected ?? announced?.id;
  const pinned = games.find(g => g.id === pin);
  const valid = picks.find(g => g.id === pin);
  const pick = valid ?? picks[0];
  const backup = pick && confirmed && possible > pick.maxPlayers
    ? tablePicks(games, possible, budget, known, event?.votesByGame)[0]
    : undefined;
  const others = picks.filter(g => g.id !== pick?.id).slice(0, 3);
  const start = event ? formatTicketDate(event.date) : null;
  const end = event && pick?.complete
    ? formatTicketDate(new Date(event.date.getTime() + pick.minutes * 60000))
    : null;
  const sizes = [...new Set([...Array.from({ length: 20 }, (_, i) => i + 1),size])];

  return (
    <section className={styles.table} aria-label="La table">
      <div className={styles.controls}>
        {night && (
          <button type="button" aria-pressed={planned}
            onClick={() => { setPlanned(!planned); setSelected(null); }}>
            {planned ? "Jouer maintenant" : "Revenir à la soirée"}
          </button>
        )}
        {confirmed ? <strong>{confirmed} oui · {event?.maybeCount} peut-être</strong> : (
          <label>{event ? "Joueurs prévus" : "Joueurs"}
            <select value={size} onChange={e => setSize(Number(e.target.value))}>
              {sizes.map(n => <option key={n}>{n}</option>)}
            </select>
          </label>
        )}
        <label>Temps disponible
          <select value={budget} onChange={e => setBudget(Number(e.target.value))}>
            {[15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 360].map(n =>
              <option key={n} value={n}>{n} min</option>)}
          </select>
        </label>
        <label><input type="checkbox" checked={known}
          onChange={e => setKnown(e.target.checked)} /> Règles connues</label>
      </div>
      {event && start && (
        <Link href={`/nights/${event.id}`} className={styles.ticket}>
          <strong>{event.title}{announced && ` · Jeu retenu : ${announced.name}`} →</strong>
          <span>{start.day} · {start.time}{end && ` → fin estimée à ${end.time}`}</span>
        </Link>
      )}
      <div role="status">
        {announced && !games.some(g => g.id === announced.id) && (
          <p className={styles.warning}>Le jeu annoncé est indisponible. Vérifie la soirée avant de le remplacer.</p>
        )}
        {pinned && !valid && (
          <div className={styles.warning}>
            <span>{pinned.name} reste ton choix, mais {players > pinned.maxPlayers
              ? `la boîte est limitée à ${pinned.maxPlayers} joueurs`
              : players < pinned.minPlayers ? `il faut au moins ${pinned.minPlayers} joueurs`
              : "le créneau est trop court"}.</span>
            {selected ? <button type="button" onClick={() => setSelected(null)}>Retirer</button> : <Link href={`/nights/${event?.id}#prepare`}>Modifier la soirée</Link>}
          </div>
        )}
      </div>
      {pick ? (
        <div className={styles.layout}>
          <div className={styles.hero}>
            <div className={styles.copy} aria-live="polite">
              <small>{valid ? selected ? "Ton essai" : "Jeu annoncé" : pinned ? "Plan B" : "Suggestion"}
                {pick.votes != null ? ` · ${pick.votes} vote${pick.votes > 1 ? "s" : ""}` :
                  event ? " · Hors vote" : pick.unplayed ? " · À découvrir" : ""}
              </small>
              <h2>{pick.name}</h2>
              <p>{players} joueur{players > 1 ? "s" : ""} · {pick.complete
                ? `${pick.minutes} min au total` : "Durée à vérifier"}</p>
              {pick.complete && <p>{pick.setupMinutes} min d’installation
                {!known && ` · ${pick.explainMinutes} min d’explication`} · {pick.durationMax} min de jeu</p>}
              {confirmed > 0 && possible > pick.maxPlayers && (
                <p>À {possible}, {backup ? `prévois ${backup.name}${backup.complete ? "" : " (durée à vérifier)"}` : "aucune alternative pour ce créneau"}.</p>
              )}
            </div>
            <div className={styles.box} key={pick.id}><Cover game={pick} /></div>
            <div className={styles.actions}>
              {valid ? (
                <Link href={`/library/${pick.id}?onglet=regles`}>Ouvrir les règles</Link>
              ) : (
                <button type="button" onClick={() => setSelected(pick.id)}>
                  {event ? "Essayer ce jeu" : pinned ? "Accepter le plan B" : "Retenir ce jeu"}
                </button>
              )}
              <Link href={`/library/${pick.id}`}>Voir la fiche →</Link>
              {valid && selected && <button type="button" onClick={() => setSelected(null)}>Libérer le choix</button>}
            </div>
          </div>
          <div className={styles.side}>
            <h3>Autres possibilités</h3>
            {others.map(g => (
              <button key={g.id} type="button" onClick={() => setSelected(g.id)}>
                <span className={styles.thumb}><Cover game={g} /></span>
                <span>{g.name}<small>{g.complete ? g.minutes + " min" : "Durée à vérifier"}
                  {g.votes != null && ` · ${g.votes} vote${g.votes > 1 ? "s" : ""}`}</small></span>
              </button>
            ))}
            {!others.length && <p>Une seule boîte correspond à ces critères.</p>}
            {event ? <Link className="mt-4 block font-semibold underline" href={`/nights/${event.id}#prepare`}>Confirmer un jeu dans la soirée →</Link>
              : <p>Choix temporaire sur cet écran. Les votes restent inchangés.</p>}
          </div>
        </div>
      ) : (
        <div className={styles.warning}>
          Aucune boîte disponible pour ce groupe dans ce créneau. Modifie la durée ou explore la collection.
        </div>
      )}
    </section>
  );
}
