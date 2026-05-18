// Route handler Auth.js — accepte les requêtes GET et POST sur /api/auth/*.
// `handlers` est construit par NextAuth() dans src/auth.ts.

import { handlers } from "@/auth";

export const { GET, POST } = handlers;
