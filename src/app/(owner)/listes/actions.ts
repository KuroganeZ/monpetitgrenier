"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { moveJournal, removeWish, saveWish } from "@/server/lists";

const id = z.string().min(1).max(100);
const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("add"), title: z.string().trim().min(1).max(150) }),
  z.object({ op: z.literal("remove"), id }),
  z.object({
    op: z.literal("move"), source: id, target: id,
    undo: z.enum(["yes","no"]), count: z.coerce.number().int().positive(),
    confirm: z.literal("on"),
  }),
]);

export async function changeList(form: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const parsed = command.safeParse(Object.fromEntries(form));
  const tab = form.get("op") === "move" ? "achats" : "envies";
  const url = "/listes?liste=" + tab;
  if (!parsed.success) redirect(url + "&etat=invalide");
  const data = parsed.data;
  let ok = true;
  try {
    if (data.op === "add") await saveWish(session.user.id, data.title);
    else if (data.op === "remove") await removeWish(session.user.id, data.id);
    else ok = await moveJournal(data.source, data.target, data.undo === "yes", data.count);
  } catch {
    ok = false;
  }
  revalidatePath("/", "layout");
  redirect(url + "&etat=" + (ok ? "ok" : "erreur"));
}
