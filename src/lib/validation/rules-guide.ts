// Schéma Zod du « Guide des règles » d'un jeu — source unique de vérité,
// types dérivés par z.infer.
//
// Le guide est produit HORS de l'app (à partir des livrets officiels), puis
// importé en JSON. Le même fichier alimente aussi les prototypes HTML
// autonomes : les clés restent en français, telles que le prototype Arcs les
// exporte, pour qu'aucune conversion ne soit nécessaire.
//
// Deux niveaux de contrôle :
//   1. la forme (types, identifiants, blocs connus) ;
//   2. les références croisées (superRefine) : chaque lien [[id]], chaque
//      catégorie, source, point à vérifier ou fiche citée doit exister.
//      Un guide aux liens cassés est REFUSÉ à l'import : c'est ce qui
//      garantit que les liens internes fonctionnent une fois dans l'app.
//
// Les champs inconnus (ex. « quiz », non affiché en V1) sont conservés
// (.loose()) : réimporter un guide ne perd rien.
//
// Version du format (formatVersion) :
//   - "1" : le format d'origine ;
//   - "2" : la v1, plus des champs FACULTATIFS — sur `jeu` (aNePasConfondre,
//     mecaniqueSignature, modesDisponibles, bienDemarrer, decompte), sur chaque fiche
//     (spoiler, joueurs, modes), sur chaque bloc (joueurs, modes), et deux
//     blocs (iconographie, arbre) ;
//   - "3" : la v2, plus la mise en forme — cinq blocs (titre, encadre,
//     suite, chiffres, points) et le surligné ==texte== dans les textes ;
//     et, facultatif, `premierePartie` (le parcours de première partie du
//     livret, pour le lien invité /g/[code]).
// Tout guide v1 reste valide tel quel. Les champs v2 sont lus quelle que
// soit la version déclarée : un guide v1 qui en porte n'est pas refusé
// (le script du skill le signale en conseil). Seule une version INCONNUE
// est refusée, et seulement à l'import (rulesGuideImportSchema) : un guide
// déjà en base n'est jamais masqué pour ça.

import { z } from "zod";
import { guideLearningSchema, type LearningSource } from "./guide-learning";
import {
  GUIDE_GROUPS,
  INLINE_LINK_RE,
  blockTexts,
  incompleteCoverage,
  type GuideGroup,
} from "./rules-guide-values";

// Les valeurs sans Zod vivent à part (rules-guide-values.ts) : les pages
// du guide les utilisent côté navigateur sans y embarquer Zod. Réexportées
// ici pour que rien ne change pour les autres fichiers.
export { GUIDE_GROUPS, INLINE_LINK_RE, blockTexts, incompleteCoverage, type GuideGroup };

/** Identifiant stable : kebab-case, utilisé dans les URL et les liens [[id]]. */
const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Identifiant attendu en kebab-case (a-z, 0-9, -)");

const textSchema = z.string().min(1);

/** Versions du format connues. */
export const GUIDE_FORMAT_VERSIONS = ["1", "2", "3"] as const;

// ─── Filtres de contexte (v2) ───────────────────────────────────────────
// Sur une fiche ou un bloc : les nombres de joueurs et les modes de jeu
// auxquels il s'applique. Absent = s'applique toujours.

/** Un nombre de joueurs (1 à 20). */
const playerCountSchema = z.number().int().min(1).max(20);
/** Un mode de jeu (« competitif », « coop », « solo »…), en kebab-case. */
const modeSchema = idSchema;

const contextFilters = {
  joueurs: z.array(playerCountSchema).min(1).optional(),
  modes: z.array(modeSchema).min(1).optional(),
};

// ─── Blocs de contenu ────────────────────────────────────────────────────
// Le texte des blocs accepte trois syntaxes en ligne seulement : **gras**,
// ==surligné== (v3) et [[id-de-fiche|libellé optionnel]]. Jamais de HTML.

/** Les tons d'un encadré (v3). */
export const ENCADRE_TONS = ["regle", "astuce", "info", "exception"] as const;

const blockSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("p"), x: textSchema, ...contextFilters }),
  z.object({ t: z.literal("warn"), x: textSchema, ...contextFilters }),
  z.object({ t: z.literal("ul"), x: z.array(textSchema).min(1), ...contextFilters }),
  z.object({ t: z.literal("ol"), x: z.array(textSchema).min(1), ...contextFilters }),
  z.object({
    t: z.literal("steps"),
    x: z.array(z.object({ k: z.string(), x: textSchema })).min(1),
    ...contextFilters,
  }),
  // o = "l" : exemple tiré du livret (reformulé) ; sinon exemple pédagogique.
  z.object({
    t: z.literal("ex"),
    o: z.string().optional(),
    x: z.union([textSchema, z.array(textSchema).min(1)]),
    ...contextFilters,
  }),
  z.object({
    t: z.literal("table"),
    head: z.array(z.string()).min(1),
    rows: z.array(z.array(z.string())).min(1),
    ...contextFilters,
  }),
  // v2 — Les symboles du matériel : le symbole tel qu'imprimé (emoji ou
  // texte court), son nom, son effet.
  z.object({
    t: z.literal("iconographie"),
    items: z
      .array(z.object({ symbole: textSchema, nom: textSchema, effet: textSchema }))
      .min(1),
    ...contextFilters,
  }),
  // v3 — Un intertitre dans une fiche, avec une icône facultative.
  z.object({
    t: z.literal("titre"),
    x: textSchema,
    icone: z.lazy(() => guideIconSchema).optional(),
    ...contextFilters,
  }),
  // v3 — Un encadré coloré selon son ton : règle clé, astuce, à savoir,
  // exception. « Attention » reste le bloc warn, « Exemple » le bloc ex.
  z.object({
    t: z.literal("encadre"),
    ton: z.enum(ENCADRE_TONS),
    titre: z.string().min(1).max(60).optional(),
    x: z.union([textSchema, z.array(textSchema).min(1)]),
    ...contextFilters,
  }),
  // v3 — Une suite ordonnée (ordre de résolution, enchaînement) : des
  // pastilles numérotées reliées par des flèches. Éléments courts.
  z.object({
    t: z.literal("suite"),
    titre: textSchema.optional(),
    x: z.array(textSchema).min(2),
    ...contextFilters,
  }),
  // v3 — Des chiffres clés en grand : « 30 » « points pour gagner ».
  z.object({
    t: z.literal("chiffres"),
    x: z
      .array(z.object({ valeur: z.string().min(1).max(12), label: textSchema }))
      .min(1)
      .max(6),
    ...contextFilters,
  }),
  // v3 — Une liste dont chaque point a son icône.
  z.object({
    t: z.literal("points"),
    x: z.array(z.object({ icone: z.lazy(() => guideIconSchema), x: textSchema })).min(1),
    ...contextFilters,
  }),
  // v2 — Un arbre de décision : une situation (racine), puis « Si … alors … ».
  z.object({
    t: z.literal("arbre"),
    racine: textSchema,
    branches: z
      .array(z.object({ condition: textSchema, resultat: textSchema }))
      .min(1),
    ...contextFilters,
  }),
]);

const referenceSchema = z.object({
  doc: idSchema, // id d'une source
  section: z.string(),
  pages: z.array(z.number().int().positive()).optional(),
});

// ─── Première partie (facultatif, format 3) ─────────────────────────────
// Le parcours de première partie que le LIVRET recommande (scénario
// tutoriel, partie d'initiation…), découpé en étapes. Griotte le propose
// tel quel à l'hôte, qui garde les étapes voulues avant de partager le
// lien invité (/g/[code]). Rien n'y est inventé : chaque étape cite ses
// pages, et ses fiches sont celles du guide.
//   - « apprendre » : un chapitre de cartes et de questions, comme le
//     chemin de Griotte, fait de l'essentiel de ses fiches (au moins une) ;
//   - « table » : une consigne à suivre à la table, ses fiches en renvoi.
export const PREMIERE_PARTIE_ETAPE_TYPES = ["apprendre", "table"] as const;

export const premierePartieSchema = z.object({
  titre: textSchema,
  intro: z.string().optional(),
  /** Ce que la première partie laisse de côté (modes, factions…). */
  horsPerimetre: z.array(textSchema).default([]),
  refs: z.array(referenceSchema).min(1, "Au moins une référence au livret"),
  etapes: z
    .array(
      z.object({
        id: idSchema,
        type: z.enum(PREMIERE_PARTIE_ETAPE_TYPES),
        titre: textSchema,
        consigne: z.string().optional(),
        fiches: z.array(idSchema).default([]),
        refs: z.array(referenceSchema).default([]),
      }),
    )
    .min(1, "Au moins une étape"),
});
export type PremierePartie = z.infer<typeof premierePartieSchema>;
export type PremierePartieEtape = PremierePartie["etapes"][number];

