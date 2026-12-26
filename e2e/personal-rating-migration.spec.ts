import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

test("migration des demi-points : notes existantes, null, CHECK, autres notes inchangées", async () => {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("Base de test requise");
  const db = new PrismaClient({ datasources: { db: { url } } });
  // La migration réelle est atomique ; la répétition s'exécute elle-même
  // dans une transaction annulée et un schéma de test isolé.
  const source = readFileSync("prisma/migrations/20261226091000_personal_rating_half_points/migration.sql", "utf8");
  const sql = source.replace(/^BEGIN;$/m, "").replace(/^COMMIT;$/m, "");
  const rollback = new Error("Fin de la répétition");
  try {
    await db.$transaction(async tx => {
      await tx.$executeRaw`CREATE SCHEMA mpg_rating_rehearsal`;
      await tx.$executeRaw`SET LOCAL search_path TO mpg_rating_rehearsal`;
      await tx.$executeRaw`CREATE TABLE "PersonalGameNote" (id integer PRIMARY KEY, rating integer, CONSTRAINT "PersonalGameNote_rating_range" CHECK (rating IS NULL OR rating BETWEEN 1 AND 10))`;
      await tx.$executeRaw`CREATE TABLE "NightGame" (rating integer NOT NULL)`;
      await tx.$executeRaw`CREATE TABLE "Game" ("bggRating" double precision NOT NULL)`;
      await tx.$executeRaw`INSERT INTO "PersonalGameNote" SELECT n, n FROM generate_series(1,10) n`;
      await tx.$executeRaw`INSERT INTO "PersonalGameNote" VALUES (11, NULL)`;
      await tx.$executeRaw`INSERT INTO "NightGame" VALUES (4)`;
      await tx.$executeRaw`INSERT INTO "Game" VALUES (7.84)`;
      const expected = [...Array.from({ length: 10 }, (_, i) => ({ id: i + 1, rating: i + 1 })), { id: 11, rating: null }];
      // SQL versionné, pas d'entrée utilisateur, et jamais sur public.
      await tx.$executeRawUnsafe("DO $mpg$ BEGIN\n" + sql + "\nEND $mpg$");
      expect(await tx.$queryRaw`SELECT id, rating FROM "PersonalGameNote" ORDER BY id`).toEqual(expected);
      await tx.$executeRaw`INSERT INTO "PersonalGameNote" VALUES (12, 8.5)`;
      // Même une application manuelle répétée du SQL ne remultiplie rien.
      // Prisma applique ces migrations une seule fois ; globalSetup relance
      // migrate deploy sur la base de CI pour vérifier l'historique.
      await tx.$executeRawUnsafe("DO $mpg$ BEGIN\n" + sql + "\nEND $mpg$");
      expect(await tx.$queryRaw`SELECT id, rating FROM "PersonalGameNote" ORDER BY id`).toEqual([...expected, { id: 12, rating: 8.5 }]);
      // Le CHECK doit rejeter directement chaque écriture interdite, même
      // hors validation applicative. Chaque sous-bloc DO annule son INSERT.
      for (const invalid of ["0", "0.5", "8.25", "10.5", "'NaN'::double precision", "'Infinity'::double precision"]) {
        await tx.$executeRawUnsafe("DO $mpg$ BEGIN BEGIN INSERT INTO \"PersonalGameNote\" VALUES (13, " + invalid + "); RAISE EXCEPTION 'CHECK non appliqué'; EXCEPTION WHEN check_violation THEN NULL; END; END $mpg$");
      }
      expect(await tx.$queryRaw`SELECT rating FROM "NightGame"`).toEqual([{ rating: 4 }]);
      expect(await tx.$queryRaw`SELECT "bggRating" FROM "Game"`).toEqual([{ bggRating: 7.84 }]);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await db.$disconnect();
  }
});
