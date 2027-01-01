// Service worker de Mon Petit Grenier : le mode hors ligne.
//
// But : chez un ami sans réseau, la ludothèque, les fiches de jeu, leur
// guide des règles et les livrets déjà ouverts restent consultables dans l'app installée.
//
// Principe, page par page :
//   - les pages de la liste blanche (sw-rules.js) : réseau d'abord, et la
//     dernière version reçue part en cache. Sans réseau, on sert le cache ;
//   - le guide des règles d'un jeu : copié d'un coup, page par page, quand
//     la page le demande (message « cache-guide ») ;
//   - toute autre page sans réseau : la page de repli /hors-ligne ;
//   - les fichiers de build (_next/static) : cache d'abord, ils ne
//     changent jamais à adresse égale ;
//   - les boîtes de jeu (/_next/image) : cache d'abord, avec un plafond ;
//   - les livrets PDF : réseau d'abord, repli sur la dernière copie ;
//   - jamais : POST, actions serveur, échanges du routeur de Next,
//     authentification, API, pages invitées /n/…
//
// Version : la page enregistre /sw.js?v=<numéro de build>. Chaque
// déploiement installe donc un nouveau service worker, qui efface les
// caches de l'ancien et recharge, en fond, les pages qu'il gardait.
//
// Vie privée : rien n'est gardé si la page renvoie vers la connexion, et
// tout est effacé dès qu'on arrive sur /login (déconnexion, session
// expirée). Les caches ne quittent jamais l'appareil.
//
// Enregistré seulement en production, par components/offline/offline-support.tsx.

importScripts("/sw-rules.js");

var R = self.GRENIER_OFFLINE_RULES;
var VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
var CACHES = R.cacheNames(VERSION);

// Sans réponse du serveur au bout de ce délai, on sert la copie gardée
// (réseau faible). Le téléchargement continue et met le cache à jour.
var NETWORK_TIMEOUT_MS = 6000;

// Une page gardée il y a moins de 2 minutes n'est pas rechargée quand la
// page signale une navigation (voir le message « cache-page »).
var FRESH_MS = 2 * 60 * 1000;
var cacheEpoch = 0;

// The only public exemption is the catalogue and neutral offline screen.
// Unknown/malformed/server-denied paths never acquire a cache permission.
function sensitive(url) {
  var path = new URL(url, self.location.origin).pathname;
  return path !== "/" && path !== R.OFFLINE_PAGE;
}
async function classify(url) {
  var path = new URL(url, self.location.origin);
  if (path.origin !== self.location.origin) return "denied";
  if (!sensitive(path.href)) return "allowed";
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, NETWORK_TIMEOUT_MS);
  try {
    var response;
    try {
      response = await fetch("/api/offline/classification?path=" + encodeURIComponent(path.pathname), {
        credentials: "same-origin", cache: "no-store", redirect: "manual", signal: controller.signal,
        headers: { Accept: "application/json" },
      });
    } catch {
      // Only a failed network request can use an already classified copy.
      // A server error, redirect, or classification timeout is a denial.
      return controller.signal.aborted ? "denied" : "unavailable";
    }
    if (!response.ok || response.redirected) return "denied";
    try {
      var data = await response.json();
      return data.allowed === true && data.policy === R.CLASSIFIED_POLICY ? "allowed" : "denied";
    } catch {
      return "denied";
    }
  } finally { clearTimeout(timer); }
}
async function erasePath(cacheName, url) {
  var cache = await caches.open(cacheName);
  var target = new URL(url, self.location.origin);
  for (var key of await cache.keys()) {
    var candidate = new URL(key.url);
    if (candidate.origin === target.origin && candidate.pathname === target.pathname) await cache.delete(key);
  }
}
function classifiedCopy(response) {
  return response && response.headers.get(R.CLASSIFIED_HEADER) === R.CLASSIFIED_POLICY ? response : undefined;
}


// ── Installation et activation ─────────────────────────────────────────

