// Formulaire d'ajout / d'édition d'un jeu. Réutilisé par /library/new et /library/[id]/edit.
//
// Deux mises en page pour les mêmes champs :
// - "full" (édition) : tous les champs à plat, comme une fiche.
// - "essentials" (ajout) : nom, joueurs, durée et tags ; le reste est
//   replié dans « Plus de détails ». La case wishlist disparaît : c'est
//   la page (?wishlist=1) qui décide.
//
// Après un ajout (prop `afterAdd`), on revient sur la recherche pour
// enchaîner, avec un message « X est rangé » qui mène à la fiche et
// propose d'ajouter une extension. Sans `afterAdd` (édition), on va sur
// la fiche.
//
// - RHF + zodResolver pour la validation client
// - L'action serveur passée en prop est appelée après validation client
// - Toast + redirection en cas de succès, toast d'erreur sinon

"use client";

import { useRef, useTransition } from "react";
import Link from "next/link";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StarRating } from "@/components/game/star-rating";
import { cn } from "@/lib/utils";
import { typeColorClasses } from "@/lib/type-colors";
import {
  CATEGORY_EMOJIS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
} from "@/lib/default-game-types";
import {
  defaultGameFormValues,
  gameFormSchema,
  MAX_PLAYERS,
  type GameFormValues,
} from "@/lib/validation/game";
import type { GameTypeCategory } from "@prisma/client";

export type GameFormAction = (
  values: GameFormValues,
) => Promise<{ ok: true; id: string } | { ok: false; error: string }>;

type GameTypeOption = {
  id: string;
  name: string;
  category: GameTypeCategory;
  emoji: string | null;
};

/** Les champs visibles sans déplier « Plus de détails ». */
const ESSENTIAL_FIELDS: (keyof GameFormValues)[] = [
  "name",
  "minPlayers",
  "maxPlayers",
  "durationMin",
  "durationMax",
  "typeIds",
];

type Props = {
  defaultValues?: Partial<GameFormValues>;
  availableTypes: GameTypeOption[];
  action: GameFormAction;
  submitLabel: string;
  /** Message après succès, sans `afterAdd` (qui a le sien). */
  successMessage?: string;
  /**
   * Destination après succès. Si une fonction est passée, elle reçoit l'id
   * du jeu créé/édité et le statut wishlist choisi dans le formulaire (utile
   * pour rediriger vers /library/[id] ou /wishlist/[id] selon le cas).
   * Par défaut on va sur la fiche du jeu, en respectant son statut wishlist.
   */
  successRedirect?: string | ((id: string, wishlist: boolean) => string);
  /** Mise en page : tout à plat ("full", défaut) ou l'essentiel d'abord. */
  layout?: "full" | "essentials";
  /**
   * Pages d'ajout : après succès, retour sur la recherche (`searchHref`)
   * au lieu de `successRedirect`, avec le message « X est rangé ».
   * - `extensionOf` : le jeu ajouté est une extension de ce jeu de base ;
   *   le message propose d'en ajouter une autre.
   * - `offerExtension` : sinon, proposer « Ajouter une extension » (faux
   *   pour une extension BGG, qui n'en a pas).
   */
  afterAdd?: {
    searchHref: string;
    extensionOf: { id: string; name: string } | null;
    offerExtension: boolean;
  };
};

