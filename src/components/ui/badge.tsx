import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-sm border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors duration-[var(--motion-press)] motion-reduce:transition-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/15 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        success: "border-success/30 bg-success/5 font-semibold text-success",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
        // Statuts d'un jeu. Forme d'étiquette (coins de 6 px) pour ne pas
        // les confondre avec les pastilles rondes des filtres. Toujours
        // accompagnés d'une icône et d'un libellé : la couleur seule ne
        // porte pas l'information.
        owned:
          "rounded-sm bg-sapin-100 font-semibold text-sapin-800 dark:bg-sapin-300/15 dark:text-sapin-200",
        lent: "rounded-sm bg-ardoise-100 font-semibold text-ardoise-800 dark:bg-ardoise-300/15 dark:text-ardoise-200",
        extension:
          "rounded-sm bg-secondary font-semibold text-secondary-foreground",
        // « Jamais sorti », « À tester » : l'aplat moutarde cerné
        // d'encre, le seul statut qui doit sauter aux yeux.
        toPlay:
          "rounded-sm border-ink bg-mustard-300 font-semibold text-ink dark:border-mustard-300",
        favorite:
          "rounded-sm bg-vermillon-100 font-semibold text-vermillon-800 dark:bg-vermillon-300/15 dark:text-vermillon-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
