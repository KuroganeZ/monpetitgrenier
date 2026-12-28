"use client";

import { ChoiceGroup } from "@/components/shared/choice-group";
import { useDesktopNavigation, setDesktopNavigation } from "@/components/nav/desktop-navigation";
import { cn } from "@/lib/utils";

export function NavigationChoice() {
  const mode = useDesktopNavigation();
  return (
    <div className="space-y-4">
      <ChoiceGroup label="Navigation sur ordinateur" value={mode}
        options={[{ value: "rail", label: "Rail" }, { value: "top", label: "En haut" }]}
        onChange={setDesktopNavigation} className="max-w-sm grid-cols-2" />
      <div aria-label={`Aperçu de la navigation : ${mode === "rail" ? "rail gauche" : "barre en haut"}`} role="img"
        className="max-w-md rounded-xl border border-field bg-ground p-2">
        <div className="flex min-h-8 items-center gap-2 rounded-md border bg-card px-2"><span className="size-4 rounded-full bg-primary" /><span className="h-1.5 w-20 rounded bg-primary" /></div>
        <div className={cn("mt-2 grid gap-2", mode === "rail" && "grid-cols-[4.5rem_minmax(0,1fr)]")}>
          <div className={cn("flex gap-1.5 rounded-md border bg-card p-1.5", mode === "rail" ? "flex-col" : "flex-row")} aria-hidden>
            {[0,1,2,3].map(i => <span key={i} className={cn("h-4 rounded-sm bg-muted", i === 0 && "bg-primary", mode === "top" ? "w-full" : "w-auto")} />)}
          </div>
          <div className="min-w-0 space-y-2 rounded-md border bg-card p-2" aria-hidden>
            <span className="block font-display text-sm font-bold uppercase text-primary">Ludothèque</span>
            <div className="grid grid-cols-3 gap-1.5">{[1,2,3].map(i => <div key={i} className="aspect-square rounded-sm bg-secondary" />)}</div>
          </div>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">Ce choix s’applique au bureau sur ce navigateur. Sur téléphone, les usages restent accessibles en bas. Les animations respectent les préférences de réduction des mouvements de ton appareil.</p>
    </div>
  );
}
