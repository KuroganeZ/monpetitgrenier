// « Prêter… » (menu ⋯ de la fiche d'un jeu possédé) : à qui, et depuis
// quand. Le prénom devient, ou retrouve, un ami du carnet ; les amis déjà
// connus sont proposés par le navigateur (<datalist>), sans composant de
// suggestion maison.
//
// Dialog contrôlé en state, ouvert par un Button (même principe que
// DeleteGameDialog).

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Handshake, Loader2 } from "lucide-react";
import { toast } from "sonner";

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
import { lendGameSchema, type LendGameInput } from "@/lib/validation/loan";

export type LendGameAction = (
  input: LendGameInput,
) => Promise<{ ok: true } | { ok: false; error: string }>;

type Props = {
  gameId: string;
  gameName: string;
  /** Prénoms du carnet, proposés à la saisie. */
  friendNames: string[];
  action: LendGameAction;
};

/** « AAAA-MM-JJ » du jour, en heure locale (valeur par défaut de l'input). */
function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function LendGameDialog({
  gameId,
  gameName,
  friendNames,
  action,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const form = useForm<LendGameInput>({
    resolver: zodResolver(lendGameSchema),
    defaultValues: { gameId, borrowerName: "", lentAt: todayLocal() },
  });

  function onSubmit(values: LendGameInput) {
    startTransition(async () => {
      const result = await action({
        ...values,
        lentAt: new Date(values.lentAt).toISOString(),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${gameName} est prêté à ${values.borrowerName}`);
      setOpen(false);
      form.reset({ gameId, borrowerName: "", lentAt: todayLocal() });
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Handshake />
        Prêter…
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Prêter {gameName}</DialogTitle>
            <DialogDescription>
              Il apparaîtra dans Mes listes → Prêts jusqu&apos;à ce qu&apos;il
              revienne.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="borrowerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>À qui ?</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Un prénom"
                        autoComplete="off"
                        list="lend-friend-names"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <datalist id="lend-friend-names">
                {friendNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <FormField
                control={form.control}
                name="lentAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Depuis le</FormLabel>
                    <FormControl>
                      <Input type="date" max={todayLocal()} {...field} />
                    </FormControl>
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
                  {isPending ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Handshake />
                  )}
                  Prêter
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
