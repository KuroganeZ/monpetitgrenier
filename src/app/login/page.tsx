// Page de connexion du propriétaire.
// Form soumis via Server Action (loginAction). Le state d'erreur est géré
// par useActionState et affiché sous le formulaire.

"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Dices } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PurgeOfflineCache } from "@/components/offline/purge-offline-cache";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = {};

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ground p-4">
      {/* Plus de session : les pages gardées hors ligne sont effacées. */}
      <PurgeOfflineCache />
      <Card className="w-full max-w-sm py-6">
        <CardHeader className="px-6">
          <CardTitle className="inline-flex items-center gap-2 text-lg">
            <Dices className="size-5 text-mustard-600" />
            Mon Petit Grenier
          </CardTitle>
          <CardDescription>Connexion propriétaire</CardDescription>
        </CardHeader>

        <CardContent className="px-6">
          <form action={formAction} className="space-y-4">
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
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </div>

            {state.error ? (
              <p role="alert" className="text-sm text-destructive">
                {state.error}
              </p>
            ) : null}

            <Button
              type="submit"
              disabled={isPending}
              size="lg"
              className="w-full"
            >
              {isPending ? "Connexion..." : "Se connecter"}
            </Button>
          </form>

          {/* /setup redirige vers /login si un compte existe déjà — le lien
              n'est donc utile qu'au vrai premier lancement. */}
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Premier lancement ?{" "}
            <Link href="/setup" className="underline underline-offset-2 hover:text-foreground">
              Créer le compte propriétaire
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
