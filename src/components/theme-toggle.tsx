// Bouton bascule light / dark. Appelle une Server Action qui set le cookie
// et revalide le layout pour propager la classe "dark" sur <html>.

"use client";

import { useTransition } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Theme } from "@/lib/theme-cookie";

type Props = {
  current: Theme;
  toggleAction: () => Promise<{ theme: Theme }>;
};

export function ThemeToggle({ current, toggleAction }: Props) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      await toggleAction();
    });
  }

  const isDark = current === "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleClick}
      disabled={isPending}
      aria-label={isDark ? "Passer en mode clair" : "Passer en mode sombre"}
    >
      {isDark ? <Sun /> : <Moon />}
      {isDark ? "Mode clair" : "Mode sombre"}
    </Button>
  );
}
