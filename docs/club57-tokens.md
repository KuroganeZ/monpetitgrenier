# Club 57 — R07 : palette et typographie

Décision produit : le catalogue J2 (v3, 26/12/2026) a été validé le 27 décembre
2026. La source des couleurs d'interface est `src/app/globals.css`.
`--club57-light-*` et `--club57-dark-*` portent les deux palettes sans
dépendre du thème affiché. Les alias sémantiques changent sur `<html>` :
`light`, `dark` et `system` (media query). Le propriétaire et les invités
ne redéfinissent plus chacun leur propre palette.

| Rôle | Jour | Nuit | Utilitaire |
| --- | --- | --- | --- |
| Fond | #F8EDDA | #221B18 | bg-ground / bg-background |
| Surface | #FFF9ED | #30251F | bg-card |
| Texte | #29231E | #FFF3DE | text-foreground |
| Texte secondaire | #625349 | #D8C8B2 | text-muted-foreground |
| Action | #AB382A | #FF9B80 | bg-primary / text-primary-foreground |
| Succès | #215E55 | #B6DCC1 | text-success / bg-success + text-success-foreground |
| Danger | #84213C | #FFA9BB | text-destructive |
| Contour de commande | #8C765F | #A68B71 | border-field |
| Sélection | #F0D8B9 | #50382D | bg-accent / bg-selected |
| Ticket | #EFDFBB | #403127 | bg-secondary / bg-ticket |
| Bordure décorative | #D3BD9E | #77604E | border-border |
| Focus | #245F9A | #A8C7F8 | ring-ring |

Les 56 couples texte/contrôle-surface des deux thèmes sont contrôlés :
texte ≥ 4,5:1 et contour/focus ≥ 3:1. L'assertion couvre aussi le texte
sur action/succès pleins, le papier et la cohérence des valeurs
nécessaires hors CSS (manifeste/PWA/viewport).

## Typographie

Barlow Condensed Bold local (identique au prototype, licence OFL), pour
les grands titres d'affiche. Figtree variable reste la police de lecture,
avec chiffres tabulaires. Archivo variable reste la police compacte des
petits titres et cartes. Les noms longs peuvent se couper et les corps
restent en casse normale. Le carnet Root conserve sa mise en page de
lecture (Georgia), ses illustrations et un accent forêt basé sur la
couleur de succès du thème. Il ne force plus `color-scheme: light`.

Grille 4 px/1 rem : classes Tailwind existantes 1/2/3/4/6/8/12.
Les petits rayons sont 4 px (badge), 6 px (contrôle), 12 px (panneau) ;
les cartes de grand format gardent quelques rayons 16 et 24 px.
`--club57-touch` est le repère 44 px (le contrôle tactile est R04/R08).
La gestion des mouvements ne change pas dans R07 (R09).

## Contrastes et inventaire des exceptions

- Les couleurs d'interface précédemment dupliquées dans `.mpg-owner` et
  dans les miniatures Paramètres sont retirées. La miniature lit les
  jetons indépendants du thème. Notifications : succès/danger/info
  consomment les mêmes couleurs que le reste de l'application.
- `paper` est un support **volontairement clair** en jour et nuit,
  contrairement à `card`. Les couleurs `paper-foreground`,
  `paper-muted`, `paper-accent`, `paper-success` restent contrastées.
  Les cartes Griotte et jetons/jaquettes ne sont pas recolorés. Root fait
  l'exception inverse car c'est un carnet de lecture : ses rôles
  paper suivent la carte courante, et les liens suivent la surface
  effectivement utilisée.
- Les accents faction/thème des guides (`lib/rules-guide/themes.ts`,
  y compris ceux importés du livret), les avatars, les jaquettes, la
  mascotte et les illustrations restent des identités de contenu.
  Une tuile peut volontairement garder une palette distincte avec
  sa propre encre de contraste.
- Les images PWA/OG sont générées avec satori et le favicon SVG ne
  peut lire les variables de la page : `lib/pwa-art.tsx` et `app/icon.svg`
  sont alignés. Leur duplication est vérifiée par les tests.
- Les gammes de badges historiques sapin, moutarde, prune, ardoise,
  vermillon, les décors de Rétro, les formulaires amis/parties et
  les confettis gardent pour l'instant leur couleur métier/décor.
  Ils seront évalués écran par écran lors du portage R10–R21 pour
  éviter de confondre succès, danger, score et couleur de marque.
  Aucun ajout de bibliothèque ; aucun changement de données ou de
  permission.

## Recette

`src/lib/club57-tokens.test.ts` : valeurs et couples de contraste.
`e2e/club57-theme.spec.ts` : miniatures, sélection et persistance,
Auto en clair/nuit. `e2e/root.spec.ts` : passage Auto nuit puis jour
à 390 px, lisibilité et axe, en plus de la recette Root existante.
Les tests de navigateur et l'audit axe complet sont requis sur instance
de recette dédiée : un calcul WCAG sur les jetons ne valide pas tous les
écrans ni toutes les combinaisons de contenu.
