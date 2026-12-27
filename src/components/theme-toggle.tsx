// Choix du thème : Auto (suit l'appareil), Clair ou Sombre, chacun avec
// sa miniature.
//
// Le nouveau thème s'applique tout de suite côté client (classe sur
// <html>), dans une View Transition : il se déploie en cercle depuis le
// bouton touché. Puis une Server Action pose le cookie et revalide le
// layout ; le rendu serveur qui revient porte la même classe, donc rien
// ne clignote. Sans View Transition (navigateur trop ancien) ou si
// l'appareil demande moins d'animations : changement instantané.

"use client";

import { MOTION_MS } from "@/components/motion/timing";
import { useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { ChoiceGroup } from "@/components/shared/choice-group";
import { ThemePreview } from "@/components/settings/theme-preview";
import { THEMES, type Theme } from "@/lib/validation/theme";

const OPTIONS = (
  [
    { value: "system", label: "Auto" },
    { value: "light", label: "Clair" },
    { value: "dark", label: "Sombre" },
  ] as const satisfies readonly { value: Theme; label: string }[]
).map((o) => ({
  value: o.value,
  label: (
    <>
      <ThemePreview theme={o.value} />
      {o.label}
    </>
  ),
}));

/** Même classe que celle posée par le root layout (« light », « dark »…). */
function applyThemeClass(theme: Theme) {
  const html = document.documentElement;
  html.classList.remove(...THEMES);
  html.classList.add(theme);
}

/**
 * Change de thème en révélant le nouveau par un cercle qui part de
 * `origin` (en px dans la fenêtre). `updateUi` est appelé au moment du
 * changement, pour que le bouton choisi soit déjà allumé dans l'image
 * d'arrivée.
 */
function switchTheme(
  theme: Theme,
  origin: { x: number; y: number },
  updateUi: () => void,
) {
  const html = document.documentElement;
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (!("startViewTransition" in document) || reduceMotion) {
    applyThemeClass(theme);
    updateUi();
    return;
  }

  // Un attribut plutôt qu'une classe : React réécrit la classe de <html>
  // quand le rendu serveur revient, mais ne touche pas aux attributs
  // qu'il ne gère pas. globals.css coupe le fondu par défaut tant qu'il
  // est là.
  html.dataset.themeSwitching = "";
  const transition = document.startViewTransition(() => {
    applyThemeClass(theme);
    flushSync(updateUi);
  });

  // Rayon : jusqu'au coin de l'écran le plus éloigné du bouton.
  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  );
  transition.ready
    .then(() => {
      html.animate(
        {
          clipPath: [
            `circle(0px at ${origin.x}px ${origin.y}px)`,
            `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
          ],
        },
        {
          duration: MOTION_MS.panel,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)", // --ease-glide
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    // Transition sautée (onglet caché…) : le thème est déjà appliqué.
    .catch(() => {});
  transition.finished.finally(() => {
    delete html.dataset.themeSwitching;
  });
}

type Props = {
  current: Theme;
  setThemeAction: (
    theme: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function ThemeToggle({ current, setThemeAction }: Props) {
  // L'option choisie s'allume tout de suite, sans attendre le serveur.
  const [value, setValue] = useState<Theme>(current);
  const [isPending, startTransition] = useTransition();
  // Où le doigt (ou la souris) a touché, pour centrer le cercle.
  const pointer = useRef<{ x: number; y: number } | null>(null);

  function handleChange(next: Theme) {
    const previous = value;
    // Au clavier, pas de pointeur : on part du bouton qui a le focus.
    let origin = pointer.current;
    if (!origin && document.activeElement) {
      const r = document.activeElement.getBoundingClientRect();
      origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    pointer.current = null;

    switchTheme(
      next,
      origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      () => setValue(next),
    );
    startTransition(async () => {
      const result = await setThemeAction(next);
      if (!result.ok) {
        applyThemeClass(previous);
        setValue(previous);
        toast.error(result.error);
      }
    });
  }

  return (
    <div
      onPointerDownCapture={(e) => {
        pointer.current = { x: e.clientX, y: e.clientY };
      }}
    >
      <ChoiceGroup
        label="Thème"
        value={value}
        options={OPTIONS}
        onChange={handleChange}
        disabled={isPending}
        className="max-w-sm"
        itemClassName="h-auto flex-col gap-1.5 p-2 md:h-auto"
      />
    </div>
  );
}
