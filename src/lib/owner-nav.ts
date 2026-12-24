export const sections = [
  { href: "/", mobile: "Ludothèque", desktop: "Ludothèque", roots: ["/library"] },
  { href: "/nights", mobile: "Soirées", desktop: "Soirées", roots: ["/nights"] },
  { href: "/parties/nouvelle", mobile: "Parties", desktop: "Parties", roots: ["/parties"] },
  { href: "/amis", mobile: "Amis", desktop: "Amis", roots: ["/amis"] },
  { href: "/more", mobile: "Plus", desktop: "Plus", roots: ["/more", "/tri", "/retro", "/defis", "/bilan", "/oublies", "/tonight"] },
  { href: "/history", desktop: "Historique", roots: ["/history"] },
  { href: "/listes", desktop: "Mes listes", roots: ["/listes"] },
  { href: "/leaderboard", desktop: "Classements", roots: ["/leaderboard"] },
  { href: "/settings", desktop: "Paramètres", roots: ["/settings"] },
] as const;

export function currentSection(path: string, mobile: boolean) {
  if (path === "/") return "/";
  const section = sections.find(item =>
    item.roots.some(root => path === root || path.startsWith(root + "/")));
  if (!section || (mobile && !("mobile" in section))) return "/more";
  return section.href;
}
