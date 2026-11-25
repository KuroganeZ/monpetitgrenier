// Un grand chiffre de la rétro qui défile de 0 à sa valeur à l'arrivée de
// la carte. Seuls les nombres entiers défilent (« 87 ») ; le reste
// s'affiche tel quel. Coupé si l'appareil demande moins d'animations.

"use client";

import { useEffect, useState } from "react";

const FRAMES = 18;

export function CountUp({ value, delayMs = 0 }: { value: string; delayMs?: number }) {
  const target = /^\d+$/.test(value) ? Number(value) : null;
  const [shown, setShown] = useState<number | null>(target === null ? null : 0);

  useEffect(() => {
    if (target === null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setShown(target), 0);
      return () => clearTimeout(t);
    }
    const timers = Array.from({ length: FRAMES }, (_, f) =>
      setTimeout(() => setShown(Math.round((target * (f + 1)) / FRAMES)), delayMs + (f + 1) * 40),
    );
    return () => timers.forEach(clearTimeout);
  }, [target, delayMs]);

  if (target === null || shown === null) return <>{value}</>;
  return (
    <>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}
