# Mise en production OAuth : plan de qualification

**Statut : preparation uniquement.** Le 24/12/2026, Michel a lu via ChatGPT les deux jeux fictifs de recette et ouvert la fiche de La Foret. Aucun acces reel n'a ete accorde. La recette locale a valide l'ecriture versionnee, le refus d'une permission insuffisante et la revocation. Ne pas reutiliser son client, ses secrets ou ses volumes en production.

## Perimetre editeur

Pour la ludotheque, les guides, les soirees, les parties et scores, le carnet et les prets :
```
library.read library.rating.write library.games.write guides.read guides.write nights.read nights.write journal.read journal.write scores.read scores.write players.read players.write loans.read loans.write
```
Cette liste est une liste blanche a appliquer **aux trois niveaux** : client de consentement chez l'IdP, MPG_MCP_OAUTH_SCOPES et autorisation locale McpGrant. Aucun droit wishes (Notion est la reference), aucune administration, suppression definitive, ni partage/invitation. Les actions non implementees restent dans l'interface : correction de scores d'une partie existante, certaines modifications de soiree et sondages. Une demande de nouvelles operations requerra des outils versionnes et testes, pas une API SQL generique.

## Ordre et controles

1. PR de securite distincte puis PR MCP ; CI, tests E2E, build Docker, audit dependances. Les 4 alertes elevees restantes npm sont dans Prisma/config (migration majeure 8, a isoler et tester). Pas d'audit fix --force.
2. Sur un environnement fictif accessible a ChatGPT, presenter un client de recette avec droits lecture/note uniquement ; consentir, lire, ecrire une note test, relire et verifier audit/version/idempotence, revoquer, tester le refus. Ne jamais donner des droits supplementaires a une autorisation existante sans nouveau consentement.
3. Utiliser un projet et des volumes separes pour le fournisseur de production (`compose.oauth-prod.yml`), sous un dossier dedie du NAS ; aucun port PostgreSQL/Keycloak expose. Sauvegarder la DB MPG et verifier restauration avant les migrations additives. Sauvegarder aussi la DB du fournisseur. Verifier sante et enregistrer le tag image de retour arriere. Garder les backups et l'ancien environnement jusqu'a validation.
4. Fournisseur : Keycloak 26.8.4 deja qualifie en recette (Resource Indicators RFC 8707 encore experimentaux ; decision explicite avant production). Realm `mpg`, auto-inscription desactivee, compte dedie au proprietaire avec secret unique/MFA, bruteforce actif. Client de ressource confidentiel : ID et resource_url exacts `https://monpetitgrenier.duckdns.org/api/mcp`. Client preenregistre `mpg-chatgpt-production` : client_secret_basic, authorization_code+PKCE S256, consentement, URI de retour exacte indiquee par ChatGPT ; aucun wildcard, implicit, mot de passe direct, compte de service, ni enregistrement dynamique public. Sub immuable et audience exacte. Rotation refresh, access token 5 min ; session raisonnable (tester la duree et revocation). Secrets generes et stockes seulement dans les fichiers operateur mode 0600, jamais dans git, logs ou chat. Realm d'import hors git.
5. Caddy : nouvel hote HTTPS `auth.monpetitgrenier.duckdns.org`, uniquement pistes de discovery du realm, protocol/openid-connect, login-actions et resources. Interdire notamment /admin et l'enregistrement de clients ; limiter l'acces d'administration au terminal ou reseau prive. Caddy doit remplacer les en-tetes transfert non fiables. Verifier TLS avec validation normale, liaison interne et comportement depuis Internet ; si NAT hairpin indisponible utiliser resolution interne vers Caddy en conservant le nom et TLS. L'IP privee de Caddy doit etre verifiee avant les deploiements.
6. Config production : env_file existant. Ne pas ecraser son contenu ; ajouter les variables MCP ci-dessous avec les secrets generes cote ressource. L'application conserve ses propres identifiants. Le fournisseur et le public ne voient pas la DB MPG.
```
MPG_MCP_ENABLED=true
MPG_MCP_OAUTH_ENABLED=true
MPG_MCP_OPERATOR_TOKENS_ENABLED=false
MPG_MCP_OAUTH_ISSUER=https://auth.monpetitgrenier.duckdns.org/realms/mpg
MPG_MCP_OAUTH_RESOURCE=https://monpetitgrenier.duckdns.org/api/mcp
MPG_MCP_OAUTH_INTROSPECTION_URL=https://auth.monpetitgrenier.duckdns.org/realms/mpg/protocol/openid-connect/token/introspect
MPG_MCP_OAUTH_INTROSPECTION_CLIENT_ID=https://monpetitgrenier.duckdns.org/api/mcp
MPG_MCP_OAUTH_INTROSPECTION_CLIENT_SECRET=SECRET_LOCAL
MPG_MCP_OAUTH_SCOPES="library.read library.rating.write library.games.write guides.read guides.write nights.read nights.write journal.read journal.write scores.read scores.write players.read players.write loans.read loans.write"
```
7. Une fois la version deployee et la sante verifiee, creer un grant OAuth local pour le sujet exact du compte dedie, 90 jours maximum, client et issuer exacts. Autorisation et connexion dans ChatGPT par Thibault, pas de secrets dans le chat. Avant verification, aucun acces aux vraies donnees. Tester d'abord library_list (pagination) puis une fiche. Pour une ecriture, choisir explicitement une modification reversible et approuvee, verifier la trace et restaurer si necessaire.
8. Surveiller les 401/429 et l'audit sans enregistrer bearer tokens ni secrets, tester un jeton revoque. Borne serveur : 300 admissions/minute, 8 introspections simultanees et 180 requetes/minute par grant. Ajuster sur mesure en recette ; la protection applicative ne remplace pas le filtrage reseau ni les limites de temps/volume de requetes du proxy. Le mode mono-instance conserve les compteurs en memoire.
9. Retour arriere : revoquer d'abord la liaison locale et le consentement chez IdP, desactiver MPG_MCP_ENABLED et MPG_MCP_OAUTH_ENABLED, verifier /api/mcp refuse tout ; en cas de regression restaurer l'image/version validee (migrations additives ne suppriment pas les donnees). Ne jamais supprimer des volumes ni recharger d'ancienne configuration Caddy complete si des modifications concurrentes existent.

Cette procedure n'autorise aucun deploiement automatique. Les scripts de recette ne doivent jamais etre executes sur les donnees reelles.

## Resultats de qualification du 24/12/2026

- 869 tests Vitest, typage et lint sur le verrou final (SDK 1.32.3).
- 52 migrations appliquees a PostgreSQL 16 jetable ; test de bout en bout Keycloak HTTPS reussi (21,8 s, scenario 13 s) : consentement lecture seule, ecriture d'une note fictive, consentement aux 14 scopes editeur, exposition des outils prevus, absence envies/admin/suppression, revocation de toutes les portees et refus apres refresh.
- Compose de production valide avec valeurs fictives, et option proxy-trusted-addresses confirmee dans l'image Keycloak. Le build Next.js du MCP a reussi avant la mise a jour de l'outillage de developpement ; CI finale a verifier.
- Aucun acces a la ludotheque reelle, aucun deploiement de cette branche. Le test d'ecriture dans le client ChatGPT de recette reste a faire.

Source de configuration proxy : https://www.keycloak.org/server/reverseproxy
