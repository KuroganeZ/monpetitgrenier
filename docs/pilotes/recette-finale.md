# Carnet des Sous-Bois · recette de la recherche

Le [corpus versionné](../../src/lib/rules-guide/corpus.test.ts) fixe les questions, la fiche, les fragments de réponse, le document, la page et le contexte attendus. Les trois questions de Michel sont reprises avec 21 autres formulations. Les attentes précèdent le premier essai. Les corrections ayant ensuite utilisé ce même corpus, ces résultats mesurent la non-régression sur ces exemples, sans estimer la fiabilité sur des questions inédites.

## Rejouer

Fournir dans un dossier hors dépôt les exports inchangés Root.json (Loi FR du 3 août 2023), Arcs.json (base août 2024, campagne et LARS) et Wyrmspan.json (VF Matagot avec Automa). La copie Root provient de la fixture du dépôt. Les deux autres exports ne sont pas publiés. Définir MPG_CORPUS sur ce dossier et éventuellement MPG_REPORT sur un fichier JSON de sortie, puis lancer `npm run test:run -- src/lib/rules-guide/corpus.test.ts`. Sans ces exports, ce test est ignoré. Les régressions Root de Michel restent dans la suite courante.

## Résultats

Un succès exige la bonne fiche en premier et les fragments attendus dans les passages proposés. Le contrôle de source exige un libellé et le document associé à la page attendue. La version initiale ne montrait pas systématiquement les pages. Une fausse certitude est une réponse assurée sans les preuves attendues.

| Guide | Questions documentées | Premier résultat complet avant → après | Avec source avant → après | Fausses certitudes avant → après | Réserves attendues obtenues après |
| --- | ---: | ---: | ---: | ---: | ---: |
| Root | 5 | 5 → 5 | 5 → 5 | 0 → 0 | 3/3 |
| Arcs | 6 | 4 → 6 | 4 → 6 | 2 → 0 | 2/2 |
| Wyrmspan | 6 | 4 → 6 | 0 → 6 | 1 → 0 | 2/2 |

Sur une exécution locale ciblée, les 24 appels à searchGuide prennent environ 4 à 31 ms chacun, médiane 14 ms, hors réseau et rendu. Les 17 réponses documentées sont affirmées. Pour les fiches à plusieurs renvois, les références restent groupées au niveau de la fiche. Leur présence ne prouve pas une attribution paragraphe par paragraphe. Le moteur cite les guides importés, sans relecture automatique des livrets originaux.

- Root, § 4.2 p. 4. Si l’arrivée n’est pas contrôlée, il faut contrôler le départ et rejoindre une clairière adjacente. Le Vagabond dispose d’une exception propre.
- Root, § 11.4 à 11.6 p. 12. Le passage sur la défausse à cinq concerne la Compagnie. Le guide ne permet pas de présenter cette limite comme universelle. Pour la Canopée, son propre Crépuscule est documenté p. 6.
- Arcs. La trêve impériale relève des Confins Dévastés p. 11. En base, ce passage ne peut pas fonder une réponse.
- Wyrmspan. La limite de neuf cartes réunit Dragons et Cavernes, livret VF p. 11. Le report de deux pièces en mode Ravel relève de l’Automa p. 6.

## Cinq minutes sur iPhone

1. Ouvrir le lien invité sur le Wi-Fi local. Commencer Griotte, avancer, revenir à l’accueil puis reprendre.
2. Ouvrir En partie, saisir la question de déplacement de Michel et valider au clavier. Vérifier la lisibilité de la condition et du lien p. 4 après fermeture du clavier.
3. Ouvrir la source, épingler, passer à la fiche suivante et revenir aux résultats. Vérifier le texte saisi et l’épingle après rechargement.
4. Essayer la limite de cartes sans faction puis avec la Canopée. Vérifier la réserve puis la référence p. 6. Modifier Ma partie et recharger.
5. Essayer « gagnier partie » puis une question sans source, par exemple un déplacement en montgolfière. Vérifier la victoire immédiate à 30 points puis l’absence de verdict.
