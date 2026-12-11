@AGENTS.md

# Mon Petit Grenier — Contexte projet

App web personnelle : gestion d'une collection de jeux de société + organisation de soirées jeux (RSVP + vote + recommandation). Projet d'apprentissage piloté par un développeur débutant — privilégier la simplicité et la lisibilité à toute optimisation prématurée.

## Stack

- Next.js 16 (App Router) + TypeScript strict
- Tailwind v4 + shadcn/ui
- Prisma + PostgreSQL 16 auto-hébergé (Docker sur NAS, derrière Caddy)
- Zod (validation) + React Hook Form (formulaires)
- BoardGameGeek XML API v2 (enrichissement + import de collection)
- Auth simplifiée : compte propriétaire unique (Auth.js v5, Credentials/JWT),
  invités via lien partagé `/n/[shareCode]` (cookie + prénom)
- Règles par jeu : guide des règles (`RulesGuide`, Json validé Zod, importé),
  livrets PDF, vidéos YouTube. L'ancienne aide de jeu (`PlayerAid`) a été
  retirée le 2026-12-06. Lien invité d'un guide `/g/[code]`
  (`src/server/guide-share.ts`) : la première partie du livret
  (`premierePartie`) ou, à défaut, des chapitres du parcours de découverte,
  choisis par l'hôte ; sans soirée, sans prénom
- Mascotte : Griotte, un pion rouge à foulard moutarde (`src/lib/mascot.ts`,
  composant `Mascot`, images dans `public/mascotte/`). Une humeur par
  situation ; c'est aussi le visage et la voix du bot de règles
- Tests : Vitest (logique pure), CI GitHub Actions (lint + tsc + tests)

## Conventions

- **Fichiers** : kebab-case (`game-card.tsx`, `recommendation.ts`)
- **Composants React** : PascalCase exporté (`export function GameCard`)
- **Imports** : alias `@/*` → `src/*`
- **Couches** : seul `src/server/` touche à Prisma. Les Server Components et Server Actions appellent les fonctions de `src/server/`.
- **Validation** : tout payload qui passe une frontière (form, route handler, API externe) est validé par un schéma Zod défini dans `src/lib/validation/`.
- **Server Components par défaut**, Client Components seulement quand interactif.
- **Pas de** state global (ni Redux, ni Zustand, ni TanStack Query). URL state + Server Components. Seule donnée partagée par contexte React : les jetons des amis (`PlayerLooksProvider`), chargés par le layout du propriétaire et en lecture seule, pour que chaque avatar retrouve son dé et sa couleur à partir d'un prénom. Le polling soirée live est maison : endpoint léger `/n/[shareCode]/revision` + `router.refresh()` seulement si l'état a changé (`LivePoller`).

## À ne PAS faire au MVP

- Pas d'auth multi-utilisateurs (juste le propriétaire connecté + invités par lien)
- Pas de notifications, pas de WebSocket, pas d'IA. Seule exception à l'IA : le bot de règles d'un jeu (`src/server/rules-bot.ts`), réservé au propriétaire, qui lit les livrets PDF et les vidéos de règles YouTube, et répond aux questions
- Pas d'upload d'images (les visuels viendront via BGG). Seule exception aux envois de fichiers : les livrets de règles en PDF (`src/server/rulebooks.ts`)
- Pas de tRPC, pas d'ORM autre que Prisma
- Pas d'abstraction prématurée — 3 occurrences avant de factoriser

## Workflow attendu

1. Conception explicite avant code (arbitrages, hypothèses, recommandation unique)
2. Étapes courtes et livrables — pas tout d'un coup
3. Fichiers complets avec emplacement et rôle quand on code
4. Validation utilisateur avant chaque étape suivante

## Skill des guides de règles

Le skill `guide-regles-mpg` vit dans `docs/skill-guide-regles-mpg/`, mais Claude n'en voit que la copie envoyée à la main. Une PR qui touche au skill ou au format du guide (`src/lib/validation/rules-guide*.ts`) le dit dans sa description et rappelle de lancer `./skill-zip.ps1`, qui fabrique le zip et dit s'il faut le renvoyer.
