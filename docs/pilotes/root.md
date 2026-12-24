# Root · Recette du parcours invité

Voir la [deuxième itération de Clairière](root-v2.md) pour le lien direct, la fiche et les mesures Chromium et WebKit.

Chromium, 390 × 844 avec émulation tactile et 1 440 × 960 avec contexte de bureau. Même guide importé, même soirée jetable, mêmes étapes, mouvement réduit. Le témoin de développement Next est masqué sur les captures. Chaque lien ouvre le rendu complet de la fenêtre.

| Écran | Clairière mobile | Index mobile | Clairière bureau | Index bureau |
| --- | --- | --- | --- | --- |
| Entrée | [390 px](root/entree-390.png) | [390 px](root/entree-390-index.png) | [1440 px](root/entree-1440.png) | [1440 px](root/entree-1440-index.png) |
| En partie | [390 px](root/partie-390.png) | [390 px](root/partie-390-index.png) | [1440 px](root/partie-1440.png) | [1440 px](root/partie-1440-index.png) |
| Réponse | [390 px](root/reponse-390.png) | [390 px](root/reponse-390-index.png) | [1440 px](root/reponse-1440.png) | [1440 px](root/reponse-1440-index.png) |
| Fiche | [390 px](root/fiche-390.png) | [390 px](root/fiche-390-index.png) | [1440 px](root/fiche-1440.png) | [1440 px](root/fiche-1440-index.png) |

## Décision de conception

**Clairière** fait commencer par l’objectif et une décision de la Marquise. La séquence bois, bâtiment et points donne le raisonnement. La première passe laissait les choix au bord de l’écran. Le réglage de la partie vient désormais juste après cet exercice sur l’entrée. La recherche, le mode en partie et le retour restent accessibles sans passer par Griotte.

**Index de terrain** sépare les repères numérotés et le corps de lecture sur ordinateur. Ce découpage aide à parcourir une fiche, mais repousse le premier choix sur téléphone. La variante reste dans la feuille de comparaison Playwright, hors du code livré au navigateur en usage normal.

Le [guide Motion sur la réduction des mouvements](https://motion.dev/docs/react-use-reduced-motion) a servi à évaluer la continuité entre écrans. Les étapes restent visibles ensemble pour que le lecteur puisse les comparer à son rythme.

## Rejouer

Sur PostgreSQL **jetable** uniquement, définir E2E_DATABASE_URL, puis ROOT_SHOTS=playwright-report/root. Lancer `npm run test:e2e -- root.spec` depuis la racine. Le setup efface les guides de la base cible. Le test importe le guide Root fourni (74 fiches) via le formulaire propriétaire, ouvre une session invitée et passe par le choix, la recherche, la première référence, la fiche suivante et le retour aux résultats.

La Loi de Root du 3 août 2023 est en brouillon dans MPG. Les articles 6.2.2 et 7.5 doivent être présents ensemble. Le verdict éditorial est limité à ce cas. L’essai automatisé saisit la question instantanément. Une mesure auprès d’un novice et sur iPhone physique reste nécessaire pour conclure sur les dix secondes.
