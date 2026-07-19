// « La Bibliothèque » — étagères en bois, boîtes cliquables, sortie 3D.
// Recréation du handoff design (haute fidélité : couleurs, timings, ombres)
// adaptée à la stack :
//   - Fraunces / Montserrat (fonts déjà chargées) au lieu de Young Serif /
//     Nunito Sans
//   - vraies données ; couverture réelle (imageUrl) sur les faces, sinon
//     palette dérivée du nom (même hue que les monogrammes GamePlaceholder)
//   - tagline = pitch de l'aide de jeu ; note perso réelle (★/5) ; badge
//     « Jamais sorti » ; CTA « Voir la fiche » + « Mode table »
//   - sons WebAudio (persistés localStorage), parallaxe — les deux coupés
//     si prefers-reduced-motion
//
// Machine à états du vol 3D (port du proto) :
//   idle → from (boîte posée sur son rect d'origine) → to (frame suivant,
//   déclenche la transition .62s) → open (+660ms, panneau visible)
//   → closing (trajet inverse) → idle (+580ms).

"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Eye } from "lucide-react";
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
};

type Phase = "idle" | "from" | "to" | "open" | "closing";
type Rect = { left: number; top: number; width: number; height: number };

const PER_SHELF = 5;
const CUBE = 320; // px — taille du cube 3D (proto)
const FLY_EASE = "cubic-bezier(.3,.75,.25,1)";

const FONT_SERIF = "var(--font-fraunces), serif";
const FONT_SANS = "var(--font-sans), sans-serif";

