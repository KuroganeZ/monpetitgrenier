import { JournalHeading } from "@/components/journal/journal-chrome";
import Link from "next/link";
import { ChevronRight, LogOut, Settings, Share2, Users, ListChecks, Star, ChartNoAxesColumn, CalendarClock, Trophy } from "lucide-react";
import { signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { resolveBuildVersion } from "@/lib/build-version";

export const metadata: Metadata = { title: pageTitle("Menu") };

const GROUPS = [
  { title: "Mes jeux", links: [
    { href: "/listes", label: "Mes listes", description: "Prêts, acquisitions, extensions et jeux partis", icon: ListChecks },
    { href: "/tri", label: "Noter mes jeux", description: "Une boîte à la fois, à ton rythme", icon: Star },
  ] },
  { title: "Mes souvenirs", links: [
    { href: "/bilan", label: "Bilan", description: "Le rythme de tes parties", icon: ChartNoAxesColumn },
    { href: "/defis", label: "Défis", description: "Tes objectifs et leur progression", icon: Trophy },
    { href: "/retro", label: "Rétro", description: "Ta rétrospective annuelle", icon: CalendarClock },
  ] },
  { title: "Mon compte", links: [
    { href: "/amis", label: "Amis", description: "Ton entourage et vos parties", icon: Users },
    { href: "/settings#partage", label: "Partager ma ludothèque", description: "Un lien vers ta collection en lecture seule", icon: Share2 },
    { href: "/settings", label: "Paramètres", description: "Apparence, ludothèque, partage et données", icon: Settings },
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
      <JournalHeading title="Menu" description="Les fonctions secondaires et ton compte, réunis au même endroit." />
      <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {GROUPS.map(group => (
          <section key={group.title} className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
            <h2 className="mb-3 font-heading text-xl font-extrabold">{group.title}</h2>
            <ul className="divide-y">
              {group.links.map(({ href, label, description, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} className="flex min-h-16 items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted focus-visible:outline-offset-[-3px]">
                    <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0 flex-1"><span className="block font-semibold wrap-anywhere">{label}</span><span className="block text-xs leading-relaxed text-muted-foreground wrap-anywhere">{description}</span></span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <form action={logoutAction} className="border-t pt-4">
        <Button type="submit" variant="outline" className="w-full sm:w-auto">
          <LogOut className="size-4" />
          Se déconnecter
        </Button>
      </form>
      <p data-testid="build-version" className="text-xs text-muted-foreground">
        {buildVersion
          ? <span title={buildVersion.commit}>Version {buildVersion.version} · {buildVersion.commit.slice(0, 7)}</span>
          : "Version non identifiée"}
      </p>
    </div>
  );
}