export function GameForm({
  defaultValues,
  availableTypes,
  action,
  submitLabel,
  successMessage,
  successRedirect = (id, wishlist) =>
    wishlist ? `/wishlist/${id}` : `/library/${id}`,
  layout = "full",
  afterAdd,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const detailsRef = useRef<HTMLDetailsElement>(null);

  const form = useForm<GameFormValues>({
    resolver: zodResolver(gameFormSchema),
    defaultValues: { ...defaultGameFormValues, ...defaultValues },
  });

  function onSubmit(values: GameFormValues) {
    startTransition(async () => {
      const result = await action(values);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (afterAdd) {
        showAddedToast(result.id, values, afterAdd, (href) => router.push(href));
        router.push(afterAdd.searchHref);
        router.refresh();
        return;
      }
      toast.success(successMessage ?? "Jeu enregistré");
      const dest =
        typeof successRedirect === "function"
          ? successRedirect(result.id, values.wishlist)
          : successRedirect;
      router.push(dest);
      router.refresh();
    });
  }

  const nameField = (
    <FormField
      control={form.control}
      name="name"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Nom *</FormLabel>
          <FormControl>
            <Input placeholder="Ex : Catan, Codenames..." {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const descriptionField = (
    <FormField
      control={form.control}
      name="description"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Description</FormLabel>
          <FormControl>
            <Textarea
              rows={3}
              placeholder="Un résumé court du jeu (optionnel)"
              {...field}
              value={field.value ?? ""}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const rulesField = (
    <FormField
      control={form.control}
      name="rules"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Règles / explication</FormLabel>
          <FormControl>
            <Textarea
              rows={8}
              placeholder={
                "Mise en place, déroulement, points-clés à expliquer…\n\nFormatage : **gras**, *italique*, listes avec -, liens [texte](url)"
              }
              {...field}
              value={field.value ?? ""}
            />
          </FormControl>
          <FormDescription>
            Markdown supporté (gras, italique, listes, liens, titres).
            Idéal pour te rappeler les règles avant une soirée.
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const imageField = (
    <FormField
      control={form.control}
      name="imageUrl"
      render={({ field }) => {
        const value = field.value ?? "";
        const validPreview =
          value !== "" && /^https?:\/\//i.test(value);
        return (
          <FormItem>
            <FormLabel>URL de l&apos;image</FormLabel>
            <FormControl>
              <Input
                type="url"
                placeholder="https://..."
                {...field}
                value={value}
              />
            </FormControl>
            <FormDescription>
              Lien vers une image du jeu (BGG, Google Images...).
            </FormDescription>
            {validPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={value}
                alt="Aperçu de l'image"
                className="mt-2 h-32 w-auto rounded-lg border object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            ) : null}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );

  const wishlistField = (
    <FormField
      control={form.control}
      name="wishlist"
      render={({ field }) => (
        <FormItem className="flex flex-row items-center gap-3 rounded-lg border bg-muted/30 p-3">
          <FormControl>
            <input
              type="checkbox"
              checked={field.value}
              onChange={(e) => field.onChange(e.target.checked)}
              disabled={isPending}
              className="size-4 rounded border-input accent-mustard-600"
            />
          </FormControl>
          <div className="space-y-0.5 leading-tight">
            <FormLabel className="text-sm font-medium">
              Dans ma wishlist
            </FormLabel>
            <FormDescription className="text-xs">
              Coche si tu ne possèdes pas (encore) ce jeu mais que tu
              veux le suivre.
            </FormDescription>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const tagsField = (
    <FormField
      control={form.control}
      name="typeIds"
      render={({ field }) => {
        const selected = new Set(field.value);
        const toggle = (id: string) => {
          const next = new Set(selected);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          field.onChange([...next]);
        };

        // Groupe les tags disponibles par catégorie pour les 4 sections.
        const grouped: Record<GameTypeCategory, GameTypeOption[]> = {
          TYPE: [],
          MECHANIC: [],
          STYLE: [],
          THEME: [],
        };
        for (const t of availableTypes) grouped[t.category].push(t);

        // Liste des tags sélectionnés, dans l'ordre des catégories
        // puis alphabétique (cohérent avec listGameTypes serveur).
        const selectedTags = availableTypes.filter((t) =>
          selected.has(t.id),
        );

        return (
          <FormItem>
            <FormLabel>Tags</FormLabel>
            <FormControl>
              {availableTypes.length === 0 ? (
                <p className="rounded-md border border-dashed bg-muted/30 p-3 text-sm italic text-muted-foreground">
                  Aucun tag défini. Charge les défauts ou crée-en
                  depuis{" "}
                  <a
                    href="/settings"
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    Paramètres
                  </a>
                  .
                </p>
              ) : (
                <div className="space-y-3">
                  {/* Récap des tags sélectionnés — toujours visible.
                      Clic sur un chip pour le retirer rapidement. */}
                  <div className="min-h-9 rounded-md border bg-muted/20 p-2">
                    {selectedTags.length === 0 ? (
                      <p className="px-1 text-xs italic text-muted-foreground">
                        Aucun tag sélectionné — choisis-en dans les
                        sections ci-dessous.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTags.map((t) => {
                          const colors = typeColorClasses(t.category);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => toggle(t.id)}
                              disabled={isPending}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition",
                                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                colors,
                                "hover:opacity-80",
                              )}
                              aria-label={`Retirer ${t.name}`}
                            >
                              {t.emoji ? (
                                <span aria-hidden>{t.emoji}</span>
                              ) : null}
                              {t.name}
                              <X className="size-3" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Sections pliables — une par catégorie. Repliées
                      par défaut, on déplie celle qu'on veut éditer. */}
                  <div className="space-y-2">
                    {CATEGORY_ORDER.map((cat) => {
                      const tagsInCat = grouped[cat];
                      if (tagsInCat.length === 0) return null;
                      const selectedInCat = tagsInCat.filter((t) =>
                        selected.has(t.id),
                      ).length;
                      return (
                        <details
                          key={cat}
                          className="group rounded-md bg-card shadow-xs"
                        >
                          <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm font-medium hover:bg-muted/40">
                            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
                            <span aria-hidden>{CATEGORY_EMOJIS[cat]}</span>
                            <span className="flex-1">
                              {CATEGORY_LABELS[cat]}
                            </span>
                            {selectedInCat > 0 ? (
                              <span className="text-xs text-muted-foreground">
                                {selectedInCat} sélectionné
                                {selectedInCat > 1 ? "s" : ""}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                {tagsInCat.length} dispo
                                {tagsInCat.length > 1 ? "s" : ""}
                              </span>
                            )}
                          </summary>
                          <div className="flex flex-wrap gap-2 border-t p-3">
                            {tagsInCat.map((t) => {
                              const isSelected = selected.has(t.id);
                              const colors = typeColorClasses(t.category);
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => toggle(t.id)}
                                  disabled={isPending}
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition",
                                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    isSelected
                                      ? `${colors} border-transparent shadow-sm`
                                      : "border-input bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                                  )}
                                >
                                  {isSelected ? (
                                    <Check className="size-3.5" />
                                  ) : t.emoji ? (
                                    <span aria-hidden>{t.emoji}</span>
                                  ) : null}
                                  {t.name}
                                </button>
                              );
                            })}
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </div>
              )}
            </FormControl>
            <FormDescription>
              Plusieurs tags possibles par catégorie. Gère la liste
              depuis{" "}
              <a
                href="/settings"
                className="underline underline-offset-2 hover:text-foreground"
              >
                Paramètres
              </a>
              .
            </FormDescription>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );

  const playersFields = (
    <div className="grid grid-cols-2 gap-4">
      <FormField
        control={form.control}
        name="minPlayers"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Joueurs min *</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={1}
                max={MAX_PLAYERS}
                value={field.value}
                onChange={(e) =>
                  field.onChange(
                    e.target.value === "" ? "" : Number(e.target.value),
                  )
                }
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="maxPlayers"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Joueurs max *</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={1}
                max={MAX_PLAYERS}
                value={field.value}
                onChange={(e) =>
                  field.onChange(
                    e.target.value === "" ? "" : Number(e.target.value),
                  )
                }
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );

  const durationFields = (
    <div className="grid grid-cols-2 gap-4">
      <FormField
        control={form.control}
        name="durationMin"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Durée min</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={5}
                max={600}
                placeholder="en minutes"
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="durationMax"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Durée max</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={5}
                max={600}
                placeholder="en minutes"
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );

  const complexityAgeFields = (
    <div className="grid grid-cols-2 gap-4">
      <FormField
        control={form.control}
        name="complexity"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Complexité</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={1}
                max={5}
                step={0.1}
                placeholder="1.0 – 5.0"
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
              />
            </FormControl>
            <FormDescription>Échelle BGG : 1 simple → 5 lourd</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="minAge"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Âge minimum</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={1}
                max={99}
                placeholder="—"
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );

  // Temps logistiques (fiche-outil).
  const logisticsFields = (
    <div className="grid grid-cols-2 gap-4">
      <FormField
        control={form.control}
        name="setupMinutes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Installation</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={1}
                max={120}
                placeholder="en minutes"
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
              />
            </FormControl>
            <FormDescription>Temps de mise en place</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="explainMinutes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Explication</FormLabel>
            <FormControl>
              <Input
                type="number"
                min={1}
                max={120}
                placeholder="en minutes"
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
              />
            </FormControl>
            <FormDescription>Temps pour expliquer les règles</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );

  const storageField = (
    <FormField
      control={form.control}
      name="storageLocation"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Rangement</FormLabel>
          <FormControl>
            <Input
              placeholder="Étagère salon, placard couloir…"
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const publisherDesignerFields = (
    <div className="grid grid-cols-2 gap-4">
      <FormField
        control={form.control}
        name="publisher"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Éditeur</FormLabel>
            <FormControl>
              <Input
                placeholder="Ex : Kosmos"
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
        name="designer"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Designer</FormLabel>
            <FormControl>
              <Input
                placeholder="Ex : Klaus Teuber"
                {...field}
                value={field.value ?? ""}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );

  const ratingField = (
    <FormField
      control={form.control}
      name="rating"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Ma note</FormLabel>
          <FormControl>
            <StarRating
              value={field.value}
              onChange={field.onChange}
              disabled={isPending}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const priceField = (
    <FormField
      control={form.control}
      name="price"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Prix d&apos;achat</FormLabel>
          <FormControl>
            <Input
              type="number"
              min={0}
              max={1000}
              step="0.01"
              inputMode="decimal"
              placeholder="en euros"
              value={field.value ?? ""}
              onChange={(e) =>
                field.onChange(
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
            />
          </FormControl>
          <FormDescription>
            Sert à calculer le coût par partie sur la fiche
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const commentField = (
    <FormField
      control={form.control}
      name="comment"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Mon commentaire</FormLabel>
          <FormControl>
            <Textarea
              rows={3}
              placeholder="Ce que tu en penses, anecdotes, conseils..."
              {...field}
              value={field.value ?? ""}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  // Une erreur dans un champ replié resterait invisible : on déplie
  // « Plus de détails ». Si rien ne cloche dans les champs visibles, on
  // amène le curseur sur le premier champ en erreur (les champs numériques
  // ne passent pas leur ref à RHF, qui ne sait pas y mettre le focus).
  function onInvalid(errors: FieldErrors<GameFormValues>) {
    const keys = Object.keys(errors) as (keyof GameFormValues)[];
    const details = detailsRef.current;
    if (!details || keys.every((k) => ESSENTIAL_FIELDS.includes(k))) return;
    details.open = true;
    if (keys.some((k) => ESSENTIAL_FIELDS.includes(k))) return;
    requestAnimationFrame(() => {
      details.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    });
  }

  return (
    <Form {...form}>
      <form
        // Fonction fléchée : handleSubmit n'est appelé qu'à l'envoi, pas
        // au rendu (la règle react-hooks/refs y verrait une lecture de ref).
        onSubmit={(e) => form.handleSubmit(onSubmit, onInvalid)(e)}
        // noValidate : la validation est celle de Zod, avec ses messages.
        // Sinon le navigateur bloque l'envoi sur un min/max natif d'un
        // champ replié, sans rien afficher.
        noValidate
        className="space-y-8"
      >
        {layout === "essentials" ? (
          <>
            <div className="space-y-4">
              {nameField}
              {playersFields}
              {durationFields}
              {tagsField}
            </div>

            {/* group/details nommé : les catégories de tags, dépliables
                elles aussi, ont leur propre « group ». */}
            <details
              ref={detailsRef}
              className="group/details rounded-xl bg-card shadow-xs"
            >
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open/details:rotate-180" />
                <span className="text-sm font-medium">Plus de détails</span>
                <span className="truncate text-xs text-muted-foreground">
                  Rangement, prix, notes…
                </span>
              </summary>
              <div className="space-y-4 border-t px-4 py-4">
                {storageField}
                {logisticsFields}
                {ratingField}
                {priceField}
                {commentField}
                {descriptionField}
                {rulesField}
                {imageField}
                {complexityAgeFields}
                {publisherDesignerFields}
              </div>
            </details>
          </>
        ) : (
          <>
            <section className="space-y-4">
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                Le jeu
              </h2>

              {nameField}
              {descriptionField}
              {rulesField}
              {imageField}
              {wishlistField}
              {tagsField}
              {playersFields}
              {durationFields}
              {complexityAgeFields}
              {logisticsFields}
              {storageField}
              {publisherDesignerFields}
            </section>

            <section className="space-y-4 border-t pt-6">
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                Mes notes (optionnel)
              </h2>

              {ratingField}
              {priceField}
              {commentField}
            </section>
          </>
        )}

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

/**
 * « Catan est rangé » (le nom mène à la fiche), avec l'action « Ajouter
 * une extension » qui rouvre la recherche en mode extension
 * (/library/new?extensionOf=…). Pour une extension tout juste ajoutée :
 * « Une autre extension » du même jeu de base.
 */
function showAddedToast(
  id: string,
  values: GameFormValues,
  afterAdd: NonNullable<Props["afterAdd"]>,
  navigate: (href: string) => void,
) {
  const ficheHref = values.wishlist ? `/wishlist/${id}` : `/library/${id}`;
  const extensionParentId = afterAdd.extensionOf?.id ?? id;
  const offer = afterAdd.extensionOf !== null || afterAdd.offerExtension;

  toast.success(
    <span>
      <Link
        href={ficheHref}
        className="font-semibold underline underline-offset-2"
      >
        {values.name}
      </Link>{" "}
      {values.wishlist ? "est dans tes envies" : "est rangé"}
    </span>,
    {
      description: afterAdd.extensionOf
        ? `Extension de ${afterAdd.extensionOf.name}`
        : undefined,
      // Plus long que les 4 s par défaut : le temps de lire et d'agir.
      duration: 8000,
      action: offer
        ? {
            label: afterAdd.extensionOf
              ? "Une autre extension"
              : "Ajouter une extension",
            onClick: () =>
              navigate(`/library/new?extensionOf=${extensionParentId}`),
          }
        : undefined,
    },
  );
}
