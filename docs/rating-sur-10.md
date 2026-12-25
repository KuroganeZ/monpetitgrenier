# Note personnelle sur 10 (#131)

La colonne `PersonalGameNote.rating` contient **déjà des entiers 1 à 10 ou NULL** (migration `20261103210000_rating_half_stars` : ancienne note sur 5 multipliée par 2, contrainte SQL inchangée depuis lors). Ce changement est une autre présentation de la même valeur. **Ne pas appliquer de migration ou doubler les notes à nouveau.**

| Ancienne présentation | Valeur stockée (inchangée) | Nouvelle présentation |
| --- | ---: | --- |
| 0,5 étoile | 1 | 1/10 |
| 3 étoiles | 6 | 6/10 |
| 4 étoiles | 8 | 8/10 |
| 4,5 étoiles | 9 | 9/10 |
| 5 étoiles | 10 | 10/10 |
| non noté | NULL | non noté |

- MCP `library_get` / `library_set_rating` : mêmes valeurs, mêmes versions, mêmes permissions ; description actualisée.
- JSON : la clé historique `rating` reste sur 5, `ratingOutOf10` est ajoutée (nullable). CSV : nouvelle colonne « Ma note (sur 10) » ajoutée à la fin ; les anciennes colonnes restent inchangées.
- Filtres : nouveaux liens `?minScore=9`. Ancien lien `?minRating=4` garde sa signification de 4 étoiles, donc 8/10.
- Note BGG et note attribuée à une partie (`NightGame.rating` sur 5) inchangées.
- Avant déploiement, vérifier en lecture seule sur la copie de base : `SELECT "rating", COUNT(*) FROM "PersonalGameNote" GROUP BY "rating" ORDER BY "rating";`, vérifier qu'aucune valeur non nulle n'est hors 1..10 et comparer après. Faire une sauvegarde et vérifier la restauration. Aucun script UPDATE nécessaire.