/** Visuel déterministe d'une boîte (mode, taille, palette) dérivé du nom. */
function visualOf(g: ShelfGame) {
  const h = hueOf(g.name);
  const spine = h % 5 < 2; // ~40 % de tranches, comme le proto
  return {
    spine,
    w: spine ? 30 + (h % 13) : 132 + (h % 19),
    h: spine ? 156 + (h % 31) : 150 + ((h * 7) % 19),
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
}: {
  games: ShelfGame[];
  typeOptions: string[];
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [rect, setRect] = useState<Rect | null>(null);
  const [q, setQ] = useState("");
  const [fPl, setFPl] = useState<string | null>(null);
  const [fTime, setFTime] = useState<string | null>(null);
  const [fType, setFType] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  // Miroir state de prefers-reduced-motion pour le rendu (durées à 0s) ;
  // la ref sert aux event handlers (parallaxe, sons).
  const [reduced, setReduced] = useState(false);

  const caseRef = useRef<HTMLDivElement>(null);
  const acRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fitRef = useRef({ s: 1, rx: 0, ry: 0 });
  const reducedRef = useRef(false);
  const selRef = useRef<string | null>(null);
  useEffect(() => {
    selRef.current = sel;
  }, [sel]);

  // Préférence son persistée. Lecture au mount (pas en initialisation de
  // state : le rendu serveur ne connaît pas localStorage). setTimeout :
  // applique hors du corps de l'effect (règle react-hooks contre les
  // setState synchrones en effect).
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    reducedRef.current = prefersReduced;
    const saved = window.localStorage.getItem("mpg_shelf_sound");
    const t = setTimeout(() => {
      if (prefersReduced) setReduced(true);
      if (saved != null) setSound(saved === "1");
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
      // Parallaxe coupée : boîte sortie, ou préférence reduced-motion.
      if (selRef.current || reducedRef.current) return;
      fitRef.current.ry = (e.clientX / window.innerWidth - 0.5) * 7;
      fitRef.current.rx = (e.clientY / window.innerHeight - 0.5) * -4;
      applyCase();
    };
    window.addEventListener("resize", fit);
    window.addEventListener("mousemove", onMove);
    fit();
    const t = setTimeout(fit, 300);
    return () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("mousemove", onMove);
      clearTimeout(t);
    };
  }, []);

  // Sons WebAudio synthétiques (aucun fichier) — port direct du proto.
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

  function pick(g: ShelfGame, e: React.MouseEvent<HTMLButtonElement>) {
    if (sel) return;
    const r = e.currentTarget.getBoundingClientRect();
    sfx("open");
    setSel(g.id);
    setRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    setPhase("from");
    requestAnimationFrame(() =>
      requestAnimationFrame(() => setPhase("to")),
    );
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(
      () => setPhase("open"),
      reducedRef.current ? 0 : 660,
    );
  }

  function close() {
    if (!selRef.current || phase === "closing") return;
    sfx("close");
    setPhase("closing");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(
      () => {
        setSel(null);
        setPhase("idle");
        setRect(null);
      },
      reducedRef.current ? 0 : 580,
    );
  }
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function toggleSound() {
    const next = !sound;
    setSound(next);
    window.localStorage.setItem("mpg_shelf_sound", next ? "1" : "0");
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
    // Durée inconnue : jamais exclue (pas d'info, pas de sanction).
    if (g.time != null) {
      if (fTime === "court" && g.time > 30) return false;
      if (fTime === "moyen" && (g.time <= 30 || g.time > 60)) return false;
      if (fTime === "long" && g.time <= 60) return false;
    }
    if (fType && !g.typeNames.includes(fType)) return false;
    return true;
  };

  const shelves = useMemo(() => {
    const out: ShelfGame[][] = [];
    for (let i = 0; i < games.length; i += PER_SHELF) {
      out.push(games.slice(i, i + PER_SHELF));
    }
    return out;
  }, [games]);

  const count = games.filter(match).length;
  const S = sel ? (games.find((g) => g.id === sel) ?? null) : null;
  const SV = S ? visualOf(S) : null;
  const atRest = phase === "to" || phase === "open";
  const open = phase === "open";
  const dur = reduced ? "0s" : undefined;

  // Position du cube volant : départ = rect de la boîte, arrivée = tiers
  // gauche du viewport, pose rotateY(24) rotateX(-7).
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
      (window.innerWidth * 0.34) / CUBE,
    );
    const x = atRest ? tx : fx;
    const y = atRest ? ty : fy;
    const s = atRest ? ts : fs;
    const rot = atRest ? 24 : SV.spine ? 86 : 0;
    const rx = atRest ? -7 : 0;
    flyStyle = {
      position: "fixed",
      left: 0,
      top: 0,
      zIndex: 50,
      pointerEvents: "none",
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

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
        background:
          "radial-gradient(130% 100% at 30% -8%, #4a3423 0%, #2b1c12 55%, #1a100a 100%)",
        fontFamily: FONT_SANS,
      }}
    >
      {/* Halos lumineux */}
      <div
        aria-hidden
        style={{ position: "absolute", left: "6%", top: "-16%", width: 660, height: 660, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,190,110,.15), transparent 65%)", pointerEvents: "none" }}
      />
      <div
        aria-hidden
        style={{ position: "absolute", right: "2%", bottom: "-12%", width: 560, height: 440, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,160,80,.10), transparent 65%)", pointerEvents: "none" }}
      />

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "20px 38px 8px", position: "relative", zIndex: 5, flexWrap: "wrap" }}>
        <div style={{ marginRight: "auto" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
            <h1 style={{ margin: 0, font: `400 27px ${FONT_SERIF}`, color: "#f2e2c2" }}>
              La Bibliothèque
            </h1>
            <Link
              href="/library"
              className="transition hover:opacity-80"
              style={{ display: "inline-flex", alignItems: "center", gap: 5, font: `700 11.5px ${FONT_SANS}`, color: "#a98d68" }}
            >
              <ArrowLeft size={13} />
              Vue classique
            </Link>
          </div>
          <div style={{ font: `600 12px ${FONT_SANS}`, color: "#a98d68", marginTop: 3 }}>
            {games.length} jeu{games.length > 1 ? "x" : ""} de société ·
            cliquez sur une boîte pour la sortir de l&apos;étagère
          </div>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher un jeu…"
          aria-label="Rechercher un jeu"
          style={{ width: 230, padding: "9px 15px", borderRadius: 999, border: "1px solid rgba(240,215,170,.22)", background: "rgba(255,255,255,.05)", color: "#f0dfc0", font: `600 13px ${FONT_SANS}`, outline: "none" }}
        />
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          style={{ padding: "9px 16px", borderRadius: 999, font: `700 12px ${FONT_SANS}`, cursor: "pointer", border: "1px solid rgba(240,215,170,.26)", background: sound ? "rgba(201,138,60,.25)" : "rgba(255,255,255,.04)", color: sound ? "#f0c684" : "#8f7454", transition: "all .2s" }}
        >
          {sound ? "♪ Son activé" : "♪ Son coupé"}
        </button>
      </div>

      {/* Filtres */}
      <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", padding: "6px 38px 12px", position: "relative", zIndex: 5 }}>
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
              <Chip key={v} label={v} on={fType === v} onClick={() => setFType(fType === v ? null : v)} />
            ))}
          </FilterGroup>
        ) : null}
        <span style={{ marginLeft: "auto", font: `700 12px ${FONT_SANS}`, color: "#a98d68" }}>
          {count} / {games.length} jeu{games.length > 1 ? "x" : ""}
        </span>
      </div>

      {/* Scène */}
      <div style={{ flex: 1, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", perspective: 1600 }}>
        <div
          ref={caseRef}
          style={{ width: 700, position: "relative", background: "linear-gradient(90deg, rgba(0,0,0,.10) 0 2px, transparent 2px 46px), linear-gradient(180deg, #7c4f28, #5c391c 60%, #4a2c14)", borderRadius: "8px 8px 4px 4px", padding: "22px 26px 6px", boxShadow: "0 34px 70px rgba(0,0,0,.65), inset 0 2px 0 rgba(255,225,180,.22)", transition: "transform .25s ease-out" }}
        >
          {/* Corniche */}
          <div aria-hidden style={{ position: "absolute", left: -11, right: -11, top: -13, height: 17, background: "linear-gradient(180deg, #8f5d32, #5e3a1e)", borderRadius: 4, boxShadow: "0 4px 8px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,225,180,.3)" }} />

          {shelves.map((row, si) => (
            <div key={si}>
              <div style={{ height: 206, padding: "0 14px", display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 9, background: "linear-gradient(90deg, rgba(255,255,255,.02) 0 2px, transparent 2px 88px), linear-gradient(180deg, #1c100a, #33200f 72%, #3d2817)", boxShadow: "inset 0 16px 28px rgba(0,0,0,.55), inset 5px 0 12px rgba(0,0,0,.4), inset -5px 0 12px rgba(0,0,0,.4)" }}>
                {row.map((g, i) => {
                  const v = visualOf(g);
                  const ok = match(g);
                  const hidden = sel === g.id && phase !== "idle";
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={(e) => pick(g, e)}
                      aria-label={`Sortir ${g.name} de l'étagère`}
                      className="shelf-box focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      style={{ padding: 0, border: "none", background: "none", opacity: hidden ? 0 : ok ? 1 : 0.15, filter: ok ? "none" : "grayscale(.7) brightness(.6)", cursor: "pointer", transition: "opacity .3s, filter .3s, transform .22s", animation: `rise .55s cubic-bezier(.2,.8,.3,1) both`, animationDelay: `${si * 0.1 + i * 0.05}s` }}
                    >
                      {v.spine ? (
                        <span style={{ width: v.w, height: v.h, position: "relative", background: v.art, borderRadius: "2px 3px 1px 2px", boxShadow: "inset 2px 0 4px rgba(255,255,255,.14), inset -2px 0 5px rgba(0,0,0,.4), 3px 5px 12px rgba(0,0,0,.5)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "9px 0", boxSizing: "border-box" }}>
                          <span aria-hidden style={{ width: "56%", height: 3, background: v.acc, borderRadius: 2, opacity: 0.9 }} />
                          <span style={{ writingMode: "vertical-rl", font: `700 12px ${FONT_SANS}`, color: v.ink, letterSpacing: ".06em", maxHeight: 128, overflow: "hidden", whiteSpace: "nowrap" }}>
                            {g.name}
                          </span>
                          <span style={{ font: `800 7.5px ${FONT_SANS}`, color: v.acc, letterSpacing: ".08em" }}>
                            {g.minPlayers === g.maxPlayers ? g.minPlayers : `${g.minPlayers}–${g.maxPlayers}`}
                          </span>
                        </span>
                      ) : (
                        <span style={{ width: v.w, height: v.h, position: "relative", display: "block", borderRadius: "2px 4px 4px 2px", background: v.art, boxShadow: "inset 3px 0 6px rgba(255,255,255,.10), inset -4px 0 9px rgba(0,0,0,.38), inset 0 -5px 8px rgba(0,0,0,.3), 4px 7px 16px rgba(0,0,0,.55)", overflow: "hidden" }}>
                          {g.imageUrl ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={g.imageUrl} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                              <span aria-hidden style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "42%", background: "linear-gradient(transparent, rgba(10,5,2,.78))" }} />
                              <span style={{ position: "absolute", left: 8, right: 8, bottom: 7, font: `800 11px ${FONT_SANS}`, color: "#f6ecd6", lineHeight: 1.1, textAlign: "left" }}>
                                {g.name}
                              </span>
                            </>
                          ) : (
                            <span style={{ position: "absolute", inset: 0, padding: "12px 12px 10px", display: "flex", flexDirection: "column", justifyContent: "space-between", textAlign: "left" }}>
                              <span style={{ font: `800 8px ${FONT_SANS}`, letterSpacing: ".16em", textTransform: "uppercase", color: v.acc }}>
                                {g.type}
                              </span>
                              <span>
                                <span style={{ display: "block", font: `500 19px ${FONT_SERIF}`, color: v.ink, lineHeight: 1.05, textWrap: "balance" }}>
                                  {g.name}
                                </span>
                                {g.pitch ? (
                                  <span style={{ display: "block", marginTop: 5, font: `italic 600 8.5px ${FONT_SANS}`, color: v.ink, opacity: 0.72 }}>
                                    {g.pitch}
                                  </span>
                                ) : null}
                              </span>
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {/* Tablette */}
              <div aria-hidden style={{ height: 14, margin: "0 -18px", background: "linear-gradient(180deg, #9a6a3a, #6b4423 55%, #4e2f15)", borderRadius: 2, boxShadow: "0 6px 12px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,220,170,.35)" }} />
            </div>
          ))}

          {/* Socle */}
          <div aria-hidden style={{ position: "absolute", left: -13, right: -13, bottom: -15, height: 22, background: "linear-gradient(180deg, #8a5a30, #4e2f15)", borderRadius: 3, boxShadow: "0 8px 16px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,225,180,.25)" }} />
        </div>
        <div aria-hidden style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 110, background: "linear-gradient(180deg, transparent, rgba(8,4,2,.6))", pointerEvents: "none" }} />
      </div>

      {/* Overlay boîte sortie */}
      {S && SV ? (
        <>
          <div
            onClick={close}
            aria-hidden
            style={{ position: "fixed", inset: 0, zIndex: 40, background: "rgba(14,8,4,.74)", backdropFilter: "blur(8px)", opacity: atRest ? 1 : 0, transition: `opacity ${dur ?? ".5s"}` }}
          />
          {/* Cube 3D */}
          <div style={flyStyle}>
            <div style={cubeStyle}>
              {/* Dos */}
              <div style={{ position: "absolute", left: "50%", top: "50%", width: CUBE, height: CUBE, margin: -CUBE / 2, transform: "rotateY(180deg) translateZ(32px)", background: "#241812", borderRadius: 4 }} />
              {/* Dessus */}
              <div style={{ position: "absolute", left: "50%", top: "50%", width: CUBE, height: 64, margin: `-32px 0 0 ${-CUBE / 2}px`, transform: "rotateX(90deg) translateZ(160px)", background: SV.art, filter: "brightness(1.15)" }} />
              {/* Tranche gauche */}
              <div style={{ position: "absolute", left: "50%", top: "50%", width: 64, height: CUBE, margin: `${-CUBE / 2}px 0 0 -32px`, transform: "rotateY(-90deg) translateZ(160px)", background: SV.art, filter: "brightness(.8)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ writingMode: "vertical-rl", font: `800 17px ${FONT_SANS}`, color: SV.ink, letterSpacing: ".1em" }}>
                  {S.name}
                </div>
              </div>
              {/* Face avant */}
              <div style={{ position: "absolute", left: "50%", top: "50%", width: CUBE, height: CUBE, margin: -CUBE / 2, transform: "translateZ(32px)", background: SV.art, borderRadius: "3px 6px 6px 3px", overflow: "hidden", boxShadow: "inset 3px 0 8px rgba(255,255,255,.12), inset -5px 0 12px rgba(0,0,0,.3)" }}>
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
          <div style={{ position: "fixed", top: "50%", right: "6vw", width: "min(420px, 36vw)", zIndex: 55, transform: `translateY(-50%) translateX(${open ? 0 : 36}px)`, opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none", transition: `opacity ${dur ?? ".45s"} ease, transform ${dur ?? ".45s"} ease` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span style={{ font: `800 10px ${FONT_SANS}`, letterSpacing: ".18em", textTransform: "uppercase", color: "#241510", background: SV.acc, padding: "5px 11px", borderRadius: 999 }}>
                {S.type}
              </span>
              {S.rating != null ? (
                <span style={{ font: `800 14px ${FONT_SANS}`, color: "#f0dfc0" }}>
                  ★ {S.rating}{" "}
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
            {/* CTA réels — la vue étagère mène à la fiche et à la table. */}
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
              Échap ou clic à côté pour ranger la boîte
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

      {/* Keyframe d'apparition + hover — styles locaux à la vue. Le hover
          vit sur le span interne : l'animation rise (fill both) sur le
          bouton écraserait un transform hover posé au même niveau. */}
      <style>{`
        @keyframes rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        .shelf-box > span { transition: transform .22s; }
        .shelf-box:hover > span { transform: translateY(-9px); }
        @media (prefers-reduced-motion: reduce) {
          .shelf-box { animation: none !important; }
          .shelf-box:hover > span { transform: none; }
        }
      `}</style>
    </div>
  );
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

function Chip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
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
