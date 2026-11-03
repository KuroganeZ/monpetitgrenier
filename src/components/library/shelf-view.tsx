// « La Bibliothèque » — étagères en bois, tranches cliquables, sortie 3D.
// V2 (10 améliorations + réalisme) :
//   - tranches dimensionnées par les données : largeur = durée, hauteur =
//     complexité (l'étagère se lit d'un coup d'œil)
//   - « Ranger par » : alphabétique / type (plaques laiton par étagère) /
//     note / couleur — extensions toujours collées à leur jeu de base
//   - « Surprends-moi » (sort une boîte au hasard parmi les filtrées),
//     Entrée dans la recherche sort la 1re correspondance
//   - deep-link ?jeu=<id> (ouverture auto + URL synchronisée)
//   - vitrine « à (re)sortir » au sommet du meuble (boîte de face)
//   - tranches parlantes : pastille dorée (note ≥ 4★), point clair
//     (jamais sorti) ; inclinaisons naturelles déterministes
//   - préchargement de la couverture au survol ; clavier ←/→ + Entrée,
//     focus rendu au rangement, panneau role=dialog, clic sur la boîte 3D
//     pour la ranger
//   - armoire : veinage bois (grain SVG feTurbulence inline), montants
//     latéraux, moulures ; fond : mur + plancher en lattes + ombre portée
//     du meuble
// Machine à états du vol 3D inchangée : idle → from → to → open → closing.

"use client";

import { formatStars } from "@/lib/rating";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Dices, Eye } from "lucide-react";
import { hueOf } from "@/components/game/game-placeholder";

export type ShelfGame = {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  /** Durée (max sinon min), null si inconnue. */
  time: number | null;
  complexity: number | null;
  /** Note perso 1-5, null si absente. */
  rating: number | null;
  /** Tag principal affiché sur la boîte / le panneau. */
  type: string;
  typeNames: string[];
  pitch: string | null;
  hasAid: boolean;
  description: string | null;
  imageUrl: string | null;
  neverPlayed: boolean;
  /** Extension d'un jeu de base : petite boîte, rangée à côté du parent. */
  isExtension: boolean;
  parentName: string | null;
};

type Phase = "idle" | "from" | "to" | "open" | "closing";
type Rect = { left: number; top: number; width: number; height: number };
type SortBy = "alpha" | "type" | "note" | "couleur";

/** Largeur intérieure utile d'une étagère (700 - padding - marges). */
const SHELF_INNER = 620;
const BOX_GAP = 9;
const CUBE = 320; // px — hauteur du cube 3D
const FLY_EASE = "cubic-bezier(.3,.75,.25,1)";

const FONT_SERIF = "var(--font-fraunces), serif";
const FONT_SANS = "var(--font-sans), sans-serif";

// Grain de bois : bruit fractal SVG inline (aucune ressource externe),
// posé en overlay très léger sur les surfaces boisées.
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E")`;
// Grain fin pour le plâtre du mur (fréquence plus basse = grumeaux plus larges).
const PLASTER = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.5' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23p)'/%3E%3C/svg%3E")`;

/** Profondeur réelle des caissons (px) — donne le volume 3D du meuble. */
const DEPTH = 46;

