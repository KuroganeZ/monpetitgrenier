# Polices

Chargées par `next/font/local` dans `src/app/layout.tsx`. Elles sont
versionnées ici pour que le build (CI, Docker sur le NAS) n'ait plus
besoin de joindre Google Fonts.

| Fichier | Famille | Usage | Licence |
|---|---|---|---|
| `figtree-latin-wght-normal.woff2` | Figtree, variable (graisse 300 → 900) | interface (`--font-sans`) | `OFL-figtree.txt` |
| `fraunces-latin-wght-normal.woff2` | Fraunces, variable (graisse 100 → 900) | titres (`--font-heading`) | `OFL-fraunces.txt` |

Les deux sont sous licence SIL Open Font License 1.1 : on peut les
redistribuer avec l'app, à condition de joindre la licence (fichiers
`OFL-*.txt`) et de ne pas les vendre seules.

## Provenance

Paquets npm Fontsource `@fontsource-variable/figtree` 5.3.0 (Figtree v9) et
`@fontsource-variable/fraunces` 5.3.0 (Fraunces v38), récupérés avec
`npm pack` (ils ne sont pas dans `package.json`). Ce sont les fichiers
servis par Google Fonts : mêmes glyphes et mêmes chasses que ceux que
`next/font/google` téléchargeait avant.

- **Sous-ensemble latin seul** : il couvre le français (é è à ç œ Œ « » ’ € …).
- **Axe de graisse seul** : Fraunces a aussi `opsz`, `SOFT` et `WONK`, laissés
  à leur valeur par défaut, comme avant.
- **Pas d'italique** : les rares `italic` de l'interface sont penchés par le
  navigateur, comme avant.

Pour mettre à jour : `npm pack @fontsource-variable/<famille>` dans un dossier
temporaire, puis copier `files/<famille>-latin-wght-normal.woff2` et `LICENSE`.
