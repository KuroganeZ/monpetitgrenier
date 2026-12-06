// Compteur de visites par section (Paramètres → Fréquentation). SEUL module
// autorisé à toucher Prisma pour les visites (cf. CLAUDE.md, couches).
//
// Une ligne par jour et par section, avec un compteur. Rien d'autre :
// ni adresse, ni heure, ni appareil, ni cookie.

import "server-only";
import { db } from "@/lib/db";
import { SECTIONS, type SectionKey, visitDay } from "@/lib/sections";

/** Le jour AAAA-MM-JJ, en date Postgres (colonne @db.Date). */
function dayDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

/** Compte une visite de `section` le jour de `now` (heure de Paris). */
export async function recordVisit(section: SectionKey, now: Date): Promise<void> {
  const day = dayDate(visitDay(now));
  await db.sectionVisit.upsert({
    where: { day_section: { day, section } },
    create: { day, section, count: 1 },
    update: { count: { increment: 1 } },
  });
}

export type SectionVisitStat = {
  key: SectionKey;
  label: string;
  /** Visites sur la période. */
  count: number;
  /** Jours de la période où la section a été ouverte au moins une fois. */
  days: number;
  /** Dernier jour de visite (toutes périodes), null si jamais ouverte. */
  lastDay: Date | null;
};

/**
 * Les visites des `periodDays` derniers jours, section par section, les
 * plus visitées d'abord. Les sections jamais ouvertes sur la période
 * restent dans la liste, à zéro : ce sont elles qu'on cherche.
 */
export async function listSectionVisits(
  now: Date,
  periodDays: number,
): Promise<SectionVisitStat[]> {
  const today = dayDate(visitDay(now));
  const since = new Date(today.getTime() - (periodDays - 1) * 86_400_000);

  const [period, last] = await Promise.all([
    db.sectionVisit.groupBy({
      by: ["section"],
      where: { day: { gte: since } },
      _sum: { count: true },
      _count: { _all: true },
    }),
    db.sectionVisit.groupBy({
      by: ["section"],
      _max: { day: true },
    }),
  ]);

  const byKey = new Map(period.map((r) => [r.section, r]));
  const lastByKey = new Map(last.map((r) => [r.section, r._max.day]));

  return SECTIONS.map((s) => {
    const row = byKey.get(s.key);
    return {
      key: s.key,
      label: s.label,
      count: row?._sum.count ?? 0,
      days: row?._count._all ?? 0,
      lastDay: lastByKey.get(s.key) ?? null,
    };
  }).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr"));
}

/** Le premier jour compté, pour dire depuis quand on compte. */
export async function firstVisitDay(): Promise<Date | null> {
  const row = await db.sectionVisit.findFirst({
    orderBy: { day: "asc" },
    select: { day: true },
  });
  return row?.day ?? null;
}