/** Longueur maximale de l'origine d'une fiche (« Prophecy of Kings »). */
export const ORIGINE_MAX = 40;

const ficheSchema = z
  .object({
    id: idSchema,
    titre: textSchema,
    cat: idSchema,
    accroche: z.string().optional(),
    // Facultative : la boîte d'où vient la fiche (jeu de base, extension),
    // affichée en pastille. Texte libre et court, gardé tel quel : il
    // servira plus tard à filtrer selon les extensions possédées.
    origine: z
      .string()
      .max(ORIGINE_MAX, `${ORIGINE_MAX} caractères au plus`)
      .optional(),
    // L'essentiel ne peut pas être vide : une condition indispensable ne
    // doit jamais se trouver seulement dans le détail.
    essentiel: z.array(blockSchema).min(1, "Une fiche doit avoir un essentiel"),
    detail: z.array(blockSchema).default([]),
    liens: z.array(idSchema).default([]),
    refs: z.array(referenceSchema).default([]),
    pv: z.array(idSchema).default([]),
    // v2 — Contenu de scénario ou de campagne : le détail est masqué
    // jusqu'à ce qu'on le révèle.
    spoiler: z.boolean().default(false),
    // v2 — Nombres de joueurs et modes auxquels la fiche s'applique.
    ...contextFilters,
  })
  .loose();

/**
 * Points à vérifier : accepte aussi la forme { sujet, probleme, impact,
 * sources } produite par les guides suivants (Root…). Les noms sont
 * rapprochés (sujet → titre, probleme → texte) et un identifiant
 * « pv-N » est donné aux points qui n'en ont pas — il ne sert qu'aux
 * renvois depuis les fiches (fiche.pv).
 */
function normalizePointsAVerifier(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  return value.map((item, i) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    const p = item as Record<string, unknown>;
    return {
      ...p,
      id: p.id ?? `pv-${i + 1}`,
      titre: p.titre ?? p.sujet,
      texte: p.texte ?? p.probleme,
    };
  });
}

/**
 * Icônes possibles : d'une catégorie (sommaire en tuiles) et, en v3, d'un
 * intertitre ou d'un point. Une liste fermée, pour que tous les guides
 * parlent la même langue.
 */
export const GUIDE_ICONS = [
  "but",
  "tour",
  "mise-en-place",
  "actions",
  "combat",
  "cartes",
  "plateau",
  "ressources",
  "des",
  "score",
  "fin",
  "faction",
  "variante",
  "regles",
  // v3
  "joueurs",
  "temps",
  "deplacement",
  "construire",
  "echange",
  "vision",
  "interdit",
  "cle",
  "eclair",
  "soin",
  "attention",
  "valide",
] as const;
export const guideIconSchema = z.enum(GUIDE_ICONS);
export type GuideIcon = z.infer<typeof guideIconSchema>;

/** Statut d'un guide : seul le propriétaire le passe à « valide », après relecture. */
export const guideStatutSchema = z.enum(["brouillon", "valide"]);
export type GuideStatut = z.infer<typeof guideStatutSchema>;

const introductionSchema = z.object({
  titre: textSchema,
  objectif: textSchema,
  principe: textSchema,
  fiche: idSchema,
  exemple: z.object({
    titre: textSchema,
    texte: textSchema,
    etapes: z.array(textSchema).min(2).max(4).optional(),
    fiche: idSchema,
  }),
  decision: z.object({
    question: textSchema,
    choix: z.array(z.object({
      texte: textSchema,
      correct: z.boolean(),
      explication: textSchema,
    })).min(2).max(4).refine((choices) => choices.filter((choice) => choice.correct).length === 1, {
      message: "Une seule réponse doit être correcte.",
    }),
    fiche: idSchema,
  }),
});

