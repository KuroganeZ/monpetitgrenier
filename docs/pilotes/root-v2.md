# Clairière · Du lien invité à la règle

Le lien /g/[code] présente le but du jeu, propose d’apprendre avec Griotte ou de chercher une règle, puis donne les principes et les chapitres de l’hôte. L’essai utilise les 74 fiches du guide Root et trois chapitres sélectionnés. Aucune connexion requise.

## Deux compositions à 390 px

| Page de lecture | Carte de référence |
| --- | --- |
| ![Page](root-v2/avant/page.png) | ![Carte](root-v2/avant/carte.png) |

Ces essais Chromium appliquent deux compositions au même contenu de départ. Le cartouche sombre isole bien le nom de la faction mais réduit la largeur du texte et repousse les règles. On retient la page continue, avec une modification après comparaison. À la place des deux onglets, la fiche ouverte depuis les résultats présente directement le passage recherché. Les principes et les exceptions se déplient sur demande. Le titre commence à 101 px du haut contre 314 sur mobile et 344 sur bureau. La navigation suit le texte dans le flux. Le thème est limité aux guides concernés.

## Captures comparables

Avant sur b4cc782 et après sur le serveur autonome local. Même guide et même question sur le Donjon. Émulation tactile 390 × 844 et bureau 1440 × 960, mouvement réduit.

| Écran | Chromium 390 | WebKit 390 | Chromium 1440 | WebKit 1440 |
| --- | --- | --- | --- | --- |
| Entrée invitée | [Avant](root-v2/avant/chromium-390-entree.png) · [Après](root-v2/apres/chromium-390-entree.png) | [Avant](root-v2/avant/webkit-390-entree.png) · [Après](root-v2/apres/webkit-390-entree.png) | [Avant](root-v2/avant/chromium-1440-entree.png) · [Après](root-v2/apres/chromium-1440-entree.png) | [Avant](root-v2/avant/webkit-1440-entree.png) · [Après](root-v2/apres/webkit-1440-entree.png) |
| Griotte | [Avant](root-v2/avant/chromium-390-griotte.png) · [Après](root-v2/apres/chromium-390-griotte.png) | [Avant](root-v2/avant/webkit-390-griotte.png) · [Après](root-v2/apres/webkit-390-griotte.png) | [Avant](root-v2/avant/chromium-1440-griotte.png) · [Après](root-v2/apres/chromium-1440-griotte.png) | [Avant](root-v2/avant/webkit-1440-griotte.png) · [Après](root-v2/apres/webkit-1440-griotte.png) |
| En partie | [Avant](root-v2/avant/chromium-390-table.png) · [Après](root-v2/apres/chromium-390-table.png) | [Avant](root-v2/avant/webkit-390-table.png) · [Après](root-v2/apres/webkit-390-table.png) | [Avant](root-v2/avant/chromium-1440-table.png) · [Après](root-v2/apres/chromium-1440-table.png) | [Avant](root-v2/avant/webkit-1440-table.png) · [Après](root-v2/apres/webkit-1440-table.png) |
| Réponse | [Avant](root-v2/avant/chromium-390-reponse.png) · [Après](root-v2/apres/chromium-390-reponse.png) | [Avant](root-v2/avant/webkit-390-reponse.png) · [Après](root-v2/apres/webkit-390-reponse.png) | [Avant](root-v2/avant/chromium-1440-reponse.png) · [Après](root-v2/apres/chromium-1440-reponse.png) | [Avant](root-v2/avant/webkit-1440-reponse.png) · [Après](root-v2/apres/webkit-1440-reponse.png) |
| Fiche | [Avant](root-v2/avant/chromium-390-fiche.png) · [Après](root-v2/apres/chromium-390-fiche.png) | [Avant](root-v2/avant/webkit-390-fiche.png) · [Après](root-v2/apres/webkit-390-fiche.png) | [Avant](root-v2/avant/chromium-1440-fiche.png) · [Après](root-v2/apres/chromium-1440-fiche.png) | [Avant](root-v2/avant/webkit-1440-fiche.png) · [Après](root-v2/apres/webkit-1440-fiche.png) |
| Ma partie | [Avant](root-v2/avant/chromium-390-filtre.png) · [Après](root-v2/apres/chromium-390-filtre.png) | [Avant](root-v2/avant/webkit-390-filtre.png) · [Après](root-v2/apres/webkit-390-filtre.png) | [Avant](root-v2/avant/chromium-1440-filtre.png) · [Après](root-v2/apres/chromium-1440-filtre.png) | [Avant](root-v2/avant/webkit-1440-filtre.png) · [Après](root-v2/apres/webkit-1440-filtre.png) |

