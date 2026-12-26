# Passerelle MCP privée

La passerelle utilise le SDK MCP avec le transport Streamable HTTP stateless sur `POST /api/mcp`. Elle est désactivée tant que `MPG_MCP_ENABLED=true` n'est pas renseigné. Elle conserve les routes propriétaire et invité existantes et la base PostgreSQL via Prisma.

## OAuth 2.1

Voir [configuration et recette OAuth](mcp-oauth.md). Le mode opérateur décrit ci-dessous est indépendant ; il est désactivé par défaut lorsque OAuth est activé.

## Autorisation

Depuis un terminal opérateur ayant accès à la base dédiée, appliquer les migrations puis créer une autorisation à durée limitée.

```powershell
npx prisma migrate deploy
node scripts/mcp-grant.js create Assistant 7 library.read library.rating.write
node scripts/mcp-grant.js list
node scripts/mcp-grant.js revoke <id>
```

La commande de création affiche le secret une seule fois. La base conserve son empreinte SHA-256, l'identité du propriétaire, les permissions et la date d'expiration. Pour modifier les permissions, révoquer puis créer une nouvelle autorisation. Le client MCP doit prendre en charge les en-têtes HTTP personnalisés et envoyer `Authorization: Bearer <token>` sur chaque requête. Configurer l'URL de la passerelle dans le client, sur HTTPS pour tout accès distant. La [qualification Claude et ChatGPT](mcp-compatibilite.md) détaille les clients compatibles et les adaptations OAuth nécessaires pour ChatGPT.

## Outils et permissions

| Outil | Permission | Fonction |
| --- | --- | --- |
| `library_list` | `library.read` | Page de jeux disponibles (maximum 100). |
| `library_get` | `library.read` | Jeu, note et version de la note. |
| `library_set_rating` | `library.read` + `library.rating.write` | Modification en points sur 10 (nombre JSON 1..10 par pas de 0,5, ou null), avec version et UUID de requête. Les notes entières gardent leur valeur ; 8.5 est accepté. Les permissions ne changent pas. |
| `game_get` | `library.read` | Fiche complète et version. |
| `game_focus_get`, `game_focus_list` | `library.read` | Intentions personnelles à court terme et leur version. |
| `game_focus_set` | `library.read` + `library.games.write` | Activer ou retirer une intention, version et UUID requis. |
| `game_create`, `game_update` | `library.read` + `library.games.write` | Ajout manuel et correction de fiche. |
| `game_import_bgg` | `library.read` + `library.games.write` | Import lié à BGG, sans doublon, avec rattachement explicite facultatif. |
| `game_link_extension` | `library.read` + `library.games.write` | Rattachement versionné d'une extension existante à une boîte de base. |
| `guide_get` | `guides.read` | Guide et version. |
| `guide_save` | `guides.read` + `guides.write` | Import validé et remplacement versionné. |
| `night_list`, `night_get` | `nights.read` | Soirées et propositions, sans code invité. |
| `night_create`, `night_set_recap` | `nights.read` + `nights.write` | Création et notes de bilan. |
| `journal_list` | `journal.read` | Historique des parties. |
| `journal_create` | `journal.read` + `journal.write` | Partie hors soirée sans scores. |
| `scores_get` | `scores.read` | Scores et gagnants par partie. |
| `scores_record_play` | `scores.read` + `scores.write` + `journal.read` + `journal.write` + `players.read` | Partie avec scores, joueurs existants et calcul des gagnants. |
| `player_list` | `players.read` | Carnet et versions. |
| `player_add`, `player_rename` | `players.read` + `players.write` | Ajout ou rattachement par prénom et renommage. |
| `loan_list` | `loans.read` | Prêts en cours et passés, versions. |
| `loan_lend` | `loans.read` + `loans.write` + `players.read` | Prêt à un joueur existant. |
| `loan_return` | `loans.read` + `loans.write` | Retour versionné. |
| `wish_list` | `wishes.read` | Envies du propriétaire. |
| `wish_add` | `wishes.read` + `wishes.write` | Ajout, avec titre normalisé unique. |

Les outils sont visibles uniquement avec les permissions correspondantes. Le client reçoit les schémas JSON d'entrée via `tools/list` et les réponses sous forme de JSON textuel. Une écriture relit l'autorisation, vérifie la version lors d'une modification, appelle le service métier existant et ajoute la trace avant validation de la transaction sérialisable. Une répétition avec le même UUID et le même contenu retourne le résultat initial. Un UUID réutilisé avec un autre contenu ou une version périmée provoque une erreur. La trace contient l'identifiant de l'autorisation, l'outil, l'UUID, une empreinte de la demande et les états avant/après lorsqu'ils existent. Pour consulter les traces, utiliser Prisma Studio en accès opérateur local.

### Importer une fiche BGG

