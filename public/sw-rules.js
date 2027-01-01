// Règles du mode hors ligne : quelle requête va dans quel cache.
//
// Logique pure, sans aucune API du navigateur : chargée par le service
// worker (public/sw.js, via importScripts) et testée par Vitest
// (src/lib/offline-rules.test.ts, via require). D'où ce JavaScript nu,
// sans import ni export ES : un service worker classique ne sait pas
// charger un module, et ce fichier est servi tel quel depuis public/.

/** Préfixe de tous les caches de l'app : la déconnexion efface tout ce qui commence ainsi. */
var CACHE_PREFIX = "grenier-";

/** L'en-tête ajouté à une page mise en cache : sa date (ISO), pour le bandeau « données du JJ/MM ». */
var CACHED_AT_HEADER = "x-grenier-cached-at";
var CLASSIFIED_HEADER = "x-grenier-offline-classified";
var CLASSIFIED_POLICY = "classified-v1";

/** La page de repli, servie pour toute page jamais ouverte quand le réseau manque. */
var OFFLINE_PAGE = "/hors-ligne";
// L'image de la page de repli (la mascotte rassurante), gardée à l'installation.
var OFFLINE_IMAGE = "/mascotte/club57/rassurer.webp";

/** Les boîtes BGG redimensionnées gardées pour le hors ligne. Au-delà, les plus anciennes partent. */
var MAX_IMAGES = 400;

/** Les livrets PDF déjà ouverts gardés pour le hors ligne. */
var MAX_LIVRETS = 30;

/** Le nombre de pages remises en cache après un déploiement (les plus récentes d'abord). */
var MAX_REWARM = 80;

/** Les pages d'un guide des règles gardées d'un coup (lib/rules-guide/offline-pages.ts). */
var MAX_GUIDE_PAGES = 300;

/** Une page de guide gardée depuis moins d'un jour n'est pas retéléchargée par la copie d'un guide entier. */
var GUIDE_FRESH_MS = 24 * 60 * 60 * 1000;

// Les seules pages gardées hors ligne : la ludothèque, les fiches et le
// guide des règles du propriétaire (sauf son import). Une liste blanche plutôt
// qu'une liste noire : une page nouvelle (réglages, soirée, formulaire…)
// n'entre pas dans le cache par oubli.
var CACHEABLE_PAGES = [
  /^\/$/,
  // Une fiche de jeu. « new » est l'ajout d'un jeu.
  /^\/library\/(?!new$)[^/]+$/,
  // Le guide des règles : sommaire, fiches, thèmes, chemin… pas l'import.
  /^\/library\/(?!new\/)[^/]+\/guide(?:\/(?!importer$)[^/]+(?:\/[^/]+)?)?$/,
];

/** Vrai si la page à cette adresse peut être gardée pour le hors ligne. */
function isCacheablePage(pathname) {
  return CACHEABLE_PAGES.some(function (re) {
    return re.test(pathname);
  });
}

/**
 * Même chose pour une adresse complète : une recherche dans le guide
 * (?q=) demande le serveur, on ne la garde pas — hors ligne, elle mène à
 * la page de repli plutôt qu'à des résultats d'un autre jour.
 */
function isCacheableUrl(href, origin) {
  var url = new URL(href, origin || "http://localhost");
  if (origin && url.origin !== origin) return false;
  if (!isCacheablePage(url.pathname)) return false;
  return !(/\/guide$/.test(url.pathname) && url.searchParams.has("q"));
}

/**
 * La stratégie d'une requête :
 *   - "page"     : page de la liste blanche, réseau d'abord, repli sur le cache ;
 *   - "navigate" : autre page, réseau seul, repli sur la page hors ligne ;
 *   - "static"   : fichier de build (_next/static), cache d'abord ;
 *   - "asset"    : icônes et manifeste, cache puis mise à jour en fond ;
 *   - "image"    : boîte redimensionnée par Next, cache d'abord ;
 *   - "livret"   : PDF du propriétaire, réseau d'abord, repli sur le cache ;
 *   - "pass"     : le service worker ne s'en mêle pas.
 *
 * `request` : { method, url, mode, headers: { rsc, nextAction } }, où
 * `headers` porte les en-têtes RSC et Next-Action (ou null).
 */
