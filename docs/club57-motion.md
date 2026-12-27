# Club 57 · R09 — Mouvement et retours d'état

Portage du catalogue Club 57 validé par le propriétaire. Références : #149–154, catalogue interactif J2, audit v0.280.

## Échelle commune (CSS et Motion)

| Intention | Durée | Traitement |
|---|---:|---|
| Pression/toucher | 100 ms | Couleur, tranche, retour visuel ; pas de décalage de disposition. |
| Sélection/menu/onglet | 170 ms | Repère actif et bref fondu. |
| Panneau/sheet/transition explicite | 220 ms | Déplacement borné, sans faire attendre le contenu. |
| Confirmation | 300 ms | Effet ponctuel, jamais en boucle ; texte et données immédiatement disponibles. |

Les variables `--motion-press`, `--motion-menu`, `--motion-panel`, `--motion-confirm` sont déclarées dans `globals.css`, avec équivalents JS dans `components/motion/timing.ts`. Le test de contrat vérifie la synchronisation.

- **Recherche et filtres** : ni animation d'entrée générique du contenu qui revient en streaming ni réorganisation FLIP de la grille pendant la frappe (R05). La recherche conserve son champ et ses dimensions. Les dimensions du skeleton restent alignées sur le résultat ; les requêtes ne sont pas retardées pour animer.
- **Retours** : les totaux de score, résultat du podium, compteur de parties et compteurs de réussite Griotte affichent directement leur valeur correcte. Le succès réutilise les confettis et la mascotte existants, bornés et indépendants du texte. Les états vides n'animent plus en boucle la mascotte ; le message et le CTA restent accessibles. Les toasts Sonner gardent leurs intitulés et remontent avec un mouvement court, pas de rétention supplémentaire des données.
- **Motion React** : transitions d'interface bornées, ressort physique réservé au geste direct (carte qui revient au doigt). Une liste interactive hors résultats de recherche peut encore animer un changement explicite, sans animation initiale ; focus, clés et statut ARIA/inert conservés.
- **Mouvement réduit** : préférence système, même en cours de navigation. CSS : annulation des durées/délais et animations décoratives, mais pas des transformations de position nécessaires au layout. Motion : mode utilisateur, transitions explicites à zéro pour les interactions ciblées. Pictogrammes de chargement statiques, texte et annonces maintenus. Les cartes Griotte restent manipulables avec les boutons et n'attendent pas l'animation de sortie.
- **Exceptions fonctionnelles explicites** : Le temps de lecture de la Rétro (barre temporelle), le tirage de jeu « Au hasard » déclenché volontairement et les animations pendant chargement réel ne sont pas des transitions de navigation. Le tirage garde son raccourci direct en mouvement réduit. Aucune animation automatique longue des écrans ordinaires.

## Recette

Unitaires `src/components/motion/timing.test.ts` (contrat, bornes, SSR). E2E `e2e/club57-motion.spec.ts` (à 390 px, préférence normale/réduite puis changement sans rechargement, panneau filtres/Escape/focus), et `e2e/play-flow.spec.ts` (scores exacts dès que le podium apparaît). R05 couvre latence RSC, recherche/retour et diagnostic CLS / durée des événements dans Chromium. Rejouer la CI sur un build de production et une base jetable, puis vérifier les gestes, focus et animations sous mouvement réduit côté WebKit/iPhone physique ; capturer normal/réduit sur mobile et desktop. Une mesure de laboratoire n'est pas un INP terrain.

Aucune modification de base, de serrure d'accès ou de données. Aucun déploiement sans nouveau feu vert.
