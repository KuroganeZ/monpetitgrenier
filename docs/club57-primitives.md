# Club 57 · R08 — primitives de l'interface

J2 ne remplace pas les parcours métier. Les primitives existantes restent l'API
principale : les imports, destinations, Server Actions, droits et données ne
changent pas. Les classes sémantiques consomment les tokens jour/nuit R07.

## Choisir la primitive

- `Button` pour une action ; `LinkButton` pour une destination. `primary`
  (alias de `default`), `outline` (secondaire calme), `quiet` (alias de
  `ghost`), `danger` (alias de `destructive`). `secondary` historique reste
  disponible en étiquette / ticket. `loading` expose aria-busy, bloque le double
  envoi et garde son libellé et le focus ; annoncer le résultat dans une Notice.
  Les tailles fréquentes font 44 px ou plus ; xs et sm sont réservées aux outils
  compacts historiques. `IconButton` exige un nom accessible et fait 44 px.
- `Menu/MenuTrigger/MenuContent/MenuItem/MenuSeparator` : actions courtes,
  navigation clavier dans le menu, Échap et retour de focus pris en charge par
  Base UI. Séparer les commandes destructrices, qui ouvrent une confirmation.
  `Dialog` est une fenêtre avec titre et description ; `Sheet` est le même
  modèle en panneau bas sur mobile, fenêtre sur desktop. Ne pas remplacer un
  menu fonctionnel avec un `details` par un menu ARIA incomplet.
- `InputField` associe label, aide et erreur (y compris les champs du formulaire
  soumis) ; `SearchInput` est le champ contrôlé stable. Le chargement, l'URL et
  les résultats sont gérés par le parent. `Select` reste Base UI.
- `Tabs/TabsList/TabsTrigger/TabsPanel` : panneaux locaux uniquement. Pour les
  onglets de navigation à URL partageable, conserver les liens et
  `aria-current="page"` (cf. GameDetailTabs).
- `RatingStepper` est un choix personnel /10 par 0,5 ; de 1 à 10,
  null = non noté, + depuis null = 1. Le ScoreRating historique (grille +
  saisie précise) reste inchangé pour les usages actuels. Ni note BGG ni score
  de partie, aucune migration.
- `Notice` contient toujours un libellé textuel ; activer `live` pour un
  feedback dynamique uniquement. `ContentState` réserve une hauteur minimale
  partagée, sans forcer une hauteur fixe qui coupe du texte à 200 % ;
  `Skeleton` est décoratif et l'état de chargement est annoncé par le parent.
  EmptyState et Badge existants restent compatibles.
- Durées motion sémantiques R09, pas de dépendance supplémentaire ; préférer
  la couleur au déplacement pour les états et respecter reduced-motion.

## Catalogue de recette (hors production)

`/recette-composants` est une page propriétaire (layout authentifié).
Le serveur renvoie notFound si `MPG_COMPONENT_RECIPE !== "1"`, si
`E2E_DATABASE_URL` est absente, ou si `DATABASE_URL` ne correspond pas à
cette base dédiée. Jamais de lien dans le menu réel, aucun appel de
Server Action, BGG, API métier ou stockage depuis les composants du catalogue.
Les données sont fixes ; tous les événements changent un état React local.

Dans l'environnement de recette jetable dédié, suivre `playwright.config.ts`
pour préparer PostgreSQL et Prisma, et fournir `MPG_COMPONENT_RECIPE=1`
à l'exécution :

```sh
MPG_COMPONENT_RECIPE=1 E2E_DATABASE_URL=postgresql://postgres:e2e@localhost:5433/postgres \
  npm run test:e2e -- e2e/component-recipe.spec.ts
```

La config Playwright transmet explicitement la base de test et l'opt-in à son
serveur. La recette vérifie accès, interactions, focus, cibles 44 px, géométrie
des états, 320/390/1440 px, captures et axe A/AA jour/nuit/auto.
En CI, activer explicitement MPG_COMPONENT_RECIPE=1 **uniquement** pour le job
e2e Postgres jetable et mettre les captures club57-r08-*.png dans les artefacts.
Les tests unitaires vérifient également la fermeture de l'accès, les
alias historiques, le HTML rendu et la séparation de la note /10.

Restent hors périmètre : migration visuelle de chaque écran (J3/J4), zoom
physique sur iPhone/WebKit, lecteur d'écran matériel. La recette automatisée
ne remplace pas ces vérifications.
