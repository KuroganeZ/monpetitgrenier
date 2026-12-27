# Mon Petit Grenier · Décisions produit v1
23 décembre 2026 · Pilote Root · Navigation B validée le 26 décembre 2026 (portage J2 autorisé le 27 décembre)

## À qui sert le produit ?
Le propriétaire retrouve et gère ses boîtes, prépare une soirée et consigne une partie. Les invités choisissent un jeu et apprennent assez pour agir sans attendre l’explication de l’hôte.

## Parcours cible
- **Navigation B par usages (Club 57)** : quatre destinations fixes sur mobile et desktop : Ludothèque, Jouer, Griotte, Journal. Menu séparé pour entourage, partage, paramètres et compte. Le rail sur grand écran est une hypothèse (variante barre haute à recetter avant choix final), pas une décision de mise en production.
- Ludothèque : collection, listes, acquisitions, note, rangement, Jeux oubliés ; Jouer : Ce soir (choisir un jeu selon le nombre de joueurs, le temps et l’envie), lancer, reprendre sur cet appareil, saisir un résultat, jeu hors collection, organiser et consulter les soirées ; Griotte : catalogue réel des guides, recherche par jeu, dernières consultations locales ; Journal : parties, bilan, classements, défis, rétrospective. La prochaine soirée reste un raccourci daté lorsqu'elle existe (ou date à choisir si sondage). Conserver les liens historiques et les accès invités, y compris les liens directs aux fiches de guide ; aucune migration de données/permissions pour ce regroupement.
- Fiche jeu dans cet ordre : couverture, pitch, joueurs, durée, difficulté, extensions possédées, Apprendre et Trouver une règle, puis détails. Une extension possédée peut rester dans la boîte.
- L’hôte choisit édition, mode et modules joués. Distinguer tous les modules, base seule et sélection explicite. Pour Arcs, isoler la campagne Les Confins dévastés du jeu de base. Pour Voidfall, conserver les étapes tutoriel choisies par l’hôte. Ne jamais élargir les droits d’un lien pour faciliter une recherche.
- Guide commun, couleurs propres au jeu. Objectif et principes, exemple jouable, décision avec retour, thèmes. Griotte reste facultative. Une animation doit expliquer une transformation et fournir une lecture immobile.
- À table, accepter question, synonymes et mots-clés. Une réponse exige des preuves dans cette édition et cette configuration. Sinon montrer les extraits correspondants ou signaler l’absence de résultat. Préserver la requête et le contexte entre fiches, afficher le prochain titre.

## Retrait des envies
Notion reçoit les nouveaux souhaits. Les filtres de disponibilité et de durée restent dans la ludothèque. Conserver les anciennes lignes Wish en lecture seule. Avant toute suppression, geler aussi les écritures des intégrations, sauvegarder PostgreSQL et tester la restauration en base isolée. Exporter Wish par propriétaire (id, clé, titre, date), rapprocher avec l’export Notion, examiner doublons, homonymes, éditions et extensions. Exiger zéro ligne inexpliquée, comparer les identifiants Game, extensions, prêts et parties avant/après, conserver le rapport privé et obtenir validation. Retour arrière par restauration vérifiée.

## Critères d’élargissement
Tester d’abord les trois écrans Root. Un novice doit expliquer la victoire et prendre une décision. Chronométrer sur téléphone du doute à la lecture de la réponse Canopée/Donjon en moins de dix secondes. Vérifier déplacement, autre édition, absence de preuve, retour en un geste, clavier, lecteur d’écran, liens révoqués et isolation des soirées. Séparer temps automatisé, essai humain, émulation et matériel réel. Comparer les rendus puis étendre après recette. Aucun changement de production sans accord.
