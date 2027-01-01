import {z} from "zod";
export const referenceId=z.string().regex(/^[a-z0-9][a-z0-9-]{0,119}$/);
export const referenceSha=z.string().regex(/^[a-f0-9]{64}$/);
export const referenceContext=z.strictObject({players:z.number().int().min(2).max(6),module:z.enum(["base","portails"]),profile:z.enum(["terriens","other"])});
export const referenceRequest=z.discriminatedUnion("op",[
 z.strictObject({op:z.literal("catalogue"),context:referenceContext,query:z.string().max(120).optional()}),
 z.strictObject({op:z.literal("article"),context:referenceContext,revision:referenceSha,id:referenceId})
]);
export const referenceAnchor=z.strictObject({source:z.enum(["livret-vf","livret-en-2021"]),pages:z.array(z.number().int().min(1).max(32)).min(1).max(32),section:z.string().min(1).max(500)});
export const referenceRow=z.strictObject({id:referenceId,title:z.string().min(1).max(200),category:z.enum(["Règles","Repères","Peuples","Technologies","Pièces","Découvertes","Portails"]),module:z.enum(["all","base","portails","terriens-base","terriens"]),body:z.array(z.string().min(1).max(5000)).min(1).max(40),sources:z.array(referenceAnchor).min(1).max(20),status:z.enum(["reference","reserved"]),requires:z.array(z.string().min(1).max(160)).max(8),parent:referenceId.nullable(),parents:z.array(referenceId).min(1).max(10).optional(),players:z.array(z.number().int().min(2).max(6)).min(1).max(5).optional()});
export type ReferenceRow=z.infer<typeof referenceRow>;
export type ReferenceContext=z.infer<typeof referenceContext>;
export type ReferenceRequest=z.infer<typeof referenceRequest>;
export type ReferenceItem={id:string;title:string;category:ReferenceRow["category"];reserved:boolean;count:number;searchText:string};
export type ReferenceResult={status:"blocked"|"changed"|"out-of-scope"}|{status:"catalogue";revision:string;items:ReferenceItem[]}|{status:"article";revision:string;title:string;rows:ReferenceRow[]};
