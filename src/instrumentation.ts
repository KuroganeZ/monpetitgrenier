// Démarrage du serveur Next (une fois par instance, avant la première
// requête) : reprise de l'historique des soirées dans le carnet d'amis
// (cf. server/night-people.ts). Idempotent : au deuxième démarrage, il
// n'y a plus rien à faire. Un échec est journalisé sans bloquer l'app.

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { backfillNightPeople } = await import("@/server/night-people");
  const { logger } = await import("@/lib/logger");
  try {
    await backfillNightPeople();
  } catch (err) {
    logger.error("backfillNightPeople", { err });
  }
}