self.addEventListener("install", function (event) {
  event.waitUntil(
    refreshPage(R.OFFLINE_PAGE, { force: true })
      .then(function () {
        // La page de repli montre Griotte endormie : son image doit être
        // là sans réseau, même si aucun écran ne l'a encore affichée.
        return caches.open(CACHES.static).then(function (cache) {
          return cache.add(R.OFFLINE_IMAGE).catch(function () {});
        });
      })
      .then(function () {
        return self.skipWaiting();
      }),
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    (async function () {
      var names = await caches.keys();
      var obsolete = R.obsoleteCaches(names, VERSION);

      // Les pages gardées par l'ancienne version : on les rechargera
      // pour la nouvelle (leurs scripts ont changé avec le déploiement).
      var toRewarm = [];
      for (var i = 0; i < obsolete.length; i++) {
        if (obsolete[i].indexOf(R.CACHE_PREFIX + "pages-") !== 0) continue;
        var old = await caches.open(obsolete[i]);
        var keys = await old.keys();
        for (var j = keys.length - 1; j >= 0; j--) {
          if (toRewarm.indexOf(keys[j].url) === -1) toRewarm.push(keys[j].url);
        }
      }

      await Promise.all(
        obsolete.map(function (name) {
          return caches.delete(name);
        }),
      );
      await self.clients.claim();

      // Les plus récentes d'abord, une à la fois : pas de rafale au serveur.
      var list = toRewarm.slice(0, R.MAX_REWARM);
      for (var k = 0; k < list.length; k++) {
        await refreshPage(list[k], { force: true }).catch(function () {});
      }
    })(),
  );
});

// ── Messages de la page ────────────────────────────────────────────────

self.addEventListener("message", function (event) {
  var data = event.data || {};
  // Une navigation douce de Next ne passe pas par une requête de page :
  // la page nous signale donc chaque adresse visitée pour qu'on la garde.
  if (data.type === "cache-page" && typeof data.url === "string") {
    event.waitUntil(refreshPage(data.url, { force: false }).catch(function () {}));
  }
  // Tout un guide des règles, pour le hors ligne : on répond à la page
  // quand c'est fait, avec le nombre de pages gardées.
  if (data.type === "cache-guide" && typeof data.key === "string" && Array.isArray(data.urls)) {
    var source = event.source;
    event.waitUntil(
      cacheGuide(data.key, data.urls).then(function (count) {
        if (source) source.postMessage({ type: "guide-cached", key: data.key, count: count });
      }),
    );
  }
  // La page de connexion le demande : plus de session, plus de copies.
  if (data.type === "purge") event.waitUntil(purgeAll());
});

// Une copie de guide à la fois : naviguer de fiche en fiche redemande la
// même copie, qui se rejoint au lieu de repartir ; les guides d'une soirée
// passent l'un après l'autre, dans une seule file.
var guideRuns = Object.create(null);
var guideQueue = Promise.resolve();

/** Garde les pages d'un guide, une à la fois (pas de rafale au serveur). */
function cacheGuide(key, urls) {
  if (!guideRuns[key]) {
    guideRuns[key] = guideQueue = guideQueue.then(async function () {
      var list = urls.slice(0, R.MAX_GUIDE_PAGES);
      var kept = 0;
      for (var i = 0; i < list.length; i++) {
        try {
          await refreshPage(list[i], { force: false, freshMs: R.GUIDE_FRESH_MS });
          if (await matchPage(new URL(list[i], self.location.origin).href, { exact: true })) kept++;
        } catch {
          // Plus de réseau en cours de route : on garde ce qui est déjà là.
        }
      }
      return kept;
    }).finally(function () {
      delete guideRuns[key];
    });
  }
  return guideRuns[key];
}

// ── Requêtes ───────────────────────────────────────────────────────────

self.addEventListener("fetch", function (event) {
  var request = event.request;
  var strategy = R.strategyFor(
    {
      method: request.method,
      url: request.url,
      mode: request.mode,
      headers: {
        rsc: request.headers.get("RSC"),
        nextAction: request.headers.get("Next-Action"),
      },
    },
    self.location.origin,
  );

  if (strategy === "page") event.respondWith(handlePage(event));
  else if (strategy === "navigate") event.respondWith(handleNavigate(request));
  else if (strategy === "static") event.respondWith(cacheFirst(request, CACHES.static));
  else if (strategy === "image") event.respondWith(handleImage(request));
  else if (strategy === "asset") event.respondWith(staleWhileRevalidate(request));
  else if (strategy === "livret") event.respondWith(handleLivret(request));
  else if (strategy === "uncached") event.respondWith(fetch(request, {cache:"no-store"}));
  // "pass" : le navigateur s'en charge, comme sans service worker.
});