function strategyFor(request, origin) {
  if (request.method !== "GET") return "pass";

  var url = new URL(request.url);
  if (url.origin !== origin) return "pass";

  // Les échanges du routeur de Next (navigation douce, préchargement) et
  // les actions serveur : jamais en cache. Hors ligne, leur échec fait
  // basculer Next sur une navigation classique, que l'on sert alors.
  if (request.headers.rsc || request.headers.nextAction) return "pass";
  if (url.searchParams.has("_rsc")) return "pass";

  var path = url.pathname;

  if (path.indexOf("/_next/static/") === 0) return "static";
  if (path === "/_next/image") {
    // Only public BGG cover images are cacheable, never an optimizer proxy to
    // a private guide/asset (including old cache entries).
    try {
      var source = new URL(url.searchParams.get("url") || "");
      if (source.origin === "https://cf.geekdo-images.com" && !source.username && !source.password) return "image";
    } catch {}
    return "uncached";
  }
  // Old HTTP-cache entries for guest PDF or raw guide visuals must not
  // be reused once this worker is active. The server decides access.
  if (/^\/(?:n|l)\/[^/]+\/livrets\/[^/]+$/.test(path) || /\/(?:guide|regles)\/visuels\//.test(path)) return "uncached";

  // Jamais : l'authentification, les API, les pages invitées en direct.
  if (
    path.indexOf("/api/") === 0 ||
    path === "/login" ||
    path === "/setup" ||
    path.indexOf("/n/") === 0
  ) {
    return "pass";
  }

  if (/^\/livrets\/[^/]+$/.test(path)) return "livret";

  if (
    path === "/icon.svg" ||
    path === "/apple-icon" ||
    path === "/manifest.webmanifest" ||
    path.indexOf("/pwa/") === 0 ||
    path.indexOf("/avatars/") === 0 ||
    path.indexOf("/mascotte/") === 0
  ) {
    return "asset";
  }

  if (request.mode === "navigate") {
    return isCacheableUrl(url.href) ? "page" : "navigate";
  }

  return "pass";
}

/**
 * Les fichiers de build qu'une page HTML charge (scripts, styles,
 * polices) : à garder avec elle, sinon la page reviendrait nue hors ligne.
 */
function extractStaticAssets(html) {
  var found = html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [];
  var unique = [];
  for (var i = 0; i < found.length; i++) {
    if (unique.indexOf(found[i]) === -1) unique.push(found[i]);
  }
  return unique;
}

/**
 * Vrai si une réponse réseau peut aller dans le cache des pages : une
 * vraie page (200, HTML), qui n'a pas été redirigée vers la connexion.
 * Une session expirée ne remplace donc jamais une page déjà gardée.
 */
function isStorablePage(response) {
  if (!response || response.status !== 200) return false;
  if (response.redirected) return false;
  var type = response.contentType || "";
  return type.indexOf("text/html") === 0;
}

/** Vrai si cette réponse renvoie vers la connexion : la session n'est plus là. */
function isLoginRedirect(response) {
  if (!response || !response.redirected) return false;
  return new URL(response.url).pathname === "/login";
}

/** Les noms des caches de cette version, et ceux qui survivent à un déploiement. */
function cacheNames(version) {
  return {
    pages: CACHE_PREFIX + "pages-classified-v1-" + version,
    static: CACHE_PREFIX + "static-" + version,
    // Une boîte BGG ou un livret ne changent pas avec le code : on les
    // garde d'une version à l'autre (la déconnexion les efface).
    images: CACHE_PREFIX + "images-public-v1",
    livrets: CACHE_PREFIX + "livrets-classified-v1",
  };
}

/** Les caches à supprimer à l'activation d'une version : ceux de l'app qui ne sont pas les siens. */
function obsoleteCaches(allNames, version) {
  var names = cacheNames(version);
  var keep = [names.pages, names.static, names.images, names.livrets];
  return allNames.filter(function (name) {
    return name.indexOf(CACHE_PREFIX) === 0 && keep.indexOf(name) === -1;
  });
}

/** Vrai si la page gardée à cette date est encore assez fraîche pour ne pas la recharger. */
function isFresh(cachedAtIso, nowMs, maxAgeMs) {
  if (!cachedAtIso) return false;
  var at = Date.parse(cachedAtIso);
  if (isNaN(at)) return false;
  return nowMs - at < maxAgeMs;
}

var GRENIER_OFFLINE_RULES = {
  CACHE_PREFIX: CACHE_PREFIX,
  CACHED_AT_HEADER: CACHED_AT_HEADER,
  CLASSIFIED_HEADER: CLASSIFIED_HEADER,
  CLASSIFIED_POLICY: CLASSIFIED_POLICY,
  OFFLINE_PAGE: OFFLINE_PAGE,
  OFFLINE_IMAGE: OFFLINE_IMAGE,
  MAX_IMAGES: MAX_IMAGES,
  MAX_LIVRETS: MAX_LIVRETS,
  MAX_REWARM: MAX_REWARM,
  MAX_GUIDE_PAGES: MAX_GUIDE_PAGES,
  GUIDE_FRESH_MS: GUIDE_FRESH_MS,
  isCacheablePage: isCacheablePage,
  isCacheableUrl: isCacheableUrl,
  strategyFor: strategyFor,
  extractStaticAssets: extractStaticAssets,
  isStorablePage: isStorablePage,
  isLoginRedirect: isLoginRedirect,
  cacheNames: cacheNames,
  obsoleteCaches: obsoleteCaches,
  isFresh: isFresh,
};

// Dans le service worker, les règles se lisent sur `self` ; dans Node
// (Vitest), par require().
if (typeof module !== "undefined" && module.exports) {
  module.exports = GRENIER_OFFLINE_RULES;
} else {
  self.GRENIER_OFFLINE_RULES = GRENIER_OFFLINE_RULES;
}
