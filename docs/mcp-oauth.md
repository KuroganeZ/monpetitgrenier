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

## Coupure nocturne et reprise du NAS (PR de résilience)

Le NAS est généralement éteint entre 00 h et 07 h (Europe/Paris), avec des horaires variables. Une indisponibilité n'est pas une révocation.

- Si MPG est accessible mais que l'introspection OAuth ou la base est indisponible, `POST /api/mcp` refuse l'accès avec **503**, `Retry-After: 60`, sans `WWW-Authenticate`. Un jeton manquant, expiré, révoqué, de mauvaise audience ou sans liaison autorisée conserve le refus **401**. Aucun accès dégradé, cache de jetons, secret ni donnée métier dans la réponse.
- Si le NAS entier est arrêté, ni MPG ni Keycloak ne peuvent répondre : une reconnexion ChatGPT peut malgré tout être demandée si le client perd son autorisation lors d'une indisponibilité réseau ou d'un refresh impossible. Ne pas promettre que le changement serveur garantit le comportement du client.
- Les tâches automatiques doivent privilégier les heures de fonctionnement (pas d'appel MCP entre minuit et 7 h sauf demande immédiate explicite), avec une marge de démarrage et un contrôle de disponibilité avant utilisation. Ne pas appeler en boucle ou provoquer un refresh pendant un arrêt connu. Pour un contrôle externe, vérifier d'abord l'endpoint HTTPS `/api/health` et la découverte OAuth de l'issuer (sans authentification), puis réessayer après démarrage. Une découverte réussie ne prouve pas la disponibilité de l'introspection. Reporter les tâches lorsque la coupure varie ; ne pas assimiler une absence de réponse à une révocation. Aucune synchronisation nocturne n'est garantie.
- **Keycloak de production :** vérifier la persistance des sessions utilisateur (Keycloak 26, stockage PostgreSQL persistant et volumes conservés), les paramètres effectifs du realm et du seul client ChatGPT. Conserver les access tokens courts. Si les sessions expirent avant une nuit complète, ajuster la session idle à 24 h à titre de point de départ, et le maximum à 7 jours ou à la politique existante si elle est plus adaptée, en préférant une configuration client ciblée et en tenant compte des bornes du realm ; les refresh tokens restent révocables. Ne pas activer `offline_access` ou un jeton permanent pour contourner ce problème. Ne pas modifier automatiquement les paramètres de production : relever les valeurs réelles, sauvegarder et tester sur recette avant application.
- **Recette réelle isolée :** `scripts/mcp-oauth-local.ps1` utilise une base PostgreSQL de recette distincte pour Keycloak et un réseau Docker jetable. Le realm définit 24 h d'inactivité, 7 jours de durée maximale (access token 120 s). Le test obtient un jeton, arrête uniquement le conteneur Keycloak de test, vérifie le 503 sans challenge et sans écriture métier, redémarre avec la même base et le même certificat, rafraîchit l'autorisation antérieure, puis contrôle la lecture et les refus des écritures/révocations. Le test doit être exécuté avant fusion. Une validation complémentaire avec le vrai connecteur ChatGPT et un cycle extinction/redémarrage complet, par exemple lors de la prochaine nuit, reste nécessaire pour distinguer la reprise du serveur du comportement client.

Références : [Keycloak, sessions et timeouts](https://www.keycloak.org/docs/latest/server_admin/index.html#_timeouts), [OAuth OpenAI](https://developers.openai.com/plugins/build/auth), [RFC 7662](https://www.rfc-editor.org/rfc/rfc7662), [HTTP 503](https://www.rfc-editor.org/rfc/rfc9110#name-503-service-unavailable).

### Résolution interne après redémarrage Docker

Incident réel du 25 décembre : le proxy Caddy a obtenu une autre IP sur le même réseau Docker alors que `extra_hosts` conservait l'ancienne adresse ; l'introspection depuis MPG échouait avec une connexion refusée, malgré des endpoints externes sains. Le test par DNS public renvoyait 404 sur l'introspection, conformément à sa restriction réseau. Une réauthentification utilisateur ne pouvait donc pas corriger le problème. La mise à jour temporaire du seul mapping a restauré la lecture réelle.

Pour ne plus dépendre d'une IP volatile, configurer dans l'environnement **serveur** de MPG :

    MPG_MCP_OAUTH_INTROSPECTION_CONNECT_HOST=budgetduo-caddy

Ce nom est déjà résolu par Docker sur le réseau partagé. Le paramètre est facultatif : quand absent, le comportement historique est conservé. Lorsqu'il est défini, seule la résolution de connexion est modifiée (nouvelle résolution à chaque introspection) ; l'URL publique de l'issuer, le Host HTTP, le SNI, la vérification TLS du certificat et l'audience ne changent pas. Aucun fallback vers Internet ni désactivation TLS. Le point d'introspection reste réservé au réseau interne. Le nom est un paramètre opérateur fixe, jamais fourni par un utilisateur MCP.

Avant déploiement, vérifier que le nom interne résout bien le proxy autorisé et qu'une introspection d'un jeton fictif retourne HTTP 200 / `active: false`, puis retirer **uniquement** l'entrée `extra_hosts` figée correspondant à l'issuer, garder les autres paramètres et redémarrer le service applicatif. Sauvegarder l'override et l'environnement avant la modification, valider le rendu Compose sans afficher les secrets. Après redémarrage, vérifier la santé, la lecture MCP et la répéter après une coupure réelle ; conserver le rollback. Pas besoin de recréer Caddy, d'exposer l'introspection ou de modifier son réseau. La recette locale utilise explicitement `127.0.0.1` comme route de connexion, sans changer l'identité TLS `localhost` du fournisseur.
