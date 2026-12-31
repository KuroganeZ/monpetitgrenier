# syntax=docker/dockerfile:1.7
#
# Dockerfile multi-stage pour Mon Petit Grenier (Next.js 16 + Prisma).
#
# Deux stages :
#   1. builder → `npm ci` + `next build` → produit .next/standalone
#   2. runner  → image finale minimaliste (~250 Mo)
#
# Pourquoi seulement 2 stages (et plus 3) ?
#   Auparavant on avait un stage `deps` séparé pour profiter du cache
#   Docker sur `npm ci` indépendamment du reste du code. Mais sur NAS
#   à I/O lent, le COPY de node_modules de `deps` vers `builder` coûte
#   ~4 min même avec --link. En fusionnant, on garde le bénéfice du
#   cache npm ci (couche distincte de COPY . .) sans payer le coût
#   du transfert inter-stage.

# ─── Stage 1 : builder ───────────────────────────────────────────────────
FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

# Copie séparée des manifests + schéma Prisma pour profiter du cache
# Docker : tant que package.json/lock + prisma/schema.prisma ne changent
# pas, npm ci reste caché — le re-build d'un changement de code seul
# ne re-télécharge rien.
COPY package.json package-lock.json* ./
COPY prisma ./prisma
RUN npm ci

# Reste du code applicatif (composants, pages, etc.). Toute modification
# ici n'invalide QUE cette couche et celles d'après, pas le npm ci.
COPY . .

# Désactive la télémétrie Next pendant le build.
ENV NEXT_TELEMETRY_DISABLED=1

# Une DATABASE_URL factice est nécessaire au build : Next/Prisma peut tenter
# de l'évaluer même si on ne se connecte pas réellement. La vraie URL est
# injectée au runtime via le .env du docker-compose.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"

# Métadonnées publiques, injectées par deploy.sh/deploy.ps1 au build.
# Pas de secret ni de valeur par défaut trompeuse ; un build manuel
# sans ces arguments affiche « Version non identifiée ».
ARG MPG_BUILD_VERSION=""
ARG MPG_BUILD_COMMIT=""
RUN MPG_BUILD_VERSION="$MPG_BUILD_VERSION" MPG_BUILD_COMMIT="$MPG_BUILD_COMMIT" npm run build

# ─── Stage 2 : runner ────────────────────────────────────────────────────
FROM node:22-alpine AS runner
# ghostscript : compresse les livrets PDF trop lourds (server/pdf-compress.ts).
RUN apk add --no-cache libc6-compat openssl ghostscript
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Utilisateur non-root, principe de moindre privilège.
RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

# CLI de migration dédiée, verrouillée séparément du serveur standalone.
# La version DOIT matcher le client Prisma du package-lock principal.
# npm ci applique le lock et les overrides des dépendances de la CLI.
COPY ops/prisma-cli/package.json ops/prisma-cli/package-lock.json /opt/prisma-cli/
RUN npm ci --prefix /opt/prisma-cli --omit=dev --no-audit --no-fund
ENV PATH="/opt/prisma-cli/node_modules/.bin:${PATH}"

# Sortie standalone de Next : server.js minimal + node_modules tracés
# par @vercel/nft (uniquement ce que l'app utilise réellement, dont
# @prisma/client et son client généré). C'est ce qui sert au runtime.
COPY --link --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
# `next build` ne copie PAS automatiquement public/ et .next/static/ dans
# standalone — c'est documenté, à faire à la main.
COPY --link --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --link --from=builder --chown=nextjs:nodejs /app/public ./public

# Schéma Prisma : nécessaire à `prisma migrate deploy` (l'entrypoint
# le lit pour savoir quelles migrations appliquer).
COPY --link --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

# Scripts utilitaires (création du compte propriétaire, etc.) — en JS pur
# pour pouvoir tourner via `node` sans tsx. Lancés à la demande via
# `docker compose exec app node scripts/<nom>.js`.
COPY --link --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
# bcryptjs est utilisé aussi par create-owner.js hors des bundles Next.
COPY --link --from=builder --chown=nextjs:nodejs /app/node_modules/bcryptjs ./node_modules/bcryptjs
# Le CLI MCP utilise la liste des autorisations au runtime.
COPY --link --from=builder --chown=nextjs:nodejs /app/src/server/mcp/scopes.json ./src/server/mcp/scopes.json

COPY --link --chown=nextjs:nodejs docker-entrypoint.sh ./
RUN chmod +x ./docker-entrypoint.sh

USER nextjs
EXPOSE 3000

CMD ["./docker-entrypoint.sh"]
