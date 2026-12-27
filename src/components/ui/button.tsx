import { LoaderCircle } from "lucide-react"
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
  "shadow-[0_3px_0_var(--btn-edge)] motion-safe:active:not-aria-[haspopup]:translate-y-[3px] active:not-aria-[haspopup]:shadow-none"

const PRIMARY = `${PRESSABLE} bg-primary text-primary-foreground [--btn-edge:color-mix(in_oklab,var(--primary)_60%,black)] hover:bg-primary/90`
const QUIET = "motion-safe:active:not-aria-[haspopup]:scale-97 hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50"
const DANGER = `${PRESSABLE} [--btn-edge:color-mix(in_oklab,var(--destructive)_35%,transparent)] bg-destructive/10 text-destructive hover:bg-destructive/20 dark:bg-destructive/15 dark:hover:bg-destructive/30`

const buttonVariants = cva(
  "group/button inline-flex max-w-full shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-[var(--motion-press)] motion-reduce:transition-none outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: PRIMARY,
        primary: PRIMARY,
        outline: `${PRESSABLE} [--btn-edge:color-mix(in_oklab,var(--foreground)_22%,transparent)] ` +
          "border-field bg-card hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:bg-input/30 dark:hover:bg-input/50",
        secondary: `${PRESSABLE} [--btn-edge:color-mix(in_oklab,var(--secondary)_72%,black)] ` +
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost: QUIET,
        quiet: QUIET,
        destructive: DANGER,
        danger: DANGER,
        link: "motion-safe:active:scale-97 text-primary underline-offset-4 hover:underline",
      },
      // Les commandes fréquentes (default/lg/icon) gardent 44 px au doigt
      // et au clavier. Réserver xs/sm aux outils compacts historiques.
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
          "min-h-11 gap-1.5 px-3 py-2 whitespace-normal break-words text-center has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-8 md:h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 md:h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-12 gap-1.5 px-2.5 py-2 whitespace-normal break-words text-center has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-11",
        "icon-xs":
          "size-8 md:size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-9 md:size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-12",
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
  loading = false,
  disabled,
  focusableWhenDisabled,
  children,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants> & {
  /** Pending is distinct from an unavailable action. Keep its focus and label. */
  loading?: boolean;
}) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
      disabled={disabled || loading}
      focusableWhenDisabled={focusableWhenDisabled ?? loading}
      aria-busy={loading || props["aria-busy"]}
      data-loading={loading || undefined}
    >
      {loading && <LoaderCircle aria-hidden className="size-4 shrink-0 motion-safe:animate-spin" />}
      {children}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
