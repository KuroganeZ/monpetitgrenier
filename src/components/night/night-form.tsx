// Formulaire de création / édition d'une soirée. Réutilisé par
// /nights/new et /nights/[id]/edit.
//
// Gestion des dates :
//   - Si defaultValues.dates est défini (édition), ce sont des ISO 8601 (UTC).
//     On les convertit en valeurs locales pour les inputs via useEffect (évite
//     le mismatch d'hydratation entre TZ serveur et TZ navigateur).
//   - À la soumission, on convertit les valeurs locales → ISO via toISOString().
//   - Une seule date : soirée classique. Plusieurs : sondage auprès des invités.

"use client";

import { useEffect, useTransition } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2, X } from "lucide-react";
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
  MAX_DATE_OPTIONS,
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
      // Autant de lignes que de dates, mais vides à l'initialisation ;
      // useEffect convertira l'ISO en local-input après hydratation.
      dates: (defaultValues?.dates ?? [{ value: "" }]).map(() => ({
        value: "",
      })),
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "dates",
  });

  const [title, location, dates] = useWatch({
    control: form.control, name: ["title", "location", "dates"],
  });
  const first = dates?.[0]?.value;
  const date = first ? new Date(first) : null;

  // Conversion ISO → local-input UNIQUEMENT côté client (évite hydratation
  // mismatch). Clé stable : l'objet defaultValues change à chaque rendu.
  const initialDates = defaultValues?.dates?.map((d) => d.value).join(",");
  useEffect(() => {
    if (initialDates) {
      form.reset({
        ...form.getValues(),
        dates: initialDates
          .split(",")
          .map((iso) => ({ value: dateToLocalInput(new Date(iso)) })),
      });
    }
  }, [initialDates, form]);

  function onSubmit(values: NightFormValues) {
    // Les champs contiennent des strings local-input ("YYYY-MM-DDTHH:mm").
    // On les convertit en ISO UTC avant envoi au serveur.
    const invalid = values.dates.findIndex((d) =>
      Number.isNaN(new Date(d.value).getTime()),
    );
    if (invalid !== -1) {
      form.setError(`dates.${invalid}.value`, { message: "Date invalide" });
      return;
    }
    const payload: NightFormValues = {
      ...values,
      dates: values.dates.map((d) => ({
        value: new Date(d.value).toISOString(),
      })),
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6 rounded-xl border bg-card p-4 sm:p-5 lg:p-6">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Titre *</FormLabel>
              <FormControl>
                <Input placeholder="Ex : Soirée jeux du samedi" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-3">
          {fields.map((row, index) => (
            <FormField
              key={row.id}
              control={form.control}
              name={`dates.${index}.value`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={index > 0 ? "sr-only" : undefined}>
                    {index === 0
                      ? "Date et heure *"
                      : `Autre date ${index + 1}`}
                  </FormLabel>
                  <div className="flex items-center gap-1">
                    <FormControl>
                      <Input
                        type="datetime-local"
                        className="w-full min-w-0"
                        {...field}
                      />
                    </FormControl>
                    {fields.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11 shrink-0"
                        aria-label={`Retirer la date ${index + 1}`}
                        onClick={() => remove(index)}
                      >
                        <X />
                      </Button>
                    ) : null}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}

          {fields.length > 1 ? (
            <p className="text-sm text-muted-foreground">
              Tes invités diront lesquelles leur conviennent, et tu fixeras la
              date ensuite.
            </p>
          ) : null}

          {fields.length < MAX_DATE_OPTIONS ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ value: "" })}
            >
              <CalendarPlus />
              {fields.length > 1
                ? "Encore une date"
                : "Hésiter entre plusieurs dates"}
            </Button>
          ) : null}
        </div>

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

        <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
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
        </div>
        <aside aria-label="Aperçu de l’invitation" className="self-start space-y-3 rounded-xl border bg-ticket p-5 text-foreground [overflow-wrap:anywhere]">
          <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Aperçu de l’invitation</p>
          <p className="font-heading text-2xl leading-tight font-bold">{title?.trim() || "Ta prochaine soirée"}</p>
          <p>{fields.length > 1 ? `Sondage · ${fields.length} dates proposées`
            : date && Number.isFinite(date.getTime()) ? date.toLocaleString("fr-FR", {
              weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
            }) : "Date à préciser"}</p>
          {location && <p className="text-sm">{location}</p>}
        </aside>
      </form>
    </Form>
  );
}
