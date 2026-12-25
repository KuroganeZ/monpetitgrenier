# Mon Petit Grenier

Application web personnelle pour gérer ma collection de jeux de société et organiser mes soirées jeux : RSVP, vote sur les jeux, recommandation du meilleur jeu pour le groupe présent.

> Statut : MVP fonctionnel.

## Stack

- [Next.js 16](https://nextjs.org) (App Router) + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com)
- [Prisma](https://www.prisma.io) + PostgreSQL 16 (auto-hébergé sur le NAS en production, [Neon](https://neon.tech) en développement)
- [Auth.js v5](https://authjs.dev) (Credentials, JWT, propriétaire unique)
- [Zod](https://zod.dev) + [React Hook Form](https://react-hook-form.com)
- [BoardGameGeek XML API v2](https://boardgamegeek.com/wiki/page/BGG_XML_API2) pour l'enrichissement des fiches de jeux
- Production : Docker Compose sur un NAS UGREEN, derrière Caddy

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

En production (NAS), le conteneur applique `prisma migrate deploy` à
chaque démarrage (`docker-entrypoint.sh`).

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
│   ├── game/           # Composants liés aux jeux (fiche, tableau, ComplexityDots…)
│   ├── library/        # Ludothèque (couvertures, « Ce soir ? », envies)
│   ├── night/          # Composants liés aux soirées (RsvpToggle, VoteHeart…)
│   └── shared/         # Composants génériques (EmptyState, ConfirmDialog…)
├── lib/                # Helpers purs (recommandation, BGG, auth, cookies)
│   └── validation/     # Schémas Zod par entité
├── server/             # Fonctions serveur (lecture/écriture DB via Prisma)
└── types/              # Types TS partagés
```

**Règle :** seul `src/server/` touche directement à Prisma. Les Server Components/Actions appellent ces fonctions, jamais Prisma en direct.

## Déployer sur le NAS

La production tourne sur le NAS (Docker Compose, derrière Caddy). Le NAS
n'a pas git : l'ordinateur (PC Windows ou Mac) lui envoie une archive du
commit de `main` validé par la CI. Un seul script fait tout, sans mot de
passe (clé SSH, et l'utilisateur SSH est dans le groupe docker) :

1. vérifie la CI et liste ce qui change, migrations de base comprises ;
2. sauvegarde la base, **vérifie que la sauvegarde se restaure** et en
   garde une copie sur ce PC (voir ci-dessous) ;
3. envoie l'archive, la copie dans le dossier de l'app et contrôle chaque
   fichier ;
4. reconstruit l'image et attend que l'app réponde (`/api/health`).

La version visible dans **Plus** est figée dans le build : `v0.N`,
où N est le nombre de commits first-parent du commit de `main` livré,
accompagnée de son SHA court. Un nouvel état de main avance le compteur
(l'historique de main ne doit pas être réécrit) ; un rebuild du même commit
garde le même numéro. Les deux scripts utilisent un historique Git complet
et transmettent les deux métadonnées via Docker Compose. Si la copie
est superficielle, faire `git fetch --unshallow` avant le déploiement.
Un build manuel sans métadonnées indique « Version non identifiée ».

Depuis le PC Windows :

```powershell
.\deploy.cmd -DryRun     # ce qui serait déployé, sans rien toucher
.\deploy.cmd             # déploie la dernière version de main
.\deploy.cmd -Pr 2       # fusionne la PR n° 2 si sa CI est verte, puis déploie
```

Depuis un Mac (mêmes étapes, en bash) :

```bash
./deploy.sh --dry-run    # ce qui serait déployé, sans rien toucher
./deploy.sh              # déploie la dernière version de main
./deploy.sh --pr 2       # fusionne la PR n° 2 si sa CI est verte, puis déploie
```

Le Mac a besoin de `gh` (Homebrew) et d'une clé SSH installée sur le NAS,
une seule fois. La phrase secrète de la clé est gardée dans le trousseau
macOS : on ne la tape qu'à la création.

```bash
ssh-keygen -t ed25519 -C "mac-mon-petit-grenier"
ssh-copy-id Thibault@192.168.1.92      # demande le mot de passe du NAS
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
```

Puis, dans `~/.ssh/config`, pour que la clé soit reprise du trousseau à
chaque session :

```
Host 192.168.1.92
  UseKeychain yes
  AddKeysToAgent yes
  IdentityFile ~/.ssh/id_ed25519
```

L'adresse du NAS et le dossier ont des valeurs par défaut, en tête de
`deploy.ps1` (paramètres) et de `deploy.sh` (variables d'environnement
`NAS_HOST`, `REMOTE_DIR`…). Le NAS est souvent éteint la nuit (arrêts
vers 21 h 30, redémarrages vers 5 h dans les journaux) : rien ne répond
alors.

## Sauvegardes

Trois couches :

- **Sur le NAS, automatiquement** : le conteneur `postgres-backup` sauvegarde
  la base à chaque démarrage du NAS (chaque matin) puis toutes les 6 heures,
  dans `backups/` (7 quotidiennes, 4 hebdomadaires, 6 mensuelles).
- **Les instantanés UGREEN** du NAS, qui incluent ce dossier.
- **Sur l'ordinateur** : `backup.cmd` (PC) ou `backup.sh` (Mac), lancé aussi
  par chaque déploiement, fait une sauvegarde, la recharge dans une base
  temporaire pour prouver qu'elle se restaure (mêmes nombres de jeux,
  soirées, parties, participants que la base en service), puis la copie
  dans `Documents/Sauvegardes/MonPetitGrenier` (30 dernières gardées).
  Les livrets PDF, qui ne sont pas dans la base, sont copiés dans le
  sous-dossier `livrets` : seulement ceux qui manquent, aucun n'est supprimé.

```powershell
.\backup.cmd
```

```bash
./backup.sh
```

Sur le PC, `backup-planifier.ps1` (à lancer une fois) crée une tâche
Windows qui fait cette sauvegarde chaque dimanche à 12 h, ou dès que le PC
se réveille s'il était éteint. Compte rendu dans
`Documents/Sauvegardes/MonPetitGrenier/derniere-sauvegarde.log`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\backup-planifier.ps1
```

Pour restaurer un dump, la procédure est en commentaire dans
`docker-compose.yml`, au-dessus du service `postgres-backup`.

## Documentation

- [`AGENTS.md`](./AGENTS.md) — consignes pour les outils IA travaillant sur le repo
- [`CLAUDE.md`](./CLAUDE.md) — point d'entrée Claude Code (référence AGENTS.md + contexte projet)
