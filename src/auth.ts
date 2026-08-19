// Configuration Auth.js v5 — provider Credentials (email + mot de passe).
//
// Stratégie de session : JWT (pas de table de sessions en base).
// Le hash de mot de passe est comparé via bcryptjs contre User.passwordHash.
//
// Callbacks : on propage `user.id` jusqu'à `session.user.id` pour que les
// Server Actions et les RSC puissent identifier le propriétaire.

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { db } from "@/lib/db";
import { credentialsSchema } from "@/lib/validation/auth";
import {
  clearLoginFailures,
  isLoginLocked,
  recordLoginFailure,
} from "@/lib/rate-limit";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (token.id && session.user) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        // Barrière anti-bruteforce : on bloque le compte après trop d'échecs
        // récents. Couvre aussi le POST direct sur /api/auth (l'attaquant ne
        // passe pas forcément par loginAction).
        if (isLoginLocked(email).locked) return null;

        const user = await db.user.findUnique({ where: { email } });
        if (!user) {
          // On ne compte PAS les emails inexistants, contrairement à avant.
          //
          // Les indexer donnait à l'attaquant un dictionnaire de clés
          // gratuites dans la table de verrouillage : de quoi la saturer,
          // et donc chasser (ou empêcher) le verrou du seul compte qui
          // compte vraiment. Le remède était pire que le mal.
          //
          // Et il n'y avait rien à protéger ici : aucun mot de passe ne
          // peut réussir sur un compte qui n'existe pas. Le bruteforce du
          // vrai compte reste couvert par isLoginLocked ci-dessus, et
          // c'est lui qui garde le hachage bcrypt hors d'atteinte. Le
          // débit brut relève de Caddy, pas de ce module.
          return null;
        }

        const ok = await compare(password, user.passwordHash);
        if (!ok) {
          recordLoginFailure(email);
          return null;
        }

        // Succès : on remet le compteur à zéro.
        clearLoginFailures(email);
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
});
