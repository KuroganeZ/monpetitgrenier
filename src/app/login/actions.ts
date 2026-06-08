// Server Action de connexion. Appelée par le formulaire /login.
//
// signIn() d'Auth.js redirige automatiquement après succès (NEXT_REDIRECT),
// il faut donc relancer cette erreur spécifique pour que Next la gère.

"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { isLoginLocked } from "@/lib/rate-limit";

export type LoginState = { error?: string };

export async function loginAction(
  _prevState: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  // Message clair en cas de verrouillage (sinon l'utilisateur verrait
  // « identifiants incorrects », trompeur). Lecture seule : c'est authorize()
  // qui compte réellement les échecs.
  const email = String(formData.get("email") ?? "");
  const lock = isLoginLocked(email);
  if (lock.locked) {
    const minutes = Math.max(1, Math.ceil(lock.retryAfterMs / 60000));
    return {
      error: `Trop de tentatives. Réessaie dans ${minutes} min.`,
    };
  }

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