## Cinq décisions à table

Lecture vérifiée dans la [Loi de Root française du 3 août 2023](https://lodysseedescoccinelles.com/wp-content/uploads/2024/04/Root-Ext-Maraude.pdf#page=21). Les conclusions ci-dessous expliquent les extraits affichés. Les deux dernières nécessitent un rapprochement entre articles. La numérotation est réservée à cette édition.

Mesures en millisecondes sur la machine hôte via son adresse LAN, un passage par question et moteur. Chaque cellule donne le délai du toucher sur « Trouver une règle » à la référence visible, puis celui depuis « Chercher ». L’entrée est déjà chargée et Playwright remplit le champ instantanément. Cliquer sur les temps pour voir l’écran obtenu.

| Doute | Décision et fondement | Chromium | WebKit |
| --- | --- | --- | --- |
| Perchoir au Donjon | Non tant que le jeton est présent. La construction est un placement réservé ici à la Marquise. Le déplacement reste possible (§ 6.2.2 et 7.5.2 IV). | [513 / 304](root-v2/apres/chromium-390-q1.png) | [819 / 308](root-v2/apres/webkit-390-q1.png) |
| 30 points simultanés | Le joueur dont c’est le tour gagne (§ 3.1). | [312 / 159](root-v2/apres/chromium-390-q2.png) | [759 / 249](root-v2/apres/webkit-390-q2.png) |
| Embuscade lapin | Oui en défense dans une clairière lapin. L’attaquant peut contrer (§ 4.3.1). | [308 / 153](root-v2/apres/chromium-390-q3.png) | [720 / 226](root-v2/apres/webkit-390-q3.png) |
| Oiseau du sacrifice | Le Culte révèle la carte et la reprend au Crépuscule (§ 10.5.4 et 10.6.1). | [289 / 134](root-v2/apres/chromium-390-q4.png) | [754 / 290](root-v2/apres/webkit-390-q4.png) |
| Base et sympathie | Oui. La révolte a lieu sur une clairière sympathisante et écarte les pièces adverses. Le jeton allié reste en place avec la base (§ 8.2.5 et 8.4.1). | [357 / 148](root-v2/apres/chromium-390-q5.png) | [823 / 295](root-v2/apres/webkit-390-q5.png) |

La recherche classe les passages par correspondance, rareté des mots, faction et contexte. Les références précises dépendent des sources du guide. Le verdict éditorial du Donjon exige toujours les deux preuves. Les autres questions utilisent des extraits. Les tests incluent « Qui l’emporte si on arrive ensemble à 30 PV ? », « embuscdae », « sacrifce », « sympatihie », « donjnon », une réédition et une source absente. « embuscade » seul conserve cinq résultats.

## Contrôles et limites

- Build standalone, lint des fichiers du projet, TypeScript et 865 tests Vitest réussis sur une copie isolée sans les travaux MCP. Seuls trois scripts de mesure et de préparation hors dépôt ont été exclus du lint.
- PostgreSQL jetable, bases distinctes pour la preview et Playwright. 10 scénarios ciblés réussis (Root, liens invités, guide classique et v2, accessibilité). Le serveur de test a signalé des flux interrompus (« The destination stream closed early ») pendant le parcours v2, sans échec des assertions. Le journal d’erreurs de la preview LAN est vide.
- Axe WCAG 2.0 et 2.1 A/AA sur les 24 états après modification, aucune violation remontée, y compris le contraste testé automatiquement. Avant, WebKit signalait deux contrôles sans nom dans le filtre. Le dialogue natif supprime ces deux éléments. Aucun débordement horizontal mesuré. Les contrôles visibles mesurés sur l’entrée et la fiche font au moins 44 px de haut, les deux actions d’entrée 52 px.
- Sur les deux moteurs, reprise de Griotte après navigation, filtre conservé après rechargement, recherche ouverte au clavier, fiche suivante, retour navigateur puis retour direct aux résultats avec la question intacte. Aucune erreur JavaScript ni connexion HMR observée lors du dernier essai des cinq questions. Sur l’ancienne version, l’attente d’inactivité réseau après rechargement dans Chromium a expiré après les captures.
- Le bas des réponses mesurées se situe entre 402 et 674 px sur 844, clavier virtuel absent. Restent à mesurer sur iPhone physique la frappe, le réseau Wi-Fi, la zone sûre, VoiceOver et le temps de compréhension par une personne novice. Pour tester les dix secondes, partir du doute exprimé et arrêter le chrono quand la personne peut donner la décision et montrer la source.
