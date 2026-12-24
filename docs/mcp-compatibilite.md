> Mise à jour du 24 décembre : OAuth côté serveur de ressources implémenté et qualifié sur un fournisseur Keycloak de recette. Voir [configuration OAuth](mcp-oauth.md). La section « Adaptations pour ChatGPT » ci-dessous décrit l'état historique du 23 décembre ; la connexion avec le vrai compte ChatGPT reste à réaliser.

# Qualification MCP — Claude et ChatGPT

Vérification des documentations officielles le 23 décembre 2026. La passerelle actuelle utilise Streamable HTTP, le SDK MCP 1.29.0 et des autorisations individuelles par jeton Bearer révocable. Elle est désactivée par défaut.

## Compatibilité des clients

| Client | Transport | Authentification actuelle | Accès au serveur de test |
| --- | --- | --- | --- |
| Claude Code | Streamable HTTP | Compatible par en-tête `Authorization` | Localhost accessible depuis le poste qui exécute Claude Code. |
| Claude web, connecteur distant de Claude Desktop | Streamable HTTP | Compatible en principe avec le mode clé API envoyée en Bearer | URL HTTPS sur le port 443 accessible à Anthropic, ou tunnel selon l'offre. |
| ChatGPT, connecteur privé avec lecture et écriture | Streamable HTTP | OAuth 2.1 requis. Le jeton opérateur actuel ne permet pas de réaliser la connexion. | HTTPS ou Secure MCP Tunnel lié au workspace. |
| MCP Inspector | Streamable HTTP | Jeton Bearer personnalisé | Localhost. |

Sources officielles

