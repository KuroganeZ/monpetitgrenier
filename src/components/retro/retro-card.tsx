// Une carte de la rétrospective, à l'écran : la réplique en HTML de son
// image à partager (app/(plein-ecran)/retro/[annee]/carte/[carte]).
//
// Mêmes couleurs, mêmes proportions : la carte est un conteneur au format
// story (9:16) et ses tailles de texte sont en `cqw` (centièmes de sa
// largeur), calquées sur les pixels de l'image de 1080 px. Comme une
// photo posée sur la page, elle garde ses couleurs dans les deux thèmes ;
// seul son liseré change, pour se détacher du sol. La carte « vermillon »
// est en brique foncée (#8F2F21) : sur le vermillon de la marque, la
// moutarde et le blanc atténué n'atteignaient pas 4,5:1.
//
// Server Component : de l'affichage.

import { GameImage } from "@/components/game/game-image";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { CountUp } from "./count-up";
import type { RetroCard, RetroTheme } from "@/lib/retro";
import { cn } from "@/lib/utils";

const THEMES: Record<
  RetroTheme,
  { card: string; accent: string; muted: string; band: string; tint: string; rule: string }
> = {
  creme: {
    card: "bg-[#F3EBDB] text-[#2A211B] ring-1 ring-[#2A211B]/15 dark:ring-0",
    accent: "text-[#B8402F]",
    muted: "text-[#6E6157]",
    band: "bg-[#FFFDF8]",
    tint: "bg-[#E6D9C2] text-[#6E6157]",
    rule: "border-[#2A211B]",
  },
  ardoise: {
    card: "bg-[#264865] text-[#F3EBDB] dark:ring-1 dark:ring-[#F3EBDB]/25",
    accent: "text-[#FBC65E]",
    muted: "text-[#F3EBDB]/72",
    band: "bg-[#FFFDF8]/10",
    tint: "bg-[#FFFDF8]/14 text-[#F3EBDB]/72",
    rule: "border-[#F3EBDB]",
  },
  moutarde: {
    card: "bg-[#FBC65E] text-[#2A211B]",
    accent: "text-[#8F2F21]",
    muted: "text-[#2A211B]/72",
    band: "bg-[#FFFDF8]/55",
    tint: "bg-[#2A211B]/10 text-[#2A211B]/72",
    rule: "border-[#2A211B]",
  },
  vermillon: {
    card: "bg-[#8F2F21] text-[#FFFDF8]",
    accent: "text-[#FBC65E]",
    muted: "text-[#FFFDF8]/78",
    band: "bg-[#FFFDF8]/12",
    tint: "bg-[#FFFDF8]/16 text-[#FFFDF8]/78",
    rule: "border-[#FFFDF8]",
  },
};

/** Taille du grand titre, en cqw (cf. titleSize de la route image), et
    son interligne serré : écrit à part, `leading-*` serait retiré par
    cn() au profit de la taille. */
function titleSize(card: RetroCard): string {
  if (card.id === "chiffres") return "text-[27cqw]/[0.92]";
  const n = card.title.length;
  if (n <= 8) return "text-[16.5cqw]/[0.92]";
  if (n <= 14) return "text-[13cqw]/[0.92]";
  if (n <= 24) return "text-[10cqw]/[0.92]";
  return "text-[7.8cqw]/[0.92]";
}

const MAX_FACES = 8;

type Props = {
  card: RetroCard;
  year: number;
  /** Position dans la série : « 3 / 6 ». */
  index: number;
  total: number;
};