// Poussières en suspension dans le faisceau de la lampe. Positions et
// timings déterministes (pas de Math.random : hydratation SSR stable).
const DUST = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37) % 92 + 4}%`,
  bottom: `${(i * 23) % 62 + 8}%`,
  size: 1 + (i % 3),
  delay: `${(i * 1.7) % 12}s`,
  duration: `${13 + (i % 7) * 2}s`,
  drift: `${((i % 5) - 2) * 22}px`,
}));

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * Visuel déterministe d'une tranche. Les dimensions PARLENT :
 *   largeur ∝ durée (gros jeu = grosse boîte), hauteur ∝ complexité.
 * Un peu de bruit (hash du nom) pour le naturel ; extensions nettement
 * plus petites. Inclinaison subtile d'~1 boîte sur 7.
 */
function visualOf(g: ShelfGame) {
  const h = hueOf(g.name);
  const w = g.isExtension
    ? 19 + (h % 7)
    : g.time == null
      ? 32 + (h % 7)
      : clamp(26 + g.time * 0.18, 27, 54) + (h % 5);
  const ht = g.isExtension
    ? 102 + (h % 20)
    : g.complexity == null
      ? 158 + (h % 14)
      : clamp(140 + g.complexity * 12, 148, 190) + (h % 8);
  const tilt = h % 7 === 0 ? (h % 2 === 0 ? 1 : -1) * (0.6 + (h % 10) * 0.07) : 0;
  return {
    w: Math.round(w),
    h: Math.round(ht),
    tilt,
    art: `linear-gradient(160deg, hsl(${h} 45% 38%), hsl(${h} 50% 20%))`,
    ink: `hsl(${h} 35% 90%)`,
    acc: `hsl(${(h + 45) % 360} 70% 62%)`,
  };
}

function cxLabel(c: number): string {
  if (c < 1.7) return "Accessible";
  if (c < 2.6) return "Intermédiaire";
  if (c < 3.3) return "Confirmé";
  return "Expert";
}

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function ShelfView({
  games,
  typeOptions,
  featuredId,
  backHref = "/",
  filteredFrom = null,
  clearFiltersHref = "/shelf",
}: {
  games: ShelfGame[];
  typeOptions: string[];
  /** Jeu mis en vitrine (« à (re)sortir ») — boîte de face au sommet. */
  featuredId: string | null;
  /** « Vue classique » : la ludothèque, avec les mêmes filtres. */
  backHref?: string;
  /**
   * Taille de la collection quand les filtres de la ludothèque réduisent
   * l'étagère (null sinon) : l'en-tête dit « 8 sur 23 jeux ».
   */
  filteredFrom?: number | null;
  /** L'étagère sans les filtres de la ludothèque. */
  clearFiltersHref?: string;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [rect, setRect] = useState<Rect | null>(null);
  const [q, setQ] = useState("");
  const [fPl, setFPl] = useState<string | null>(null);
  const [fTime, setFTime] = useState<string | null>(null);
  const [fType, setFType] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortBy>("alpha");
  const [sound, setSound] = useState(true);
  const [reduced, setReduced] = useState(false);
  // Ratio largeur/hauteur de la couverture BGG du jeu sorti — mesuré au
  // clic pour dimensionner la boîte 3D comme la vraie boîte.
  const [coverRatio, setCoverRatio] = useState(1);

  const caseRef = useRef<HTMLDivElement>(null);
  const boxRefs = useRef(new Map<string, HTMLButtonElement>());
  const preloadedRef = useRef(new Set<string>());
  const acRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fitRef = useRef({ s: 1, rx: 0, ry: 0 });
  const reducedRef = useRef(false);
  const selRef = useRef<string | null>(null);
  useEffect(() => {
    selRef.current = sel;
  }, [sel]);

  // Préférences persistées (son, tri) + reduced-motion. setTimeout :
  // applique hors du corps de l'effect (règle react-hooks).
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    reducedRef.current = prefersReduced;
    const savedSound = window.localStorage.getItem("mpg_shelf_sound");
    const savedSort = window.localStorage.getItem("mpg_shelf_sort");
    const t = setTimeout(() => {
      if (prefersReduced) setReduced(true);
      if (savedSound != null) setSound(savedSound === "1");
      if (
        savedSort === "alpha" ||
        savedSort === "type" ||
        savedSort === "note" ||
        savedSort === "couleur"
      ) {
        setSortBy(savedSort);
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const applyCase = () => {
      const el = caseRef.current;
      if (!el) return;
      const { s, rx, ry } = fitRef.current;
      el.style.transform = `scale(${s}) rotateX(${rx}deg) rotateY(${ry}deg)`;
    };
    const fit = () => {
      const el = caseRef.current;
      const sc = el?.parentElement;
      if (!el || !sc) return;
      fitRef.current.s = Math.min(
        1,
        (sc.clientHeight - 30) / (el.offsetHeight + 40),
        (sc.clientWidth - 60) / (el.offsetWidth + 30),
      );
      applyCase();
    };
    const onMove = (e: MouseEvent) => {
      if (selRef.current || reducedRef.current) return;
      fitRef.current.ry = (e.clientX / window.innerWidth - 0.5) * 7;
      fitRef.current.rx = (e.clientY / window.innerHeight - 0.5) * -4;
      applyCase();
    };
    window.addEventListener("resize", fit);
    window.addEventListener("mousemove", onMove);
    fit();
    const t = setTimeout(fit, 300);
    // La hauteur de scène change SANS resize de fenêtre : la barre de
    // filtres se replie sur 2-3 lignes selon la longueur des noms de type,
    // les polices arrivent, la vitrine charge sa couverture. Sans ça le
    // scale reste calculé sur l'ancienne mise en page et le meuble
    // dépasse du conteneur `overflow: hidden` — les étagères basses
    // disparaissent purement et simplement.
    const ro = new ResizeObserver(fit);
    const caseEl = caseRef.current;
    if (caseEl) {
      ro.observe(caseEl);
      if (caseEl.parentElement) ro.observe(caseEl.parentElement);
    }
    // Ceintures et bretelles : les polices (Fraunces) et la couverture de
    // la vitrine changent la hauteur du meuble après le premier calcul.
    document.fonts?.ready.then(fit).catch(() => {});
    window.addEventListener("load", fit);
    return () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("load", fit);
      clearTimeout(t);
      ro.disconnect();
    };
  }, []);

  // Sons WebAudio synthétiques (aucun fichier).
  function sfx(kind: "open" | "close") {
    if (!sound || reducedRef.current) return;
    try {
      const ac = (acRef.current ??= new AudioContext());
      if (ac.state === "suspended") void ac.resume();
      const t = ac.currentTime;
      const woosh = (f0: number, f1: number, dur: number, vol: number) => {
        const len = Math.floor(ac.sampleRate * dur);
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const bp = ac.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 1.1;
        bp.frequency.setValueAtTime(f0, t);
        bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
        const g = ac.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(bp).connect(g).connect(ac.destination);
        src.start(t);
      };
      const knock = (at: number, vol: number) => {
        const o = ac.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(120, t + at);
        o.frequency.exponentialRampToValueAtTime(55, t + at + 0.09);
        const g = ac.createGain();
        g.gain.setValueAtTime(vol, t + at);
        g.gain.exponentialRampToValueAtTime(0.001, t + at + 0.14);
        o.connect(g).connect(ac.destination);
        o.start(t + at);
        o.stop(t + at + 0.16);
      };
      if (kind === "open") {
        woosh(350, 1100, 0.45, 0.35);
        knock(0.6, 0.3);
      } else {
        woosh(900, 320, 0.32, 0.25);
        knock(0.48, 0.35);
      }
    } catch {
      /* WebAudio indisponible : silence, jamais bloquant */
    }
  }

  function preload(g: ShelfGame) {
    if (!g.imageUrl || preloadedRef.current.has(g.id)) return;
    preloadedRef.current.add(g.id);
    new Image().src = g.imageUrl;
  }

  function pick(g: ShelfGame, el: HTMLElement) {
    if (selRef.current) return;
    const r = el.getBoundingClientRect();
    sfx("open");
    // Boîte 3D au ratio de la couverture (mesure quasi instantanée : image
    // préchargée au survol / déjà en cache). Défaut carré en attendant.
    setCoverRatio(1);
    if (g.imageUrl) {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          setCoverRatio(
            Math.min(1.45, Math.max(0.65, img.naturalWidth / img.naturalHeight)),
          );
        }
      };
      img.src = g.imageUrl;
    }
    setSel(g.id);
    setRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    setPhase("from");
    window.history.replaceState(null, "", `/shelf?jeu=${g.id}`);
    requestAnimationFrame(() => requestAnimationFrame(() => setPhase("to")));
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(
      () => setPhase("open"),
      reducedRef.current ? 0 : 660,
    );
  }

  function close() {
    const prev = selRef.current;
    if (!prev || phase === "closing") return;
    sfx("close");
    setPhase("closing");
    window.history.replaceState(null, "", "/shelf");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(
      () => {
        setSel(null);
        setPhase("idle");
        setRect(null);
        // Focus rendu à la boîte rangée (navigation clavier fluide).
        boxRefs.current.get(prev)?.focus();
      },
      reducedRef.current ? 0 : 580,
    );
  }
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  function openById(id: string) {
    const g = games.find((x) => x.id === id);
    const el = boxRefs.current.get(id);
    if (g && el) pick(g, el);
  }
  const openByIdRef = useRef(openById);
  useEffect(() => {
    openByIdRef.current = openById;
  });

  // Deep-link ?jeu=<id> : ouverture auto après l'animation d'apparition.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("jeu");
    if (!id) return;
    const t = setTimeout(() => openByIdRef.current(id), 750);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Flèches ←/→ : parcours des tranches au clavier (roving focus).
  function onCaseKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const el = caseRef.current;
    if (!el) return;
    const boxes = [...el.querySelectorAll<HTMLButtonElement>(".shelf-box")];
    const i = boxes.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const next = boxes[clamp(i + (e.key === "ArrowRight" ? 1 : -1), 0, boxes.length - 1)];
    next?.focus();
  }

  function toggleSound() {
    const next = !sound;
    setSound(next);
    window.localStorage.setItem("mpg_shelf_sound", next ? "1" : "0");
  }
  function changeSort(s: SortBy) {
    setSortBy(s);
    window.localStorage.setItem("mpg_shelf_sort", s);
  }

  // ---- Filtres ----
  const match = (g: ShelfGame): boolean => {
    if (q && !norm(g.name).includes(norm(q))) return false;
    if (fPl) {
      if (fPl === "5+") {
        if (g.maxPlayers < 5) return false;
      } else {
        const n = Number(fPl);
        if (!(g.minPlayers <= n && n <= g.maxPlayers)) return false;
      }
    }
    if (g.time != null) {
      if (fTime === "court" && g.time > 30) return false;
      if (fTime === "moyen" && (g.time <= 30 || g.time > 60)) return false;
      if (fTime === "long" && g.time <= 60) return false;
    }
    if (fType && !g.typeNames.includes(fType)) return false;
    return true;
  };

  function surprise() {
    const pool = games.filter((g) => match(g) && !g.isExtension);
    if (pool.length === 0) return;
    const g = pool[Math.floor(Math.random() * pool.length)];
    openById(g.id);
  }

  function onSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    const first = games.find((g) => match(g));
    if (first) openById(first.id);
  }

  // ---- Tri + étagères ----
  // Unités = jeu de base + ses extensions (les props arrivent dans cet
  // ordre) : le tri déplace les unités entières, une extension ne quitte
  // jamais son jeu.
  const shelves = useMemo(() => {
    type Unit = { base: ShelfGame; all: ShelfGame[] };
    const units: Unit[] = [];
    for (const g of games) {
      if (g.isExtension && units.length > 0 && units[units.length - 1].base.name === g.parentName) {
        units[units.length - 1].all.push(g);
      } else {
        units.push({ base: g, all: [g] });
      }
    }
    const key: Record<SortBy, (u: Unit) => string | number> = {
      alpha: (u) => norm(u.base.name),
      type: (u) => `${norm(u.base.type)}|${norm(u.base.name)}`,
      note: (u) => -(u.base.rating ?? -1),
      couleur: (u) => hueOf(u.base.name),
    };
    const k = key[sortBy];
    const sorted = [...units].sort((a, b) => {
      const ka = k(a);
      const kb = k(b);
      return ka < kb ? -1 : ka > kb ? 1 : norm(a.base.name) < norm(b.base.name) ? -1 : 1;
    });
    // La vitrine retire sa boîte des étagères (elle est exposée au sommet).
    const flat = sorted.flatMap((u) => u.all).filter((g) => g.id !== featuredId);
    const out: ShelfGame[][] = [];
    let row: ShelfGame[] = [];
    let width = 0;
    for (const g of flat) {
      const w = visualOf(g).w + BOX_GAP;
      if (width + w > SHELF_INNER && row.length > 0) {
        out.push(row);
        row = [];
        width = 0;
      }
      row.push(g);
      width += w;
    }
    if (row.length > 0) out.push(row);
    return out;
  }, [games, sortBy, featuredId]);

  const featured = featuredId
    ? (games.find((g) => g.id === featuredId) ?? null)
    : null;

  const count = games.filter(match).length;
  const S = sel ? (games.find((g) => g.id === sel) ?? null) : null;
  const SV = S ? visualOf(S) : null;
  const atRest = phase === "to" || phase === "open";
  const open = phase === "open";
  const dur = reduced ? "0s" : undefined;

  const W = Math.round(CUBE * coverRatio);

  let flyStyle: React.CSSProperties = {};
  let cubeStyle: React.CSSProperties = {};
  if (S && SV && rect) {
    const fx = rect.left + rect.width / 2;
    const fy = rect.top + rect.height / 2;
    const fs = Math.max(0.1, rect.height / CUBE);
    const tx = window.innerWidth * 0.33;
    const ty = window.innerHeight * 0.53;
    const ts = Math.min(
      1.45,
      (window.innerHeight * 0.52) / CUBE,
      (window.innerWidth * 0.34) / Math.max(CUBE, W),
    );
    const x = atRest ? tx : fx;
    const y = atRest ? ty : fy;
    const s = atRest ? ts : fs;
    const rot = atRest ? 24 : 86;
    const rx = atRest ? -7 : 0;
    flyStyle = {
      position: "fixed",
      left: 0,
      top: 0,
      zIndex: 50,
      cursor: open ? "pointer" : undefined,
      pointerEvents: open ? "auto" : "none",
      perspective: 1300,
      transform: `translate(${x}px,${y}px) scale(${s})`,
      transition: `transform ${dur ?? ".62s"} ${FLY_EASE}`,
      willChange: "transform",
    };
    cubeStyle = {
      position: "absolute",
      left: 0,
      top: 0,
      width: CUBE,
      height: CUBE,
      transform: `translate(-50%,-50%) rotateY(${rot}deg) rotateX(${rx}deg)`,
      transformStyle: "preserve-3d",
      transition: `transform ${dur ?? ".62s"} ${FLY_EASE}`,
    };
  }

  /** Tranche (spine) d'un jeu — partagé étagères / rendu commun. */
  function SpineBox({ g, lean = 0 }: { g: ShelfGame; lean?: number }) {
    const v = visualOf(g);
    const hidden = sel === g.id && phase !== "idle";
    const ok = match(g);
    // Profondeur dans le caisson : les boîtes ne sont pas alignées au
    // cordeau (comme en vrai). Le wrapper porte le translateZ — le bouton
    // garde son animation `rise` (qui écraserait un transform posé ici).
    // Z positif, mesuré depuis le fond du caisson : entre +27 et +41 pour
    // une profondeur de 46, donc bien dedans sans dépasser du dormant.
    const z = DEPTH - 5 - (hueOf(g.name) % 14);
    return (
      <div style={{ transform: `translateZ(${z}px)`, transformStyle: "preserve-3d" }}>
      <button
        type="button"
        ref={(el) => {
          if (el) boxRefs.current.set(g.id, el);
          else boxRefs.current.delete(g.id);
        }}
        onClick={(e) => pick(g, e.currentTarget)}
        onMouseEnter={() => preload(g)}
        onFocus={() => preload(g)}
        // La marque du bas (« 2–4 », « EXT ») est dessinée en CSS
        // (.shelf-mark) : son contenu est ici, dans le nom du bouton.
        aria-label={`Sortir ${g.name} de l'étagère${
          g.isExtension
            ? " (extension)"
            : g.minPlayers === g.maxPlayers
              ? `, ${g.minPlayers} joueurs`
              : `, ${g.minPlayers} à ${g.maxPlayers} joueurs`
        }`}
        className="shelf-box focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mustard-400"
        style={{ padding: 0, border: "none", background: "none", opacity: hidden ? 0 : ok ? 1 : 0.15, filter: ok ? "none" : "grayscale(.7) brightness(.6)", cursor: "pointer", transition: "opacity .3s, filter .3s", animation: "rise .55s cubic-bezier(.2,.8,.3,1) both" }}
      >
        <span
          style={{
            ["--tilt" as string]: `${lean || v.tilt}deg`,
            width: v.w,
            height: v.h,
            position: "relative",
            background: v.art,
            borderRadius: "2px 3px 1px 2px",
            boxShadow: "inset 2px 0 4px rgba(255,255,255,.14), inset -2px 0 5px rgba(0,0,0,.4), 3px 5px 12px rgba(0,0,0,.5)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: g.isExtension ? "6px 0" : "9px 0",
            boxSizing: "border-box",
            transform: `rotate(${lean || v.tilt}deg)`,
            transformOrigin: lean ? "bottom left" : "bottom center",
          }}
        >
          <span aria-hidden style={{ width: "56%", height: g.isExtension ? 2 : 3, background: v.acc, borderRadius: 2, opacity: 0.9 }} />
          {/* Tranches parlantes : ★ dorée (note ≥ 4 étoiles, 8 en
              demi-étoiles), point clair (jamais
              sorti). Discret — 4-5 px. */}
          {(g.rating ?? 0) >= 8 || g.neverPlayed ? (
            <span aria-hidden style={{ position: "absolute", top: g.isExtension ? 12 : 18, display: "flex", gap: 3 }}>
              {(g.rating ?? 0) >= 8 ? (
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#f2c24e", boxShadow: "0 0 4px rgba(242,194,78,.8)" }} />
              ) : null}
              {g.neverPlayed ? (
                <span style={{ width: 4, height: 4, borderRadius: "50%", background: "rgba(240,235,220,.85)" }} />
              ) : null}
            </span>
          ) : null}
          <span style={{ writingMode: "vertical-rl", font: `700 ${g.isExtension ? 9.5 : 12}px ${FONT_SANS}`, color: v.ink, letterSpacing: ".06em", maxHeight: g.isExtension ? 82 : 124, overflow: "hidden", whiteSpace: "nowrap" }}>
            {g.name}
          </span>
          <span
            className="shelf-mark"
            data-mark={
              g.isExtension
                ? "EXT"
                : g.minPlayers === g.maxPlayers
                  ? g.minPlayers
                  : `${g.minPlayers}–${g.maxPlayers}`
            }
            style={{ font: `800 7.5px ${FONT_SANS}`, color: v.acc, letterSpacing: ".08em" }}
          />
        </span>
      </button>
      </div>
    );
  }

  return (
    <div
      style={{ height: "100vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "radial-gradient(120% 70% at 28% 0%, #2c1c11 0%, #1a1009 55%, #100903 100%)", fontFamily: FONT_SANS }}
    >

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "20px 38px 8px", position: "relative", zIndex: 5, flexWrap: "wrap" }}>
        <div style={{ marginRight: "auto" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
            <h1 style={{ margin: 0, font: `400 27px ${FONT_SERIF}`, color: "#f2e2c2" }}>
              La Bibliothèque
            </h1>
            <Link href={backHref} className="transition hover:opacity-80" style={{ display: "inline-flex", alignItems: "center", gap: 5, font: `700 11.5px ${FONT_SANS}`, color: "#a98d68" }}>
              <ArrowLeft size={13} />
              Vue classique
            </Link>
          </div>
          <div style={{ font: `600 12px ${FONT_SANS}`, color: "#a98d68", marginTop: 3 }}>
            {filteredFrom != null ? (
              <>
                {games.length} sur {filteredFrom} jeux · filtres de la
                ludothèque ·{" "}
                <Link href={clearFiltersHref} className="underline underline-offset-2 transition hover:opacity-80" style={{ color: "#f0c684" }}>
                  Tout afficher
                </Link>
              </>
            ) : (
              <>
                {games.length} jeu{games.length > 1 ? "x" : ""} de société ·
                cliquez sur une tranche pour sortir la boîte
              </>
            )}
          </div>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onSearchKeyDown}
          placeholder="Rechercher un jeu…"
          aria-label="Rechercher un jeu (Entrée sort la première correspondance)"
          style={{ width: 230, padding: "9px 15px", borderRadius: 999, border: "1px solid rgba(240,215,170,.22)", background: "rgba(255,255,255,.05)", color: "#f0dfc0", font: `600 13px ${FONT_SANS}`, outline: "none" }}
        />
        <button
          type="button"
          onClick={surprise}
          title="Sortir une boîte au hasard (parmi les filtres actifs)"
          style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "9px 16px", borderRadius: 999, font: `700 12px ${FONT_SANS}`, cursor: "pointer", border: "1px solid rgba(240,215,170,.26)", background: "rgba(201,138,60,.18)", color: "#f0c684", transition: "all .2s" }}
        >
          <Dices size={14} />
          Surprends-moi
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          style={{ padding: "9px 16px", borderRadius: 999, font: `700 12px ${FONT_SANS}`, cursor: "pointer", border: "1px solid rgba(240,215,170,.26)", background: sound ? "rgba(201,138,60,.25)" : "rgba(255,255,255,.04)", color: sound ? "#f0c684" : "#8f7454", transition: "all .2s" }}
        >
          {sound ? "♪ Son activé" : "♪ Son coupé"}
        </button>
      </div>

      {/* Filtres + rangement */}
      <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap", padding: "6px 38px 12px", position: "relative", zIndex: 5 }}>
        <FilterGroup label="Joueurs">
          <Chip label="Tous" on={!fPl} onClick={() => setFPl(null)} />
          {["2", "3", "4", "5+"].map((v) => (
            <Chip key={v} label={v} on={fPl === v} onClick={() => setFPl(fPl === v ? null : v)} />
          ))}
        </FilterGroup>
        <FilterGroup label="Durée">
          <Chip label="Toutes" on={!fTime} onClick={() => setFTime(null)} />
          <Chip label="≤ 30 min" on={fTime === "court"} onClick={() => setFTime(fTime === "court" ? null : "court")} />
          <Chip label="30–60 min" on={fTime === "moyen"} onClick={() => setFTime(fTime === "moyen" ? null : "moyen")} />
          <Chip label="60 min +" on={fTime === "long"} onClick={() => setFTime(fTime === "long" ? null : "long")} />
        </FilterGroup>
        {typeOptions.length > 0 ? (
          <FilterGroup label="Type">
            <Chip label="Tous" on={!fType} onClick={() => setFType(null)} />
            {typeOptions.map((v) => (
              <Chip key={v} label={shortType(v)} full={v} on={fType === v} onClick={() => setFType(fType === v ? null : v)} />
            ))}
          </FilterGroup>
        ) : null}
        <FilterGroup label="Ranger par">
          <Chip label="A→Z" on={sortBy === "alpha"} onClick={() => changeSort("alpha")} />
          <Chip label="Type" on={sortBy === "type"} onClick={() => changeSort("type")} />
          <Chip label="Note" on={sortBy === "note"} onClick={() => changeSort("note")} />
          <Chip label="Couleur" on={sortBy === "couleur"} onClick={() => changeSort("couleur")} />
        </FilterGroup>
        <span style={{ marginLeft: "auto", font: `700 12px ${FONT_SANS}`, color: "#a98d68" }}>
          {count} / {games.length} jeu{games.length > 1 ? "x" : ""}
        </span>
      </div>

      {/* ===================== LA PIÈCE =====================
          Mur et parquet sont de vrais plans 3D (translateZ / rotateX) : la
          parallaxe fait glisser le meuble contre le mur, et les boîtes
          contre le fond de leur caisson. C'est ce décalage qui donne la
          sensation d'être devant un meuble, pas devant une image. */}
      <div style={{ flex: 1, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", perspective: 1500, perspectiveOrigin: "50% 44%" }}>
        {/* Mur du fond : peinture chaude + plâtre granuleux + salissure
            d'angle. Repoussé à 520px : il glisse à la parallaxe. */}
        <div aria-hidden style={{ position: "absolute", inset: 0, transform: "translateZ(-520px) scale(1.42)", background: "radial-gradient(120% 90% at 26% 8%, #5a4130 0%, #3a2819 46%, #241608 100%)", pointerEvents: "none" }}>
          <div style={{ position: "absolute", inset: 0, backgroundImage: PLASTER, opacity: 0.22, mixBlendMode: "overlay" }} />
          <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(90deg, rgba(0,0,0,.05) 0 1px, transparent 1px 62px)" }} />
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(150% 100% at 50% 120%, rgba(0,0,0,.55), transparent 60%)" }} />
        </div>

        {/* Cadre au mur (décor de maison) */}
        <div aria-hidden className="room-decor" style={{ position: "absolute", left: "9%", top: "12%", width: 132, height: 168, transform: "translateZ(-500px) scale(1.4)", pointerEvents: "none" }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: 2, background: "linear-gradient(150deg, #6b4a26, #3a2612)", boxShadow: "0 10px 22px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,225,180,.3)", padding: 9 }}>
            <div style={{ width: "100%", height: "100%", background: "linear-gradient(170deg, #2f4a52, #14262e 60%, #0d1a20)", boxShadow: "inset 0 2px 10px rgba(0,0,0,.6)" }} />
          </div>
        </div>

        {/* Plinthe (jonction mur / sol) */}
        <div aria-hidden style={{ position: "absolute", left: "-30%", right: "-30%", top: "63%", height: 30, transform: "translateZ(-518px) scale(1.42)", background: "linear-gradient(180deg, #6d4926 0%, #4d3218 45%, #2e1c0c 100%)", boxShadow: "0 -2px 6px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,225,180,.28)", pointerEvents: "none" }} />

        {/* Parquet : plan basculé à l'horizontale, lames + joints + reflet
            de la lampe. Le tapis est SON enfant → même perspective. */}
        <div aria-hidden style={{ position: "absolute", left: "-60%", right: "-60%", top: "63%", height: 1500, transformOrigin: "50% 0%", transform: "translateZ(-518px) rotateX(86deg)", background: "repeating-linear-gradient(90deg, rgba(0,0,0,.35) 0 2px, transparent 2px 104px), repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 2px, transparent 2px 240px), linear-gradient(180deg, #6b4423 0%, #533116 30%, #3a2110 70%, #24140a 100%)", pointerEvents: "none" }}>
          <div style={{ position: "absolute", inset: 0, backgroundImage: GRAIN, opacity: 0.16, mixBlendMode: "overlay" }} />
          {/* Reflet chaud de la lampe sur le vernis */}
          <div style={{ position: "absolute", left: "34%", top: 0, width: 420, height: 900, background: "radial-gradient(ellipse at 50% 0%, rgba(255,196,120,.20), transparent 62%)" }} />
          {/* Tapis */}
          <div style={{ position: "absolute", left: "50%", top: 330, width: 1180, height: 760, transform: "translateX(-50%)", borderRadius: "50%", background: "radial-gradient(ellipse at center, #6d2f2a 0%, #57231f 52%, #3d1714 78%, #2b0f0d 100%)", boxShadow: "0 0 60px rgba(0,0,0,.5)" }}>
            <div style={{ position: "absolute", inset: "9%", borderRadius: "50%", border: "10px solid rgba(214,168,96,.22)" }} />
            <div style={{ position: "absolute", inset: "20%", borderRadius: "50%", border: "4px solid rgba(214,168,96,.16)" }} />
            <div style={{ position: "absolute", inset: 0, borderRadius: "50%", backgroundImage: GRAIN, opacity: 0.2, mixBlendMode: "overlay" }} />
          </div>
        </div>

        {/* Lampadaire : c'est lui qui « explique » la lumière de la scène */}
        <div aria-hidden className="room-decor" style={{ position: "absolute", left: "6%", bottom: 40, width: 150, height: 420, pointerEvents: "none", zIndex: 2 }}>
          <div className="lamp-glow" style={{ position: "absolute", left: -170, top: -70, width: 470, height: 470, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,186,104,.30), transparent 62%)" }} />
          {/* Faisceau conique */}
          <div style={{ position: "absolute", left: 6, top: 74, width: 260, height: 340, background: "linear-gradient(185deg, rgba(255,198,124,.20), rgba(255,190,110,.03) 62%, transparent)", clipPath: "polygon(34% 0, 66% 0, 100% 100%, 0 100%)", filter: "blur(6px)" }} />
          {/* Abat-jour */}
          <div style={{ position: "absolute", left: 26, top: 44, width: 110, height: 76, background: "linear-gradient(180deg, #e8c081, #a8763a)", clipPath: "polygon(20% 0, 80% 0, 100% 100%, 0 100%)", boxShadow: "0 0 34px rgba(255,196,120,.55)" }} />
          {/* Pied + socle */}
          <div style={{ position: "absolute", left: 76, top: 118, width: 6, height: 250, background: "linear-gradient(90deg, #4a3a26, #211a11 60%, #120d08)" }} />
          <div style={{ position: "absolute", left: 50, bottom: 6, width: 60, height: 12, borderRadius: "50%", background: "linear-gradient(180deg, #3a2c1c, #17110a)", boxShadow: "0 6px 14px rgba(0,0,0,.6)" }} />
        </div>

        {/* Plante en pot */}
        <div aria-hidden className="room-decor" style={{ position: "absolute", right: "7%", bottom: 48, width: 170, height: 260, pointerEvents: "none", zIndex: 2 }}>
          {[-38, -18, 0, 20, 40].map((deg, i) => (
            <div
              key={deg}
              style={{ position: "absolute", left: 74, bottom: 74, width: 20, height: 130 - Math.abs(deg) * 0.9, transformOrigin: "bottom center", transform: `rotate(${deg}deg)`, borderRadius: "50% 50% 40% 40% / 60% 60% 40% 40%", background: `linear-gradient(180deg, hsl(${118 + i * 7} 26% ${30 - i * 2}%), hsl(${112 + i * 6} 30% 14%))`, boxShadow: "inset 0 0 8px rgba(0,0,0,.4)" }}
            />
          ))}
          <div style={{ position: "absolute", left: 46, bottom: 0, width: 78, height: 82, background: "linear-gradient(180deg, #8a5330, #4e2c15)", clipPath: "polygon(10% 0, 90% 0, 78% 100%, 22% 100%)", boxShadow: "0 10px 20px rgba(0,0,0,.55), inset 3px 0 8px rgba(255,215,170,.18)" }} />
        </div>

        {/* Poussières en suspension */}
        <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 3 }}>
          {DUST.map((d, i) => (
            <span
              key={i}
              className="dust"
              style={{ position: "absolute", left: d.left, bottom: d.bottom, width: d.size, height: d.size, borderRadius: "50%", background: "rgba(255,226,178,.85)", ["--drift" as string]: d.drift, animationDelay: d.delay, animationDuration: d.duration }}
            />
          ))}
        </div>

        {/* Ombre de contact du meuble sur le parquet */}
        <div aria-hidden style={{ position: "absolute", left: "50%", bottom: "22%", width: 820, height: 60, transform: "translateX(-50%)", background: "radial-gradient(ellipse at center, rgba(0,0,0,.65), transparent 72%)", filter: "blur(10px)", pointerEvents: "none", zIndex: 1 }} />

        {/* ===================== LE MEUBLE ===================== */}
        <div
          ref={caseRef}
          onKeyDown={onCaseKeyDown}
          style={{ width: 700, position: "relative", zIndex: 4, transformStyle: "preserve-3d", background: "linear-gradient(90deg, rgba(0,0,0,.10) 0 2px, transparent 2px 46px), repeating-linear-gradient(178deg, rgba(0,0,0,.05) 0 1px, transparent 1px 7px), linear-gradient(180deg, #8a5931 0%, #6b4423 34%, #52321a 68%, #3f2611 100%)", borderRadius: "8px 8px 4px 4px", padding: "22px 26px 6px", boxShadow: "0 44px 90px rgba(0,0,0,.75), 0 10px 26px rgba(0,0,0,.5), inset 0 2px 0 rgba(255,225,180,.26)", transition: "transform .25s ease-out" }}
        >
          {/* Grain de bois sur toute l'armoire */}
          <div aria-hidden style={{ position: "absolute", inset: 0, borderRadius: "8px 8px 4px 4px", backgroundImage: GRAIN, opacity: 0.12, mixBlendMode: "overlay", pointerEvents: "none" }} />
          {/* Montants latéraux (profondeur) — au nu de l'ouverture des
              caissons (+DEPTH), sinon ils passeraient derrière elle. */}
          <div aria-hidden style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 10, transform: `translateZ(${DEPTH}px)`, background: "linear-gradient(90deg, rgba(255,220,170,.16), rgba(0,0,0,.28))", borderRadius: "8px 0 0 4px", pointerEvents: "none" }} />
          <div aria-hidden style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 10, transform: `translateZ(${DEPTH}px)`, background: "linear-gradient(270deg, rgba(255,220,170,.10), rgba(0,0,0,.32))", borderRadius: "0 8px 4px 0", pointerEvents: "none" }} />
          {/* Corniche moulurée (double bandeau) */}
          <div aria-hidden style={{ position: "absolute", left: -14, right: -14, top: -17, height: 12, transform: `translateZ(${DEPTH}px)`, background: "linear-gradient(180deg, #96633a, #6b4423)", borderRadius: 4, boxShadow: "0 2px 4px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,228,185,.35)" }} />
          <div aria-hidden style={{ position: "absolute", left: -10, right: -10, top: -7, height: 10, transform: `translateZ(${DEPTH}px)`, background: "linear-gradient(180deg, #8f5d32, #5e3a1e)", boxShadow: "0 4px 8px rgba(0,0,0,.45)" }} />

          {/* Vitrine « à (re)sortir » : une boîte de face sur son présentoir */}
          {featured ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "2px 0 12px", position: "relative", transformStyle: "preserve-3d", transform: `translateZ(${DEPTH}px)` }}>
              <button
                type="button"
                ref={(el) => {
                  if (el) boxRefs.current.set(featured.id, el);
                  else boxRefs.current.delete(featured.id);
                }}
                onClick={(e) => pick(featured, e.currentTarget)}
                onMouseEnter={() => preload(featured)}
                onFocus={() => preload(featured)}
                aria-label={`Sortir ${featured.name} de la vitrine`}
                className="shelf-box focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mustard-400"
                style={{ padding: 0, border: "none", background: "none", cursor: "pointer", opacity: sel === featured.id && phase !== "idle" ? 0 : 1, transition: "opacity .3s", animation: "rise .55s cubic-bezier(.2,.8,.3,1) both" }}
              >
                <span style={{ width: 118, height: 112, position: "relative", display: "block", borderRadius: 3, background: visualOf(featured).art, boxShadow: "inset 2px 0 5px rgba(255,255,255,.12), inset -3px 0 7px rgba(0,0,0,.35), 5px 8px 18px rgba(0,0,0,.6)", overflow: "hidden" }}>
                  {featured.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={featured.imageUrl} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 10, font: `500 15px ${FONT_SERIF}`, color: visualOf(featured).ink, textAlign: "center", lineHeight: 1.1 }}>
                      {featured.name}
                    </span>
                  )}
                </span>
              </button>
              {/* Plaque laiton du présentoir */}
              <span style={{ marginTop: 6, padding: "2px 10px", borderRadius: 3, background: "linear-gradient(180deg, #b08a45, #8a6528)", boxShadow: "inset 0 1px 0 rgba(255,235,190,.5), 0 1px 3px rgba(0,0,0,.5)", font: `800 8.5px ${FONT_SANS}`, letterSpacing: ".14em", textTransform: "uppercase", color: "#2e1f0c" }}>
                À (re)sortir
              </span>
            </div>
          ) : null}

          {/* Chaque caisson est une vraie boîte ouverte, construite en
              profondeur POSITIVE : le fond reste sur le plan de la rangée
              (Z=0) et tout le reste — joues, plafond, plancher, tranches —
              vient vers le spectateur.

              Surtout ne pas repasser en Z négatif : le meuble a son propre
              fond opaque et un `transform` avec `preserve-3d`, donc ses
              descendants à Z négatif passent DERRIÈRE son plan de peinture
              et deviennent invisibles, tout en restant dans le DOM et
              cliquables. C'est ce qui faisait disparaître les tranches. */}
          {shelves.map((row, si) => (
            <div key={si} style={{ position: "relative", transformStyle: "preserve-3d" }}>
              <div style={{ height: 206, padding: "0 14px", display: "flex", alignItems: "flex-end", justifyContent: "center", gap: BOX_GAP, position: "relative", transformStyle: "preserve-3d" }}>
                {/* Fond du caisson — reste sur le plan de la rangée (Z=0) */}
                <div aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #150c06 0%, #26160c 60%, #2f1c0f 100%)", boxShadow: "inset 0 24px 48px rgba(0,0,0,.75)" }}>
                  <span style={{ position: "absolute", inset: 0, backgroundImage: GRAIN, opacity: 0.18, mixBlendMode: "overlay" }} />
                  <span style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(90deg, rgba(255,255,255,.022) 0 2px, transparent 2px 92px)" }} />
                </div>
                {/* Joue gauche / droite — rabattues VERS L'AVANT (+Z) */}
                <div aria-hidden style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: DEPTH, transformOrigin: "left center", transform: "rotateY(-90deg)", background: "linear-gradient(90deg, #2a1809, #593519)" }} />
                <div aria-hidden style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: DEPTH, transformOrigin: "right center", transform: "rotateY(90deg)", background: "linear-gradient(270deg, #1e1008, #40260f)" }} />
                {/* Dessous de la tablette du dessus (plafond du caisson) */}
                <div aria-hidden style={{ position: "absolute", left: 0, right: 0, top: 0, height: DEPTH, transformOrigin: "center top", transform: "rotateX(90deg)", background: "linear-gradient(180deg, #291809, #120a05)" }} />
                {/* Surface de la tablette (les boîtes posent dessus) */}
                <div aria-hidden style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: DEPTH, transformOrigin: "center bottom", transform: "rotateX(-90deg)", background: "linear-gradient(180deg, #35200e 0%, #4a2c14 30%, #6b4423 100%)" }}>
                  <span style={{ position: "absolute", inset: 0, backgroundImage: GRAIN, opacity: 0.16, mixBlendMode: "overlay" }} />
                </div>
                {/* Lumière rasante venant du haut-gauche, juste devant le fond */}
                <div aria-hidden style={{ position: "absolute", inset: 0, transform: "translateZ(3px)", background: "linear-gradient(152deg, rgba(255,206,140,.16) 0%, transparent 58%)", pointerEvents: "none" }} />

                {/* Plaque laiton par étagère quand on range par type */}
                {sortBy === "type" && row.length > 0 ? (
                  <span style={{ position: "absolute", top: 8, left: 12, padding: "2px 9px", borderRadius: 3, transform: `translateZ(${DEPTH - 2}px)`, background: "linear-gradient(180deg, #b08a45, #8a6528)", boxShadow: "inset 0 1px 0 rgba(255,235,190,.5), 0 1px 3px rgba(0,0,0,.5)", font: `800 8px ${FONT_SANS}`, letterSpacing: ".14em", textTransform: "uppercase", color: "#2e1f0c" }}>
                    {row[0].type}
                  </span>
                ) : null}

                {row.map((g, i) => (
                  <SpineBox
                    key={g.id}
                    g={g}
                    lean={i === row.length - 1 && hueOf(g.name) % 4 === 0 && !g.isExtension ? 4.5 : 0}
                  />
                ))}

                {/* Occlusion ambiante du dormant — au nu de l'ouverture,
                    donc devant les tranches (qui vont jusqu'à +DEPTH-5). */}
                <div aria-hidden style={{ position: "absolute", inset: 0, transform: `translateZ(${DEPTH}px)`, pointerEvents: "none", boxShadow: "inset 0 18px 26px rgba(0,0,0,.5), inset 7px 0 16px rgba(0,0,0,.45), inset -7px 0 16px rgba(0,0,0,.45), inset 0 -6px 12px rgba(0,0,0,.35)" }} />
              </div>

              {/* Chant de la tablette (face avant, affleurant le meuble) */}
              <div aria-hidden style={{ height: 14, margin: "0 -18px", position: "relative", transform: `translateZ(${DEPTH}px)`, background: "linear-gradient(180deg, #a5713e 0%, #7a5027 46%, #4e2f15 100%)", borderRadius: 2, boxShadow: "0 8px 16px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,225,180,.42)" }}>
                <span style={{ position: "absolute", inset: 0, backgroundImage: GRAIN, opacity: 0.14, mixBlendMode: "overlay" }} />
              </div>
            </div>
          ))}

          {/* Caisson bas à deux portes (rangement fermé) + boutons laiton */}
          <div aria-hidden style={{ display: "flex", gap: 10, padding: "10px 0 4px" }}>
            {[0, 1].map((d) => (
              <div key={d} style={{ flex: 1, height: 86, borderRadius: 3, background: "linear-gradient(160deg, #7b5029 0%, #5d3a1c 55%, #46290f 100%)", boxShadow: "inset 0 1px 0 rgba(255,228,185,.28), inset 0 -3px 8px rgba(0,0,0,.45), 0 3px 8px rgba(0,0,0,.4)", position: "relative" }}>
                {/* Panneau mouluré */}
                <div style={{ position: "absolute", inset: 11, borderRadius: 2, boxShadow: "inset 0 2px 5px rgba(0,0,0,.5), inset 0 -1px 0 rgba(255,225,180,.22)", background: "linear-gradient(160deg, rgba(0,0,0,.14), rgba(255,220,170,.05))" }} />
                <div style={{ position: "absolute", inset: 0, backgroundImage: GRAIN, opacity: 0.13, mixBlendMode: "overlay", borderRadius: 3 }} />
                {/* Bouton laiton */}
                <div style={{ position: "absolute", top: "50%", [d === 0 ? "right" : "left"]: 9, width: 11, height: 11, marginTop: -5, borderRadius: "50%", background: "radial-gradient(circle at 32% 28%, #f0d089, #a07b30 60%, #5e4416)", boxShadow: "0 2px 4px rgba(0,0,0,.6)" }} />
              </div>
            ))}
          </div>

          {/* Socle + pieds */}
          <div aria-hidden style={{ position: "absolute", left: -13, right: -13, bottom: -15, height: 22, background: "linear-gradient(180deg, #8a5a30, #4e2f15)", borderRadius: 3, boxShadow: "0 8px 16px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,225,180,.25)" }} />
          <div aria-hidden style={{ position: "absolute", left: 6, bottom: -27, width: 26, height: 14, background: "linear-gradient(180deg, #5e3a1e, #3a2210)", borderRadius: "0 0 3px 3px" }} />
          <div aria-hidden style={{ position: "absolute", right: 6, bottom: -27, width: 26, height: 14, background: "linear-gradient(180deg, #5e3a1e, #3a2210)", borderRadius: "0 0 3px 3px" }} />
        </div>

        {/* Vignettage : assombrit les bords, l'œil va au meuble. */}
        <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 6, background: "radial-gradient(120% 92% at 42% 44%, transparent 38%, rgba(10,5,2,.42) 78%, rgba(6,3,1,.72) 100%)" }} />
      </div>

      {/* Overlay boîte sortie */}
      {S && SV ? (
        <>
          <div onClick={close} aria-hidden style={{ position: "fixed", inset: 0, zIndex: 40, background: "rgba(14,8,4,.74)", backdropFilter: "blur(8px)", opacity: atRest ? 1 : 0, transition: `opacity ${dur ?? ".5s"}` }} />
          {/* Cube 3D — cliquer la boîte la range aussi */}
          <div style={flyStyle} onClick={close}>
            <div style={cubeStyle}>
              <div style={{ position: "absolute", left: "50%", top: "50%", width: W, height: CUBE, margin: `${-CUBE / 2}px 0 0 ${-W / 2}px`, transform: "rotateY(180deg) translateZ(32px)", background: "#241812", borderRadius: 4 }} />
              <div style={{ position: "absolute", left: "50%", top: "50%", width: W, height: 64, margin: `-32px 0 0 ${-W / 2}px`, transform: "rotateX(90deg) translateZ(160px)", background: SV.art, filter: "brightness(1.15)" }} />
              <div style={{ position: "absolute", left: "50%", top: "50%", width: 64, height: CUBE, margin: `${-CUBE / 2}px 0 0 -32px`, transform: `rotateY(-90deg) translateZ(${W / 2}px)`, background: SV.art, filter: "brightness(.8)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ writingMode: "vertical-rl", font: `800 17px ${FONT_SANS}`, color: SV.ink, letterSpacing: ".1em" }}>
                  {S.name}
                </div>
              </div>
              <div style={{ position: "absolute", left: "50%", top: "50%", width: W, height: CUBE, margin: `${-CUBE / 2}px 0 0 ${-W / 2}px`, transform: "translateZ(32px)", background: SV.art, borderRadius: "3px 6px 6px 3px", overflow: "hidden", boxShadow: "inset 3px 0 8px rgba(255,255,255,.12), inset -5px 0 12px rgba(0,0,0,.3)" }}>
                {S.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={S.imageUrl} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <div style={{ position: "absolute", inset: 0, padding: 26, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <div style={{ font: `800 12px ${FONT_SANS}`, letterSpacing: ".18em", textTransform: "uppercase", color: SV.acc }}>
                      {S.type}
                    </div>
                    <div>
                      <div style={{ font: `500 37px ${FONT_SERIF}`, color: SV.ink, lineHeight: 1.05, textWrap: "balance" }}>
                        {S.name}
                      </div>
                      {S.pitch ? (
                        <div style={{ marginTop: 8, font: `italic 600 14px ${FONT_SANS}`, color: SV.ink, opacity: 0.75 }}>
                          {S.pitch}
                        </div>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Panneau d'infos */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={S.name}
            style={{ position: "fixed", top: "50%", right: "6vw", width: "min(420px, 36vw)", zIndex: 55, transform: `translateY(-50%) translateX(${open ? 0 : 36}px)`, opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none", transition: `opacity ${dur ?? ".45s"} ease, transform ${dur ?? ".45s"} ease` }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span style={{ font: `800 10px ${FONT_SANS}`, letterSpacing: ".18em", textTransform: "uppercase", color: "#241510", background: SV.acc, padding: "5px 11px", borderRadius: 999 }}>
                {S.type}
              </span>
              {S.rating != null ? (
                <span style={{ font: `800 14px ${FONT_SANS}`, color: "#f0dfc0" }}>
                  ★ {formatStars(S.rating)}{" "}
                  <span style={{ fontWeight: 600, color: "#a98d68" }}>/ 5</span>
                </span>
              ) : null}
              {S.neverPlayed ? (
                <span style={{ font: `700 10px ${FONT_SANS}`, letterSpacing: ".08em", textTransform: "uppercase", color: "#8fb8d8", border: "1px solid rgba(143,184,216,.4)", padding: "4px 10px", borderRadius: 999 }}>
                  Jamais sorti
                </span>
              ) : null}
            </div>
            <h2 style={{ font: `500 46px ${FONT_SERIF}`, color: "#f6e8cd", margin: "16px 0 4px", lineHeight: 1.04, textWrap: "balance" }}>
              {S.name}
            </h2>
            {S.isExtension && S.parentName ? (
              <div style={{ font: `700 13px ${FONT_SANS}`, color: "#a98d68", marginBottom: 4 }}>
                Extension de {S.parentName}
              </div>
            ) : null}
            {S.pitch ? (
              <div style={{ font: `italic 600 15px ${FONT_SANS}`, color: SV.acc }}>
                {S.pitch}
              </div>
            ) : null}
            {S.description ? (
              <p style={{ font: `400 15px/1.75 ${FONT_SANS}`, color: "#dcc9a8", margin: "18px 0 24px", display: "-webkit-box", WebkitLineClamp: 6, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {S.description}
              </p>
            ) : (
              <div style={{ margin: "18px 0 24px" }} />
            )}
            <div style={{ display: "flex", gap: 30, borderTop: "1px solid rgba(240,220,180,.18)", paddingTop: 18, flexWrap: "wrap" }}>
              <PanelStat label="Joueurs" value={S.minPlayers === S.maxPlayers ? `${S.minPlayers} joueurs` : `${S.minPlayers} – ${S.maxPlayers} joueurs`} />
              <PanelStat label="Durée" value={S.time != null ? `≈ ${S.time} min` : "—"} />
              <div>
                <div style={{ font: `800 9.5px ${FONT_SANS}`, letterSpacing: ".15em", textTransform: "uppercase", color: "#8f7454" }}>
                  Complexité
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 8 }}>
                  {S.complexity != null ? (
                    <>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <span key={i} style={{ width: 9, height: 9, borderRadius: "50%", background: i <= Math.round(S.complexity!) ? SV.acc : "rgba(240,215,170,.18)", display: "inline-block" }} />
                      ))}
                      <span style={{ font: `700 12px ${FONT_SANS}`, color: "#d8c3a0", marginLeft: 6 }}>
                        {cxLabel(S.complexity)}
                      </span>
                    </>
                  ) : (
                    <span style={{ font: `700 12px ${FONT_SANS}`, color: "#8f7454" }}>—</span>
                  )}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 26, flexWrap: "wrap" }}>
              <Link
                href={`/library/${S.id}`}
                className="transition hover:brightness-110"
                style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "10px 18px", borderRadius: 999, background: "#c98a3c", color: "#241510", font: `800 12.5px ${FONT_SANS}`, letterSpacing: ".03em" }}
              >
                <Eye size={14} />
                Voir la fiche
              </Link>
              {S.hasAid ? (
                <Link
                  href={`/library/${S.id}/table`}
                  className="transition hover:bg-white/10"
                  style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "10px 18px", borderRadius: 999, border: "1px solid rgba(240,215,170,.35)", color: "#eeddba", font: `700 12.5px ${FONT_SANS}` }}
                >
                  <BookOpen size={14} />
                  Mode table
                </Link>
              ) : null}
            </div>
            <div style={{ marginTop: 18, font: `600 11.5px ${FONT_SANS}`, color: "#8f7454" }}>
              Échap, clic sur la boîte ou à côté pour la ranger
            </div>
          </div>

          <button
            type="button"
            onClick={close}
            style={{ position: "fixed", top: 24, right: 30, zIndex: 60, padding: "10px 18px", borderRadius: 999, border: "1px solid rgba(240,215,170,.35)", background: "rgba(255,255,255,.06)", color: "#eeddba", font: `700 12px ${FONT_SANS}`, letterSpacing: ".05em", cursor: "pointer", opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none", transition: "opacity .3s" }}
          >
            Ranger la boîte ✕
          </button>
        </>
      ) : null}

      {/* Keyframe d'apparition + hover — le hover vit sur le span interne
          (l'animation rise fill both sur le bouton écraserait un transform
          hover posé au même niveau). Le rotate d'inclinaison est préservé
          via la variable --tilt. */}
      <style>{`
        /* N'anime QUE la position, jamais l'opacité : avec fill: both, une
           animation qui ne démarre pas (onglet ouvert en arrière-plan,
           restauration bfcache, frame 0 figée) resterait bloquée sur son
           état initial. Si c'était opacity: 0, les boîtes disparaîtraient
           définitivement. Bloquée ici, une tranche est juste 16 px plus
           bas — jamais invisible. */
        @keyframes rise { from { transform: translateY(16px); } to { transform: translateY(0); } }
        /* Poussières : montée lente + dérive latérale, dans le faisceau. */
        @keyframes dust-float {
          0%   { transform: translate3d(0,0,0); opacity: 0; }
          12%  { opacity: .55; }
          88%  { opacity: .35; }
          100% { transform: translate3d(var(--drift, 0px), -180px, 0); opacity: 0; }
        }
        .dust { animation-name: dust-float; animation-timing-function: linear; animation-iteration-count: infinite; }
        /* Respiration très lente de la lampe (filament chaud). */
        @keyframes lamp-breathe { 0%,100% { opacity: .88; } 50% { opacity: 1; } }
        .lamp-glow { animation: lamp-breathe 7s ease-in-out infinite; }
        /* Le mobilier de la pièce n'apparaît que si l'écran est assez large
           (sinon il chevauche le meuble). */
        .room-decor { display: none; }
        @media (min-width: 1180px) { .room-decor { display: block; } }
        /* Marque du bas de la tranche, en contenu CSS : le texte visible
           du bouton reste le seul nom du jeu, que son nom accessible
           contient (règle axe label-content-name-mismatch). */
        .shelf-mark::after { content: attr(data-mark); }
        .shelf-box > span { transition: transform .22s; }
        .shelf-box:hover > span { transform: translateY(-9px) rotate(var(--tilt, 0deg)); }
        @media (prefers-reduced-motion: reduce) {
          .shelf-box { animation: none !important; }
          .shelf-box:hover > span { transform: rotate(var(--tilt, 0deg)); }
          .dust, .lamp-glow { animation: none !important; }
        }
      `}</style>
    </div>
  );
}

/**
 * Étiquette courte d'un type BGG. Les noms complets (« Placement
 * d'ouvriers (worker placement) ») replient la barre de filtres sur 3
 * lignes, ce qui mange la hauteur de scène et rapetisse le meuble
 * d'autant. Le nom complet reste en title/aria-label.
 */
function shortType(name: string): string {
  const base = name.split(" (")[0].trim();
  return base.length > 20 ? `${base.slice(0, 19).trimEnd()}…` : base;
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      <span style={{ font: `800 10px ${FONT_SANS}`, letterSpacing: ".14em", textTransform: "uppercase", color: "#8f7454", marginRight: 2 }}>
        {label}
      </span>
      {children}
    </div>
  );
}

function Chip({ label, on, onClick, full }: { label: string; on: boolean; onClick: () => void; full?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={full ?? undefined}
      aria-label={full ?? undefined}
      style={{ padding: "5px 12px", borderRadius: 999, font: `700 11.5px ${FONT_SANS}`, cursor: "pointer", border: `1px solid ${on ? "transparent" : "rgba(240,215,170,.26)"}`, background: on ? "#c98a3c" : "rgba(255,255,255,.04)", color: on ? "#241510" : "#d8c3a0", transition: "all .2s" }}
    >
      {label}
    </button>
  );
}

function PanelStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ font: `800 9.5px ${FONT_SANS}`, letterSpacing: ".15em", textTransform: "uppercase", color: "#8f7454" }}>
        {label}
      </div>
      <div style={{ font: `700 17px ${FONT_SANS}`, color: "#f0dfc0", marginTop: 5 }}>
        {value}
      </div>
    </div>
  );
}
