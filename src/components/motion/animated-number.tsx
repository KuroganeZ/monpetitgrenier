// Le score affiché doit être la valeur calculée, sans interpoler de
// valeurs intermédiaires quand plusieurs joueurs saisissent des points.
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  return <span className={className}>{value}</span>;
}
