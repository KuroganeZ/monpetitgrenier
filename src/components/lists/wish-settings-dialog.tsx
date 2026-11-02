// « Priorité et prix » d'une envie : à quel point le jeu fait envie, et le
// prix repéré. Ouvert depuis une ligne de Mes listes → Envies (le badge de
// priorité sert de bouton) ou depuis la fiche wishlist.
//
// Le prix repéré est le prix de la note perso : quand on clique « Je
// l'ai ! », il devient tel quel le prix d'achat.
//
// Dialog contrôlé en state (même principe que LendGameDialog).

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { WishPriority } from "@prisma/client";
import { ChevronDown, Loader2, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ChoiceGroup } from "@/components/shared/choice-group";
import { cn } from "@/lib/utils";
import {
  WISH_PRIORITIES,
  WISH_PRIORITY_LABELS,
  formatPriceInput,
} from "@/lib/wishes";
import {
  wishSettingsSchema,
  type WishSettingsInput,
} from "@/lib/validation/wish";

export type WishSettingsAction = (
  input: WishSettingsInput,
) => Promise<{ ok: true } | { ok: false; error: string }>;

const PRIORITY_OPTIONS = WISH_PRIORITIES.map((value) => ({
  value,
  label: WISH_PRIORITY_LABELS[value],
}));

type Props = {
  gameId: string;
  gameName: string;
  priority: WishPriority | null;
  priceCents: number | null;
  action: WishSettingsAction;
  /**
   * « badge » dans une ligne de liste : le badge de priorité (ou « Priorité ? »)
   * ouvre le dialogue. « button » sur la fiche : un bouton à libellé.
   */
  trigger: "badge" | "button";
};

export function WishSettingsDialog({
  gameId,
  gameName,
  priority,
  priceCents,
  action,
  trigger,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const initialValues = {
    gameId,
    priority,
    price: formatPriceInput(priceCents),
  };
  const form = useForm<WishSettingsInput>({
    resolver: zodResolver(wishSettingsSchema),
    defaultValues: initialValues,
  });

  function openDialog() {
    // Repart des valeurs enregistrées : une saisie annulée ne doit pas
    // réapparaître à la réouverture.
    form.reset(initialValues);
    setOpen(true);
  }

  function onSubmit(values: WishSettingsInput) {
    startTransition(async () => {
      const result = await action(values);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("C'est noté");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      {trigger === "badge" ? (
        // Le bouton déborde du badge (p-1.5 / -m-1.5) : une cible plus
        // facile à toucher sans grossir l'étiquette. z-10 : au-dessus du
        // lien qui couvre la ligne.
        <button
          type="button"
          onClick={openDialog}
          aria-label={`Priorité et prix de ${gameName}`}
          className="relative z-10 -m-1.5 rounded-md p-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {priority ? (
            <Badge
              variant="wish"
              className={cn(
                // « Un jour » en plus discret : l'envie la plus lointaine.
                priority === "LOW" &&
                  "bg-prune-50 font-medium text-prune-700 dark:bg-prune-950/50 dark:text-prune-300",
              )}
            >
              {WISH_PRIORITY_LABELS[priority]}
              <ChevronDown aria-hidden />
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="rounded-sm border-dashed text-muted-foreground"
            >
              Priorité ?
              <ChevronDown aria-hidden />
            </Badge>
          )}
        </button>
      ) : (
        <Button variant="outline" onClick={openDialog}>
          <SlidersHorizontal />
          Priorité et prix
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Priorité et prix</DialogTitle>
            <DialogDescription>
              {gameName} : à quel point il te fait envie, et le prix
              repéré. Quand tu l&apos;auras, ce prix deviendra son prix
              d&apos;achat.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    {/* Pas de FormLabel : il viserait un champ unique, le
                        groupe porte son propre nom (aria-label). */}
                    <span className="text-sm font-medium">Priorité</span>
                    <ChoiceGroup<WishPriority | "">
                      label="Priorité"
                      // "" : aucune option enfoncée, l'envie n'est pas
                      // encore classée.
                      value={field.value ?? ""}
                      options={PRIORITY_OPTIONS}
                      onChange={(value) => field.onChange(value || null)}
                      disabled={isPending}
                      itemClassName="px-1"
                    />
                    {field.value ? (
                      <button
                        type="button"
                        onClick={() => field.onChange(null)}
                        disabled={isPending}
                        className="w-fit text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        Retirer la priorité
                      </button>
                    ) : null}
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prix repéré</FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="ex. 54,90"
                          className="pr-8 tabular-nums"
                          {...field}
                        />
                      </FormControl>
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
                      >
                        €
                      </span>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={isPending}
                >
                  Annuler
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? <Loader2 className="animate-spin" /> : null}
                  Enregistrer
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
