import { describe, expect, it } from "vitest";
import { projectSchema } from "./projects";

function moleculeProject(reference: string) {
  return {
    schema_version: 1,
    title: "Ensayo local",
    created_at: "2026-11-27T18:00:00.000Z",
    updated_at: "2026-11-27T18:00:00.000Z",
    molecule: {
      smiles: "CCO",
      result: {
        canonical_smiles: "CCO",
        molecular_formula: "C2H6O",
        molecular_weight: 46.069,
        logp: -0.001,
        h_bond_donors: 1,
        h_bond_acceptors: 1,
        tpsa: 20.23,
        rotatable_bonds: 0,
        lipinski_rule_of_five_pass: true,
        lipinski_violations: 0,
        svg: "<svg />",
        provenance: {
          app_version: "1.0.0",
          scientific_tools: { RDKit: "2026.9.2" },
          method: "Molecular descriptors",
          parameters: { threshold: 500 },
          references: [reference],
        },
      },
    },
  };
}

describe("versioned project validation", () => {
  it("accepts HTTPS provenance references", () => {
    expect(projectSchema.safeParse(moleculeProject("https://www.rdkit.org/docs/")).success).toBe(
      true,
    );
  });

  it("rejects executable provenance URLs from imported projects", () => {
    expect(projectSchema.safeParse(moleculeProject("javascript:alert(1)")).success).toBe(false);
  });
});
