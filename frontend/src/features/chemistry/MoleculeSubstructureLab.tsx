import { useState, type FormEvent } from "react";
import {
  searchMoleculeSubstructure,
  type MoleculeSubstructure,
} from "../../api";
import type { MoleculeSubstructureProject } from "../../projects";

type Props = {
  initial?: MoleculeSubstructureProject;
  onAnalyzed: (
    targetSmiles: string,
    querySmarts: string,
    result: MoleculeSubstructure,
  ) => void;
};

export function MoleculeSubstructureLab({ initial, onAnalyzed }: Props) {
  const [targetSmiles, setTargetSmiles] = useState(initial?.target_smiles ?? "CCO");
  const [querySmarts, setQuerySmarts] = useState(initial?.query_smarts ?? "O");
  const [result, setResult] = useState<MoleculeSubstructure | null>(initial?.result ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const searchResult = await searchMoleculeSubstructure(targetSmiles, querySmarts);
      setResult(searchResult);
      onAnalyzed(targetSmiles, querySmarts, searchResult);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="lab-card" id="substructure-lab" aria-labelledby="substructure-title">
      <div className="card-heading">
        <span className="card-icon" aria-hidden="true">⌕</span>
        <div>
          <h2 id="substructure-title">Busca una subestructura</h2>
          <p>Encuentra un patrón SMARTS dentro de una molécula.</p>
        </div>
      </div>
      <form aria-busy={loading} className="lab-form compact-form" onSubmit={handleSubmit}>
        <label htmlFor="substructure-target">Molécula objetivo (SMILES)</label>
        <input
          id="substructure-target"
          maxLength={500}
          onChange={(event) => {
            setTargetSmiles(event.target.value);
            setResult(null);
          }}
          required
          value={targetSmiles}
        />
        <label htmlFor="substructure-query">Patrón (SMARTS)</label>
        <input
          id="substructure-query"
          maxLength={200}
          onChange={(event) => {
            setQuerySmarts(event.target.value);
            setResult(null);
          }}
          required
          value={querySmarts}
        />
        <p className="field-hint">
          Prueba O para buscar un átomo de oxígeno. Los índices devueltos empiezan en 1.
        </p>
        <button disabled={loading} type="submit">
          {loading ? "Buscando…" : "Buscar patrón"}
        </button>
        {loading && <p className="loading-message" role="status">Buscando coincidencias…</p>}
      </form>
      {error && <p className="error-message" role="alert">{error}</p>}
      {result && (
        <div className="result-panel" aria-live="polite">
          <p>
            {result.is_match
              ? `El patrón aparece ${result.atom_matches.length} ${
                  result.atom_matches.length === 1 ? "vez" : "veces"
                }.`
              : "No se encontró el patrón en esta molécula."}
          </p>
          {result.atom_matches.length > 0 && (
            <ul className="orf-list">
              {result.atom_matches.map((match, index) => (
                <li key={`${match.join("-")}-${index}`}>
                  Coincidencia {index + 1}: átomos {match.join(", ")}
                </li>
              ))}
            </ul>
          )}
          {result.matches_truncated && (
            <p className="field-hint">Se muestran las primeras 100 coincidencias.</p>
          )}
          <p className="field-hint">
            Una coincidencia de estructura no demuestra una propiedad o actividad biológica.
          </p>
        </div>
      )}
    </section>
  );
}
