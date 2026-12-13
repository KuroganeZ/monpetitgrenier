import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// État pressé : le bouton se tasse à 97 % sous le doigt (au lieu de
// descendre d'un pixel, invisible sur un écran de téléphone). Ordre de
// grandeur tiré de la checklist interfaces.rauno.me (« boutons ~0.96 »).
// `motion-safe:` : rien ne bouge si l'appareil demande moins d'animations.
//
// Les boutons pleins (default, secondary, outline, destructive) ont en plus
// une tranche, comme un jeton posé sur la table : une ombre dure de 3 px
// (`--btn-edge`) sous le bouton. Pressé, il descend de 3 px et la tranche
// disparaît : le bouton s'enfonce. Les boutons fantômes et liens gardent
// le simple tassement.
const PRESSABLE =
  "shadow-[0_3px_0_var(--btn-edge)] active:not-aria-[haspopup]:translate-y-[3px] active:not-aria-[haspopup]:shadow-none"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-xl border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: `${PRESSABLE} bg-primary text-primary-foreground [--btn-edge:color-mix(in_oklab,var(--primary)_60%,black)] [a]:hover:bg-primary/80`,
        outline: `${PRESSABLE} [--btn-edge:color-mix(in_oklab,var(--foreground)_22%,transparent)] ` +
          "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary: `${PRESSABLE} [--btn-edge:color-mix(in_oklab,var(--secondary)_72%,black)] ` +
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "motion-safe:active:not-aria-[haspopup]:scale-97 hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive: `${PRESSABLE} [--btn-edge:color-mix(in_oklab,var(--destructive)_35%,transparent)] ` +
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/15 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        link: "motion-safe:active:scale-97 text-primary underline-offset-4 hover:underline",
      },
      // Les hauteurs sont donnees en MOBILE D'ABORD : 44 px au doigt, puis
      // repliees en compact des `md:` pour la souris.
      //
      // Le socle etait cale sur la souris — default 32 px, sm 28 px, lg
      // 36 px — alors que l'app se tient debout autour d'une table. Le
      // RSVP, premiere action de chaque invite, etait en `lg` donc a
      // 36 px ; « Marquer joue » et « Retirer » etaient a 28 px, cote a
      // cote, dont un destructif.
      //
      // Le bon reglage existait deja dans le projet, mais en local :
      // game-detail-tabs.tsx porte `min-h-11` avec le commentaire « 44px,
      // seuil de confort tactile (on consulte debout, autour d'une
      // table) ». Il descend ici, dans le socle.
      size: {
        default:
          "h-11 md:h-10 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-8 md:h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 md:h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 md:h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-11 md:size-8",
        "icon-xs":
          "size-8 md:size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-9 md:size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-12 md:size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
