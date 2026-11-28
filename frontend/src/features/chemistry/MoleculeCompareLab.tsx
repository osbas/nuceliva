import { useState, type FormEvent } from "react";
import { compareMolecules, type MoleculeComparison } from "../../api";
import type { MoleculeComparisonProject } from "../../projects";

type Props = {
  initial?: MoleculeComparisonProject;
  onAnalyzed: (smilesA: string, smilesB: string, result: MoleculeComparison) => void;
};

export function MoleculeCompareLab({ initial, onAnalyzed }: Props) {
  const [smilesA, setSmilesA] = useState(initial?.smiles_a ?? "CCO");
  const [smilesB, setSmilesB] = useState(initial?.smiles_b ?? "CCN");
  const [result, setResult] = useState<MoleculeComparison | null>(initial?.result ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const comparison = await compareMolecules(smilesA, smilesB);
      setResult(comparison);
      onAnalyzed(smilesA, smilesB, comparison);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="lab-card" id="molecule-compare" aria-labelledby="compare-title">
      <div className="card-heading">
        <span className="card-icon" aria-hidden="true">≈</span>
        <div>
          <h2 id="compare-title">Compara moléculas</h2>
          <p>Explora similitud estructural con fingerprints Morgan.</p>
        </div>
      </div>
      <form aria-busy={loading} className="lab-form compact-form" onSubmit={handleSubmit}>
        <label htmlFor="smiles-a">Primera molécula</label>
        <input
          id="smiles-a"
          maxLength={500}
          onChange={(event) => {
            setSmilesA(event.target.value);
            setResult(null);
          }}
          required
          value={smilesA}
        />
        <label htmlFor="smiles-b">Segunda molécula</label>
        <input
          id="smiles-b"
          maxLength={500}
          onChange={(event) => {
            setSmilesB(event.target.value);
            setResult(null);
          }}
          required
          value={smilesB}
        />
        <button disabled={loading} type="submit">
          {loading ? "Comparando…" : "Comparar"}
        </button>
        {loading && <p className="loading-message" role="status">Comparando estructuras…</p>}
      </form>
      {error && <p className="error-message" role="alert">{error}</p>}
      {result && (
        <div className="result-panel" aria-live="polite">
          <p className="similarity-score">{(result.tanimoto_similarity * 100).toFixed(1)}%</p>
          <p>
            Similitud Tanimoto con {result.fingerprint}. Es una comparación de estructura, no
            garantiza que las moléculas tengan la misma actividad.
          </p>
          <dl className="result-list">
            <div className="result-row"><dt>Molécula A</dt><dd>{result.canonical_smiles_a}</dd></div>
            <div className="result-row"><dt>Molécula B</dt><dd>{result.canonical_smiles_b}</dd></div>
          </dl>
        </div>
      )}
    </section>
  );
}