export function RetroCardView({ card, year, index, total }: Props) {
  const t = THEMES[card.theme];
  const people = card.people ?? [];
  const faces = people.slice(0, MAX_FACES);
  const single = faces.length === 1;

  // Le conteneur est le parent : les unités cqw d'un élément se
  // rapportent à son conteneur ancêtre, pas à lui-même.
  return (
    <div className="@container w-full">
      <article
        aria-label={card.summary}
        className={cn(
          "flex aspect-[9/16] flex-col overflow-hidden rounded-[3cqw] px-[8cqw] pt-[9cqw] pb-[7.5cqw] shadow-lg",
          t.card,
        )}
      >
        <div className="flex items-center justify-between" aria-hidden>
          <span
            className={cn(
              "font-heading text-[4cqw] leading-none font-black tracking-wide [font-stretch:62.5%]",
              t.accent,
            )}
          >
            MON PETIT GRENIER
          </span>
          <span className={cn("text-[2.8cqw] font-bold tracking-[0.15em]", t.muted)}>
            RÉTRO {year}
          </span>
        </div>

        <div className="my-[4.5cqw] flex min-h-0 flex-1 flex-col justify-center">
          <p
            data-retro="kicker"
            className={cn(
              "text-[4.2cqw] leading-tight font-bold tracking-[0.07em] uppercase",
              t.accent,
            )}
          >
            {card.kicker}
          </p>

          {card.cover !== undefined ? (
            <div
              data-retro="cover"
              className={cn(
                "relative mt-[4.5cqw] aspect-square w-[57cqw] shrink-0 overflow-hidden rounded-[3.7cqw] shadow-[0_1.5cqw_0_rgba(42,33,27,0.18)]",
                t.tint,
              )}
            >
              {card.cover ? (
                <GameImage imageUrl={card.cover} thumbnailUrl={null} sizes="60vw" />
              ) : (
                <span
                  aria-hidden
                  className="absolute inset-0 grid place-items-center font-heading text-[28cqw] font-black [font-stretch:62.5%]"
                >
                  {card.title.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
          ) : null}

          {faces.length > 0 ? (
            <div
              data-retro="faces"
              className={cn(
                "mt-[4.5cqw] flex flex-wrap items-center",
                // Le champion possède une couronne (30 % au-dessus),
                // une série à gauche (16 %) et sa pastille en bas (13 %).
                // Réserver leur place, ne pas les laisser sur les titres.
                single ? "pt-[9cqw] pl-[5cqw] pr-[5cqw] pb-[4cqw]" : "gap-y-[3cqw] pr-[2cqw] pb-[2cqw]",
              )}
            >
              {faces.map((name, i) => (
                <PlayerAvatar
                  key={`${name}-${i}`}
                  name={name}
                  size={256}
                  responsiveSize={single ? "28cqw" : "14cqw"}
                  plain={!single}
                  className={cn(i > 0 && "-ml-[2.8cqw]")}
                />
              ))}
              {people.length > faces.length ? (
                <span className="ml-[2cqw] text-[4.8cqw] font-bold">
                  +{people.length - faces.length}
                </span>
              ) : null}
            </div>
          ) : null}

          <h2
            data-retro="title"
            className={cn(
              "mt-[3.7cqw] font-heading font-black break-words uppercase [font-stretch:62.5%]",
              titleSize(card),
            )}
          >
            {card.title}
          </h2>
          <p
            data-retro="sentence"
            className={cn(
              "mt-[2.6cqw] text-[5cqw] leading-tight font-bold",
              card.id === "chiffres" && t.muted,
            )}
          >
            {card.sentence}
          </p>

          {card.stats && card.stats.length > 0 ? (
            <dl data-retro="stats" className="mt-[6cqw] grid grid-cols-2 gap-[2.6cqw]">
              {card.stats.map((s, i) => (
                <div
                  key={s.label}
                  className={cn("flex flex-col-reverse rounded-[3cqw] px-[3.3cqw] py-[3cqw]", t.band)}
                >
                  <dt className="mt-[0.7cqw] text-[3.7cqw] leading-tight font-bold">{s.label}</dt>
                  <dd
                    className={cn(
                      "font-heading text-[13.9cqw] leading-none font-black [font-stretch:62.5%]",
                      t.accent,
                    )}
                  >
                    <CountUp value={s.value} delayMs={350 + i * 150} />
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          {card.podium && card.podium.length > 0 ? (
            <ol data-retro="podium" className="mt-[5.2cqw] flex flex-col gap-[1.85cqw]">
              {card.podium.map((p) => (
                <li
                  key={p.rank}
                  className={cn(
                    "flex items-center gap-[2.6cqw] rounded-[2.6cqw] px-[3cqw] py-[2.2cqw]",
                    t.band,
                  )}
                >
                  <span
                    className={cn(
                      "w-[5.2cqw] font-heading text-[5.9cqw] leading-none font-black [font-stretch:62.5%]",
                      t.accent,
                    )}
                  >
                    {p.rank}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[4.1cqw] font-bold">{p.name}</span>
                  <span className={cn("shrink-0 text-[3.5cqw]", t.muted)}>{p.detail}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>

        <div
          aria-hidden
          className={cn(
            "flex items-center justify-between border-t-[0.37cqw] pt-[2.6cqw] text-[3.1cqw]",
            t.rule,
          )}
        >
          <span className="font-bold">Notre année {year} en jeux</span>
          <span className={t.muted}>
            {index + 1} / {total}
          </span>
        </div>
      </article>
    </div>
  );
}
