// Un nombre qui roule comme un compteur kilométrique quand il change
// (« Joué 9 → 10 fois ») : chaque chiffre est une colonne 0-9 qui glisse
// jusqu'au bon. Sans JavaScript : une transition CSS (mpg-odo, globals.css),
// coupée si l'appareil demande moins d'animations. Au premier affichage,
// les chiffres sont déjà en place.

export function Odometer({ value }: { value: number }) {
  const digits = String(value).split("");
  return (
    <span className="inline-flex tabular-nums">
      <span className="sr-only">{value}</span>
      {digits.map((d, i) => (
        // Clé depuis la droite : les unités restent la même colonne quand
        // le nombre gagne un chiffre, et c'est elle qui roule.
        <span key={digits.length - i} aria-hidden className="mpg-odo">
          <span style={{ transform: `translateY(-${Number(d)}lh)` }}>
            {"0123456789".split("").map((n) => (
              <span key={n} className="block">
                {n}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
