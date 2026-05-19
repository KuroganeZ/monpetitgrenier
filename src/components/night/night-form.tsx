// Formulaire de création / édition d'une soirée. Réutilisé par
// /nights/new et /nights/[id]/edit.
//
// Gestion de la date :
//   - Si defaultValues.date est défini (édition), c'est une ISO 8601 (UTC).
//     On la convertit en valeur locale pour l'input via useEffect (évite
//     le mismatch d'hydratation entre TZ serveur et TZ navigateur).
//   - À la soumission, on convertit la valeur locale → ISO via toISOString().

"use client";

import { useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { dateToLocalInput } from "@/lib/format-date";
import {
  defaultNightFormValues,
  nightFormSchema,
  type NightFormValues,
} from "@/lib/validation/night";

export type NightFormAction = (
  values: NightFormValues,
) => Promise<{ ok: true; id: string } | { ok: false; error: string }>;

type Props = {
  defaultValues?: Partial<NightFormValues>;
  action: NightFormAction;
  submitLabel: string;
  successMessage: string;
};

export function NightForm({
  defaultValues,
  action,
  submitLabel,
  successMessage,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<NightFormValues>({
    resolver: zodResolver(nightFormSchema),
    defaultValues: {
      ...defaultNightFormValues,
      ...defaultValues,
      // On laisse vide à l'initialisation ; useEffect convertira l'ISO
      // en local-input côté navigateur après hydratation.
      date: "",
    },
  });

  // Conversion ISO → local-input UNIQUEMENT côté client (évite hydratation mismatch).
  useEffect(() => {
    if (defaultValues?.date) {
      try {
        const d = new Date(defaultValues.date);
        if (!Number.isNaN(d.getTime())) {
          form.setValue("date", dateToLocalInput(d));
        }
      } catch {
        /* noop */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultValues?.date]);

  function onSubmit(values: NightFormValues) {
    // Le champ "date" contient une string local-input ("YYYY-MM-DDTHH:mm").
    // On la convertit en ISO UTC avant envoi au serveur.
    const localDate = new Date(values.date);
    if (Number.isNaN(localDate.getTime())) {
      form.setError("date", { message: "Date invalide" });
      return;
    }
    const payload: NightFormValues = {
      ...values,
      date: localDate.toISOString(),
    };

    startTransition(async () => {
      const result = await action(payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(successMessage);
      router.push(`/nights/${result.id}`);
      router.refresh();
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Titre *</FormLabel>
              <FormControl>
                <Input
                  placeholder="Ex : Soirée jeux du samedi"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date et heure *</FormLabel>
              <FormControl>
                <Input
                  type="datetime-local"
                  className="max-w-xs"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Lieu</FormLabel>
              <FormControl>
                <Input
                  placeholder="Ex : Chez moi, 17 rue des Lilas"
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  placeholder="Apporte un truc à grignoter, on commence vers 19h30..."
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-3 border-t pt-6">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => router.back()}
          >
            Annuler
          </Button>
          <Button type="submit" disabled={isPending} size="lg">
            {isPending ? <Loader2 className="animate-spin" /> : null}
            {isPending ? "Enregistrement..." : submitLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
}
