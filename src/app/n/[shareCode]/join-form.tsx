// Formulaire d'accueil invité : "Comment t'appelles-tu ?".
// Affiché tant que l'invité n'a pas de cookie pour cette soirée.

"use client";

import { useTransition } from "react";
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

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

type Props = {
  shareCode: string;
  nightTitle: string;
  nightDate: Date;
  nightLocation: string | null;
  action: (
    shareCode: string,
    input: JoinNightInput,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function JoinForm({
  shareCode,
  nightTitle,
  nightDate,
  nightLocation,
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
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center">
      <Card className="w-full max-w-sm py-6">
        <CardHeader className="px-6">
          <CardTitle className="text-lg">{nightTitle}</CardTitle>
          <CardDescription className="space-y-1 text-sm">
            <span className="flex items-center gap-2">
              <Calendar className="size-3.5 shrink-0" />
              <span className="capitalize">{formatDate(nightDate)}</span>
            </span>
            {nightLocation ? (
              <span className="flex items-center gap-2">
                <MapPin className="size-3.5 shrink-0" />
                <span className="line-clamp-1">{nightLocation}</span>
              </span>
            ) : null}
          </CardDescription>
        </CardHeader>

        <CardContent className="px-6">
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
                {isPending ? "..." : "Rejoindre la soirée"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
