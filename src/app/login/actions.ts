// Server Action de connexion. Appelée par le formulaire /login.
//
// signIn() d'Auth.js redirige automatiquement après succès (NEXT_REDIRECT),
// il faut donc relancer cette erreur spécifique pour que Next la gère.

"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export type LoginState = { error?: string };

export async function loginAction(
  _prevState: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/",
    });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return { error: "Email ou mot de passe incorrect." };
      }
      return { error: "Erreur d'authentification. Réessaie." };
    }
    // Pour les NEXT_REDIRECT et autres erreurs internes Next, relancer.
    throw error;
  }
}
