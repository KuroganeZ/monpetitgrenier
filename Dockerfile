# syntax=docker/dockerfile:1.7
#
# Dockerfile multi-stage pour Mon Petit Grenier (Next.js 16 + Prisma).
#
# Trois stages :
#   1. deps    → installe toutes les dépendances (incluant devDeps)
#   2. builder → lance `next build` qui produit .next/standalone
#   3. runner  → image finale minimaliste (~250 Mo)
#
# Optimisations clés (cf. commit history pour le contexte) :
#   - COPY --link partout entre stages : BuildKit crée des hardlinks
#     au lieu de matérialiser les fichiers (massivement plus rapide
#     sur disques lents, NAS notamment).
#   - Au runner : installation globale de la CLI Prisma (~15 Mo) au
#     lieu de copier le node_modules complet du builder (~500 Mo).
#     L'image finale passe à ~250 Mo (vs ~700 Mo avant) et le COPY
#     entre stages devient quasi-instantané.

# ─── Stage 1 : deps ──────────────────────────────────────────────────────
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

# On copie d'abord les manifests + le schéma Prisma (le postinstall lance
# `prisma generate` qui a besoin de prisma/schema.prisma). Tant que ces
# fichiers ne changent pas, le cache Docker des deps est conservé.
COPY package.json package-lock.json* ./
COPY prisma ./prisma

RUN npm ci

# ─── Stage 2 : builder ───────────────────────────────────────────────────
FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY --link --from=deps /app/node_modules ./node_modules
COPY --link . .

# Désactive la télémétrie Next pendant le build.
ENV NEXT_TELEMETRY_DISABLED=1

# Une DATABASE_URL factice est nécessaire au build : Next/Prisma peut tenter
# de l'évaluer même si on ne se connecte pas réellement. La vraie URL est
# injectée au runtime via le .env du docker-compose.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"

RUN npm run build

# ─── Stage 3 : runner ────────────────────────────────────────────────────
FROM node:22-alpine AS runner
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Utilisateur non-root, principe de moindre privilège.
RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

# Installation globale de la CLI Prisma uniquement (pour `migrate deploy`
# au démarrage du container, cf. docker-entrypoint.sh).
# La version DOIT matcher celle du devDependency (package.json) pour
# rester compatible avec le client Prisma déjà inclus dans le standalone.
RUN npm install -g --no-audit --no-fund prisma@6.19.3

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

COPY --link --chown=nextjs:nodejs docker-entrypoint.sh ./
RUN chmod +x ./docker-entrypoint.sh

USER nextjs
EXPOSE 3000

CMD ["./docker-entrypoint.sh"]