Appeler `game_import_bgg` avec `source` (URL de fiche BGG ou ID sous forme de chaîne) et un UUID `requestId` stable. Les champs facultatifs `name` (titre officiel ou alternatif connu de BGG) et `description` permettent de choisir le titre VF et une description française. Sans description, celle de BGG est conservée ; il n'y a pas de traduction automatique.

L'import réutilise le client BGG serveur (`BGG_TOKEN` déjà configuré), le préremplissage du formulaire, les suggestions de tags existants et le service métier de création. L'ID BGG, la note BGG, les joueurs idéaux et la vignette sont conservés. Les notes personnelles, les durées de mise en place et d'explication restent vides. Les extensions sont identifiées dans la réponse mais jamais liées automatiquement. Pour créer et rattacher une extension en une seule transaction, fournir `parent: { gameId, version }` (fiche du jeu de base lue via `game_get`). La source BGG doit identifier cette nouvelle fiche comme extension ; une erreur de rattachement annule également sa création.

Même ID BGG, y compris dans les archives, ou nom BGG déjà présent dans la ludothèque : refus sans modification. Une panne BGG ne crée pas de fiche incomplète. Le réseau est utilisé avant la transaction d'écriture ; les droits et le rejeu sont revérifiés dans celle-ci. Une requête réussie répétée avec le même UUID ne recontacte pas BGG. Aucun nouveau scope ni migration.

### Rattacher une extension déjà possédée

Lire les deux fiches via `game_get` puis appeler `game_link_extension` avec `requestId`, `parentId`, `parentVersion`, `extensionId` et `version` (version de l'extension). Le parent doit être choisi explicitement, en vérifiant le jeu et l'édition concernés. Le service vérifie que les deux fiches sont actives, distinctes, que le parent n'est pas lui-même une extension et que l'extension n'a pas d'enfants. Il refuse de déplacer une extension déjà rattachée à un autre parent ; une correction de ce type reste dans l'interface propriétaire. Un rattachement déjà présent est sans changement. Les droits, les versions, l'UUID et la trace d'audit sont vérifiés dans la même transaction sérialisable. Les métadonnées, notes, parties et fiches de règles sont conservées.

Après déploiement, actualiser la liste des outils dans ChatGPT pour découvrir le nouvel outil et le paramètre facultatif de l'import. Les autorisations actuelles suffisent ; aucun changement de scope ni reconnexion n'est nécessaire.

### À explorer bientôt

Lire `game_focus_get` avec l'identifiant du jeu, ou `game_focus_list` (pagination `after` / `limit`) pour retrouver les intentions actives. Puis appeler `game_focus_set` avec `gameId`, `intent: "play"` ou `"learn"`, `active: true` ou `false`, la version lue du couple d'intentions et un `requestId` stable. Les deux intentions sont indépendantes : retirer l'une conserve l'autre. Les jeux hors collection ne sont pas modifiables depuis cet outil. Les droits existants sont conservés sans ajout de scope. La table de sélection est liée au propriétaire et n'est pas exposée aux invités ; les notes, historiques, prêts et envies restent inchangés.

## Vérification et revue

Utiliser une base de test dédiée, conformément à `playwright.config.ts`. Le test `e2e/mcp-pilot.spec.ts` utilise le véritable client SDK MCP, vérifie la note en lecture et en base, le rejeu, la version périmée et la révocation.

```powershell
$env:E2E_DATABASE_URL = 'postgresql://postgres:e2e@localhost:5433/postgres'
npx playwright test e2e/mcp-pilot.spec.ts
```

Le pilote a réussi sur PostgreSQL de test avant extension. La revue a conduit à plafonner les pages et la taille des requêtes, masquer les erreurs Prisma, rendre la permission d'écriture dépendante de celle de lecture et partager la gestion transactionnelle entre les outils. Les services qui ouvraient leurs propres transactions acceptent désormais un client transactionnel fourni par la passerelle, avec leur comportement historique conservé pour l'interface. Le test du transport avec base simulée est disponible dans `src/server/mcp/gateway.test.ts`.

Points à évaluer avant exposition réseau :

- La base actuelle est mono-propriétaire, avec des entités globales. La passerelle refuse les bases contenant plusieurs propriétaires. Une évolution multi-utilisateur nécessiterait de modifier le modèle d'appartenance.
- Le transport stateless permet une révocation à la requête suivante. Une requête déjà en cours peut terminer en concurrence avec la révocation.
- Les sorties sont paginées quand elles contiennent des listes. Les guides sont lus en entier pour permettre leur remplacement versionné.
- L'UUID d'idempotence doit être conservé par le client pour une même intention. Une nouvelle intention reçoit un nouvel UUID, y compris si elle ressemble à une partie passée réellement jouée.
- Les limites de débit et le TLS du proxy privé devront être validés avant exposition réseau.

Aucune suppression définitive, opération d'administration ou envoi d'invitation n'est exposée. La gestion des sondages de date et des votes invités, la correction des scores d'une partie existante et le rattachement de parties de soirée restent dans l'interface propriétaire.
