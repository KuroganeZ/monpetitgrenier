// Configuration Auth.js v5 — provider Credentials (email + mot de passe).
//
// Stratégie de session : JWT (pas de table de sessions en base).
// Le hash de mot de passe est comparé via bcryptjs contre User.passwordHash.
//
// Exports :
// - `handlers` : routes API (GET/POST) à brancher dans /api/auth/[...nextauth]
// - `auth`     : helper Server Component / Server Action pour lire la session
// - `signIn`   : Server Action pour se connecter
// - `signOut`  : Server Action pour se déconnecter

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { db } from "@/lib/db";
import { credentialsSchema } from "@/lib/validation/auth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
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
        const user = await db.user.findUnique({ where: { email } });
        if (!user) return null;

        const ok = await compare(password, user.passwordHash);
        if (!ok) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
});
