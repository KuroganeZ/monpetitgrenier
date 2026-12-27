# Polices

Chargées par `next/font/local` dans `src/app/layout.tsx`. Elles sont
versionnées ici pour que le build (CI, Docker sur le NAS) n'ait plus
besoin de joindre Google Fonts.

| Fichier | Famille | Usage | Licence |
|---|---|---|---|
| `figtree-latin-wght-normal.woff2` | Figtree, variable (graisse 300 → 900) | interface (`--font-sans`) | `OFL-figtree.txt` |
| `barlow-condensed-latin-700-normal.woff` | Barlow Condensed Bold (700), fixe | titres d’affiche (`--font-display`) | `OFL-barlow.txt` |
| `archivo-latin-wdth-normal.woff2` | Archivo, variable (graisse 100 → 900, largeur 62 → 125 %) | petits titres et cartes (`--font-heading`) | `OFL-archivo.txt` |

Les trois sont sous licence SIL Open Font License 1.1 : on peut les
redistribuer avec l'app, à condition de joindre la licence (fichiers
`OFL-*.txt`) et de ne pas les vendre seules.

## Provenance

Barlow Condensed Bold provient du WOFF latin incorporé au catalogue Club 57
validé en recette (déploiement v3, 26/12/2026). Le bloc a été extrait sans
modification ; ses métadonnées indiquent Copyright 2017 The Barlow Project
Authors (https://github.com/jpt/barlow). Licence officielle de
[Google Fonts](https://github.com/google/fonts/blob/main/ofl/barlowcondensed/OFL.txt).
Le fichier contient bien les caractères français (œ Œ É « » ’ € inclus).
Aucun chargement réseau, aucune nouvelle dépendance.

Paquets npm Fontsource `@fontsource-variable/figtree` 5.3.0 (Figtree v9), récupéré avec
`@fontsource-variable/fraunces` 5.3.0 (Fraunces v38), récupérés avec
`npm pack` (ils ne sont pas dans `package.json`). Ce sont les fichiers
servis par Google Fonts : mêmes glyphes et mêmes chasses que ceux que
`next/font/google` téléchargeait avant.

Archivo vient du paquet `@fontsource-variable/archivo` 5.3.0 (Archivo v25),
récupéré de la même façon. On prend le fichier `wdth` (deux axes, graisse
et largeur) et non `wght` : c'est l'axe de largeur qui donne le condensé
des titres (`font-stretch`, déclaré dans `layout.tsx`).

- **Sous-ensemble latin seul** : il couvre le français (é è à ç œ Œ « » ’ € …).
- **Axe de graisse seul** : Fraunces a aussi `opsz`, `SOFT` et `WONK`, laissés
  à leur valeur par défaut, comme avant.
- **Pas d'italique** : les rares `italic` de l'interface sont penchés par le
  navigateur, comme avant.

Pour mettre à jour : `npm pack @fontsource-variable/<famille>` dans un dossier
temporaire, puis copier `files/<famille>-latin-wght-normal.woff2` et `LICENSE`.

## Archivo en instances fixes (images next/og)

`archivo-souvenir-titre.ttf` (graisse 900, largeur 62,5 %), `-gras.ttf`
(700, 100 %) et `-normal.ttf` (500, 100 %) sont tirés du fichier variable
ci-dessus avec fontTools (`varLib.instancer`, sortie en TTF). Ils ne servent
qu'aux images next/og, chargés par `src/server/og-assets.ts` (carte souvenir
`app/n/[shareCode]/souvenir`, cartes de la rétrospective) : next/og (satori) ne
lit ni le WOFF2 ni les polices variables. Même licence OFL (`OFL-archivo.txt`).
