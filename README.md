# Mon Petit Grenier

Application web personnelle pour gérer ma collection de jeux de société et organiser mes soirées jeux : RSVP, vote sur les jeux, recommandation du meilleur jeu pour le groupe présent.

> Statut : MVP en construction.

## Stack

- [Next.js 16](https://nextjs.org) (App Router) + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com) _(à venir)_
- [Prisma](https://www.prisma.io) + PostgreSQL ([Neon](https://neon.tech)) _(à venir)_
- [Zod](https://zod.dev) + [React Hook Form](https://react-hook-form.com) _(à venir)_
- [BoardGameGeek XML API v2](https://boardgamegeek.com/wiki/page/BGG_XML_API2) pour l'enrichissement des fiches de jeux _(à venir)_
- Déploiement : Vercel _(à venir)_

## Prérequis

- Node.js 20+ (testé sur Node 24)
- npm 10+
- Un compte Neon (PostgreSQL)
- **Optionnel** : un token d'API BoardGameGeek (requis depuis oct. 2025 pour la
  recherche/import BGG). Enregistrer l'app sur
  [boardgamegeek.com/using_the_xml_api](https://boardgamegeek.com/using_the_xml_api)
  et mettre le token dans `.env` sous la clé `BGG_TOKEN`. Sans ça, l'ajout
  manuel de jeux reste pleinement fonctionnel.

## Démarrage

```bash
npm install
npm run dev
```

Ouvre [http://localhost:3000](http://localhost:3000).

## Scripts

| Commande         | Effet                                  |
| ---------------- | -------------------------------------- |
| `npm run dev`    | Démarre le serveur de dev (Turbopack)  |
| `npm run build`  | Build de production                    |
| `npm run start`  | Démarre le build de production         |
| `npm run lint`   | Lint le code avec ESLint               |

## Structure

```
src/
├── app/                # Pages, layouts, route handlers (App Router)
├── components/
│   ├── ui/             # Primitives shadcn/ui (Button, Input, Dialog…)
│   ├── game/           # Composants liés aux jeux (GameCard, ComplexityDots…)
│   ├── night/          # Composants liés aux soirées (RsvpToggle, VoteHeart…)
│   └── shared/         # Composants génériques (EmptyState, ConfirmDialog…)
├── lib/                # Helpers purs (recommandation, BGG, auth, cookies)
│   └── validation/     # Schémas Zod par entité
├── server/             # Fonctions serveur (lecture/écriture DB via Prisma)
└── types/              # Types TS partagés
```

**Règle :** seul `src/server/` touche directement à Prisma. Les Server Components/Actions appellent ces fonctions, jamais Prisma en direct.

## Documentation

- [`AGENTS.md`](./AGENTS.md) — consignes pour les outils IA travaillant sur le repo
- [`CLAUDE.md`](./CLAUDE.md) — point d'entrée Claude Code (référence AGENTS.md + contexte projet)
