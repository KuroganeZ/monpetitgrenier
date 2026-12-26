# Note personnelle sur 10 (#131)

En v0.278 la colonne `PersonalGameNote.rating` contenait **déjà des entiers 1 à 10 ou NULL** (migration `20261103210000_rating_half_stars` : ancienne note sur 5 multipliée par 2, contrainte SQL inchangée depuis lors). Le passage d'affichage à /10 conservait la même valeur. **Ne jamais multiplier les notes à nouveau.**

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


## Demi-points (#141)

À partir de la migration `20261226091000_personal_rating_half_points`, la colonne personnelle est de type PostgreSQL `DOUBLE PRECISION` (`Float?` Prisma). Les entiers et demi-entiers sont exactement représentables : **la conversion conserve chaque valeur, y compris NULL, sans multiplication, arrondi ni changement des dates**. Le minimum reste 1, le maximum 10 et le CHECK vérifié exige un pas de 0,5. Si un historique non conforme existe, la transaction échoue sans modification ; ne pas corriger les notes silencieusement.

- Interface : les dix boutons entiers sont conservés ; la saisie précise accepte `8,5` ou `8.5`, refuse les valeurs hors bornes/pas, validation explicite par Valider ou Entrée. Effacer est distinct de 0.
- MCP : `rating` reste un nombre JSON nullable, désormais avec pas de 0,5 ; envoyer `8.5`, non une chaîne. Les versions, scopes et UUID/idempotence ne changent pas.
- Export : la colonne `Ma note (sur 10)` de CSV donne `8,5`, l'ancienne colonne /5 donne exactement `4,25` (sans arrondir). JSON `ratingOutOf10: 8.5`, `rating: 4.25`. Les notes entières gardent le même export, BGG et parties sont inchangés. Il n'existe pas d'import CSV de collection dans MPG ; l'import BGG ne modifie pas une note personnelle existante.
- Filtre : `minScore=8.5` (ou `8,5` en entrée), seuil exact ; ancien `minRating=4` garde 8/10.
- Avant déploiement, vérifier distribution des valeurs sur une copie et constater la sauvegarde restaurée ; après, comparer les distributions. Le SQL est transactionnel, le test E2E rejoue le fichier de migration sur une table historique isolée et teste les valeurs invalides ainsi que BGG/soirée inchangées.
