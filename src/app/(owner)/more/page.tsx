import { Mascot } from "@/components/shared/mascot";
import Link from "next/link";
import {
  ChevronRight,
  PackagePlus,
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
import { resolveBuildVersion } from "@/lib/build-version";

export const metadata: Metadata = { title: pageTitle("Plus") };

const GROUPS = [
  { title: "Ma collection", links: [
  { href: "/listes", label: "Mes listes", icon: ListChecks },
  { href: "/listes?liste=achats", label: "Mes acquisitions", icon: PackagePlus },
  { href: "/tri", label: "Noter mes jeux", icon: Star },
  {
    href: "/?sort=rangement&view=grid&status=owned",
    label: "Où sont mes jeux ?",
    icon: MapPin,
  },
  ] },
  { title: "Mes parties", links: [
  { href: "/bilan", label: "Bilan", icon: Lightbulb },
  { href: "/defis", label: "Défis", icon: Target },
  { href: "/leaderboard", label: "Classements", icon: Trophy },
  { href: "/retro", label: "Rétrospective de l'année", icon: Sparkles },
  { href: "/history", label: "Historique des parties", icon: History },
  ] },
  { title: "Mon compte", links: [
  { href: "/settings#partage", label: "Partager ma ludothèque", icon: Share2 },
  { href: "/settings", label: "Paramètres", icon: Settings },
  ] },
];

export default function MorePage() {
  const buildVersion = resolveBuildVersion(
    process.env.MPG_APP_VERSION,
    process.env.MPG_APP_COMMIT,
  );
  async function logoutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <header className="flex items-center justify-between gap-4 rounded-3xl bg-cherry px-5 py-4 text-[#fff9ed]">
        <div>
          <h1 className="font-serif text-4xl">Plus</h1>
          <Link className="inline-flex min-h-11 items-center gap-1 font-semibold text-cream" href="/parties/nouvelle?hors=1">
            Partie hors collection <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
        <Mascot mood="joie" size={76} />
      </header>
      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {GROUPS.map(group => (
          <section key={group.title}>
            <h2 className="mb-3 font-serif text-2xl">{group.title}</h2>
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-xs">
              {group.links.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-2 transition-colors hover:bg-muted focus-visible:outline-offset-[-3px]">
                    <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                    <span className="flex-1 font-medium">{label}</span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" className="w-full sm:w-auto">
          <LogOut className="size-4" />
          Se déconnecter
        </Button>
      </form>
      <p data-testid="build-version" className="text-center text-xs text-muted-foreground">
        {buildVersion
          ? <span title={buildVersion.commit}>Version {buildVersion.version} · {buildVersion.commit.slice(0, 7)}</span>
          : "Version non identifiée"}
      </p>
    </div>
  );
}
