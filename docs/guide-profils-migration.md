# Guides des règles : profils, origine et gros guides — note de migration

## Ce qui change

Trois champs **facultatifs** s'ajoutent au format d'import du guide
(`src/lib/validation/rules-guide.ts`) :

| Champ | Où | Valeur | Effet |
| --- | --- | --- | --- |
| `"profils": true` | catégorie | booléen | Les fiches s'affichent en grille de cartes (titre, accroche, origine) avec un filtre local ; la première fiche (la synthèse) reste épinglée en tête. |
| `"origine"` | fiche | texte, 40 caractères au plus | Pastille discrète à côté du titre (listes, cartes, fiche, résultats de recherche) ; indexée par la recherche. |

Refusé à l'import, avec un message précis :

- `"profils": true` avec `"faction": true` sur la même catégorie ;
- `"profils"` qui n'est pas un booléen ;
- `"origine"` qui n'est pas du texte, ou de plus de 40 caractères.

Gros guides : aucun plafond de nombre de fiches par catégorie ni de
catégories `faction`. Au téléphone, au-delà de six factions, les cartes
défilent de côté sur deux rangées ; à partir de la tablette, la grille
entière. Les catégories ordinaires ont le même filtre local à partir de
six fiches.

## Base de données

Aucune migration. Le guide est stocké tel quel dans la colonne JSON
`RulesGuide.content` et relu par le schéma à chaque affichage.

## Guides déjà importés

Rien à faire : ils s'affichent à l'identique, sans avertissement. Pour
profiter des nouveautés, régénérer le JSON avec le skill
`guide-regles-mpg` à jour (ou ajouter les champs à la main), puis le
réimporter (« Remplacer le guide »).

## Pour plus tard

`origine` est gardée telle que dans le JSON. `ficheOrigins(guide)`
(`src/lib/rules-guide/navigation.ts`) en donne la liste sans doublon :
c'est la base du futur filtre « mes extensions », hors périmètre ici.

## Tests

- `src/lib/rules-guide/profils.test.ts` : régression (le guide d'exemple
  s'importe à l'identique), gros guide (12 thèmes, 12 camps, 3 modules,
  25 profils + synthèse), recherche par origine, cas d'erreur.
- `e2e/guide-profils.spec.ts` : sommaire, grille des profils, filtre,
  pastille, recherche, une colonne au téléphone et trois sur ordinateur.
- Jeu de test : `e2e/fixtures/guide-profils.json`.