const guideShapeSchema = z
  .object({
    formatVersion: z.string().optional(),
    version: z.string().optional(),
    statut: guideStatutSchema.default("brouillon"),
    jeu: z
      .object({
        nom: textSchema,
        bggId: z.number().int().positive().optional(),
        langue: z.string().optional(),
        editionConnue: z.string().optional(),
        perimetre: z.string().optional(),
        choixPerimetre: z.string().optional(),
        joueurs: z.string().optional(),
        duree: z.string().optional(),
        principe: z.array(textSchema).default([]),
        objectif: z.string().optional(),
        commentGagner: z.string().optional(),
        introduction: introductionSchema.optional(),
        // v2 — Paires de notions proches, présentées côte à côte.
        aNePasConfondre: z
          .array(
            z.object({ notionA: textSchema, notionB: textSchema, explication: textSchema }),
          )
          .optional(),
        // v2 — La fiche de la mécanique qui fait le jeu (id de fiche).
        mecaniqueSignature: idSchema.optional(),
        // v2 — Les modes de jeu proposés : ceux qu'on peut choisir dans la
        // barre de contexte, et les seuls autorisés dans `modes`.
        modesDisponibles: z.array(modeSchema).min(1).optional(),
        // v2 — Conseils pour débuter : affichés à part, comme une aide
        // hors règles officielles, jamais mêlés aux règles.
        bienDemarrer: z
          .object({
            sourcesPV: z.array(textSchema).optional(),
            premiersTours: z.array(textSchema).optional(),
            piegeDebutant: textSchema.optional(),
            lireAdversaires: z.array(textSchema).optional(),
          })
          .optional(),
        // v2 — Les catégories de points du décompte final, dans l'ordre de
        // la feuille de score du jeu : la « Feuille de score » de l'app en
        // fait une ligne chacune, et additionne.
        decompte: z
          .array(
            z.object({
              id: idSchema,
              nom: textSchema,
              /** Comment on la compte, en une phrase (« 3 PV par navire »). */
              aide: z.string().optional(),
            }),
          )
          .min(1)
          .optional(),
      })
      .loose(),
    modules: z
      .array(
        z.object({
          id: idSchema,
          titre: textSchema,
          description: z.string().optional(),
          avert: z.string().optional(),
        }),
      )
      .default([]),
    boucle: z
      .array(z.object({ texte: textSchema, fiches: z.array(idSchema).default([]) }))
      .default([]),
    sources: z
      .array(
        z
          .object({
            id: idSchema,
            titre: textSchema,
            label: z.string().optional(),
            fichier: z.string().optional(),
            pages: z.number().int().positive().optional(),
            statut: z.string().optional(),
            role: z.string().optional(),
            note: z.string().optional(),
          })
          .loose(),
      )
      .default([]),
    categories: z
      .array(
        z.object({
          id: idSchema,
          module: idSchema.optional(),
          titre: textSchema,
          description: z.string().optional(),
          // Facultatifs, pour le sommaire en tuiles : sans eux, l'app
          // choisit une couleur et une icône (lib/rules-guide/themes.ts).
          couleur: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/, "Couleur attendue au format #rrggbb")
            .optional(),
          icone: guideIconSchema.optional(),
          /**
           * Grand thème de l'accueil (« Bases de la partie »…). Donne la
           * section et la couleur de la tuile (lib/rules-guide/themes.ts).
           * Ignoré sur une faction : les camps ont leur propre section.
           */
          groupe: z.enum(GUIDE_GROUPS).optional(),
          /** Catégorie d'une faction ou d'un personnage jouable. */
          faction: z.boolean().optional(),
          /**
           * Catégorie de profils : même tour, pouvoirs différents (les
           * factions de TI4, les esprits de Spirit Island). Affichée en
           * grille filtrable, sa première fiche (la synthèse) en tête.
           * Jamais avec `faction`.
           */
          profils: z.boolean().optional(),
        }),
      )
      .min(1, "Au moins une catégorie"),
    parcoursDecouverte: z
      .array(
        z.object({
          module: idSchema.optional(),
          titre: textSchema,
          fiches: z.array(idSchema).min(1),
        }),
      )
      .default([]),
    fiches: z.array(ficheSchema).min(1, "Au moins une fiche"),
    lexique: z
      .array(
        z.object({
          terme: textSchema,
          def: textSchema,
          fiches: z.array(idSchema).default([]),
          ref: z.string().optional(),
        }),
      )
      .default([]),
    // Deux formes acceptées (cf. normalizePointsAVerifier) : celle du
    // prototype Arcs (id, titre, texte) et celle des guides suivants
    // (sujet, probleme, impact, sources).
    pointsAVerifier: z.preprocess(
      normalizePointsAVerifier,
      z
        .array(
          z.object({
            id: idSchema,
            titre: textSchema,
            texte: textSchema,
            /** Conséquence pour la partie (« Une partie avec… n'est pas couverte »). */
            impact: z.string().optional(),
            fiches: z.array(idSchema).default([]),
            /** Sources concernées (ids de `sources`). */
            sources: z.array(idSchema).default([]),
            refs: z.string().optional(),
          }),
        )
        .default([]),
    ),
    couverture: z
      .array(
        z.object({
          sujet: textSchema,
          etat: z.enum(["couvert", "partiel", "absent"]),
          note: z.string().optional(),
        }),
      )
      .default([]),
    premierePartie: premierePartieSchema.optional(),
    // Supplément pédagogique indépendant et optionnel, sans changement
    // de version du guide, de ses fiches ni de ses références existantes.
    apprentissageV1: guideLearningSchema.optional(),
  })
  .loose();

