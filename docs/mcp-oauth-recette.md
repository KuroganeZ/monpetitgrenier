# Préproduction OAuth – Mon Petit Grenier

Instance de recette du 24 décembre 2026, distincte du site de production. Elle contient uniquement deux jeux fictifs, un compte fictif et une autorisation métier library.read expirant au bout de 48 heures. Aucune sauvegarde de la base réelle n'est importée.

## Points d'entrée

- MCP : https://recette.monpetitgrenier.duckdns.org/api/mcp
- Métadonnées de ressource : https://recette.monpetitgrenier.duckdns.org/.well-known/oauth-protected-resource/api/mcp
- Issuer : https://auth-recette.monpetitgrenier.duckdns.org/realms/mpg-recette
- Discovery : https://auth-recette.monpetitgrenier.duckdns.org/.well-known/oauth-authorization-server/realms/mpg-recette
- Client préenregistré mpg-chatgpt-recette, client_secret_basic, scope library.read ; seul callback ChatGPT stable exact est autorisé (issuer response support vérifié).
- Le fichier local .env.oauth-recette-connection, ignoré par git et restreint au propriétaire Windows, contient les informations de connexion fictives. Ne jamais le joindre au chat ou au plugin.

## Déploiement distinct

Sur le NAS, dossier /volume1/docker/monpetitgrenier-oauth-recette et projet Docker mpg-oauth-recette. Quatre conteneurs distincts : préprod-app, préprod-db, oauth-idp et oauth-db. Keycloak 26.8.4 démarre en mode production avec Resource Indicators (fonctionnalité encore expérimentale, réservée ici à la recette). L'administration et les bases ne sont pas publiées, seuls les endpoints OAuth nécessaires et le MCP/metadata/health passent dans Caddy. Les secrets d'environnement et du realm, le fichier de connexion et les sauvegardes Caddy sont exclus du contexte de build.

Commande de statut, depuis le dossier de recette uniquement :

    docker compose --env-file .env.preprod -p mpg-oauth-recette -f compose.preprod.yml -f compose.oauth-recette.yml ps

Commande d'arrêt de la seule recette (conserve les bases) :

    docker compose --env-file .env.preprod -p mpg-oauth-recette -f compose.preprod.yml -f compose.oauth-recette.yml stop

Pour retirer les deux routes Caddy de recette, retirer uniquement le bloc délimité BEGIN/END MPG OAUTH RECETTE après avoir sauvegardé le Caddyfile courant et validé le fichier candidat ; ne jamais restaurer une sauvegarde antérieure à d'autres changements. Ne pas supprimer le projet ni les volumes sans décision explicite.

## Dépendances

La copie de préproduction est corrigée indépendamment du checkout local : Next.js 16.5.3, SDK MCP 1.32.3, Auth.js 5.0.0-beta.32, Zod 4.6.7 et correctifs transitifs obtenus via npm audit fix --package-lock-only --ignore-scripts sans --force. L'audit npm des dépendances de production de la copie passe de 31 alertes (5 critiques) à 4 hautes, liées à Prisma/configuration. Ne pas forcer une mise à niveau Prisma majeure. Les fichiers package.json et package-lock.json de la production et du checkout local n'ont pas été modifiés dans ce chantier ; préparer une PR de sécurité distincte avant ouverture du MCP réel.

## Test de ChatGPT

Créer un plugin privé, configurer le secret client depuis le fichier local, puis se connecter au compte fictif et consentir à library.read. Vérifier la liste de deux jeux et la fiche d'un jeu, et l'absence de tout outil d'écriture. La connexion et le consentement dans ChatGPT doivent être faits par l'utilisateur. Ne pas utiliser les URLs ou les identifiants de cette recette pour les données réelles.
