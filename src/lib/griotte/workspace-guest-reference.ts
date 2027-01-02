import type { CatalogueScope } from "./catalogue-authority";
import { catalogueArticle, catalogueBrowse, catalogueMissingPrompt } from "./catalogue-authority";
import { guestReferenceText } from "@/lib/validation/rules-guide";
import { blockTexts } from "@/lib/validation/rules-guide-values";
import { qualificationFactsWireSchema } from "@/lib/validation/griotte-consultation";
import { z } from "zod";
import { CATALOGUE_QUERY_MAX } from "./qualified-navigation";
const gameId = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const facts = qualificationFactsWireSchema;
export const workspaceReferenceRequest = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("catalogue"), gameId, query: z.string().max(CATALOGUE_QUERY_MAX), facts }),
  z.strictObject({ op: z.literal("article"), gameId, id: z.string().regex(/^[a-z0-9-]{1,100}$/), revision: z.string().regex(/^[a-f0-9]{64}$/), facts }),
]).refine(x => Object.keys(x.facts).length <= 100);
export type WorkspaceReferenceRequest = z.infer<typeof workspaceReferenceRequest>;
const blocked = { status: "blocked" as const };
function safePrompt(prompt: ReturnType<typeof catalogueMissingPrompt>) {
  if (!prompt) return null;
  if (!guestReferenceText(prompt.label) || !guestReferenceText(prompt.help) ||
    prompt.input.kind === "enum" && prompt.input.options.some(option => !guestReferenceText(option.label))) return undefined;
  return prompt;
}
/** Projette seulement les preuves lisibles: aucun fichier, URL, SHA privé ni propriétaire. */
export function workspaceReferenceResult(scope: CatalogueScope, request: WorkspaceReferenceRequest, publicRevision: string) {
  if (scope.entry.gameId !== request.gameId || !/^[a-f0-9]{64}$/.test(publicRevision)) return blocked;
  if (request.op === "catalogue") {
    const result = catalogueBrowse(scope, request.query, request.facts);
    if (result.status !== "catalogue") return blocked;
    const prompt = safePrompt(result.prompt);
    if (prompt === undefined) return blocked;
    const items = result.items.filter(item => guestReferenceText(item.title) && guestReferenceText(item.theme));
    return { status: "catalogue" as const, revision: publicRevision, items, prompt, ...(result.approximate && items.length ? { approximate: true as const } : {}) };
  }
  if (request.revision !== publicRevision) return { status: "changed" as const };
  const result = catalogueArticle(scope, scope.revision, request.id, request.facts);
  if (result.status === "withheld") {
    const prompt = safePrompt(catalogueMissingPrompt(scope, result));
    return prompt === undefined ? blocked : { status: "withheld" as const, state: result.gate.state, prompt };
  }
  if (result.status !== "article") return result;
  if (!guestReferenceText(result.title) || result.proof.some(proof => !guestReferenceText(proof.doc) || !guestReferenceText(proof.section)) ||
    [...result.body.essentiel, ...result.body.detail].some(block => blockTexts(block).some(text => text.length > 0 && !guestReferenceText(text, 20_000)))) return blocked;
  return { status: "article" as const, revision: publicRevision, id: result.id, title: result.title,
    partial: result.partial, body: result.body, links: result.links.filter(link => guestReferenceText(link.title)),
    proof: result.proof.map((proof, index) => ({ anchorId: `source-${index + 1}`, doc: proof.doc, section: proof.section, pages: proof.pages, pdfPages: proof.pdfPages })),
  };
}
