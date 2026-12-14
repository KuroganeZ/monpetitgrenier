// Formulaire d'accueil invité : "Comment t'appelles-tu ?".
// Affiché tant que l'invité n'a pas de cookie pour cette soirée.

"use client";

import { useTransition } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, MapPin } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  joinNightSchema,
  type JoinNightInput,
} from "@/lib/validation/participant";

type Props = {
  shareCode: string;
  /** Prénom de l'organisateur : « Thibault t'invite ». */
  hostName: string;
  nightTitle: string;
  nightDateLabel: string;
  nightLocation: string | null;
  /** Le mot de l'organisateur, s'il en a laissé un. */
  description: string | null;
  /**
   * Qui vient déjà et à quoi on jouera, rendu côté serveur. Avant de
   * donner son prénom, l'invité doit savoir où il met les pieds.
   */
  preview?: ReactNode;
  action: (
    shareCode: string,
    input: JoinNightInput,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function JoinForm({
  shareCode,
  hostName,
  nightTitle,
  nightDateLabel,
  nightLocation,
  description,
  preview,
  action,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<JoinNightInput>({
    resolver: zodResolver(joinNightSchema),
    defaultValues: { name: "" },
  });

  function onSubmit(values: JoinNightInput) {
    startTransition(async () => {
      const result = await action(shareCode, values);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] items-center justify-center">
      {/* Un billet d'invitation, comme celui de la prochaine soirée sur
          l'accueil de l'organisateur : la première chose que voit un
          invité doit dire « tu es attendu », pas « remplis ce champ ». */}
      <Card className="animate-fade-up w-full max-w-md gap-0 overflow-hidden rounded-3xl border py-0 shadow-lg">
        <CardHeader className="gap-2 bg-[#302b44] px-6 py-6 text-[#fff7e6]">
          <p className="text-xs font-bold text-[#ffcd83] uppercase tracking-[0.18em]">
            {hostName} t&apos;invite
          </p>
          <CardTitle className="font-serif text-3xl font-bold leading-tight [overflow-wrap:anywhere]">
            {/* Le titre de la page : c'est la soirée qu'on rejoint. */}
            <h1>{nightTitle}</h1>
          </CardTitle>
          <CardDescription className="space-y-1 text-sm text-[#f6e8d4]">
            <span className="flex items-center gap-2">
              <Calendar className="size-3.5 shrink-0" />
              <span>{nightDateLabel}</span>
            </span>
            {nightLocation ? (
              <span className="flex items-center gap-2">
                <MapPin className="size-3.5 shrink-0" />
                <span className="[overflow-wrap:anywhere]">{nightLocation}</span>
              </span>
            ) : null}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5 px-6 py-6">
          {description ? (
            <p className="text-sm whitespace-pre-line text-foreground">
              {description}
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">Ton prénom suffit pour répondre, sans créer de compte.</p>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Comment t&apos;appelles-tu ?</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ton prénom"
                        autoFocus
                        autoComplete="given-name"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                size="lg"
                disabled={isPending}
                className="w-full"
              >
                {isPending ? "Un instant…" : "Rejoindre la soirée"}
              </Button>
            </form>
          </Form>
          {preview}
        </CardContent>
      </Card>
    </div>
  );
}
