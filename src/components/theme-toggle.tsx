// Choix du thème : Auto (suit l'appareil), Clair ou Sombre, chacun avec
// sa miniature. Appelle une Server Action qui pose le cookie et revalide
// le layout pour propager la classe du thème sur <html>.

"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ChoiceGroup } from "@/components/shared/choice-group";
import { ThemePreview } from "@/components/settings/theme-preview";
import type { Theme } from "@/lib/validation/theme";

const OPTIONS = (
  [
    { value: "system", label: "Auto" },
    { value: "light", label: "Clair" },
    { value: "dark", label: "Sombre" },
  ] as const satisfies readonly { value: Theme; label: string }[]
).map((o) => ({
  value: o.value,
  label: (
    <>
      <ThemePreview theme={o.value} />
      {o.label}
    </>
  ),
}));

type Props = {
  current: Theme;
  setThemeAction: (
    theme: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function ThemeToggle({ current, setThemeAction }: Props) {
  // L'option choisie s'allume tout de suite, sans attendre le serveur.
  const [value, setValue] = useState<Theme>(current);
  const [isPending, startTransition] = useTransition();

  function handleChange(next: Theme) {
    setValue(next);
    startTransition(async () => {
      const result = await setThemeAction(next);
      if (!result.ok) {
        setValue(current);
        toast.error(result.error);
      }
    });
  }

  return (
    <ChoiceGroup
      label="Thème"
      value={value}
      options={OPTIONS}
      onChange={handleChange}
      disabled={isPending}
      className="max-w-sm"
      itemClassName="h-auto flex-col gap-1.5 p-2 md:h-auto"
    />
  );
}
