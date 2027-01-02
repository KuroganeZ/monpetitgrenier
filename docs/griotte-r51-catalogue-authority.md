# R51 – prototype documentaire multisource

Base : a4abe5d4a0ea3143b62484dce7a7e5621ed5f582 (v0.310). Travail privé, non déployé. Ce socle ne crée pas de nouveaux arbitres déterministes, ne qualifie aucun guide réel et ne remplace aucune autorité historique. Le drapeau serveur `MPG_GRIOTTE_CATALOGUE_AUTHORITY=1` est désactivé par défaut ; `MPG_GRIOTTE_CATALOGUE_DIR` et `MPG_GRIOTTE_CATALOGUE_MANIFEST_SHA` désignent une configuration d'opérateur privée. NE PAS activer sans revue, source et recette sur l'édition réelle.

## Contrat et sécurité

- Manifeste `catalogue.json` à empreinte canonique prédéfinie, propriétaire, entrée jeu exact (id DB, BGG, id guide, édition), pack et documents autorisés. Collision ou correspondance avec registre historique rejetée. Aucun chemin ou digest fourni par le client.
- Chaque document est rattaché au jeu de base ou à une extension directe, avec identité DB, titre, SHA-256, taille, pages physiques/imprimées, offset et module obligatoire si extension. Les documents hors famille, manquants, modifiés, protégés ou non vérifiables bloquent. Les pages doubles doivent être référencées par page PDF et folio dans la section, pas un offset inventé.
- Tous les fragments soumis au contrat `qualification-v1` existant (sha du guide, anchors, contexte, revue/dev/holdout) ; chaque preuve tirée d'un document d'extension exige sa confirmation explicite, même pour une fiche de base. Le serveur lit les fichiers privés bornés avec O_NOFOLLOW et revalide les identités/révisions. Les livres sont relus et hachés sur disque par le vérificateur de livrets existant.
- La recherche ne scanne que les blocs qualifiés compatibles ; le catalogue ne montre pas de titre de fiche hors contexte. Un prompt opérateur explique comment vérifier uniquement un contexte manquant. Les observations sont corrigibles et revenir en arrière efface les réponses suivantes. Le client ne stocke pas de corps/proof, revalide en revenant dans l'onglet. La consultation n'est pas un verdict d'arbitre.
- Aucune migration DB/dépendance de production, aucun PDF/texte d'éditeur public, anciennes routes et politiques Arc/Root/Eclipse/Eternal conservées. Les guides non inscrits continuent le parcours général sans prétendre être arbitrables.

## Recette

Unitaires de contrat, lecture fichiers et HTTP ; fixture synthétique `Verger R51` sur PG16 jetable, deux PDF de test fabriqués, navigateur Chromium PC/mobile (320/390/1440), contrôle origin/401/403, adaptation joueurs/module, retour arrière, recherche dans le corps, source altérée → aucune réponse, restauration → reprise. Le seed/QA local ne concerne que le corpus fictif et ne doit jamais être utilisé sur un DB de production. Prochaine étape : revue indépendante Grimcoven, sources réelles, package de qualification isolé, tests NAS et autorisation avant publication.

## Import documentaire privé, recette uniquement

`scripts/import-catalogue-recipe.ts` vérifie guide V3, pack pédagogique, manifeste, références, taille/hash/dimension de chaque WebP et source PDF, identité BGG et relation extension, révision préalable, empreinte du dry-run. Il refuse toute base qui n'est pas isolée (hôte `mpg-r51-recette-db-*` ou boucle locale de test) et tout guide portant un parcours déjà installé avant décision distincte. L'import utilise `saveRulesGuide`, `importGuideLearning` et l'ajout interne de livrets avec SHA exact. Appel CLI `node --conditions=react-server --import tsx scripts/import-catalogue-recipe.ts /private/pack [--apply --expect=<empreinte>]`. Une erreur ne justifie jamais la suppression des originaux ; restaurer la copie isolée pour rejouer. Un futur opérateur production nécessitera sauvegarde et autorisation distinctes.

Les PDF de ce chantier sont enregistrés avec le préfixe interne existant, exclus des partages invités et de la sélection du bot externe, sans compression. Le plafond de 5 à 12 livrets par jeu permet de conserver règle, tutoriel, FAQ, errata et annexe, toujours avec les limites de poids existantes. Aucun crédit externe.

## R52 — private source integrity

- Exact operator-installed PDFs can be up to 64 MiB (`MAX_PRIVATE_REFERENCE_PDF_BYTES`). Existing ordinary uploads, legacy consultation verification limit and external bot rules stay unchanged. Internal reference filenames retain guest/bot exclusion; no compression of pinned PDFs. Verification streams in 256 KiB chunks and checks exact digest plus file identity.
- Optional `entries[].archives` in the operator-pinned catalogue declares a non-paginated official HTTPS HTML snapshot (`kind: html-snapshot`, unique `id`, owning `gameId`, safe `file`, `title`, canonical HTTPS `url`, `capturedAt`, `section`, exact SHA and bytes ≤ 2 MiB). Files are in the private authority mount, never public assets, never GameRulebook rows, never injected as HTML or forwarded externally. It must match the guide's unpaginated source URL/title/id. Read with no-follow and before/after identity check; missing, changed or symlinked snapshot blocks the scope. Owner UI lists only metadata and a source link, labelled archival/non-qualified. It never supplies synthetic page anchors; qualification still requires independently reviewed paginated PDF proof.
- This is not a permission to attach other owners' data, and not a production installer. The recipe importer remains host/flag restricted.
