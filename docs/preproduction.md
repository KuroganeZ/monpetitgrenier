# Préproduction Mon Petit Grenier

Sur le NAS UGREEN, utilise une copie de `feature/mpg-v2` dans un dossier dédié, par exemple `/volume1/docker/monpetitgrenier-preprod`. Le déploiement standard du dépôt cible la production. La préproduction utilise le fichier `compose.preprod.yml` et le projet Docker `mpg-preprod`.

## Démarrage

1. Crée un nom DNS dédié vers l’hôte Caddy et prends ce nom pour l’URL HTTPS de recette. Sur le NAS, vérifie que le réseau Docker `budgetduo-network` existe et que Caddy y est connecté.
2. Depuis le dossier dédié, crée les identifiants de recette. Adapte le nom DNS et l’adresse du compte dans les deux lignes correspondantes. Les secrets sont générés en hexadécimal pour que le mot de passe PostgreSQL puisse être utilisé directement dans l’URL Prisma.

   ```sh
   # À exécuter une seule fois dans une copie fraîche du dépôt.
   test ! -e .env.preprod && (
     umask 077
     {
       printf 'MPG_STAGE_URL=https://%s\n' 'nom-de-recette.example'
       printf 'MPG_STAGE_OWNER_EMAIL=%s\n' 'recette@example.com'
       printf 'MPG_STAGE_DB_PASSWORD=%s\n' "$(openssl rand -hex 24)"
       printf 'MPG_STAGE_AUTH_SECRET=%s\n' "$(openssl rand -hex 32)"
       printf 'MPG_STAGE_OWNER_PASSWORD=%s\n' "$(openssl rand -hex 16)"
     } > .env.preprod
   )
   mkdir -p rulebooks-preprod
   sudo chown 1001:1001 rulebooks-preprod
   ```

3. Lance PostgreSQL et l’application. Le démarrage applique les migrations à `mpg_preprod`. Crée ensuite le compte de recette.

   ```sh
   docker compose --env-file .env.preprod -f compose.preprod.yml up -d --build --wait --wait-timeout 240
   docker compose --env-file .env.preprod -f compose.preprod.yml exec -T preprod-app node scripts/create-owner.js
   ```

4. Ajoute au Caddyfile un bloc dédié utilisant le même nom DNS. Valide la configuration avant de recharger Caddy.

   ```caddyfile
   nom-de-recette.example {
       reverse_proxy monpetitgrenier-preprod:3000
   }
   ```

5. Depuis un téléphone, vérifie `/api/health`, puis ouvre `/login` avec le compte de recette. Crée une boîte et saisis une partie chez des amis. Retrouve la [fiche de recette](./MonPetitGrenier-Recette-2.0.html) pour les autres parcours.

Le premier démarrage utilise une base vide. Pour tester une restauration réelle, garde la sauvegarde et sa copie sur le NAS et réserve l'accès à la préproduction au réseau local ou au VPN. Une sauvegarde peut inclure des comptes et des liens d’invitation actifs. Vérifie la restauration et les migrations sur cette copie avant de l’utiliser pour la recette.

Pour arrêter la préproduction en gardant sa base, utilise `docker compose --env-file .env.preprod -f compose.preprod.yml stop`.
