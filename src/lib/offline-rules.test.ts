// Règles du service worker (public/sw-rules.js) : quelle requête va dans
// quel cache. Le fichier est du JavaScript nu, chargé ici par require.

import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { CACHED_AT_HEADER, OFFLINE_CACHE_PREFIX } from "./offline";

type Strategy =
  | "page"
  | "navigate"
  | "static"
  | "asset"
  | "image"
  | "livret"
  | "pass"
  | "uncached";

type Rules = {
  OFFLINE_IMAGE: string;
  CACHE_PREFIX: string;
  CACHED_AT_HEADER: string;
  isCacheablePage(pathname: string): boolean;
  isCacheableUrl(href: string, origin?: string): boolean;
  strategyFor(
    request: {
      method: string;
      url: string;
      mode: string;
      headers: { rsc: string | null; nextAction: string | null };
    },
    origin: string,
  ): Strategy;
  extractStaticAssets(html: string): string[];
  isStorablePage(response: {
    status: number;
    redirected: boolean;
    contentType: string | null;
  }): boolean;
  isLoginRedirect(response: { redirected: boolean; url: string }): boolean;
  cacheNames(version: string): Record<"pages" | "static" | "images" | "livrets", string>;
  obsoleteCaches(names: string[], version: string): string[];
  isFresh(cachedAtIso: string | null, nowMs: number, maxAgeMs: number): boolean;
};

const rules = createRequire(import.meta.url)("../../public/sw-rules.js") as Rules;

const ORIGIN = "https://grenier.example";

function strategy(
  path: string,
  options: {
    method?: string;
    mode?: string;
    rsc?: string;
    nextAction?: string;
    origin?: string;
  } = {},
) {
  return rules.strategyFor(
    {
      method: options.method ?? "GET",
      url: `${options.origin ?? ORIGIN}${path}`,
      mode: options.mode ?? "navigate",
      headers: { rsc: options.rsc ?? null, nextAction: options.nextAction ?? null },
    },
    ORIGIN,
  );
}

describe("constantes partagées avec la page", () => {
  it("le préfixe et l'en-tête de date sont les mêmes des deux côtés", () => {
    expect(rules.CACHE_PREFIX).toBe(OFFLINE_CACHE_PREFIX);
    expect(rules.CACHED_AT_HEADER).toBe(CACHED_AT_HEADER);
  });
});

describe("isCacheablePage", () => {
  it.each(["/", "/library/abc123"])(
    "garde %s",
    (path) => expect(rules.isCacheablePage(path)).toBe(true),
  );

  it.each([
    "/library/new",
    "/library/abc123/edit",
    "/library/abc123/livrets",
    "/nights",
    "/settings",
    "/n/CODE",
    "/login",
  ])("ne garde pas %s", (path) => expect(rules.isCacheablePage(path)).toBe(false));

  it("garde le guide des règles du propriétaire, pas son import ni une recherche", () => {
    for (const path of [
      "/library/abc/guide",
      "/library/abc/guide/partie",
      "/library/abc/guide/fiche/amarrer",
      "/library/abc/guide/theme/actions",
      "/library/abc/guide/chemin/but",
    ]) {
      expect(rules.isCacheableUrl(path)).toBe(true);
    }
    expect(rules.isCacheableUrl("/library/abc/guide/fiche/amarrer?vue=detail")).toBe(true);
    expect(rules.isCacheableUrl("/library/abc/guide/importer")).toBe(false);
    expect(rules.isCacheableUrl("/library/abc/guide?q=pioche")).toBe(false);
    expect(rules.isCacheableUrl("/library/new/guide")).toBe(false);
    // Le guide d'un invité reste hors du cache, comme toute page /n/.
    expect(rules.isCacheableUrl("/n/CODE/jeux/abc/guide")).toBe(false);
  });
});

describe("strategyFor", () => {
  it("ludothèque et fiche : réseau d'abord avec copie", () => {
    expect(strategy("/")).toBe("page");
    expect(strategy("/?view=table")).toBe("page");
    expect(strategy("/library/abc")).toBe("page");
    expect(strategy("/library/abc/guide/fiche/amarrer")).toBe("page");
    expect(strategy("/library/abc/guide?q=pioche")).toBe("navigate");
  });

  it("une autre page : réseau seul, repli sur la page hors ligne", () => {
    expect(strategy("/nights")).toBe("navigate");
    expect(strategy("/settings")).toBe("navigate");
  });

  it("jamais de cache pour les actions, le routeur, l'auth et les invités", () => {
    expect(strategy("/", { method: "POST" })).toBe("pass");
    expect(strategy("/library/abc", { nextAction: "a1b2" })).toBe("pass");
    expect(strategy("/library/abc", { mode: "cors", rsc: "1" })).toBe("pass");
    expect(strategy("/library/abc?_rsc=x1", { mode: "cors" })).toBe("pass");
    expect(strategy("/login")).toBe("pass");
    expect(strategy("/setup")).toBe("pass");
    expect(strategy("/api/auth/session", { mode: "cors" })).toBe("pass");
    expect(strategy("/n/CODE")).toBe("pass");
    expect(strategy("/n/CODE/livrets/b1")).toBe("uncached");
    expect(strategy("/l/CODE/livrets/b1")).toBe("uncached");
    expect(strategy("/library/abc/guide/visuels/v1/asset")).toBe("uncached");
    expect(strategy("/n/CODE/revision", { mode: "cors" })).toBe("pass");
  });

  it("fichiers de build, icônes, boîtes et livrets", () => {
    expect(strategy("/_next/static/chunks/app.js", { mode: "no-cors" })).toBe("static");
    expect(strategy("/_next/image?url=https%3A%2F%2Fcf.geekdo-images.com%2Fcover.png&w=384&q=75", { mode: "no-cors" })).toBe("image");
    expect(strategy("/icon.svg", { mode: "no-cors" })).toBe("asset");
    expect(strategy("/pwa/icon-192.png", { mode: "no-cors" })).toBe("asset");
    expect(strategy("/mascotte/dodo.webp", { mode: "no-cors" })).toBe("asset");
    expect(rules.OFFLINE_IMAGE).toBe("/mascotte/club57/rassurer.webp");
    expect(strategy(rules.OFFLINE_IMAGE, { mode: "no-cors" })).toBe("asset");
    expect(strategy("/livrets/b1")).toBe("livret");
  });

  it("une autre origine ne passe jamais par le cache", () => {
    expect(strategy("/", { origin: "https://cf.geekdo-images.com" })).toBe("pass");
  });

  it("un fetch() de la page vers une adresse quelconque passe tel quel", () => {
    expect(strategy("/library/abc", { mode: "cors" })).toBe("pass");
  });
});

