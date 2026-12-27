import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { InputField } from "@/components/ui/input-field";
import { Notice } from "@/components/ui/notice";
import { ContentState } from "@/components/ui/content-state";
import { RatingStepper } from "@/components/game/rating-stepper";

describe("Primitives Club 57", () => {
  it("keeps historical roles while exposing semantic aliases", () => {
    expect(buttonVariants({ variant: "primary" })).toEqual(buttonVariants({ variant: "default" }));
    expect(buttonVariants({ variant: "quiet" })).toEqual(buttonVariants({ variant: "ghost" }));
    expect(buttonVariants({ variant: "danger" })).toEqual(buttonVariants({ variant: "destructive" }));
    expect(buttonVariants({ size: "default" })).toContain("min-h-11");
    expect(buttonVariants({ size: "icon" })).toContain("size-11");
  });
  it("keeps a named icon button and busy feedback without a submit", () => {
    const named = renderToStaticMarkup(<IconButton aria-label="Options">…</IconButton>);
    expect(named).toContain('aria-label="Options"');
    expect(named).toContain('type="button"');
    const pending = renderToStaticMarkup(<Button type="button" loading>Préparer</Button>);
    expect(pending).toContain('aria-busy="true"');
    expect(pending).toContain('aria-disabled="true"');
    expect(pending).toContain("Préparer");
  });
  it("connects the field error and label to the actual id", () => {
    const markup = renderToStaticMarkup(<InputField id="score" label="Points" error="Nombre entier requis" hint="Sans décimale" />);
    expect(markup).toContain('for="score"');
    expect(markup).toContain('id="score"');
    expect(markup).toContain('aria-describedby="score-hint score-error"');
    expect(markup).toContain('aria-invalid="true"');
    expect(markup).toContain('role="alert"');
  });
  it("always includes a text notice and limits announcements to requested live notices", () => {
    const staticNotice = renderToStaticMarkup(<Notice title="Information">Texte</Notice>);
    expect(staticNotice).not.toContain('role="status"');
    expect(staticNotice).toContain("Information");
    const error = renderToStaticMarkup(<Notice tone="error" title="Erreur" live>Réessaie.</Notice>);
    expect(error).toContain('role="alert"');
  });
  it("keeps state geometry in a single region and separates personal notes", () => {
    for (const state of ["loading", "empty", "error", "ready"] as const) {
      const markup = renderToStaticMarkup(<ContentState state={state} className="min-h-64" empty="Aucun jeu">Root</ContentState>);
      expect(markup).toContain('data-slot="content-state"');
      expect(markup).toContain("min-h-64");
    }
    const note = renderToStaticMarkup(<RatingStepper value={8.5} onChange={() => {}} />);
    expect(note).toContain("8,5/10");
    expect(note).not.toContain("BGG");
    expect(note).toContain('aria-label="Retirer 0,5"');
    expect(note).toContain('aria-label="Ajouter 0,5"');
  });
});
