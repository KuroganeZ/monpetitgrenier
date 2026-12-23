"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { moveJournal } from "@/server/lists";

const id = z.string().min(1).max(100);
const command = z.object({
  op: z.literal("move"), source: id, target: id,
  undo: z.enum(["yes","no"]), count: z.coerce.number().int().positive(),
  confirm: z.literal("on"),
});

export async function changeList(form: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const parsed = command.safeParse(Object.fromEntries(form));
  const url = "/listes?liste=achats";
  if (!parsed.success) redirect(url + "&etat=invalide");
  const data = parsed.data;
  let ok = true;
  try {
    ok = await moveJournal(data.source, data.target, data.undo === "yes", data.count);
  } catch {
    ok = false;
  }
  revalidatePath("/", "layout");
  redirect(url + "&etat=" + (ok ? "ok" : "erreur"));
}
