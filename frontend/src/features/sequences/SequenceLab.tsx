import { useState, type FormEvent } from "react";
import {
  alignSequences,
  analyzeSequence,
  analyzeSequenceFeatures,
  exploreSequence,
  type PairwiseAlignment,
  type SequenceExploration,
  type SequenceFeatures,
  type SequenceResult,
} from "../../api";
import type { SequenceProject } from "../../projects";
import { AnalysisProvenanceDetails } from "../learning/AnalysisProvenanceDetails";

type Props = {
  initial?: SequenceProject;
  onAnalyzed: (input: string, result: SequenceResult) => void;
  onFeaturesAnalyzed: (
    input: string,
    result: SequenceResult,
    features: SequenceFeatures,
  ) => void;
  onExplored: (
    input: string,
    result: SequenceResult,
    exploration: SequenceExploration,
    windowSize: number,
    step: number,
    motif: string | null,
  ) => void;
  onAligned: (
    sequenceA: string,
    sequenceB: string,
    result: SequenceResult,
    alignment: PairwiseAlignment,
  ) => void;
};

export function SequenceLab({
  initial,
  onAnalyzed,
  onFeaturesAnalyzed,
  onExplored,
  onAligned,
}: Props) {
  const [sequence, setSequence] = useState(initial?.sequence ?? "");
  const [comparisonSequence, setComparisonSequence] = useState(
    initial?.alignment?.sequence_b ?? "",
  );
  const [result, setResult] = useState<SequenceResult | null>(initial?.result ?? null);
  const [features, setFeatures] = useState<SequenceFeatures | null>(
    initial?.features?.result ?? null,
  );
  const [exploration, setExploration] = useState<SequenceExploration | null>(
    initial?.exploration?.result ?? null,
  );
  const [alignment, setAlignment] = useState<PairwiseAlignment | null>(
    initial?.alignment?.result ?? null,
  );
  const [windowSize, setWindowSize] = useState(initial?.exploration?.window_size ?? 100);
  const [windowStep, setWindowStep] = useState(initial?.exploration?.step ?? 100);
  const [motif, setMotif] = useState(initial?.exploration?.motif ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [featuresLoading, setFeaturesLoading] = useState(false);
  const [explorationLoading, setExplorationLoading] = useState(false);
  const [alignmentLoading, setAlignmentLoading] = useState(false);

  const sequenceLines = sequence.split(/\r?\n/);
  const firstSequenceLine = sequenceLines.findIndex((line) => line.trim().length > 0);
  const sequenceStart =
    sequenceLines[firstSequenceLine]?.trimStart().startsWith(">") ? firstSequenceLine + 1 : 0;
  const nucleotideSequence = sequenceLines
    .slice(sequenceStart)
    .join("")
    .replace(/\s/g, "")
    .toUpperCase();
  const completeCodonCount = Math.floor(nucleotideSequence.length / 3);
  const incompleteBases = nucleotideSequence.slice(completeCodonCount * 3);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setFeatures(null);
    setExploration(null);
    setAlignment(null);
    try {
      const analysis = await analyzeSequence(sequence);
      setResult(analysis);
      onAnalyzed(sequence, analysis);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAlign() {
    if (!result) return;
    setAlignmentLoading(true);
    setError(null);
    try {
      const alignmentResult = await alignSequences(sequence, comparisonSequence);
      setAlignment(alignmentResult);
      onAligned(sequence, comparisonSequence, result, alignmentResult);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado.");
    } finally {
      setAlignmentLoading(false);
    }
  }

  async function handleFeatures() {
    if (!result) return;
    setFeaturesLoading(true);
    setError(null);
    try {
      const featuresResult = await analyzeSequenceFeatures(sequence);
      setFeatures(featuresResult);
      onFeaturesAnalyzed(sequence, result, featuresResult);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado.");
    } finally {
      setFeaturesLoading(false);
    }
  }

  async function handleExplore() {
    if (!result) return;
    setExplorationLoading(true);
    setError(null);
    try {
      const normalizedMotif = motif.trim() || null;
      const explorationResult = await exploreSequence({
        sequence,
        window_size: windowSize,
        step: windowStep,
        motif: normalizedMotif,
      });
      setExploration(explorationResult);
      onExplored(
        sequence,
        result,
        explorationResult,
        windowSize,
        windowStep,
        normalizedMotif,
      );
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado.");
    } finally {
      setExplorationLoading(false);
    }
  }

  return (
    <section className="lab-card" id="sequence-lab" aria-labelledby="sequence-title">
      <div className="card-heading">
        <span className="card-icon" aria-hidden="true">↗</span>
        <div>
          <h2 id="sequence-title">Explora una secuencia</h2>
          <p>Observa cómo una secuencia de ADN se traduce a proteína.</p>
        </div>
      </div>

      <form aria-busy={loading} className="lab-form" onSubmit={handleSubmit}>
        <label htmlFor="sequence">Secuencia de ADN</label>
        <textarea
          autoCapitalize="off"
          autoComplete="off"
          id="sequence"
          maxLength={20_000}
          name="sequence"
          onChange={(event) => {
            setSequence(event.target.value);
            setResult(null);
            setFeatures(null);
            setExploration(null);
            setAlignment(null);
            setError(null);
          }}
          placeholder="ATGGCC"
          required
          spellCheck={false}
          value={sequence}
        />
        <p className="field-hint">
          Usa A, C, G y T o pega un FASTA con un solo registro; máximo 10 000 bases.
        </p>
        <button disabled={loading} type="submit">
          {loading ? "Analizando…" : "Analizar secuencia"}
        </button>
        {loading && <p className="loading-message" role="status">Analizando la secuencia…</p>}
      </form>

      {error && <p className="error-message" role="alert">{error}</p>}
      {result && (
        <div className="result-panel" aria-live="polite">
          <dl className="result-list">
            {result.record_id && (
              <ResultRow label="Registro FASTA" value={result.record_id} />
            )}
            {result.description && (
              <ResultRow label="Descripción FASTA" value={result.description} />
            )}
            <ResultRow label="Contenido GC" value={`${result.gc_content}%`} />
            <ResultRow label="Complemento inverso" value={result.reverse_complement} />
            <ResultRow label="Proteína" value={result.protein || "—"} />
            <ResultRow label="Bases finales omitidas" value={result.warning ?? "Ninguna"} />
          </dl>
          <div className="codon-visualization">
            <h3 id="codon-visualization-title">Traducción por codones (marco +1)</h3>
            <div className="codon-table-scroll">
              <table aria-labelledby="codon-visualization-title">
                <thead>
                  <tr>
                    <th scope="col">Bases</th>
                    <th scope="col">Codón</th>
                    <th scope="col">Aminoácido</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: completeCodonCount }, (_, index) => {
                    const start = index * 3;
                    const codon = nucleotideSequence.slice(start, start + 3);
                    const aminoAcid = result.protein[index] ?? "?";
                    return (
                      <tr key={start}>
                        <td>{start + 1}–{start + 3}</td>
                        <td><code>{codon}</code></td>
                        <td>{aminoAcid === "*" ? "Parada (*)" : aminoAcid}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="field-hint">
              Bases incompletas ignoradas: {incompleteBases || "Ninguna"}
            </p>
          </div>
          <details className="learning-note">
            <summary>¿Cómo leer estos datos?</summary>
            <p>
              GC indica la proporción de bases G y C. La traducción agrupa bases de tres en tres;
              las bases finales incompletas se notifican en la advertencia.
            </p>
          </details>
          <AnalysisProvenanceDetails provenance={result.provenance} />
          <button className="secondary-button" disabled={featuresLoading} onClick={handleFeatures} type="button">
            {featuresLoading ? "Buscando…" : "Explorar seis marcos y ORFs"}
          </button>
          {featuresLoading && <p className="loading-message" role="status">Buscando marcos y ORFs…</p>}
          <div className="sequence-exploration-controls">
            <label htmlFor="gc-window-size">Tamaño de ventana (bases)</label>
            <input
              id="gc-window-size"
              max={5000}
              min={1}
              onChange={(event) => {
                setWindowSize(Number(event.target.value));
                setExploration(null);
              }}
              type="number"
              value={windowSize}
            />
            <label htmlFor="gc-window-step">Paso entre ventanas (bases)</label>
            <input
              id="gc-window-step"
              max={5000}
              min={1}
              onChange={(event) => {
                setWindowStep(Number(event.target.value));
                setExploration(null);
              }}
              type="number"
              value={windowStep}
            />
            <label htmlFor="sequence-motif">Motivo de ADN (opcional)</label>
            <input
              autoCapitalize="characters"
              id="sequence-motif"
              maxLength={50}
              onChange={(event) => {
                setMotif(event.target.value);
                setExploration(null);
              }}
              placeholder="ATG o NRY"
              value={motif}
            />
            <p className="field-hint">
              Motivos IUPAC: A/C/G/T y R/Y/S/W/K/M/B/D/H/V/N (N = cualquier base). Se buscan en
              ambas hebras. Las ventanas finales parciales se identifican; el paso define si se
              superponen o dejan huecos.
            </p>
            <button
              className="secondary-button"
              disabled={explorationLoading}
              onClick={handleExplore}
              type="button"
            >
              {explorationLoading ? "Calculando…" : "Explorar GC y motivos"}
            </button>
            {explorationLoading && <p className="loading-message" role="status">Calculando GC y motivos…</p>}
          </div>
          {exploration && (
            <div className="advanced-results">
              <h3>Contenido GC por ventanas</h3>
              <figure className="gc-chart">
                <figcaption>
                  Cada barra muestra el porcentaje GC de una ventana; la lista indica sus
                  coordenadas y valores exactos.
                </figcaption>
                <div
                  className="gc-chart-bars"
                  role="img"
                  aria-label="Gráfico de barras de GC para las primeras 100 ventanas."
                >
                  {exploration.windows.slice(0, 100).map((window) => (
                    <span className="gc-chart-bar" key={`${window.start}-${window.end}`}>
                      <span
                        aria-hidden="true"
                        className="gc-chart-bar-fill"
                        style={{
                          height: `${Math.min(100, Math.max(0, window.gc_content))}%`,
                        }}
                      />
                    </span>
                  ))}
                </div>
              </figure>
              <ul className="orf-list">
                {exploration.windows.map((window) => (
                  <li key={`${window.start}-${window.end}`}>
                    Bases {window.start}–{window.end}: {window.gc_content}% GC
                    {window.is_partial ? " (ventana parcial)" : ""}
                  </li>
                ))}
              </ul>
              {exploration.windows_truncated && (
                <p className="field-hint">Se muestran las primeras 1 000 ventanas.</p>
              )}
              <h3>
                {exploration.motif
                  ? `Coincidencias del motivo ${exploration.motif}`
                  : "Búsqueda de motivos"}
              </h3>
              {exploration.motif ? (
                exploration.motif_occurrences.length > 0 ? (
                  <ul className="orf-list">
                    {exploration.motif_occurrences.map((hit) => (
                      <li key={`${hit.start}-${hit.strand}`}>
                        Bases {hit.start}–{hit.end}, hebra {hit.strand}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No se encontraron coincidencias en ninguna hebra.</p>
                )
              ) : (
                <p>Escribe un motivo para buscar coincidencias en ambas hebras.</p>
              )}
              {exploration.motifs_truncated && (
                <p className="field-hint">Se muestran las primeras 1 000 coincidencias.</p>
              )}
            </div>
          )}
          <div className="alignment-controls">
            <label htmlFor="sequence-comparison">Secuencia para alinear</label>
            <textarea
              autoComplete="off"
              id="sequence-comparison"
              maxLength={2_000}
              onChange={(event) => {
                setComparisonSequence(event.target.value);
                setAlignment(null);
              }}
              placeholder="ATGACC"
              spellCheck={false}
              value={comparisonSequence}
            />
            <p className="field-hint">
              Alineamiento global con coincidencia +1, diferencia −1 y gap −1; máximo 1 000 bases
              por secuencia.
            </p>
            <button
              className="secondary-button"
              disabled={alignmentLoading || !comparisonSequence.trim()}
              onClick={handleAlign}
              type="button"
            >
              {alignmentLoading ? "Alineando…" : "Alinear secuencias"}
            </button>
            {alignmentLoading && <p className="loading-message" role="status">Alineando las secuencias…</p>}
            {alignment && (
              <div className="alignment-results" aria-live="polite">
                <dl className="result-list">
                  <ResultRow label="Puntuación global" value={String(alignment.score)} />
                  <ResultRow label="Identidad" value={`${alignment.identity_percent}%`} />
                  <ResultRow
                    label="Coincidencias / diferencias / gaps"
                    value={`${alignment.matches} / ${alignment.mismatches} / ${alignment.gaps}`}
                  />
                </dl>
                <p className="field-hint">Primera línea: secuencia A; segunda línea: secuencia B.</p>
                <pre aria-label="Alineamiento de las dos secuencias">
                  <code>{alignment.aligned_sequence_a}{"\n"}{alignment.aligned_sequence_b}</code>
                </pre>
              </div>
            )}
          </div>
          {features && (
            <div className="advanced-results">
              <h3>Traducción en seis marcos</h3>
              <dl className="result-list">
                {Object.entries(features.frames).map(([frame, protein]) => (
                  <ResultRow key={frame} label={`Marco ${frame}`} value={protein || "—"} />
                ))}
              </dl>
              <h3>ORFs completos</h3>
              {features.open_reading_frames.length > 0 ? (
                <ul className="orf-list">
                  {features.open_reading_frames.map((orf, index) => (
                    <li key={`${orf.strand}-${orf.frame}-${orf.start}-${index}`}>
                      Hebra {orf.strand}, marco {orf.frame}, bases {orf.start}–{orf.end}:{" "}
                      <code>{orf.protein}</code>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No se encontraron ORFs completos de inicio a terminación.</p>
              )}
              {features.orfs_truncated && (
                <p className="field-hint">Se muestran los primeros 100 ORFs para limitar la respuesta.</p>
              )}
            </div>
          )}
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
