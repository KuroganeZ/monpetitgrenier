// Échelle Club 57. Les mêmes valeurs sont exposées dans globals.css ;
// en JS, des millisecondes pour les gestes et des secondes pour Motion.
export const MOTION_MS = {
  press: 100,
  menu: 170,
  panel: 220,
  confirm: 300,
} as const;

export const MOTION_SECONDS = {
  press: MOTION_MS.press / 1000,
  menu: MOTION_MS.menu / 1000,
  panel: MOTION_MS.panel / 1000,
  confirm: MOTION_MS.confirm / 1000,
} as const;

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
