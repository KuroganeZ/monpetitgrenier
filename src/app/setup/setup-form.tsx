// Formulaire de création du compte propriétaire (premier lancement).

"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Dices } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setupOwnerAction, type SetupState } from "./actions";

const initialState: SetupState = {};

export function SetupForm() {
  const [state, formAction, isPending] = useActionState(
    setupOwnerAction,
    initialState,
  );

  if (state.done) {
    return (
      <Card className="w-full max-w-sm py-6">
        <CardHeader className="px-6">
          <CardTitle className="inline-flex items-center gap-2 text-lg">
            <Dices className="size-5 text-mustard-600" />
            Compte créé !
          </CardTitle>
          <CardDescription>
            Ton compte propriétaire est prêt.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6">
          <Link
            href="/login"
            className={cn(buttonVariants({ size: "lg" }), "w-full")}
          >
            Se connecter
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm py-6">
      <CardHeader className="px-6">
        <CardTitle className="inline-flex items-center gap-2 text-lg">
          <Dices className="size-5 text-mustard-600" />
          Premier lancement
        </CardTitle>
        <CardDescription>
          Crée le compte propriétaire (unique) de ton grenier.
        </CardDescription>
      </CardHeader>

      <CardContent className="px-6">
        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Prénom</Label>
            <Input id="name" name="name" required autoComplete="given-name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Mot de passe (8 caractères min.)</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </div>

          {state.error ? (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          ) : null}

          <Button type="submit" disabled={isPending} size="lg" className="w-full">
            {isPending ? "Création..." : "Créer le compte"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
