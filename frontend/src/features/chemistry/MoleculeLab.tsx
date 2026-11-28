import { useMemo, useState, type FormEvent } from "react";
import { analyzeMolecule, type MoleculeResult } from "../../api";
import type { MoleculeProject } from "../../projects";
import { AnalysisProvenanceDetails } from "../learning/AnalysisProvenanceDetails";

type Props = {
  initial?: MoleculeProject;
  onAnalyzed: (input: string, result: MoleculeResult) => void;
};

export function MoleculeLab({ initial, onAnalyzed }: Props) {
  const [smiles, setSmiles] = useState(initial?.smiles ?? "");
  const [result, setResult] = useState<MoleculeResult | null>(initial?.result ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const imageUrl = useMemo(
    () =>
      result
        ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`
        : undefined,
    [result],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const analysis = await analyzeMolecule(smiles);
      setResult(analysis);
      onAnalyzed(smiles, analysis);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="lab-card" id="molecule-lab" aria-labelledby="molecule-title">
      <div className="card-heading">
        <span className="card-icon" aria-hidden="true">
          ⌬
        </span>
        <div>
          <h2 id="molecule-title">Explora una molécula</h2>
          <p>Empieza con una estructura conocida como el etanol: CCO.</p>
        </div>
      </div>

      <form aria-busy={loading} className="lab-form" onSubmit={handleSubmit}>
        <label htmlFor="smiles">Estructura SMILES</label>
        <textarea
          autoComplete="off"
          id="smiles"
          maxLength={500}
          name="smiles"
          onChange={(event) => setSmiles(event.target.value)}
          placeholder="CCO"
          required
          spellCheck={false}
          value={smiles}
        />
        <p className="field-hint">
          Máximo 500 caracteres. Se muestran propiedades calculadas y una imagen 2D.
        </p>
        <button disabled={loading} type="submit">
          {loading ? "Calculando…" : "Analizar molécula"}
        </button>
        {loading && <p className="loading-message" role="status">Calculando propiedades moleculares…</p>}
      </form>

      {error && <p className="error-message" role="alert">{error}</p>}
      {result && (
        <div className="result-panel" aria-live="polite">
          <dl className="result-list">
            <ResultRow label="Nombre canónico" value={result.canonical_smiles} />
            <ResultRow label="Fórmula" value={result.molecular_formula} />
            <ResultRow label="Peso molecular" value={`${result.molecular_weight} g/mol`} />
            <ResultRow label="logP" value={String(result.logp)} />
            <ResultRow label="TPSA" value={`${result.tpsa} Å²`} />
            <ResultRow label="Enlaces rotables" value={String(result.rotatable_bonds)} />
            <ResultRow label="Donadores / aceptores H" value={`${result.h_bond_donors} / ${result.h_bond_acceptors}`} />
            <ResultRow label="Violaciones de Lipinski" value={String(result.lipinski_violations)} />
          </dl>
          {imageUrl && (
            <img
              alt={`Estructura 2D de ${smiles}`}
              className="molecule-image"
              src={imageUrl}
            />
          )}
          <details className="learning-note">
            <summary>¿Qué significa este resultado?</summary>
            <p>
              Los descriptores resumen propiedades estructurales. La regla de Lipinski es una
              heurística educativa, no una prueba clínica ni una predicción de eficacia.
            </p>
          </details>
          <AnalysisProvenanceDetails provenance={result.provenance} />
        </div>
      )}
    </section>
  );
}

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="result-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
