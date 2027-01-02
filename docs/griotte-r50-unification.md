# R50 · Griotte unifiée
Prototype V4 validé par le propriétaire le 2 janvier 2027, base d'intégration d65dbec (v0.309).

## Portage
- Feature flag serveur `MPG_GRIOTTE_UNIFIED=1`, désactivée par défaut.
- Accueil orienté usages, raccourcis But du jeu et Mise en place, catalogue réel et repères textuels issus des guides non mis en quarantaine.
- Une partie inscrite n'est jamais simulée : résolution propriétaire et correspondance jeu/partie obligatoires ; vérification indépendante explicitement distincte.
- Apprentissage et matériel : réemploi du pack illustré, progression et quantités existantes. L'accès rapide ne valide pas de chapitre.
- Consultation : aucune nouvelle source ni verdict. Les pages existantes gardent leurs contrôles de révision, de périmètre et de contexte. Les résultats d'index sont des repères, pas des preuves.
- Arbitrage : serveur v0.309 inchangé dans son fonctionnement, sélection de jeu explicite, observations corrigeables, aide et confirmation. Pas d'événement physique créé pour une vérification indépendante. Arbitres atomiques Éclipse non liés.
- Arcs : parcours protégé et learning API préservés ; pas d'index des contenus mis en quarantaine ni de dévoilement de campagne.
- Les routes historiques restent disponibles, les anciennes surfaces ne sont pas supprimées avant la recette cumulative.
- Aucune migration DB ni nouvelle dépendance.

## Critères de recette
Application réelle sur DB PostgreSQL jetable, corpus synthétique hors production ; PC/mobile 320, 390, 1440 ; vérifier navigation, accès au matériel sans perte de progression, sélection du nombre de joueurs, absence de verdict sans observations, reprise, refus de partie inconnue, cohérence du journal. Les sources et les moteurs qualifiés de production doivent également être recettés sur une copie NAS isolée avant activation de la flag. Le moteur ne doit pas être extrapolé au-delà de ses versions autorisées.
