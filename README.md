# Mon Petit Grenier

Application web personnelle pour gérer ma collection de jeux de société et organiser mes soirées jeux : RSVP, vote sur les jeux, recommandation du meilleur jeu pour le groupe présent.

> Statut : MVP fonctionnel.

## Stack

- [Next.js 16](https://nextjs.org) (App Router) + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com)
- [Prisma](https://www.prisma.io) + PostgreSQL ([Neon](https://neon.tech))
- [Auth.js v5](https://authjs.dev) (Credentials, JWT, propriétaire unique)
- [Zod](https://zod.dev) + [React Hook Form](https://react-hook-form.com)
- [BoardGameGeek XML API v2](https://boardgamegeek.com/wiki/page/BGG_XML_API2) pour l'enrichissement des fiches de jeux
- Déploiement : [Vercel](https://vercel.com)

## Prérequis

- Node.js 20+ (testé sur Node 24)
- npm 10+
- Un compte [Neon](https://neon.tech) (PostgreSQL gratuit pour les petits projets)
- **Optionnel** : un token d'API BoardGameGeek (requis depuis oct. 2025 pour la
  recherche/import BGG). Enregistrer l'app sur
  [boardgamegeek.com/using_the_xml_api](https://boardgamegeek.com/using_the_xml_api)
  et mettre le token dans `.env` sous la clé `BGG_TOKEN`. Sans ça, l'ajout
  manuel de jeux reste pleinement fonctionnel.

## Démarrage

```bash
# 1. Cloner et installer
npm install

# 2. Copier le template .env et le remplir (voir section "Variables d'environnement")
cp .env.example .env

# 3. Lancer les migrations Prisma sur ta base Neon
npm run db:migrate

# 4. Créer le compte propriétaire et quelques jeux de démo (optionnel)
npm run db:seed

# 5. Démarrer le serveur de dev
npm run dev
```

Ouvre [http://localhost:3000](http://localhost:3000), connecte-toi avec
l'email/mot de passe définis dans `.env`.

## Variables d'environnement

| Clé              | Obligatoire | Rôle                                                                 |
| ---------------- | ----------- | -------------------------------------------------------------------- |
| `DATABASE_URL`   | ✅          | Chaîne PostgreSQL Neon (`postgresql://...?sslmode=require`)          |
| `AUTH_SECRET`    | ✅          | Clef de signature des JWT. Générer avec `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `OWNER_EMAIL`    | ✅ (seed)   | Email du compte propriétaire (utilisé par le seed)                   |
| `OWNER_PASSWORD` | ✅ (seed)   | Mot de passe initial du propriétaire                                 |
| `OWNER_NAME`     | ✅ (seed)   | Prénom du propriétaire (affiché dans l'app)                          |
| `BGG_TOKEN`      | ⚪          | Bearer token pour l'API BoardGameGeek (sinon ajout manuel uniquement) |

Le fichier `.env.example` à la racine sert de template.

## Base de données

Prisma + PostgreSQL. Une seule URL (pooled Neon) sert à la fois pour les
requêtes et les migrations — suffisant pour un usage personnel.

```bash
npm run db:migrate     # Applique les migrations en attente (dev)
npm run db:seed        # Crée le propriétaire + quelques jeux de démo
npm run db:studio      # Ouvre Prisma Studio (GUI tables)
npm run db:reset       # ⚠️ Wipe complet de la base + replay migrations + seed
```

En production (Vercel), `npm run build` enchaîne automatiquement
`prisma migrate deploy` avant le build Next.

## Scripts

| Commande              | Effet                                              |
| --------------------- | -------------------------------------------------- |
| `npm run dev`         | Démarre le serveur de dev (Turbopack)              |
| `npm run build`       | Migrations Prisma + build de production            |
| `npm run start`       | Démarre le build de production                     |
| `npm run lint`        | Lint le code avec ESLint                           |
| `npm run db:migrate`  | Crée et applique une nouvelle migration (dev)      |
| `npm run db:seed`     | Lance le seed Prisma (`prisma/seed.ts`)            |
| `npm run db:studio`   | GUI Prisma Studio                                  |
| `npm run db:reset`    | Réinitialise complètement la base                  |
| `npm run db:generate` | Régénère le client Prisma                          |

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

## Déployer sur le NAS (depuis Windows)

La production tourne sur le NAS (Docker Compose, derrière Caddy). Un seul
script fait tout depuis ce PC : vérifier la CI, lister ce qui change,
sauvegarder la base, mettre à jour le NAS, reconstruire et attendre que
l'app réponde.

1. Une fois : copier `.env.deploy.example` en `.env.deploy` et le remplir
   (adresse du NAS, utilisateur SSH, dossier du dépôt).
2. Ensuite :

```powershell
.\deploy.cmd -DryRun     # ce qui serait déployé, sans rien toucher
.\deploy.cmd             # déploie la dernière version de main
.\deploy.cmd -Pr 2       # fusionne la PR n° 2 si sa CI est verte, puis déploie
```

Le détail (clé SSH, options) est en tête de `deploy.ps1`.

## Ancien déploiement (Vercel + Neon)

### 1. Préparer la base Neon

1. Crée un projet sur [neon.tech](https://neon.tech)
2. Récupère la chaîne **pooled connection** (`postgresql://...-pooler...?sslmode=require`)
3. Garde-la de côté, elle sera la `DATABASE_URL` de production

### 2. Pousser le code sur GitHub

Si ce n'est pas déjà fait :

```bash
gh repo create monpetitgrenier --private --source=. --push
```

### 3. Créer le projet Vercel

1. Sur [vercel.com](https://vercel.com), `Add New… → Project`
2. Importe le repo GitHub
3. Framework Preset : **Next.js** (auto-détecté)
4. Build command, Output directory : valeurs par défaut

### 4. Configurer les variables d'environnement

Dans `Project Settings → Environment Variables`, ajoute :

| Clé              | Valeur                                                |
| ---------------- | ----------------------------------------------------- |
| `DATABASE_URL`   | La chaîne pooled Neon                                 |
| `AUTH_SECRET`    | Une nouvelle clef aléatoire (différente du dev)       |
| `OWNER_EMAIL`    | Ton email                                             |
| `OWNER_PASSWORD` | Un mot de passe fort (sera celui de connexion en prod)|
| `OWNER_NAME`    | Ton prénom                                            |
| `BGG_TOKEN`      | (optionnel) ton token BGG                             |

### 5. Premier déploiement + seed

1. Déclenche le déploiement (`Deploy`). Le build lance automatiquement
   `prisma migrate deploy` et crée les tables.
2. Une fois le déploiement OK, ouvre ton URL Vercel : tu arriveras sur
   `/login`, mais l'utilisateur propriétaire n'existe pas encore.
3. Lance le seed une fois depuis ta machine, contre la DB de prod :

```bash
DATABASE_URL="<URL Neon prod>" npm run db:seed
```

Tu peux maintenant te connecter avec `OWNER_EMAIL` / `OWNER_PASSWORD`.

### Déploiements suivants

Chaque `git push` sur `main` déclenche un nouveau déploiement. Les migrations
Prisma sont appliquées automatiquement avant le build.

## Documentation

- [`AGENTS.md`](./AGENTS.md) — consignes pour les outils IA travaillant sur le repo
- [`CLAUDE.md`](./CLAUDE.md) — point d'entrée Claude Code (référence AGENTS.md + contexte projet)
