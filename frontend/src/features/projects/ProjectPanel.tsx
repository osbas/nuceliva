import { useState, type ChangeEvent } from "react";
import {
  MAX_PROJECT_FILE_SIZE,
  LEGACY_PROJECT_STORAGE_KEY,
  PROJECT_STORAGE_KEY,
  projectSchema,
  type ProjectSnapshot,
} from "../../projects";

type Props = {
  project: ProjectSnapshot | null;
  onLoad: (project: ProjectSnapshot) => void;
};

function parseProject(source: string): ProjectSnapshot {
  const parsed: unknown = JSON.parse(source);
  return projectSchema.parse(parsed);
}

export function ProjectPanel({ project, onLoad }: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function saveLocally() {
    if (!project) {
      setError("Primero completa un análisis para crear un proyecto.");
      return;
    }
    try {
      window.localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(project));
      setError(null);
      setMessage("Proyecto guardado solo en este navegador.");
    } catch {
      setError("No se pudo guardar en el navegador; revisa el espacio disponible.");
      setMessage(null);
    }
  }

  function loadLocally() {
    try {
      const saved = window.localStorage.getItem(PROJECT_STORAGE_KEY);
      const legacySaved = saved === null
        ? window.localStorage.getItem(LEGACY_PROJECT_STORAGE_KEY)
        : null;
      const projectJson = saved ?? legacySaved;
      if (projectJson === null) {
        throw new Error("No hay un proyecto guardado en este navegador.");
      }
      onLoad(parseProject(projectJson));
      setError(null);
      if (legacySaved !== null) {
        try {
          window.localStorage.setItem(PROJECT_STORAGE_KEY, legacySaved);
          window.localStorage.removeItem(LEGACY_PROJECT_STORAGE_KEY);
          setMessage("Proyecto antiguo cargado y migrado a Nuceliva.");
        } catch {
          setMessage("Proyecto cargado; se conserva el guardado anterior porque no se pudo migrar.");
        }
      } else {
        setMessage("Proyecto cargado desde este navegador.");
      }
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "No se pudo cargar el proyecto.");
      setMessage(null);
    }
  }

  function exportProject() {
    if (!project) {
      setError("Primero completa un análisis para exportar un proyecto.");
      return;
    }
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nuceliva-project.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setError(null);
    setMessage("Se descargó el archivo JSON del proyecto.");
  }

  async function importProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      if (file.size > MAX_PROJECT_FILE_SIZE) {
        throw new Error("El archivo supera el límite de 1 MB.");
      }
      onLoad(parseProject(await file.text()));
      setError(null);
      setMessage("Proyecto importado y validado.");
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "No se pudo importar el proyecto.");
      setMessage(null);
    }
  }

  return (
    <section className="lab-card project-card" aria-labelledby="project-title">
      <div className="card-heading">
        <span className="card-icon" aria-hidden="true">▤</span>
        <div>
          <h2 id="project-title">Proyectos locales</h2>
          <p>Guarda o mueve tus análisis sin crear una cuenta.</p>
        </div>
      </div>
      <div className="project-actions">
        <button disabled={!project} onClick={saveLocally} type="button">Guardar en este navegador</button>
        <button className="secondary-button" onClick={loadLocally} type="button">Cargar guardado</button>
        <button className="secondary-button" disabled={!project} onClick={exportProject} type="button">Exportar JSON</button>
        <label className="file-button">
          Importar JSON
          <input accept="application/json,.json" onChange={importProject} type="file" />
        </label>
      </div>
      <p className="field-hint">
        Los proyectos se guardan localmente y contienen las entradas y resultados; no se suben a Nuceliva.
        No importes archivos de fuentes desconocidas.
      </p>
      {message && <p className="success-message" role="status">{message}</p>}
      {error && <p className="error-message" role="alert">{error}</p>}
    </section>
  );
}
