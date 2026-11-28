import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as Response;
}

describe("Nuceliva learning labs", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows molecule and sequence labs", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Explora una molécula" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Explora una secuencia" })).toBeInTheDocument();
  });

  it("has no detectable non-color accessibility violations", async () => {
    render(<App />);

    const results = await axe.run(document.body, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });

  it("supports keyboard focus between tutor consent and submit controls", async () => {
    const user = userEvent.setup();
    render(<App />);

    const consent = screen.getByRole("checkbox", {
      name: "Acepto enviar esta muestra a Groq con esta pregunta.",
    });
    const submit = screen.getByRole("button", { name: "Preguntar al tutor" });
    consent.focus();

    await user.tab();
    expect(submit).toHaveFocus();
    await user.tab({ shift: true });
    expect(consent).toHaveFocus();
  });

  it("submits a molecule and renders its descriptors and SVG", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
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
        svg: "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
        provenance: {
          app_version: "1.0.0",
          scientific_tools: { RDKit: "2026.9.2" },
          method: "RDKit molecular descriptors",
          parameters: { lipinski_molecular_weight_limit_da: 500 },
          references: ["https://www.rdkit.org/docs/"],
        },
      }),
    );
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Estructura SMILES" }), {
      target: { value: "CCO" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar molécula" }));

    expect(await screen.findByText("46.069 g/mol")).toBeInTheDocument();
    expect(
      screen.getByText("Violaciones de Lipinski").parentElement,
    ).toHaveTextContent("0");
    fireEvent.click(screen.getByText("Procedencia del cálculo"));
    expect(screen.getByText("RDKit 2026.9.2")).toBeInTheDocument();
    expect(screen.getByText(/molecular descriptors/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Estructura 2D de CCO" })).toHaveAttribute(
      "src",
      expect.stringContaining("data:image/svg+xml"),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/molecule",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ smiles: "CCO" }),
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Guardar en este navegador" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Proyecto guardado solo en este navegador.",
    );
    const savedProject = window.localStorage.getItem("nuceliva-project-v1");
    if (savedProject === null) {
      throw new Error("Expected the Nuceliva project to be saved.");
    }
    expect(savedProject).toContain('"smiles":"CCO"');
    expect(savedProject).toContain('"app_version":"1.0.0"');
    window.localStorage.setItem("atom-project-v1", savedProject);
    window.localStorage.removeItem("nuceliva-project-v1");
    fireEvent.change(screen.getByRole("textbox", { name: "Estructura SMILES" }), {
      target: { value: "CO" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cargar guardado" }));
    expect(
      await screen.findByText("Proyecto antiguo cargado y migrado a Nuceliva."),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Estructura SMILES" })).toHaveValue("CCO");
    expect(screen.getByText("46.069 g/mol")).toBeInTheDocument();
    expect(window.localStorage.getItem("nuceliva-project-v1")).toContain('"smiles":"CCO"');
    expect(window.localStorage.getItem("atom-project-v1")).toBeNull();
  });

  it("finds a SMARTS substructure and shows atom locations", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        canonical_smiles: "CCO",
        query_smarts: "O",
        is_match: true,
        atom_matches: [[3]],
        matches_truncated: false,
      }),
    );
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Buscar patrón" }));

    expect(await screen.findByText("El patrón aparece 1 vez.")).toBeInTheDocument();
    expect(screen.getByText("Coincidencia 1: átomos 3")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/molecule/substructure",
      expect.objectContaining({
        body: JSON.stringify({ target_smiles: "CCO", query_smarts: "O" }),
      }),
    );
  });

  it("shows sequence translation and incomplete-codon warning", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        gc_content: 57.143,
        reverse_complement: "TGGCCAT",
        protein: "MA",
        warning: "Se ignoró 1 base final por no completar un codón.",
        record_id: null,
        description: null,
      }),
    );
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia de ADN" }), {
      target: { value: "ATGGCCA" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar secuencia" }));

    expect(await screen.findByText("57.143%")).toBeInTheDocument();
    expect(screen.getByText("TGGCCAT")).toBeInTheDocument();
    expect(screen.getByText("MA")).toBeInTheDocument();
    const codonTable = screen.getByRole("table", {
      name: "Traducción por codones (marco +1)",
    });
    expect(codonTable).toHaveTextContent("1–3ATGM");
    expect(codonTable).toHaveTextContent("4–6GCCA");
    expect(screen.getByText("Bases incompletas ignoradas: A")).toBeInTheDocument();
    expect(
      screen.getByText("Se ignoró 1 base final por no completar un codón."),
    ).toBeInTheDocument();
  });

  it("submits a FASTA record and displays its identifier", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        gc_content: 66.667,
        reverse_complement: "GGCCAT",
        protein: "MA",
        warning: null,
        record_id: "sample-1",
        description: "sample-1 synthetic example",
      }),
    );
    render(<App />);

    const fasta = ">sample-1 synthetic example\nATGGCC";
    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia de ADN" }), {
      target: { value: fasta },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar secuencia" }));

    expect(await screen.findByText("sample-1")).toBeInTheDocument();
    expect(screen.getByText("sample-1 synthetic example")).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "Traducción por codones (marco +1)" }),
    ).toHaveTextContent("1–3ATGM");
    expect(fetchMock).toHaveBeenCalledWith(
      "/sequence",
      expect.objectContaining({ body: JSON.stringify({ sequence: fasta }) }),
    );
  });

  it("labels a translated stop codon in the codon table", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        gc_content: 16.667,
        reverse_complement: "TTACAT",
        protein: "M*",
        warning: null,
        record_id: null,
        description: null,
      }),
    );
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia de ADN" }), {
      target: { value: "ATGTAA" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar secuencia" }));

    const codonTable = await screen.findByRole("table", {
      name: "Traducción por codones (marco +1)",
    });
    expect(codonTable).toHaveTextContent("1–3ATGM");
    expect(codonTable).toHaveTextContent("4–6TAAParada (*)");
  });

  it("explores GC windows and finds motifs on both strands", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          gc_content: 33.333,
          reverse_complement: "ATGCATCAT",
          protein: "MMH",
          warning: null,
          record_id: null,
          description: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          windows: [
            { start: 1, end: 4, gc_content: 25, is_partial: false },
            { start: 5, end: 8, gc_content: 50, is_partial: false },
            { start: 9, end: 9, gc_content: 0, is_partial: true },
          ],
          windows_truncated: false,
          motif: "ATG",
          motif_occurrences: [
            { start: 1, end: 3, strand: "+" },
            { start: 4, end: 6, strand: "+" },
            { start: 7, end: 9, strand: "-" },
          ],
          motifs_truncated: false,
        }),
      );
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia de ADN" }), {
      target: { value: "ATGATGCAT" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar secuencia" }));
    await screen.findByText("33.333%");
    fireEvent.change(screen.getByRole("spinbutton", { name: "Tamaño de ventana (bases)" }), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Paso entre ventanas (bases)" }), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Motivo de ADN (opcional)" }), {
      target: { value: "atg" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Explorar GC y motivos" }));

    expect(await screen.findByText("Bases 9–9: 0% GC (ventana parcial)")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Gráfico de barras de GC para las primeras 100 ventanas." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Bases 7–9, hebra -")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/sequence/explore",
      expect.objectContaining({
        body: JSON.stringify({
          sequence: "ATGATGCAT",
          window_size: 4,
          step: 4,
          motif: "atg",
        }),
      }),
    );
  });

  it("shows a bounded global pairwise alignment", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          gc_content: 60,
          reverse_complement: "GGCAT",
          protein: "M",
          warning: "Se ignoraron 2 bases finales por no completar un codón.",
          record_id: null,
          description: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          aligned_sequence_a: "ATG-CC",
          aligned_sequence_b: "ATGACC",
          score: 4,
          matches: 5,
          mismatches: 0,
          gaps: 1,
          identity_percent: 83.333,
        }),
      );
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia de ADN" }), {
      target: { value: "ATGCC" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar secuencia" }));
    await screen.findByText("60%");
    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia para alinear" }), {
      target: { value: "ATGACC" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Alinear secuencias" }));

    expect(await screen.findByText("83.333%")).toBeInTheDocument();
    expect(screen.getByLabelText("Alineamiento de las dos secuencias")).toHaveTextContent(
      "ATG-CC ATGACC",
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/sequence/align",
      expect.objectContaining({
        body: JSON.stringify({ sequence_a: "ATGCC", sequence_b: "ATGACC" }),
      }),
    );
  });

  it("saves, exports, imports, and restores every advanced analysis", async () => {
    const sequenceResult = {
      gc_content: 66.667,
      reverse_complement: "GGCCAT",
      protein: "MA",
      warning: null,
      record_id: null,
      description: null,
    };
    const features = {
      frames: { "1": "MA", "2": "W", "3": "G", "-1": "GH", "-2": "A", "-3": "P" },
      open_reading_frames: [],
      orfs_truncated: false,
    };
    const exploration = {
      windows: [{ start: 1, end: 3, gc_content: 33.333, is_partial: false }],
      windows_truncated: false,
      motif: "ATG",
      motif_occurrences: [{ start: 1, end: 3, strand: "+" }],
      motifs_truncated: false,
    };
    const alignment = {
      aligned_sequence_a: "ATGGCC",
      aligned_sequence_b: "ATGACC",
      score: 4,
      matches: 5,
      mismatches: 1,
      gaps: 0,
      identity_percent: 83.333,
    };
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          canonical_smiles_a: "CCO",
          canonical_smiles_b: "CCN",
          tanimoto_similarity: 0.75,
          fingerprint: "Morgan radius 2",
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          canonical_smiles: "CCO",
          query_smarts: "O",
          is_match: true,
          atom_matches: [[3]],
          matches_truncated: false,
        }),
      )
      .mockResolvedValueOnce(jsonResponse(sequenceResult))
      .mockResolvedValueOnce(jsonResponse(features))
      .mockResolvedValueOnce(jsonResponse(exploration))
      .mockResolvedValueOnce(jsonResponse(alignment));
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:nuceliva-project"),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Comparar" }));
    expect(await screen.findByText("75.0%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Buscar patrón" }));
    expect(await screen.findByText("El patrón aparece 1 vez.")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia de ADN" }), {
      target: { value: "ATGGCC" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar secuencia" }));
    await screen.findByText("66.667%");
    fireEvent.click(screen.getByRole("button", { name: "Explorar seis marcos y ORFs" }));
    expect(await screen.findByText("Marco 1")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Tamaño de ventana (bases)" }), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Paso entre ventanas (bases)" }), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Motivo de ADN (opcional)" }), {
      target: { value: "ATG" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Explorar GC y motivos" }));
    expect(await screen.findByText("Bases 1–3: 33.333% GC")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia para alinear" }), {
      target: { value: "ATGACC" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Alinear secuencias" }));
    expect(await screen.findByText("83.333%")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Guardar en este navegador" }));
    await screen.findByText("Proyecto guardado solo en este navegador.");
    const savedProject = JSON.parse(window.localStorage.getItem("nuceliva-project-v1") ?? "{}");
    expect(savedProject.molecule_comparison.smiles_a).toBe("CCO");
    expect(savedProject.molecule_substructure.query_smarts).toBe("O");
    expect(savedProject.sequence.features.result.frames["1"]).toBe("MA");
    expect(savedProject.sequence.exploration.window_size).toBe(3);
    expect(savedProject.sequence.alignment.sequence_b).toBe("ATGACC");

    fireEvent.click(screen.getByRole("button", { name: "Exportar JSON" }));
    expect(await screen.findByText("Se descargó el archivo JSON del proyecto.")).toBeInTheDocument();
    expect(URL.createObjectURL).toHaveBeenCalledOnce();

    fireEvent.change(screen.getByRole("textbox", { name: "Secuencia de ADN" }), {
      target: { value: "TTTT" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cargar guardado" }));
    expect(await screen.findByText("Proyecto cargado desde este navegador.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Secuencia de ADN" })).toHaveValue("ATGGCC");
    expect(screen.getByRole("textbox", { name: "Secuencia para alinear" })).toHaveValue("ATGACC");
    expect(screen.getByRole("spinbutton", { name: "Tamaño de ventana (bases)" })).toHaveValue(3);
    expect(screen.getByText("75.0%")).toBeInTheDocument();
    expect(screen.getByText("El patrón aparece 1 vez.")).toBeInTheDocument();
    expect(screen.getByText("Bases 1–3: 33.333% GC")).toBeInTheDocument();
    expect(screen.getByLabelText("Alineamiento de las dos secuencias")).toHaveTextContent(
      "ATGGCC ATGACC",
    );

    fireEvent.change(screen.getByLabelText("Importar JSON"), {
      target: {
        files: [new File([JSON.stringify(savedProject)], "nuceliva-project.json", {
          type: "application/json",
        })],
      },
    });
    expect(await screen.findByText("Proyecto importado y validado.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Secuencia de ADN" })).toHaveValue("ATGGCC");
    expect(screen.getByText("75.0%")).toBeInTheDocument();
  });

  it("displays API validation errors", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ detail: "Invalid SMILES string." }, 422));
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Estructura SMILES" }), {
      target: { value: "invalid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar molécula" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid SMILES string.");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it("announces loading and prevents a duplicate molecule submission", async () => {
    fetchMock.mockImplementation(
      () => new Promise<Response>(() => undefined),
    );
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Estructura SMILES" }), {
      target: { value: "CCO" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar molécula" }));

    expect(screen.getByRole("status")).toHaveTextContent("Calculando propiedades moleculares");
    expect(screen.getByRole("button", { name: "Calculando…" })).toBeDisabled();
  });

  it("shows a clear retryable message when the API is unreachable", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<App />);

    fireEvent.change(screen.getByRole("textbox", { name: "Estructura SMILES" }), {
      target: { value: "CCO" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analizar molécula" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo conectar con Nuceliva",
    );
  });

  it("offers a guided path, molecular comparison, and optional tutor", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Aprende haciendo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "GC y motivos" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alineamientos" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "IA y evidencia" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Compara moléculas" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tutor de IA opcional" })).toBeInTheDocument();
    expect(screen.getByText(/La muestra solo se comparte si marcas la casilla/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByText("Ver mini-lección")[1]);
    expect(screen.getByText(/ATGGCC se traduce a MA/)).toBeInTheDocument();
  });

  it("checks GC and alignment lessons locally without API calls", () => {
    render(<App />);
    const miniLessons = screen.getAllByText("Ver mini-lección");

    fireEvent.click(miniLessons[3]);
    fireEvent.click(
      screen.getByRole("radio", {
        name: "La mitad de las bases de ese intervalo son G o C.",
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("¡Correcto!");

    fireEvent.click(miniLessons[4]);
    fireEvent.click(
      screen.getByRole("radio", {
        name: "El resultado de las reglas de puntuación elegidas.",
      }),
    );
    expect(screen.getAllByRole("status").at(-1)).toHaveTextContent("¡Correcto!");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("provides an immediate, explanatory self-check without an API call", () => {
    render(<App />);
    fireEvent.click(screen.getAllByText("Ver mini-lección")[0]);

    fireEvent.click(
      screen.getByRole("radio", { name: "Si la molécula es segura para una persona." }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Aún no.");

    fireEvent.click(screen.getByRole("radio", { name: "El peso molecular." }));
    expect(screen.getByRole("status")).toHaveTextContent("¡Correcto!");
    expect(screen.getByRole("status")).toHaveTextContent("seguridad y eficacia requieren evidencia adicional");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a biomolecular sample to the tutor only after consent", async () => {
    const tutorResponse = {
      answer: "El contenido GC es la proporción de G y C.",
      model: "test-model",
      sources: ["https://biopython.org/docs/latest/Tutorial/"],
      disclaimer: "Respuesta educativa.",
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(tutorResponse))
      .mockResolvedValueOnce(jsonResponse(tutorResponse));
    render(<App />);

    fireEvent.change(screen.getByRole("combobox", { name: "Tema" }), {
      target: { value: "dna-basics" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Tu pregunta" }), {
      target: { value: "¿Qué significa GC?" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Muestra biomolecular opcional" }), {
      target: { value: "ATGGCC" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preguntar al tutor" }));
    await screen.findByText("El contenido GC es la proporción de G y C.");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/tutor",
      expect.objectContaining({
        body: JSON.stringify({
          question: "¿Qué significa GC?",
          lesson_id: "dna-basics",
          consent_to_send_context: false,
        }),
      }),
    );

    fireEvent.click(screen.getByRole("checkbox", {
      name: "Acepto enviar esta muestra a Groq con esta pregunta.",
    }));
    fireEvent.click(screen.getByRole("button", { name: "Preguntar al tutor" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/tutor",
      expect.objectContaining({
        body: JSON.stringify({
          question: "¿Qué significa GC?",
          lesson_id: "dna-basics",
          biomolecular_context: "ATGGCC",
          consent_to_send_context: true,
        }),
      }),
    );
  });
});
