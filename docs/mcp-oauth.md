# OAuth 2.1 – connexion privée ChatGPT

MPG est un serveur de ressources OAuth. Le serveur d'autorisation (connexion, consentement, PKCE S256, délivrance et révocation des jetons) reste un fournisseur éprouvé distinct. L'activation est facultative. Le mode historique par jeton opérateur est désactivé par défaut lorsque OAuth est activé.

Le serveur publie les métadonnées RFC 9728 à /.well-known/oauth-protected-resource/api/mcp et à /.well-known/oauth-protected-resource. Le 401 pointe vers ces métadonnées ; les outils annoncent leurs scopes. Chaque appel fait une introspection authentifiée RFC 7662 sans cache : le fournisseur contrôle la signature et l'état du jeton, MPG vérifie issuer, audience exacte, expiration, type access token, client et sujet, et intersecte les scopes avec une autorisation métier en base. Pas d'accès implicite par email, cookie ou seule présence d'un JWT.

## Fournisseur de test proposé : Keycloak auto-hébergé

Suivre la [documentation Keycloak MCP](https://www.keycloak.org/securing-apps/mcp-authz-server) (les Resource Indicators y sont encore indiqués expérimentaux ; valider en recette avant de retenir ce fournisseur en production). Tout autre fournisseur respectant RFC 8707, RFC 7662 avec authentification Basic et les claims décrits ci-dessous conviendra. Ne pas exposer l'administration Keycloak ni PostgreSQL sur Internet ; utiliser HTTPS pour les endpoints OAuth et MCP. Ne pas réutiliser les mots de passe du propriétaire.

1. Créer un realm réservé MPG, un compte utilisateur propriétaire sans inscription publique, et un client ressource confidentiel dont l'identifiant et l'attribut resource_url sont l'URL HTTPS exacte de /api/mcp. Ce client ressource doit pouvoir introspecter le jeton, sans connexion utilisateur.
2. Activer la fonctionnalité Resource Indicators (RFC 8707). Créer un client ChatGPT préenregistré, avec audience mapper visant le client ressource, Authorization Code uniquement, PKCE S256 obligatoire, consentement obligatoire et URI de retour exacte communiquée par ChatGPT ; ni mode implicit, password grant, service account, URI générique ni wildcard. Un client de test différent du client réel est recommandé.
3. Déclarer les scopes métier de src/server/mcp/scopes.json comme scopes disponibles au client avec consentement. Commencer par library.read : n'ajouter les permissions d'écriture qu'après la recette lecture seule. Pas de demande d'accès aux envies par défaut. Ne pas activer l'accès hors ligne tant que la révocation de refresh token n'a pas été testée.
4. Dans la découverte du fournisseur (/.well-known/oauth-authorization-server selon le chemin de l'issuer ou /.well-known/openid-configuration), vérifier issuer, URL authorize/token, le grant authorization_code et PKCE S256. Le fournisseur doit rejeter une ressource inconnue et lier le code au même resource lors de l'échange. L'introspection du jeton d'accès doit retourner active, iss, sub, exp, aud, client_id (ou azp), scope, token_type=Bearer (ou typ=Bearer). Tester avant de connecter ChatGPT : une incompatibilité est refusée plutôt que contournée.

## Configuration de MPG (préproduction uniquement pour le premier essai)

Dans le fichier d'environnement de recette, renseigner les vraies valeurs, sans enregistrer le secret dans git :

    MPG_MCP_ENABLED=true
    MPG_MCP_OAUTH_ENABLED=true
    MPG_MCP_OPERATOR_TOKENS_ENABLED=false
    MPG_MCP_OAUTH_ISSUER=https://auth-recette.example/realms/mpg
    MPG_MCP_OAUTH_RESOURCE=https://mpg-recette.example/api/mcp
    MPG_MCP_OAUTH_INTROSPECTION_URL=https://auth-recette.example/realms/mpg/protocol/openid-connect/token/introspect
    MPG_MCP_OAUTH_INTROSPECTION_CLIENT_ID=https://mpg-recette.example/api/mcp
    MPG_MCP_OAUTH_INTROSPECTION_CLIENT_SECRET=SECRET_A_RENSEIGNER_LOCALEMENT

L'endpoint d'introspection doit être sur la même origine HTTPS que l'issuer. La connexion est authentifiée par les identifiants du client ressource (pas ceux de ChatGPT). Aucun accès n'est créé automatiquement par la connexion OAuth. Appliquer les migrations sur la base de recette puis, en tant qu'opérateur local, lier **le sub immuable** du propriétaire et le client OAuth exact, en vérifiant leurs valeurs dans le fournisseur :

    node scripts/mcp-grant.js oauth-create Michel-recette 7 https://auth-recette.example/realms/mpg https://mpg-recette.example/api/mcp SUB_PROPRIETAIRE CLIENT_CHATGPT library.read
    node scripts/mcp-grant.js list

La commande ne crée pas de jeton. Elle enregistre l'empreinte de la liaison et les permissions maximales autorisées. Le jeton présenté doit être autorisé à la fois par l'IdP et cette liaison. La révocation locale via node scripts/mcp-grant.js revoke ID bloque tous les jetons de cette liaison, y compris ceux réémis par refresh. Révoquer également le consentement/session côté fournisseur ; ne pas réactiver une ancienne liaison. Pour une nouvelle liaison après révocation, utiliser un nouveau client OAuth avec nouveau consentement.

## Recette et connexion

Qualification locale reproductible (Docker, Node, Chromium Playwright) :

    powershell -NoProfile -File scripts/mcp-oauth-local.ps1

Le script instancie Keycloak 26.8.4 et PostgreSQL 16 jetables avec un compte entièrement fictif, génère un certificat local et utilise exclusivement les ports loopback 58443, 58444, 58446 et 55449. Les conteneurs et le certificat de test sont retirés en fin de parcours. Le realm de recette explicite le mapper Subject (sub) sur le scope basic, nécessaire à une liaison sûre.

- Sur la recette, vérifier HTTP 401 avec resource_metadata, métadonnées, discovery OAuth puis autorisation utilisateur/consentement, échange du code S256, audience de la ressource et lecture de jeux fictifs.
- Tester mauvaise audience, autre émetteur, autre client ou sujet, expiration, scope manquant, jeton révoqué, échec d'introspection et tentative de refresh après révocation métier.
- Test de bout en bout avec [ChatGPT et un connecteur privé](https://developers.openai.com/plugins/deploy/connect-chatgpt) : entrer l'URL HTTPS de recette (ou Secure MCP Tunnel si la configuration le permet), choisir OAuth et client préenregistré, entrer le client ID/secret dans l'interface sécurisée et non dans le chat. Copier l'URI de retour exacte produite par ChatGPT dans le fournisseur avant de se connecter. Autoriser seulement library.read et vérifier qu'aucune écriture n'est découverte ou exécutable. Puis une liaison de recette avec library.read library.rating.write, approbation explicite, lecture/modification/relecture sur jeu fictif, vérification de l'audit et révocation finale.
- Aucun déploiement, ouverture de port Internet, modification de compte ni connexion ChatGPT n'est implicite dans le code. Tant que la recette réelle du fournisseur et de ChatGPT n'est pas passée, ne pas basculer le NAS.

Sources : [OpenAI OAuth](https://developers.openai.com/plugins/build/auth), [MCP Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [RFC 7662](https://www.rfc-editor.org/rfc/rfc7662), [RFC 8707](https://www.rfc-editor.org/rfc/rfc8707).

## Résultat de qualification locale — 24 décembre 2026

- 18 tests unitaires ciblés MCP/OAuth et les deux parcours MCP historiques passent ; toutes les 52 migrations s'appliquent à PostgreSQL 16 jetable.
- Qualification réelle Keycloak 26.8.4 via HTTPS local réussie (17,9 s, parcours de 10,9 s) : discovery, consentement, code PKCE S256 (mauvais verifier refusé), mauvaise ressource refusée, utilisateur/client/audience, lecture sans écriture (appel direct refusé), écriture versionnée avec audit, rejet d'un refresh token utilisé comme access token, révocation locale et refus d'un nouvel access token obtenu ensuite par refresh.
- Le fournisseur de test est expérimental sur RFC 8707 ; aucun compte ni lien ChatGPT réel configuré. Le passage sur la préproduction et la recette interactive dans ChatGPT restent à effectuer avant production.