- [Claude Code — serveurs HTTP MCP et en-têtes](https://code.claude.com/docs/en/mcp)
- [Claude — connecteurs distants, clés et réseau](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
- [ChatGPT — connexion d'un serveur MCP personnalisé](https://developers.openai.com/api/docs/guides/custom-mcp-server)
- [OpenAI — contrat OAuth MCP](https://developers.openai.com/plugins/build/auth)
- [OpenAI — Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)
- [MCP Inspector — CLI](https://github.com/modelcontextprotocol/inspector/blob/main/clients/cli/README.md)

## Test indépendant sur PostgreSQL local

MCP Inspector est un client officiel exécuté dans un processus indépendant de Next.js. Le test Playwright `e2e/mcp-inspector.spec.ts` lance Inspector **2.20.0** avec Node **24.22.1** via npm, pour disposer d'un environnement compatible sans modifier les versions du projet.

Le test crée deux autorisations temporaires avec des données fictives, une lecture/écriture et une lecture seule. Il contrôle la découverte des outils, la lecture d'un jeu, la modification de sa note, le rejeu sans doublon d'audit, le contrôle des permissions, la révocation et l'expiration. La note et l'audit sont vérifiés directement dans la base de test. Chaque appel Inspector ouvre une connexion réelle à Next.js. Les autorisations et données du scénario sont nettoyées à la fin.

**Résultat du 23 décembre 2026** — scénario complet réussi sur une instance PostgreSQL 16 locale isolée, avec Inspector 2.20.0 en négociation automatique de protocole (18,4 s pour le test).

Pour le rejouer depuis la racine du dépôt, sur Windows avec Docker et npm disponibles :

```powershell
docker run --rm -d --name mpg-mcp-inspector-local -e POSTGRES_PASSWORD=mcp-inspector-local -p 127.0.0.1:55439:5432 postgres:16-alpine
$env:E2E_DATABASE_URL = 'postgresql://postgres:mcp-inspector-local@127.0.0.1:55439/postgres'
$env:MPG_MCP_INSPECTOR_TEST = '1'
try {
    npx playwright test e2e/mcp-inspector.spec.ts
} finally {
    docker stop mpg-mcp-inspector-local
    Remove-Item Env:MPG_MCP_INSPECTOR_TEST
    Remove-Item Env:E2E_DATABASE_URL
}
```

Le téléchargement npm du client est une dépendance du test manuel. Aucun service externe ne reçoit les appels métier du scénario. Le test est désactivé dans les suites E2E ordinaires sauf si `MPG_MCP_INSPECTOR_TEST=1`.

## Test interactif dans Claude Code

Sur un serveur de test déjà démarré avec une base fictive, créer un jeton de lecture seule avec `scripts/mcp-grant.js` et `DATABASE_URL` pointant sur la base de test. Transmettre le secret via une variable d'environnement et configurer le serveur local dans Claude Code. La documentation permet l'expansion des variables dans les en-têtes d'une configuration MCP.

```json
{
  "mcpServers": {
    "mpg-test": {
      "type": "http",
      "url": "http://localhost:3100/api/mcp",
      "headers": { "Authorization": "Bearer ${MPG_MCP_TOKEN}" }
    }
  }
}
```

Enregistrer cette configuration de test sans secret dans un fichier temporaire, hors des paramètres habituels de Claude, et lancer `claude --mcp-config <fichier> --strict-mcp-config`. Vérifier la connexion via `/mcp`, puis demander de lister les jeux fictifs, de lire une fiche, et de confirmer que les écritures sont indisponibles. Refaire le scénario avec un jeton `library.read library.rating.write` et révoquer le jeton après le test. Claude Code n'est pas installé dans l'environnement de qualification actuel.

Pour le connecteur distant de Claude web, les appels proviennent des serveurs d'Anthropic. La même autorisation peut être utilisée avec le mode clé API et l'en-tête Bearer, sur une adresse HTTPS de test accessible à Anthropic. Un accès LAN seul suffit uniquement lorsque le client MCP tourne localement.

## Adaptations pour ChatGPT

Le mode OAuth de ChatGPT ne propose pas de saisir un jeton d'accès MCP arbitraire à la place du flux de connexion. Le serveur actuel rejette les requêtes sans jeton, fournit un défi Bearer simple et ne publie aucune métadonnée OAuth. Le mode anonyme de ChatGPT ne convient pas aux données du propriétaire.

Ajouter, avant le test de connexion ChatGPT, un fournisseur d'identité établi et compatible avec la spécification MCP. Le fournisseur doit authentifier le propriétaire et recueillir explicitement son consentement. Les autorisations métier existantes restent la source de vérité pour les outils et sont liées à l'identité OAuth du propriétaire ; un token OAuth ne doit pas créer un accès métier implicite.

Le contrat à vérifier comprend

- Découverte du serveur de ressources OAuth et du fournisseur d'autorisation, avec URL stable et HTTPS.
- Authorization Code avec PKCE S256, validation du client et de l'URI de retour exacte, CIMD, DCR ou client préenregistré selon le fournisseur.
- Paramètre `resource` et audience du jeton, expiration, scopes, identité du propriétaire et révocation vérifiés à chaque appel.
- Métadonnées de sécurité des outils et défi HTTP OAuth pour déclencher la connexion ou une nouvelle autorisation.
- Conservation du filtrage de détenteurs d'autorisations et des transactions d'écriture. Si un refresh token est émis, sa révocation doit aussi empêcher de renouveler l'accès.

Pour vérifier ChatGPT sans déploiement NAS, connecter ensuite un Secure MCP Tunnel au serveur local fictif, associer le tunnel au workspace de test, ajouter un connecteur privé avec OAuth et exécuter les mêmes prompts de lecture, modification, vérification et révocation que dans Claude. Vérifier également l'échec d'une autorisation sans permission d'écriture.

Le tunnel assure la connectivité réseau. L'autorisation métier et le consentement OAuth restent nécessaires. Les comptes Claude/ChatGPT n'ont pas été connectés lors du test Inspector : leurs parcours de produit nécessitent une connexion propre au compte et, pour ChatGPT, l'adaptation OAuth décrite ici.
