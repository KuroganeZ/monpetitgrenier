@AGENTS.md

# Mon Petit Grenier — Contexte projet

App web personnelle : gestion d'une collection de jeux de société + organisation de soirées jeux (RSVP + vote + recommandation). Projet d'apprentissage piloté par un développeur débutant — privilégier la simplicité et la lisibilité à toute optimisation prématurée.

## Stack (cible MVP)

- Next.js 16 (App Router) + TypeScript strict
- Tailwind v4 + shadcn/ui
- Prisma + PostgreSQL (Neon)
- Zod (validation) + React Hook Form (formulaires)
- BoardGameGeek XML API v2 (enrichissement)
- Auth simplifiée : compte propriétaire unique, invités via lien partagé `/n/[shareCode]` (cookie + prénom)

## Conventions

- **Fichiers** : kebab-case (`game-card.tsx`, `recommendation.ts`)
- **Composants React** : PascalCase exporté (`export function GameCard`)
- **Imports** : alias `@/*` → `src/*`
- **Couches** : seul `src/server/` touche à Prisma. Les Server Components et Server Actions appellent les fonctions de `src/server/`.
- **Validation** : tout payload qui passe une frontière (form, route handler, API externe) est validé par un schéma Zod défini dans `src/lib/validation/`.
- **Server Components par défaut**, Client Components seulement quand interactif.
- **Pas de** state global (ni Redux, ni Zustand). URL state + Server Components + TanStack Query pour le polling soirée live.

## À ne PAS faire au MVP

- Pas d'auth multi-utilisateurs (juste le propriétaire connecté + invités par lien)
- Pas de notifications, pas de WebSocket, pas d'IA
- Pas d'upload d'images (les visuels viendront via BGG)
- Pas de tRPC, pas d'ORM autre que Prisma
- Pas d'abstraction prématurée — 3 occurrences avant de factoriser

## Workflow attendu

1. Conception explicite avant code (arbitrages, hypothèses, recommandation unique)
2. Étapes courtes et livrables — pas tout d'un coup
3. Fichiers complets avec emplacement et rôle quand on code
4. Validation utilisateur avant chaque étape suivante
