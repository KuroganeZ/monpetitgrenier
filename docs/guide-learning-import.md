# Parcours illustré : import privé
Le guide existant reste la source des fiches, du moteur Griotte, du lexique et du parcours canonique. Le champ facultatif `apprentissageV1` est une couche indépendante, versionnée, validée par `src/lib/validation/guide-learning.ts`. Un guide sans ce champ conserve son comportement. Un parcours contient des configurations explicites (nombre de joueurs, factions, mode, modules et périmètre), des groupes de matériel avec quantités exactes, des étapes sourcées et des exercices à choix avec exactement une réponse correcte. Une étape ne devient terminée qu'après validation; le simple changement d'étape ne la termine pas. Les choix erronés restent sans effet sur la progression. La configuration pédagogique et les filtres à table « Ma partie » sont distincts et ne s'écrasent pas.

## Préparer puis appliquer
Exécuter depuis le dépôt dans un environnement autorisé, avec DATABASE_URL et RULEBOOKS_DIR explicitement configurés (recette isolée avant éventuelle production). Le dossier privé doit contenir `apprentissage.json`, `manifest.json` et les WebP référencés; jamais déposer les vraies images, PDF ou packs privés dans Git/public. Le schéma du manifeste vérifie identité, version, SHA256 et dimensions natives de chaque image; le CLI compare toutes les références et refuse les données non conformes.

```bash
node --conditions=react-server --import tsx scripts/import-guide-learning.ts GAME_ID /private/pack
# Lire et contrôler jeu/édition, version, nombre de configurations, assets,
# revision, guideSha256, packSha256, manifestSha256 renvoyés par le dry-run.
node --conditions=react-server --import tsx scripts/import-guide-learning.ts GAME_ID /private/pack \
 --apply --expect-guide=GUIDE_SHA --expect-pack=PACK_SHA \
 --expect-manifest=MANIFEST_SHA --expect-revision=ISO_REVISION
```

Si le titre ou l'édition ne correspond pas exactement à l'identité normalisée du guide cible, vérifier manuellement l'identité du jeu, puis ajouter `--confirm-target='IDENTITÉ EXACTE AFFICHÉE PAR LE DRY-RUN'`. Toute divergence de révision, empreinte ou fichier entraîne un refus. Le CLI ne crée pas de guide et ne remplace ni fiches, ni sources, ni partage existants; seul `apprentissageV1` est ajouté au JSON canonique. Une réimportation ordinaire (UI ou MCP) conserve le pack si jeu/édition sont compatibles (normalisation accents, casse, espaces et ponctuation). Un pack identique transmis dans le JSON est accepté sans modification du pack installé ; un pack injecté/différent ou un changement d'identité/édition est refusé. Pour un changement d'édition, détacher d'abord explicitement le supplément, après sauvegarde et vérification de la cible :

```bash
node --conditions=react-server --import tsx scripts/import-guide-learning.ts GAME_ID --detach
node --conditions=react-server --import tsx scripts/import-guide-learning.ts GAME_ID --detach \
 --apply --expect-guide=GUIDE_SHA --expect-revision=ISO_REVISION --confirm-target='IDENTITÉ EXACTE'
```

Ce détachement ne retire que le champ pédagogique, jamais les fichiers. Puis réimporter le guide de la nouvelle édition normalement et attacher un pack compatible via le CLI.

Stockage privé dans RULEBOOKS_DIR : `guide-<sha256(gameId,version,assetId)>.webp`. Les scripts de sauvegarde existants incluent ces images; aucune URL publique statique. Le serveur applique les droits du guide owner, invité soirée/ludothèque ou partage dédié et contrôle la version et la référence. Les réponses privées ne sont pas stockées dans le cache réseau; hors ligne, le texte et les progrès locaux restent exploitables si le guide est déjà disponible, et les images indisponibles ont un libellé de repli.

Les tests versionnés n'utilisent que les données et illustrations synthétiques de `e2e/fixtures/learning-pack`.


En cas d'arrêt brutal pendant l'import, le verrou `.guide-import-<sha256(gameId)>.lock` peut subsister et les fichiers temporaires `guide-*.webp.<UUID>.tmp` ne sont pas référencés. Ne jamais retirer un verrou actif. Après avoir établi que le processus d'import a cessé et qu'aucun autre import n'est lancé, sauvegarder puis retirer uniquement le verrou et ses temporaires résiduels, et reprendre par un nouveau dry-run. Les WebP finaux sont publiés par lien atomique sans écrasement (RULEBOOKS_DIR doit accepter les liens physiques ; l'import échoue sans publication sinon). Ne supprimer aucun WebP final pour résoudre un conflit.