describe("extractStaticAssets", () => {
  it("trouve scripts, styles et polices, sans doublon", () => {
    const html = `
      <link rel="stylesheet" href="/_next/static/css/a1.css"/>
      <script src="/_next/static/chunks/main-1.js" async></script>
      <script>self.__next_f.push([1,"\\"/_next/static/chunks/page-2.js\\""])</script>
      <link rel="preload" href="/_next/static/media/font.woff2" as="font"/>
      <script src="/_next/static/chunks/main-1.js"></script>`;
    expect(rules.extractStaticAssets(html)).toEqual([
      "/_next/static/css/a1.css",
      "/_next/static/chunks/main-1.js",
      "/_next/static/chunks/page-2.js",
      "/_next/static/media/font.woff2",
    ]);
  });

  it("rien à garder dans une page sans fichier de build", () => {
    expect(rules.extractStaticAssets("<p>bonjour</p>")).toEqual([]);
  });
});

describe("isStorablePage", () => {
  it("garde une vraie page HTML", () => {
    expect(
      rules.isStorablePage({
        status: 200,
        redirected: false,
        contentType: "text/html; charset=utf-8",
      }),
    ).toBe(true);
  });

  it("refuse une redirection, une erreur ou autre chose que du HTML", () => {
    expect(
      rules.isStorablePage({ status: 200, redirected: true, contentType: "text/html" }),
    ).toBe(false);
    expect(
      rules.isStorablePage({ status: 500, redirected: false, contentType: "text/html" }),
    ).toBe(false);
    // Redirection d'une navigation : réponse opaque, statut 0.
    expect(
      rules.isStorablePage({ status: 0, redirected: false, contentType: null }),
    ).toBe(false);
    expect(
      rules.isStorablePage({ status: 200, redirected: false, contentType: "text/x-component" }),
    ).toBe(false);
  });
});

describe("isLoginRedirect", () => {
  it("reconnaît le renvoi vers la connexion", () => {
    expect(rules.isLoginRedirect({ redirected: true, url: `${ORIGIN}/login` })).toBe(true);
    expect(rules.isLoginRedirect({ redirected: true, url: `${ORIGIN}/` })).toBe(false);
    expect(rules.isLoginRedirect({ redirected: false, url: `${ORIGIN}/login` })).toBe(false);
  });
});

describe("caches et versions", () => {
  it("purge, à l'activation, les caches de l'ancienne version seulement", () => {
    const names = [
      "grenier-pages-old",
      "grenier-static-old",
      "grenier-pages-classified-v1-v2",
      "grenier-static-v2",
      "grenier-images",
      "grenier-images-public-v1",
      "grenier-livrets",
      "grenier-livrets-classified-v1",
      "autre-site",
    ];
    expect(rules.obsoleteCaches(names, "v2")).toEqual([
      "grenier-pages-old",
      "grenier-static-old",
      "grenier-images",
      "grenier-livrets",
    ]);
  });

  it("boîtes et livrets survivent aux déploiements", () => {
    expect(rules.cacheNames("v1").images).toBe(rules.cacheNames("v2").images);
    expect(rules.cacheNames("v1").livrets).toBe("grenier-livrets-classified-v1");
    expect(strategy("/_next/image?url=%2Flibrary%2Fabc%2Fguide%2Fvisuels%2F1%2Fhidden", {mode:"no-cors"})).toBe("uncached");
    expect(rules.cacheNames("v1").pages).not.toBe(rules.cacheNames("v2").pages);
  });

  it("une page gardée il y a peu n'est pas rechargée", () => {
    const now = Date.parse("2026-11-15T20:00:00Z");
    expect(rules.isFresh("2026-11-15T19:59:00Z", now, 120_000)).toBe(true);
    expect(rules.isFresh("2026-11-15T19:50:00Z", now, 120_000)).toBe(false);
    expect(rules.isFresh(null, now, 120_000)).toBe(false);
    expect(rules.isFresh("pas une date", now, 120_000)).toBe(false);
  });
});
