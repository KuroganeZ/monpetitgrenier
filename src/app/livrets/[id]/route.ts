// GET /livrets/[id] : un livret de règles, pour le propriétaire connecté.

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getRulebookFile, rulebookResponse } from "@/server/rulebooks";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;
  const file = await getRulebookFile(id);
  if (!file) return new Response("Livret introuvable", { status: 404, headers:{"Cache-Control":"private, no-store"} });
  return rulebookResponse(file);
}
