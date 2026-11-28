import { useState, type FormEvent } from "react";
import { askTutor, type TutorResult } from "../../api";

export function TutorPanel() {
  const [question, setQuestion] = useState("");
  const [lessonId, setLessonId] = useState<
    "molecule-basics" | "dna-basics" | "similarity"
  >("molecule-basics");
  const [context, setContext] = useState("");
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<TutorResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setResult(
        await askTutor({
          question,
          lesson_id: lessonId,
          ...(consent && context.trim() ? { biomolecular_context: context.trim() } : {}),
          consent_to_send_context: consent,
        }),
      );
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Ocurrió un error inesperado.");
    } finally {
      setLoading(false);
      setConsent(false);
    }
  }

  return (
    <section className="lab-card tutor-card" aria-labelledby="tutor-title">
      <div className="card-heading">
        <span className="card-icon" aria-hidden="true">?</span>
        <div>
          <h2 id="tutor-title">Tutor de IA opcional</h2>
          <p>Pregunta sobre los conceptos; los cálculos los realizan las herramientas científicas.</p>
        </div>
      </div>
      <form aria-busy={loading} className="lab-form" onSubmit={handleSubmit}>
        <label htmlFor="tutor-lesson">Tema</label>
        <select
          id="tutor-lesson"
          onChange={(event) => {
            const value = event.target.value;
            if (
              value === "molecule-basics" ||
              value === "dna-basics" ||
              value === "similarity"
            ) {
              setLessonId(value);
            }
          }}
          value={lessonId}
        >
          <option value="molecule-basics">Moléculas y descriptores</option>
          <option value="dna-basics">ADN y traducción</option>
          <option value="similarity">Similitud molecular</option>
        </select>
        <label htmlFor="tutor-question">Tu pregunta</label>
        <textarea
          id="tutor-question"
          maxLength={1_000}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="¿Qué significa el contenido GC?"
          required
          value={question}
        />
        <label htmlFor="tutor-context">Muestra biomolecular opcional</label>
        <textarea
          id="tutor-context"
          maxLength={3_000}
          onChange={(event) => setContext(event.target.value)}
          placeholder="Déjalo vacío para no compartir una muestra."
          value={context}
        />
        <label className="consent-label" htmlFor="tutor-consent">
          <input
            checked={consent}
            id="tutor-consent"
            onChange={(event) => setConsent(event.target.checked)}
            type="checkbox"
          />
          Acepto enviar esta muestra a Groq con esta pregunta.
        </label>
        <p className="field-hint">
          Al enviar, la pregunta se envía a Groq. La muestra solo se comparte si marcas la casilla;
          el consentimiento se reinicia después de cada consulta.
        </p>
        <button disabled={loading} type="submit">
          {loading ? "Consultando…" : "Preguntar al tutor"}
        </button>
        {loading && <p className="loading-message" role="status">Consultando al tutor…</p>}
      </form>
      {error && <p className="error-message" role="alert">{error}</p>}
      {result && (
        <div className="result-panel" aria-live="polite">
          <p className="tutor-answer">{result.answer}</p>
          <p className="field-hint">Modelo: {result.model}. {result.disclaimer}</p>
          <h3>Fuentes de la lección</h3>
          <ul>
            {result.sources.map((source) => (
              <li key={source}><a href={source} rel="noreferrer" target="_blank">{source}</a></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
