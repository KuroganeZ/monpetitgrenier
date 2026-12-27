import { notFound } from "next/navigation";
import { canShowComponentRecipe } from "@/lib/component-recipe";
import { ComponentRecipe } from "@/components/recipe/component-recipe";

/** Owner layout authenticates; no production nav link, no data-changing handlers. */
export const dynamic = "force-dynamic";
export default function ComponentRecipePage() {
  if (!canShowComponentRecipe(process.env)) notFound();
  return <ComponentRecipe />;
}