/**
 * Une question « Ai-je compris ? » (questionsComprehension), pour le chemin
 * de Griotte. Volontairement HORS du schéma du guide : un guide déjà
 * importé dont une question serait mal formée doit rester lisible. Le
 * chemin les lit une à une et ignore celles qui ne passent pas.
 */
export const guideQuestionSchema = z.object({
  question: textSchema,
  reponse: textSchema,
  explication: z.string().optional(),
  fiches: z.array(idSchema).default([]),
  refs: z.array(referenceSchema).optional().catch(undefined),
});
export type GuideQuestion = z.infer<typeof guideQuestionSchema>;

export const rulesGuideSchema = guideShapeSchema.superRefine((guide, ctx) => {
  for (const issue of findBrokenReferences(guide)) {
    ctx.addIssue({ code: "custom", message: issue });
  }
});

/**
 * Le schéma de l'IMPORT : celui du guide, plus la version du format, qui
 * doit être connue. Séparé pour qu'un guide déjà en base ne soit jamais
 * masqué à cause de sa version.
 */
export const rulesGuideImportSchema = rulesGuideSchema.superRefine((guide, ctx) => {
  const version = guide.formatVersion;
  if (version !== undefined && !(GUIDE_FORMAT_VERSIONS as readonly string[]).includes(version)) {
    ctx.addIssue({
      code: "custom",
      message: `Version de format inconnue « ${version} » : attendu ${GUIDE_FORMAT_VERSIONS.map((v) => `« ${v} »`).join(" ou ")}.`,
    });
  }
});

export type RulesGuide = z.infer<typeof rulesGuideSchema>;

// Le schéma d'import conserve les extensions inconnues pour la réédition.
// Ne pas envoyer cette représentation brute à une nouvelle audience.
const workspaceGuideShape = guideShapeSchema.strip().extend({
  jeu: guideShapeSchema.shape.jeu.strip().extend({ id: idSchema.optional().catch(undefined) }),
  fiches: z.array(ficheSchema.strip()).min(1),
  sources: z.array(z.object({
    id: idSchema, titre: textSchema, label: z.string().optional(),
    pages: z.number().int().positive().optional(), statut: z.string().optional(), role: z.string().optional(),
  })).default([]),
});

