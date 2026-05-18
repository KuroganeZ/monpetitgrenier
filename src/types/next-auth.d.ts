// Augmentation des types Auth.js : on ajoute `id` à session.user.
// Le mapping est fait par les callbacks jwt/session dans src/auth.ts.

import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
  }
}
