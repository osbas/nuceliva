import type { AnalysisProvenance } from "../../api";

type Props = {
  provenance: AnalysisProvenance | null;
};

export function AnalysisProvenanceDetails({ provenance }: Props) {
  if (!provenance) return null;

  return (
    <details className="learning-note provenance-details">
      <summary>Procedencia del cálculo</summary>
      <p>Nuceliva {provenance.app_version}</p>
      <p>
        <strong>Método:</strong> {provenance.method}
      </p>
      <p>
        <strong>Herramientas:</strong>{" "}
        {Object.entries(provenance.scientific_tools)
          .map(([name, version]) => `${name} ${version}`)
          .join(", ")}
      </p>
      <dl>
        {Object.entries(provenance.parameters).map(([name, value]) => (
          <div key={name}>
            <dt>{name.replaceAll("_", " ")}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p><strong>Referencias:</strong></p>
      <ul>
        {provenance.references.map((reference) => (
          <li key={reference}>
            <a href={reference} rel="noreferrer" target="_blank">{reference}</a>
          </li>
        ))}
      </ul>
    </details>
  );
}