/** Page de la liste blanche : réseau d'abord, copie gardée sinon. */
function handlePage(event) {
  var request = event.request, url = request.url, epoch = cacheEpoch;
  var permission = classify(url).then(async function (value) {
    if (value === "denied") await erasePath(CACHES.pages, url);
    return value;
  });
  var copy;
  var network = permission.then(async function (allowed) {
    var response = await fetch(request, {cache:"no-store"});
    if (allowed === "allowed" && R.isStorablePage(describe(response))) copy = response.clone();
    return response;
  });
  var update = Promise.all([permission, network]).then(async function (values) {
    var allowed = values[0], response = values[1];
    if (R.isLoginRedirect(response)) return purgeAll();
    if (allowed === "allowed" && R.isStorablePage(describe(response))) {
      if (await classify(url) === "allowed" && epoch === cacheEpoch) {
        await storePage(url, copy, epoch);
      } else { if (copy && copy.body) void copy.body.cancel().catch(function () {}); await erasePath(CACHES.pages, url); }
    } else if (response.status !== 200 || response.redirected) await erasePath(CACHES.pages, url);
  });
  event.waitUntil(update.catch(function () {}));
  return (async function () {
    // No timeout fallback before classification has settled.
    var allowed = await permission;
    try {
      var winner = await Promise.race([network, timeout(NETWORK_TIMEOUT_MS)]);
      if (winner) return winner;
      var slow = allowed !== "denied" && epoch === cacheEpoch ? await matchPage(url) : undefined;
      return slow || (await network);
    } catch {
      var cached = allowed !== "denied" && epoch === cacheEpoch ? await matchPage(url) : undefined;
      return cached || (await offlinePage());
    }
  })();
}

/** Autre page : réseau seul, page de repli sans réseau. */
async function handleNavigate(request) {
  try {
    var response = await fetch(request,{cache:"no-store"});
    if (R.isLoginRedirect(response)) await purgeAll();
    return response;
  } catch {
    return offlinePage();
  }
}

/** Recharge une page de la liste blanche et la garde (sauf copie fraîche). */
async function refreshPage(url, options) {
  var absolute = new URL(url, self.location.origin);
  if (absolute.origin !== self.location.origin) return;
  var isOffline = absolute.pathname === R.OFFLINE_PAGE;
  if (!isOffline && !R.isCacheableUrl(absolute.href, self.location.origin)) return;

  var epoch = cacheEpoch;
  var permission = await classify(absolute.href);
  if (permission === "denied") {
    await erasePath(CACHES.pages, absolute.href);
    return;
  }
  if (permission !== "allowed") return;
  if (!options.force) {
    var current = await matchPage(absolute.href, { exact: true });
    var maxAge = options.freshMs || FRESH_MS;
    if (current && R.isFresh(current.headers.get(R.CACHED_AT_HEADER), Date.now(), maxAge)) {
      return;
    }
  }

  var response = await fetch(absolute.href, {
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "text/html" },
  });
  if (R.isLoginRedirect(response)) return purgeAll();
  if (R.isStorablePage(describe(response)) && await classify(absolute.href) === "allowed" && epoch === cacheEpoch)
    await storePage(absolute.href, response, epoch);
  else await erasePath(CACHES.pages, absolute.href);
}

/** Garde une page avec sa date, puis les fichiers de build qu'elle charge. */
async function storePage(url, response, epoch) {
  var html = await response.text();
  var headers = new Headers(response.headers);
  // Le corps est déjà décompressé : ces en-têtes mentiraient.
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.set(R.CACHED_AT_HEADER, new Date().toISOString());
  headers.set(R.CLASSIFIED_HEADER, R.CLASSIFIED_POLICY);
  if (epoch !== cacheEpoch) return;
  var cache = await caches.open(CACHES.pages);
  if (epoch !== cacheEpoch) return;
  await cache.put(url, new Response(html, { status: 200, headers: headers }));
  if (epoch !== cacheEpoch) { await cache.delete(url); return; }

  var assets = R.extractStaticAssets(html);
  var statics = await caches.open(CACHES.static);
  await Promise.all(
    assets.map(async function (path) {
      if (await statics.match(path)) return;
      try {
        var asset = await fetch(path);
        if (asset.ok) await statics.put(path, asset);
      } catch {
        // Un fichier manquant ne doit pas empêcher de garder la page.
      }
    }),
  );
}

