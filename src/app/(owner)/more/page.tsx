// Page « Plus » — destination du 5e onglet de la bottom nav mobile.
// Regroupe les sections secondaires (listes, classements, historique,
// paramètres) et la déconnexion. Sur desktop ces liens sont dans le header,
// mais la page reste accessible (inoffensif).

import Link from "next/link";
import {
  ChevronRight,
  History,
  Lightbulb,
  MapPin,
  ListChecks,
  LogOut,
  Settings,
  Share2,
  Sparkles,
  Star,
  Target,
  Trophy,
} from "lucide-react";
import { signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Plus") };

const LINKS = [
  { href: "/listes", label: "Mes listes", icon: ListChecks },
  { href: "/tri", label: "Noter mes jeux", icon: Star },
  {
    href: "/?sort=rangement&view=grid&status=owned",
    label: "Où sont mes jeux ?",
    icon: MapPin,
  },
  { href: "/bilan", label: "Bilan", icon: Lightbulb },
  { href: "/defis", label: "Défis", icon: Target },
  { href: "/leaderboard", label: "Classements", icon: Trophy },
  { href: "/retro", label: "Rétrospective de l'année", icon: Sparkles },
  { href: "/history", label: "Historique des parties", icon: History },
  { href: "/settings#partage", label: "Partager ma ludothèque", icon: Share2 },
  { href: "/settings", label: "Paramètres", icon: Settings },
];

export default function MorePage() {
  async function logoutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <h1 className="text-title">Plus</h1>

      <ul className="divide-y rounded-xl bg-card shadow-xs">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-14 items-center gap-3 px-4 transition active:bg-muted/50"
            >
              <Icon className="size-5 text-muted-foreground" />
              <span className="flex-1 font-medium">{label}</span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>

      <form action={logoutAction}>
        <Button type="submit" variant="outline" className="w-full sm:w-auto">
          <LogOut className="size-4" />
          Se déconnecter
        </Button>
      </form>
    </div>
  );
}
