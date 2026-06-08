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
          // On compte aussi les emails inexistants : sinon un attaquant
          // pourrait sonder sans limite tant qu'il se trompe d'email.
          recordLoginFailure(email);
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
