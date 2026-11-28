import { useState } from "react";
import type {
  MoleculeComparison,
  MoleculeResult,
  MoleculeSubstructure,
  PairwiseAlignment,
  SequenceExploration,
  SequenceFeatures,
  SequenceResult,
} from "./api";
import { MoleculeCompareLab } from "./features/chemistry/MoleculeCompareLab";
import { MoleculeLab } from "./features/chemistry/MoleculeLab";
import { MoleculeSubstructureLab } from "./features/chemistry/MoleculeSubstructureLab";
import { LearningPath } from "./features/learning/LearningPath";
import { TutorPanel } from "./features/learning/TutorPanel";
import { ProjectPanel } from "./features/projects/ProjectPanel";
import { SequenceLab } from "./features/sequences/SequenceLab";
import type { ProjectSnapshot, SequenceProject } from "./projects";
import "./App.css";

type ProjectContent = Partial<
  Pick<
    ProjectSnapshot,
    "molecule" | "molecule_comparison" | "molecule_substructure" | "sequence"
  >
>;

function App() {
  const [project, setProject] = useState<ProjectSnapshot | null>(null);
  const [projectRevision, setProjectRevision] = useState(0);

  function updateProject(update: (current: ProjectSnapshot | null) => ProjectContent) {
    setProject((current) => {
      const now = new Date().toISOString();
      return {
        ...(current ?? {}),
        schema_version: 1,
        title: current?.title ?? "Mi primer proyecto",
        created_at: current?.created_at ?? now,
        updated_at: now,
        ...update(current),
      };
    });
  }

  function recordMolecule(smiles: string, result: MoleculeResult) {
    updateProject(() => ({ molecule: { smiles, result } }));
  }

  function recordMoleculeComparison(
    smilesA: string,
    smilesB: string,
    result: MoleculeComparison,
  ) {
    updateProject(() => ({
      molecule_comparison: { smiles_a: smilesA, smiles_b: smilesB, result },
    }));
  }

  function recordMoleculeSubstructure(
    targetSmiles: string,
    querySmarts: string,
    result: MoleculeSubstructure,
  ) {
    updateProject(() => ({
      molecule_substructure: { target_smiles: targetSmiles, query_smarts: querySmarts, result },
    }));
  }

  function recordSequence(sequence: string, result: SequenceResult) {
    updateProject(() => ({ sequence: { sequence, result } }));
  }

  function updateSequenceProject(
    current: ProjectSnapshot | null,
    sequence: string,
    result: SequenceResult,
  ): SequenceProject {
    const saved = current?.sequence?.sequence === sequence ? current.sequence : undefined;
    return { ...saved, sequence, result };
  }

  function recordSequenceFeatures(
    sequence: string,
    result: SequenceResult,
    features: SequenceFeatures,
  ) {
    updateProject((current) => ({
      sequence: {
        ...updateSequenceProject(current, sequence, result),
        features: { result: features, max_orfs: 100 },
      },
    }));
  }

  function recordSequenceExploration(
    sequence: string,
    result: SequenceResult,
    exploration: SequenceExploration,
    windowSize: number,
    step: number,
    motif: string | null,
  ) {
    updateProject((current) => ({
      sequence: {
        ...updateSequenceProject(current, sequence, result),
        exploration: {
          result: exploration,
          window_size: windowSize,
          step,
          motif,
        },
      },
    }));
  }

  function recordSequenceAlignment(
    sequenceA: string,
    sequenceB: string,
    result: SequenceResult,
    alignment: PairwiseAlignment,
  ) {
    updateProject((current) => ({
      sequence: {
        ...updateSequenceProject(current, sequenceA, result),
        alignment: {
          sequence_b: sequenceB,
          result: alignment,
          mode: "global",
          match_score: 1,
          mismatch_score: -1,
          gap_score: -1,
        },
      },
    }));
  }

  function loadProject(snapshot: ProjectSnapshot) {
    setProject(snapshot);
    setProjectRevision((revision) => revision + 1);
  }

  return (
    <div className="app-shell">
      <header className="page-header">
        <div className="header-brand">
          <div className="header-mark" aria-hidden="true">
            <span />
          </div>
          <div>
            <h1>Nuceliva</h1>
            <p className="intro">
              Bioinformática paso a paso. Explora moléculas y secuencias, compara resultados y guarda
              tus análisis en este navegador.
            </p>
          </div>
        </div>
        <aside className="header-status" aria-label="Resumen del laboratorio">
          <span className="header-status-label">Laboratorio educativo</span>
          <strong>RDKit + Biopython</strong>
          <span>Local y sin cuenta</span>
        </aside>
        <nav className="quick-nav" aria-label="Navegación del laboratorio">
          <a href="#learning-path-title">Aprender</a>
          <a href="#molecule-lab">Moléculas</a>
          <a href="#sequence-lab">Secuencias</a>
          <a href="#project-title">Proyectos</a>
        </nav>
      </header>

      <main className="workspace">
        <LearningPath />
        <MoleculeLab
          key={`molecule-${projectRevision}`}
          initial={project?.molecule}
          onAnalyzed={recordMolecule}
        />
        <MoleculeCompareLab
          key={`comparison-${projectRevision}`}
          initial={project?.molecule_comparison}
          onAnalyzed={recordMoleculeComparison}
        />
        <MoleculeSubstructureLab
          key={`substructure-${projectRevision}`}
          initial={project?.molecule_substructure}
          onAnalyzed={recordMoleculeSubstructure}
        />
        <SequenceLab
          key={`sequence-${projectRevision}`}
          initial={project?.sequence}
          onAnalyzed={recordSequence}
          onAligned={recordSequenceAlignment}
          onExplored={recordSequenceExploration}
          onFeaturesAnalyzed={recordSequenceFeatures}
        />
        <ProjectPanel onLoad={loadProject} project={project} />
        <TutorPanel />
      </main>

      <footer className="page-footer">
        Herramientas educativas; no sustituyen asesoría médica ni validación científica independiente.
      </footer>
    </div>
  );
}

export default App;
