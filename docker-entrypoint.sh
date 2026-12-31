#!/bin/sh
# Entrypoint du container : applique les migrations Prisma au démarrage
# (idempotent — `migrate deploy` ne joue que les migrations non encore
# appliquées), puis lance le serveur Next.js standalone.
#
# Pourquoi au démarrage et pas au build ?
#   Au moment du `docker build`, la base de données n'est pas accessible
#   (le build se fait en isolation). Faire les migrations au démarrage
#   garantit que le schéma est à jour à chaque déploiement.
#
# Note : `prisma` est installé via le lock CLI dédié dans /opt/prisma-cli
# (cf. Dockerfile, stage runner). Son binaire est dans PATH ; aucune
# installation globale non verrouillée ni recours à `npx`.
set -e

echo "→ Application des migrations Prisma..."
prisma migrate deploy

echo "→ Démarrage du serveur Next.js sur http://${HOSTNAME}:${PORT}"
exec node server.js
