# syntax=docker/dockerfile:1.7
#
# Dockerfile multi-stage pour Mon Petit Grenier (Next.js 16 + Prisma).
#
# Trois stages pour minimiser la taille de l'image finale :
#   1. deps    → installe toutes les dépendances (incluant devDeps pour builder)
#   2. builder → lance `next build` qui produit .next/standalone (server.js minimal)
#   3. runner  → image finale légère, contient juste ce qu'il faut pour `node server.js`
#
# Pourquoi alpine ?  Image très légère (~5 Mo de base) — combinée avec
# output: "standalone" de Next, l'image finale tourne autour de 200 Mo.
#
# Pourquoi libc6-compat + openssl ?  Prisma a besoin d'OpenSSL et de la libc
# glibc-compat pour ses binaires natifs sur Alpine (musl).

# ─── Stage 1 : deps ──────────────────────────────────────────────────────────
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

# On copie d'abord les manifests + le schéma Prisma (le postinstall lance
# `prisma generate` qui a besoin de prisma/schema.prisma). Tant que ces
# fichiers ne changent pas, le cache Docker des deps est conservé.
COPY package.json package-lock.json* ./
COPY prisma ./prisma

RUN npm ci

# ─── Stage 2 : builder ───────────────────────────────────────────────────────
FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Désactive la télémétrie Next pendant le build.
ENV NEXT_TELEMETRY_DISABLED=1

# Une DATABASE_URL factice est nécessaire au build : Next/Prisma peut tenter
# de l'évaluer même si on ne se connecte pas réellement. La vraie URL est
# injectée au runtime via le .env du docker-compose.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"

RUN npm run build

# ─── Stage 3 : runner ────────────────────────────────────────────────────────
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

# Sortie standalone de Next : server.js + node_modules tracés (minimaux).
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
# `next build` ne copie PAS automatiquement public/ et .next/static/ dans
# standalone — c'est documenté, à faire à la main.
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Prisma : pour lancer `prisma migrate deploy` au démarrage (cf.
# docker-entrypoint.sh), on a besoin du CLI complet + de toutes ses deps
# transitives (@prisma/migrate, @prisma/internals, etc.). Tenter de
# copier sélectivement les packages Prisma est fragile — on copie donc
# l'intégralité du node_modules du builder par-dessus le standalone.
#
# Le merge est sans risque : c'est le MÊME `npm ci` qui les a tous
# générés, les versions sont strictement identiques entre standalone et
# builder. L'image finale fait ~700 Mo au lieu de ~200, acceptable pour
# un déploiement perso.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules

COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

# Scripts utilitaires (création du compte propriétaire, etc.) — en JS pur
# pour pouvoir tourner via `node` sans tsx. Lancés à la demande via
# `docker compose exec app node scripts/<nom>.js`.
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts

COPY --chown=nextjs:nodejs docker-entrypoint.sh ./
RUN chmod +x ./docker-entrypoint.sh

USER nextjs
EXPOSE 3000

CMD ["./docker-entrypoint.sh"]
