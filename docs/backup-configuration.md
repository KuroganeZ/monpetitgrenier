# Configuration locale de la sauvegarde Windows

**À faire avant mise à jour du script et de la tâche planifiée.** La cible SSH et le dossier distant ne sont plus inscrits dans `backup.ps1`. Aucune connexion réseau et aucun fichier ne sont créés si cette configuration manque ou est invalide.

Dans une session PowerShell du compte Windows qui exécute la sauvegarde, renseigner les valeurs réelles localement, sans les copier dans Git, une issue ou les journaux :

```powershell
$nas = Read-Host 'Cible SSH (utilisateur@hote ou hote)'
$remote = Read-Host 'Chemin POSIX absolu du projet sur le NAS, sans espace'
[Environment]::SetEnvironmentVariable('MPG_BACKUP_NAS_HOST', $nas, 'User')
[Environment]::SetEnvironmentVariable('MPG_BACKUP_REMOTE_DIR', $remote, 'User')
# Env du processus en cours, si elle n'a pas encore été renouvelée
$env:MPG_BACKUP_NAS_HOST = $nas
$env:MPG_BACKUP_REMOTE_DIR = $remote
.\backup.ps1 -ValidateOnly
```

Le script accepte toujours `-NasHost`, `-RemoteDir`, `-Port`, `-LocalDir` et `-Keep` explicites ; ils prévalent sur les variables. Sans paramètre explicite, il lit la variable du processus puis celle du compte utilisateur. Les chemins distants doivent être absolus, sans espace ni segment `.`/`..` (transfert via SCP classique). `-ValidateOnly` ne révèle pas les valeurs et ne contacte pas le NAS. Le déploiement qui transmet explicitement les paramètres au script ne change pas.

**Recette avant release :** vérifier que la tâche existante est exécutée par ce même compte utilisateur, que sa commande appelle bien le script du checkout attendu et que les deux valeurs User y sont disponibles. Lancer `-ValidateOnly` depuis une nouvelle session de ce compte, puis déclencher volontairement une sauvegarde planifiée de recette et contrôler son code de sortie, la présence du dump vérifié et des nouveaux PDF/WebP dans le dossier local, et l'absence d'écrasement des copies déjà présentes. Ne pas modifier automatiquement la tâche planifiée. En cas d'échec, corriger la configuration locale avant toute release ; ne pas sauter la sauvegarde.

Les images officielles et extraits restent dans le stockage privé des livrets. Le filtre accepte les PDF et les seuls WebP au nom immuable `guide-<64 hex>.webp` ; les fichiers existants ne sont pas remplacés ni supprimés. Les paramètres et secrets de connexion ne doivent jamais être publiés.

## Sauvegarde privée des visuels (R36)

Les scripts Windows et Mac continuent à utiliser le conteneur temporaire de restauration, sans accès écriture à la base en service. Les références aux PDF et aux WebP viennent désormais de **cette base restaurée** : un fichier référencé mais absent entraîne un échec. Les anciens fichiers privés présents sur le NAS et non référencés sont aussi inclus, afin de conserver les versions précédentes.

Le manifeste (nom de stockage, taille, SHA-256) et l'export sont exécutés dans le conteneur applicatif avec son utilisateur non-root (UID/GID 1001). Le code Node est transmis par SSH avec le script, ce qui fonctionne avant de déployer une nouvelle image. L'utilisateur SSH n'a pas besoin de lire directement les originaux WebP 0600 : seuls les fichiers manquants sont exportés par lots de 24 dans un dossier temporaire **0700** sur le NAS, avec des copies **0600**. Les originaux et leurs droits restent intacts ; aucun `chmod`, `sudo`, partage public ou accès HTTP n'est nécessaire.

Sur le poste, le dump et tous les fichiers présents ou nouvellement copiés sont contrôlés par leur taille et SHA-256. Une copie est d'abord écrite dans un dossier temporaire voisin, puis publiée atomiquement sans remplacement. Si un nom existe avec une empreinte différente, le script échoue explicitement : il ne remplace ni ne supprime la copie existante. Les fichiers retirés du NAS restent sur le poste. Une sauvegarde incomplète renvoie un code non nul au planificateur et bloque un déploiement qui appelle ce script ; le dump déjà copié reste disponible et la rotation est suspendue. Le transfert distant est nettoyé après chaque lot (un arrêt brutal du poste peut laisser un dossier 0700 sous `/tmp/mpg-backup-assets.XXXXXXXX`, à examiner avant nettoyage manuel).

À chaque succès, le fichier `monpetitgrenier-…sql.gz.assets.manifest` situé à côté du dump conserve l'empreinte du dump puis les entrées `ASSET=<nom>:<taille>:<SHA-256>`. Il accompagne la rotation des 30 dumps et permet de contrôler les fichiers lors d'une restauration. Les PDF et WebP eux-mêmes ne sont jamais soumis à la rotation.

**Recette hors production :**

- `node --test ops/backup-assets-manifest.test.cjs` : noms, références de dump, taille, empreinte et export Node.
- `powershell.exe -NoProfile -ExecutionPolicy Bypass -File ops/test-backup-windows.ps1` : vraie commande Windows appelée avec des commandes SSH/SCP fictives.
- `bash ops/test-backup-shell.sh` : vraie chaîne shell/manifeste/export et fichiers synthétiques, Docker/Postgres et transport simulés.

Avant adoption, vérifier que le checkout ciblé par la tâche planifiée contient bien ces scripts (pas seulement un checkout de recette), exécuter `-ValidateOnly` depuis le compte de la tâche et effectuer une recette volontaire sur un environnement distinct du NAS de production. Vérifier les codes de sortie, les permissions du dossier de transfert et la restauration des fichiers à partir de la seule copie locale. La tâche, ses paramètres et les droits des originaux ne doivent pas être modifiés automatiquement.
