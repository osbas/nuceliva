import { z } from "zod";

const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//i.test(value), "Solo se aceptan URLs HTTP o HTTPS.");

export const analysisProvenanceSchema = z.object({
  app_version: z.string().max(50),
  scientific_tools: z.record(z.string().max(80), z.string().max(50)),
  method: z.string().max(500),
  parameters: z.record(
    z.string().max(80),
    z.union([z.string().max(500), z.number().finite()]),
  ),
  references: z.array(httpUrlSchema).max(10),
});

export const moleculeResultSchema = z.object({
  canonical_smiles: z.string(),
  molecular_formula: z.string(),
  molecular_weight: z.number(),
  logp: z.number(),
  h_bond_donors: z.number().int(),
  h_bond_acceptors: z.number().int(),
  tpsa: z.number(),
  rotatable_bonds: z.number().int(),
  lipinski_rule_of_five_pass: z.boolean(),
  lipinski_violations: z.number().int(),
  svg: z.string(),
  provenance: analysisProvenanceSchema.nullable().default(null),
});

export const moleculeComparisonSchema = z.object({
  canonical_smiles_a: z.string(),
  canonical_smiles_b: z.string(),
  tanimoto_similarity: z.number().min(0).max(1),
  fingerprint: z.string(),
});

export const moleculeSubstructureSchema = z.object({
  canonical_smiles: z.string(),
  query_smarts: z.string(),
  is_match: z.boolean(),
  atom_matches: z.array(z.array(z.number().int())),
  matches_truncated: z.boolean(),
});

export const sequenceResultSchema = z.object({
  gc_content: z.number(),
  reverse_complement: z.string(),
  protein: z.string(),
  warning: z.string().nullable(),
  record_id: z.string().max(500).nullable().default(null),
  description: z.string().max(500).nullable().default(null),
  provenance: analysisProvenanceSchema.nullable().default(null),
});

export const sequenceFeaturesSchema = z.object({
  frames: z.record(z.string(), z.string()),
  open_reading_frames: z.array(
    z.object({
      strand: z.string(),
      frame: z.number().int(),
      start: z.number().int(),
      end: z.number().int(),
      protein: z.string(),
    }),
  ),
  orfs_truncated: z.boolean(),
});

export const sequenceExploreSchema = z.object({
  windows: z.array(
    z.object({
      start: z.number().int(),
      end: z.number().int(),
      gc_content: z.number(),
      is_partial: z.boolean(),
    }),
  ),
  windows_truncated: z.boolean(),
  motif: z.string().nullable(),
  motif_occurrences: z.array(
    z.object({
      start: z.number().int(),
      end: z.number().int(),
      strand: z.enum(["+", "-"]),
    }),
  ),
  motifs_truncated: z.boolean(),
});

export const pairwiseAlignmentSchema = z.object({
  aligned_sequence_a: z.string(),
  aligned_sequence_b: z.string(),
  score: z.number(),
  matches: z.number().int(),
  mismatches: z.number().int(),
  gaps: z.number().int(),
  identity_percent: z.number(),
});

export const tutorResultSchema = z.object({
  answer: z.string(),
  model: z.string(),
  sources: z.array(httpUrlSchema),
  disclaimer: z.string(),
});

export type MoleculeResult = z.infer<typeof moleculeResultSchema>;
export type AnalysisProvenance = z.infer<typeof analysisProvenanceSchema>;
export type MoleculeComparison = z.infer<typeof moleculeComparisonSchema>;
export type MoleculeSubstructure = z.infer<typeof moleculeSubstructureSchema>;
export type SequenceResult = z.infer<typeof sequenceResultSchema>;
export type SequenceFeatures = z.infer<typeof sequenceFeaturesSchema>;
export type SequenceExploration = z.infer<typeof sequenceExploreSchema>;
export type PairwiseAlignment = z.infer<typeof pairwiseAlignmentSchema>;
export type TutorResult = z.infer<typeof tutorResultSchema>;

function getErrorDetail(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null || !("detail" in payload)) {
    return undefined;
  }

  const detail = payload.detail;
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((issue: unknown) => {
        if (
          typeof issue === "object" &&
          issue !== null &&
          "msg" in issue &&
          typeof issue.msg === "string"
        ) {
          return issue.msg;
        }
        return "";
      })
      .filter(Boolean)
      .join(" ");
  }
  return undefined;
}

async function postJson<T>(path: string, value: unknown, schema: z.ZodType<T>): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 25_000);
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(value),
      signal: controller.signal,
    });
  } catch (caught: unknown) {
    if (caught instanceof DOMException && caught.name === "AbortError") {
      throw new Error("La solicitud tardó demasiado. Revisa la conexión e inténtalo de nuevo.");
    }
    throw new Error("No se pudo conectar con Nuceliva. Revisa tu conexión e inténtalo de nuevo.");
  } finally {
    window.clearTimeout(timeoutId);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("El servidor devolvió una respuesta inválida. Inténtalo de nuevo.");
  }
  if (!response.ok) {
    throw new Error(getErrorDetail(payload) ?? "No se pudo completar la solicitud.");
  }
  return schema.parse(payload);
}

export function analyzeMolecule(smiles: string): Promise<MoleculeResult> {
  return postJson("/molecule", { smiles }, moleculeResultSchema);
}

export function compareMolecules(smilesA: string, smilesB: string): Promise<MoleculeComparison> {
  return postJson(
    "/molecule/compare",
    { smiles_a: smilesA, smiles_b: smilesB },
    moleculeComparisonSchema,
  );
}

export function searchMoleculeSubstructure(
  targetSmiles: string,
  querySmarts: string,
): Promise<MoleculeSubstructure> {
  return postJson(
    "/molecule/substructure",
    { target_smiles: targetSmiles, query_smarts: querySmarts },
    moleculeSubstructureSchema,
  );
}

export function analyzeSequence(sequence: string): Promise<SequenceResult> {
  return postJson("/sequence", { sequence }, sequenceResultSchema);
}

export function analyzeSequenceFeatures(sequence: string): Promise<SequenceFeatures> {
  return postJson("/sequence/features", { sequence }, sequenceFeaturesSchema);
}

export function exploreSequence(payload: {
  sequence: string;
  window_size: number;
  step: number;
  motif: string | null;
}): Promise<SequenceExploration> {
  return postJson("/sequence/explore", payload, sequenceExploreSchema);
}

export function alignSequences(
  sequenceA: string,
  sequenceB: string,
): Promise<PairwiseAlignment> {
  return postJson(
    "/sequence/align",
    { sequence_a: sequenceA, sequence_b: sequenceB },
    pairwiseAlignmentSchema,
  );
}

export function askTutor(payload: {
  question: string;
  lesson_id: "molecule-basics" | "dna-basics" | "similarity";
  biomolecular_context?: string;
  consent_to_send_context: boolean;
}): Promise<TutorResult> {
  return postJson("/tutor", payload, tutorResultSchema);
}