export function guestReferenceText(text: string | undefined, max = 500): string | undefined {
  if (!text || text.length > max) return undefined;
  const address = /(?:\b(?:https?|file|smb|ftp):|\bwww\.|[a-z]:[\/\\]|\\|(?:^|[\s(])(?:\.\.?[\/\\]|[\/\\])(?=\S)|(?:[?&]|\b)(?:token|signature|secret|password|authorization|access_token|x-amz-[\w-]+)=)/i;
  const relativeFile = /(?:[\p{L}\p{N}_.~-]+\/)+[^\s]+\.(?:pdf|html?|json|webp|png|jpe?g)(?:$|[?&#\s])/iu;
  return address.test(text) || relativeFile.test(text) ? undefined : text;
}
function guestLearningSource(source: LearningSource): LearningSource {
  return {
    titre: guestReferenceText(source.titre) ?? "Source de référence",
    reference: guestReferenceText(source.reference) ?? "Référence interne masquée",
    edition: guestReferenceText(source.edition),
  };
}
function guestRefs<T extends { doc: string; section: string; pages?: number[] }>(refs: T[]) {
  return refs.map(ref => ({ ...ref, section: guestReferenceText(ref.section) ?? "Référence interne masquée" }));
}

/** Projection uniquement en lecture: jamais une autorité de qualification. */
export function workspaceGuestGuide(guide: RulesGuide): RulesGuide | null {
  const clean = workspaceGuideShape.safeParse(guide);
  if (!clean.success) return null;
  const value = clean.data;
  const pack = value.apprentissageV1;
  const premiere = value.premierePartie;
  const questions = Array.isArray(guide.questionsComprehension) ? guide.questionsComprehension.flatMap(item => {
    const q = guideQuestionSchema.safeParse(item);
    return q.success ? [{ ...q.data, refs: q.data.refs ? guestRefs(q.data.refs) : undefined }] : [];
  }) : undefined;
  return {
    ...value,
    questionsComprehension: questions,
    sources: value.sources.map(source => ({ id: source.id, titre: guestReferenceText(source.titre) ?? `Source ${source.id}`,
      label: guestReferenceText(source.label), pages: source.pages, role: guestReferenceText(source.role, 100), statut: guestReferenceText(source.statut, 100) })),
    fiches: value.fiches.map(fiche => ({ ...fiche, refs: guestRefs(fiche.refs) })),
    lexique: value.lexique.map(entry => ({ ...entry, ref: guestReferenceText(entry.ref) })),
    pointsAVerifier: value.pointsAVerifier.map(point => ({ ...point, refs: guestReferenceText(point.refs) })),
    couverture: value.couverture.map(entry => ({ ...entry, note: guestReferenceText(entry.note, 2000) })),
    premierePartie: premiere ? { ...premiere, refs: guestRefs(premiere.refs), etapes: premiere.etapes.map(e => ({ ...e, refs: guestRefs(e.refs) })) } : undefined,
    apprentissageV1: pack ? { ...pack, configurations: pack.configurations.map(c => ({
      ...c, refsMateriel: c.refsMateriel?.map(guestLearningSource),
      materiel: c.materiel.map(item => ({ ...item, refs: item.refs.map(guestLearningSource), visuels: item.visuels?.map(v => ({ ...v, source: guestLearningSource(v.source) })) })),
      etapes: c.etapes.map(item => ({ ...item, refs: item.refs.map(guestLearningSource), visuels: item.visuels?.map(v => ({ ...v, source: guestLearningSource(v.source) })) })),
    })) } : undefined,
  };
}
export type GuideFiche = RulesGuide["fiches"][number];
export type GuideBlock = z.infer<typeof blockSchema>;
export type GuideJeu = RulesGuide["jeu"];
export type GuideIntroduction = NonNullable<GuideJeu["introduction"]>;
export type GuideBienDemarrer = NonNullable<GuideJeu["bienDemarrer"]>;
export type GuideDecompte = NonNullable<GuideJeu["decompte"]>;
export type GuideReference = z.infer<typeof referenceSchema>;
export type GuideSource = RulesGuide["sources"][number];
export type GuidePointAVerifier = RulesGuide["pointsAVerifier"][number];

/**
 * Liste lisible des références cassées ou doublons. Vide = guide cohérent.
 * Exportée pour les tests ; appelée par le superRefine du schéma.
 */
export function findBrokenReferences(
  guide: z.output<typeof guideShapeSchema>,
): string[] {
  const issues: string[] = [];

  const unique = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) issues.push(`${label} en double : « ${id} »`);
      seen.add(id);
    }
    return seen;
  };

  const fiches = unique("Fiche", guide.fiches.map((f) => f.id));
  const cats = unique("Catégorie", guide.categories.map((c) => c.id));
  const modules = unique("Module", guide.modules.map((m) => m.id));
  const sources = unique("Source", guide.sources.map((s) => s.id));
  const pvs = unique("Point à vérifier", guide.pointsAVerifier.map((p) => p.id));

  const need = (set: Set<string>, id: string, where: string, kind: string) => {
    if (!set.has(id)) issues.push(`${where} : ${kind} introuvable « ${id} »`);
  };
  const checkText = (text: string, where: string) => {
    for (const m of text.matchAll(INLINE_LINK_RE)) need(fiches, m[1], where, "fiche liée");
  };

  for (const c of guide.categories) {
    if (c.module) need(modules, c.module, `Catégorie « ${c.id} »`, "module");
    if (c.profils && c.faction) {
      issues.push(
        `Catégorie « ${c.id} » : « profils » et « faction » ne vont pas ensemble. ` +
          "Une faction a son propre tour ou sa façon de gagner ; des profils partagent le tour " +
          "et changent seulement les pouvoirs. Garde l'un des deux.",
      );
    }
  }
  for (const f of guide.fiches) {
    const where = `Fiche « ${f.id} »`;
    need(cats, f.cat, where, "catégorie");
    for (const l of f.liens) need(fiches, l, where, "fiche liée");
    for (const r of f.refs) need(sources, r.doc, where, "source");
    for (const p of f.pv) need(pvs, p, where, "point à vérifier");
    for (const b of [...f.essentiel, ...f.detail]) {
      for (const t of blockTexts(b)) checkText(t, where);
    }
  }
  for (const p of guide.parcoursDecouverte) {
    const where = `Parcours « ${p.titre} »`;
    if (p.module) need(modules, p.module, where, "module");
    for (const id of p.fiches) need(fiches, id, where, "fiche");
  }
  for (const b of guide.boucle) {
    checkText(b.texte, "Boucle de jeu");
    for (const id of b.fiches) need(fiches, id, "Boucle de jeu", "fiche");
  }
  // v2 — Les champs du jeu qui renvoient à des fiches ou à des modes.
  const { jeu } = guide;
  if (jeu.introduction) {
    const intro = jeu.introduction;
    for (const id of [intro.fiche, intro.exemple.fiche, intro.decision.fiche]) {
      need(fiches, id, "Introduction", "fiche");
    }
    for (const t of [intro.titre, intro.objectif, intro.principe, intro.exemple.titre, intro.exemple.texte,
      ...(intro.exemple.etapes ?? []), intro.decision.question,
      ...intro.decision.choix.flatMap((c) => [c.texte, c.explication])]) {
      checkText(t, "Introduction");
    }
  }
  if (jeu.mecaniqueSignature) {
    need(fiches, jeu.mecaniqueSignature, "Mécanique signature", "fiche");
  }
  if (jeu.decompte) unique("Catégorie de décompte", jeu.decompte.map((d) => d.id));
  for (const pair of jeu.aNePasConfondre ?? []) {
    const where = `À ne pas confondre « ${pair.notionA} / ${pair.notionB} »`;
    for (const t of [pair.notionA, pair.notionB, pair.explication]) checkText(t, where);
  }
  const bien = jeu.bienDemarrer;
  if (bien) {
    const texts = [
      ...(bien.sourcesPV ?? []),
      ...(bien.premiersTours ?? []),
      ...(bien.piegeDebutant ? [bien.piegeDebutant] : []),
      ...(bien.lireAdversaires ?? []),
    ];
    for (const t of texts) checkText(t, "Bien démarrer");
  }
  // Un mode cité sur une fiche ou un bloc doit être annoncé dans
  // jeu.modesDisponibles, quand le guide en donne la liste.
  if (jeu.modesDisponibles) {
    const modes = new Set(jeu.modesDisponibles);
    const checkModes = (list: string[] | undefined, where: string) => {
      for (const m of list ?? []) {
        if (!modes.has(m)) issues.push(`${where} : mode « ${m} » absent de jeu.modesDisponibles`);
      }
    };
    for (const f of guide.fiches) {
      checkModes(f.modes, `Fiche « ${f.id} »`);
      for (const b of [...f.essentiel, ...f.detail]) checkModes(b.modes, `Fiche « ${f.id} »`);
    }
  }

  for (const l of guide.lexique) {
    const where = `Lexique « ${l.terme} »`;
    checkText(l.def, where);
    for (const id of l.fiches) need(fiches, id, where, "fiche");
  }
  for (const p of guide.pointsAVerifier) {
    const where = `Point à vérifier « ${p.titre} »`;
    for (const id of p.fiches) need(fiches, id, where, "fiche");
    for (const id of p.sources) need(sources, id, where, "source");
  }
  const pp = guide.premierePartie;
  if (pp) {
    const where = "Première partie";
    unique("Étape de première partie", pp.etapes.map((e) => e.id));
    if (pp.intro) checkText(pp.intro, where);
    for (const t of pp.horsPerimetre) checkText(t, where);
    for (const r of pp.refs) need(sources, r.doc, where, "source");
    for (const e of pp.etapes) {
      const at = `${where}, étape « ${e.id} »`;
      if (e.consigne) checkText(e.consigne, at);
      for (const id of e.fiches) need(fiches, id, at, "fiche");
      for (const r of e.refs) need(sources, r.doc, at, "source");
      if (e.type === "apprendre" && e.fiches.length === 0) {
        issues.push(`${at} : une étape « apprendre » a besoin d'au moins une fiche`);
      }
    }
  }
  return issues;
}

