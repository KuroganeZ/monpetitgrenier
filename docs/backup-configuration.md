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
