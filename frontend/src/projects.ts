import { z } from "zod";
import {
  moleculeComparisonSchema,
  moleculeResultSchema,
  moleculeSubstructureSchema,
  pairwiseAlignmentSchema,
  sequenceExploreSchema,
  sequenceFeaturesSchema,
  sequenceResultSchema,
} from "./api";

const moleculeProjectSchema = z.object({
  smiles: z.string().min(1).max(500),
  result: moleculeResultSchema,
});

const sequenceProjectSchema = z.object({
  sequence: z.string().min(1).max(20_000),
  result: sequenceResultSchema,
  features: z
    .object({
      result: sequenceFeaturesSchema,
      max_orfs: z.number().int().min(1).max(100),
    })
    .optional(),
  exploration: z
    .object({
      result: sequenceExploreSchema,
      window_size: z.number().int().min(1).max(5000),
      step: z.number().int().min(1).max(5000),
      motif: z.string().max(50).nullable(),
    })
    .optional(),
  alignment: z
    .object({
      sequence_b: z.string().min(1).max(2_000),
      result: pairwiseAlignmentSchema,
      mode: z.literal("global"),
      match_score: z.number(),
      mismatch_score: z.number(),
      gap_score: z.number(),
    })
    .optional(),
});

const moleculeComparisonProjectSchema = z.object({
  smiles_a: z.string().min(1).max(500),
  smiles_b: z.string().min(1).max(500),
  result: moleculeComparisonSchema,
});

const moleculeSubstructureProjectSchema = z.object({
  target_smiles: z.string().min(1).max(500),
  query_smarts: z.string().min(1).max(200),
  result: moleculeSubstructureSchema,
});

export const projectSchema = z
  .object({
    schema_version: z.literal(1),
    title: z.string().min(1).max(80),
    created_at: z.iso.datetime(),
    updated_at: z.iso.datetime(),
    molecule: moleculeProjectSchema.optional(),
    molecule_comparison: moleculeComparisonProjectSchema.optional(),
    molecule_substructure: moleculeSubstructureProjectSchema.optional(),
    sequence: sequenceProjectSchema.optional(),
  })
  .refine(
    (project) =>
      project.molecule !== undefined ||
      project.molecule_comparison !== undefined ||
      project.molecule_substructure !== undefined ||
      project.sequence !== undefined,
    {
      message: "El proyecto debe contener al menos un análisis.",
    },
  );

export type ProjectSnapshot = z.infer<typeof projectSchema>;
export type MoleculeProject = z.infer<typeof moleculeProjectSchema>;
export type SequenceProject = z.infer<typeof sequenceProjectSchema>;
export type MoleculeComparisonProject = z.infer<typeof moleculeComparisonProjectSchema>;
export type MoleculeSubstructureProject = z.infer<typeof moleculeSubstructureProjectSchema>;

export const PROJECT_STORAGE_KEY = "nuceliva-project-v1";
export const LEGACY_PROJECT_STORAGE_KEY = "atom-project-v1";
export const MAX_PROJECT_FILE_SIZE = 1_000_000;