/** La copie gardée d'une page : adresse exacte, ou la même page avec d'autres filtres. */
async function matchPage(url, options) {
  var candidate = new URL(url, self.location.origin);
  if (candidate.origin !== self.location.origin || (!R.isCacheableUrl(candidate.href,self.location.origin) && candidate.pathname !== R.OFFLINE_PAGE)) return undefined;
  var cache = await caches.open(CACHES.pages);
  var exact = await cache.match(url);
  if (classifiedCopy(exact)) return exact;
  if (options && options.exact) return undefined;
  return classifiedCopy(await cache.match(url, { ignoreSearch: true }));
}

async function offlinePage() {
  var cache = await caches.open(CACHES.pages);
  var page = await cache.match(R.OFFLINE_PAGE);
  return (
    classifiedCopy(page) ||
    new Response("Hors ligne : cette page n'a pas encore été ouverte sur cet appareil.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  );
}

async function cacheFirst(request, cacheName) {
  var cache = await caches.open(cacheName);
  var cached = await cache.match(request);
  if (cached) return cached;
  var response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  var cache = await caches.open(CACHES.static);
  var cached = await cache.match(request);
  var network = fetch(request)
    .then(async function (response) {
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })
    .catch(function () {
      return cached;
    });
  return cached || network;
}

async function handleImage(request) {
  var cache = await caches.open(CACHES.images);
  var cached = await cache.match(request);
  if (cached) return cached;
  var response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    await trim(cache, R.MAX_IMAGES);
  }
  return response;
}

async function handleLivret(request) {
  var cache = await caches.open(CACHES.livrets);
  var epoch = cacheEpoch, permission = await classify(request.url);
  if (permission === "denied") await erasePath(CACHES.livrets, request.url);
  try {
    var response = await fetch(request, {cache:"no-store"});
    if (R.isLoginRedirect(response)) await purgeAll();
    else if (permission === "allowed" && response.status === 200 && !response.redirected &&
      (response.headers.get("content-type") || "").startsWith("application/pdf") &&
      await classify(request.url) === "allowed" && epoch === cacheEpoch) {
      var body = await response.clone().arrayBuffer(), headers = new Headers(response.headers);
      headers.delete("content-encoding");
      headers.delete("content-length");
      headers.set(R.CLASSIFIED_HEADER, R.CLASSIFIED_POLICY);
      if (epoch === cacheEpoch) {
        await cache.put(request.url, new Response(body, {status:200, headers:headers}));
        if (epoch !== cacheEpoch) await cache.delete(request.url);
        else await trim(cache, R.MAX_LIVRETS);
      }
    } else if (response.status !== 206) await erasePath(CACHES.livrets, request.url);
    return response;
  } catch {
    var cached = permission !== "denied" && epoch === cacheEpoch ? classifiedCopy(await cache.match(request.url)) : undefined;
    return cached || offlinePage();
  }
}

/** Retire les plus anciennes entrées au-delà du plafond. */
async function trim(cache, max) {
  var keys = await cache.keys();
  for (var i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

/**
 * Efface tous les caches de l'app (déconnexion, session expirée), puis
 * remet la page de repli, qui ne contient rien de privé.
 */
async function purgeAll() {
  cacheEpoch++;
  var names = await caches.keys();
  await Promise.all(
    names
      .filter(function (name) {
        return name.indexOf(R.CACHE_PREFIX) === 0;
      })
      .map(function (name) {
        return caches.delete(name);
      }),
  );
  await refreshPage(R.OFFLINE_PAGE, { force: true }).catch(function () {});
}

/** Ce que les règles lisent d'une réponse. */
function describe(response) {
  return {
    status: response.status,
    redirected: response.redirected,
    contentType: response.headers.get("content-type"),
  };
}

function timeout(ms) {
  return new Promise(function (resolve) {
    setTimeout(function () {
      resolve(null);
    }, ms);
  });
}
