// Historique : la donnée est exacte et lisible immédiatement, même sur
// un écran étroit ou en mouvement réduit. Le nom de composant reste stable.
export function Odometer({ value }: { value: number }) {
  return <span className="tabular-nums">{value}</span>;
}
